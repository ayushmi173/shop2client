'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  CheckCircle,
  ClipboardList,
  Clock,
  Loader2,
  MapPin,
  Phone,
  ShieldAlert,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  Field,
  FieldLabel,
  Input,
  Textarea,
  buttonVariants,
} from '@/components/design/ui';
import { MobileTabBar } from '@/components/layout/mobile-tab-bar';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/lib/utils';

interface ServiceRequest {
  id: string;
  requestNumber?: string;
  title?: string;
  status: string;
  description: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
  serviceAddress?: string;
  createdAt: string;
  acceptedAt?: string | null;
  estimatedPrice?: number;
  priceConfirmedAt?: string | null;
  customerConfirmedAt?: string | null;
  verificationMode?: 'VERIFIED' | 'QUICK';
  checkInOtp?: string;
  checkOutOtp?: string;
  checkInOtpVerified?: boolean;
  checkOutOtpVerified?: boolean;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  serviceDurationMinutes?: number | null;
  sosIncidents?: Array<{ id: string; status: string; createdAt: string }>;
  worker?: {
    id: string;
    firstName: string;
    lastName?: string;
    phone?: string;
    professions?: Array<{ name: string; isPrimary: boolean }>;
  };
}

type BadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive' | 'success' | 'warning';

const statusConfig: Record<
  string,
  { label: string; variant: BadgeVariant; icon: typeof Clock }
> = {
  PENDING: { label: 'Pending', variant: 'warning', icon: Clock },
  ACCEPTED: { label: 'Accepted', variant: 'secondary', icon: CheckCircle },
  IN_PROGRESS: { label: 'In progress', variant: 'secondary', icon: Loader2 },
  COMPLETED: { label: 'Completed', variant: 'success', icon: CheckCircle },
  CANCELLED: { label: 'Cancelled', variant: 'outline', icon: XCircle },
  REJECTED: { label: 'Rejected', variant: 'destructive', icon: XCircle },
};

export default function RequestsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, hydrated } = useAuthStore();
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');

  // Review dialog
  const [reviewTarget, setReviewTarget] = useState<ServiceRequest | null>(null);
  const [rating, setRating] = useState(0);
  const [reviewTitle, setReviewTitle] = useState('');
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  // Eligibility comes from the server so it survives a page reload.
  const [eligibility, setEligibility] = useState<
    Record<string, { canReview: boolean; reason: string | null }>
  >({});
  const [actionError, setActionError] = useState('');
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [sosSentFor, setSosSentFor] = useState<Record<string, string>>({});

  const loadEligibility = async (requestList: ServiceRequest[]) => {
    const completed = requestList.filter((request) => request.status === 'COMPLETED');
    if (completed.length === 0) return;

    const results = await Promise.all(
      completed.map(async (request) => {
        try {
          const response = await api.get<{ canReview: boolean; reason: string | null }>(
            `/api/v1/reviews/eligibility/${request.id}`,
          );
          return response.data ? ([request.id, response.data] as const) : null;
        } catch {
          // Unknown state: leave it so the button still renders and the API
          // remains the final judge on submit.
          return null;
        }
      }),
    );

    setEligibility((prev) => {
      const next = { ...prev };
      results.forEach((result) => {
        if (result) next[result[0]] = result[1];
      });
      return next;
    });
  };

  const reviewStateFor = (requestId: string) => eligibility[requestId];

  const reviewButtonLabel = (reason: string | null | undefined) => {
    if (!reason) return 'Review unavailable';
    if (/already reviewed/i.test(reason)) return 'Reviewed';
    if (/within \d+ days/i.test(reason)) return 'Review window closed';
    return 'Review unavailable';
  };

  const patchRequest = (id: string, patch: Partial<ServiceRequest>) => {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const confirmPrice = async (request: ServiceRequest) => {
    setActionError('');
    setBusyActionId(request.id);
    try {
      await api.post(`/api/v1/service-requests/${request.id}/confirm-price`);
      patchRequest(request.id, { priceConfirmedAt: new Date().toISOString() });
      setReviewSuccess('Price confirmed. Your worker can start the job.');
    } catch (err: any) {
      setActionError(err.error?.message || 'Could not confirm the price');
    } finally {
      setBusyActionId(null);
    }
  };

  const confirmCompletion = async (request: ServiceRequest) => {
    setActionError('');
    setBusyActionId(request.id);
    try {
      await api.post(`/api/v1/service-requests/${request.id}/confirm-completion`);
      patchRequest(request.id, { customerConfirmedAt: new Date().toISOString() });
      setReviewSuccess('Thanks for confirming the job was completed.');
    } catch (err: any) {
      setActionError(err.error?.message || 'Could not confirm completion');
    } finally {
      setBusyActionId(null);
    }
  };

  const sendSos = async (request: ServiceRequest) => {
    setActionError('');
    setBusyActionId(request.id);
    let location: { latitude?: number; longitude?: number; accuracy?: number } = {};
    if ('geolocation' in navigator) {
      try {
        location = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (position) => resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
            }),
            () => resolve({}),
            { enableHighAccuracy: true, timeout: 6000, maximumAge: 30_000 },
          );
        });
      } catch {
        // The alert still goes through if location permission is declined.
      }
    }

    try {
      const response = await api.post<{ id: string }>(
        `/api/v1/service-requests/${request.id}/sos`,
        { ...location, address: request.serviceAddress },
      );
      if (response.success && response.data) {
        setSosSentFor((prev) => ({ ...prev, [request.id]: response.data!.id }));
      }
    } catch (err: any) {
      setActionError(err?.error?.message || 'Could not send the SOS alert. Call 112 if you are in immediate danger.');
    } finally {
      setBusyActionId(null);
    }
  };

  const formatDuration = (minutes?: number | null) => {
    if (minutes == null) return null;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return [hours ? `${hours}h` : '', remainder ? `${remainder}m` : '']
      .filter(Boolean)
      .join(' ') || '0m';
  };

  const rebook = async (request: ServiceRequest) => {
    setActionError('');
    setBusyActionId(request.id);
    try {
      const response = await api.post(`/api/v1/service-requests/${request.id}/rebook`);
      if (response.success) {
        setReviewSuccess('Booked again — the worker has been notified.');
        fetchRequests();
      }
    } catch (err: any) {
      setActionError(err.error?.message || 'Could not book again');
    } finally {
      setBusyActionId(null);
    }
  };

  const resetReviewDialog = () => {
    setReviewTarget(null);
    setRating(0);
    setReviewTitle('');
    setComment('');
    setReviewError('');
  };

  const submitReview = async () => {
    if (!reviewTarget) return;

    if (rating < 1 || rating > 5) {
      setReviewError('Please choose a rating between 1 and 5 stars');
      return;
    }

    const trimmedComment = comment.trim();
    if (trimmedComment && trimmedComment.length < 10) {
      setReviewError('Please write at least 10 characters, or leave the comment empty');
      return;
    }

    setIsSubmittingReview(true);
    setReviewError('');

    try {
      const reviewedId = reviewTarget.id;
      await api.post('/api/v1/reviews', {
        serviceRequestId: reviewedId,
        rating,
        title: reviewTitle.trim() || undefined,
        comment: trimmedComment || undefined,
      });
      setEligibility((prev) => ({
        ...prev,
        [reviewedId]: { canReview: false, reason: 'You already reviewed this request' },
      }));
      setReviewSuccess('Thanks! Your review has been posted.');
      resetReviewDialog();
    } catch (err: any) {
      const message = err.error?.message || 'Failed to submit your review';
      setReviewError(message);
      // A conflict means another tab/session already reviewed it.
      if (/already reviewed/i.test(message) && reviewTarget) {
        setEligibility((prev) => ({
          ...prev,
          [reviewTarget.id]: { canReview: false, reason: 'You already reviewed this request' },
        }));
      }
    } finally {
      setIsSubmittingReview(false);
    }
  };

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.replace('/auth?return=/requests');
      return;
    }

    if (isAuthenticated && user?.role === 'WORKER') {
      router.replace('/worker/dashboard');
      return;
    }

    if (isAuthenticated && user?.role === 'ADMIN') {
      router.replace('/admin');
      return;
    }

    if (isAuthenticated) {
      fetchRequests();
    }
  }, [user?.role, isAuthenticated, authLoading, hydrated, router]);

  const fetchRequests = async () => {
    try {
      const response = await api.get<ServiceRequest[]>('/api/v1/service-requests/my-requests');
      if (response.success && response.data) {
        setRequests(response.data || []);
        loadEligibility(response.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch requests:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await api.post(`/api/v1/service-requests/${id}/cancel`, {
        reason: 'Cancelled by user',
      });
      fetchRequests();
    } catch (error) {
      console.error('Failed to cancel request:', error);
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (filter === 'all') return true;
    if (filter === 'active') return ['PENDING', 'ACCEPTED', 'IN_PROGRESS'].includes(r.status);
    if (filter === 'completed') return r.status === 'COMPLETED';
    return true;
  });

  if (authLoading || isLoading || !hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-4 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">My bookings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {requests.length} service request{requests.length !== 1 ? 's' : ''} · confirm prices,
            confirm completion and leave a review.
          </p>
        </div>
        <a
          href="/workers"
          className={cn(buttonVariants({ variant: 'outline' }), 'w-full justify-center sm:w-auto')}
        >
          Book a service
        </a>
      </header>

      {reviewSuccess && (
        <Alert className="mt-6 border-chart-5/30 bg-chart-5/10 text-foreground">
          <span className="flex items-start gap-2">
            <CheckCircle className="mt-0.5 size-4 shrink-0" />
            {reviewSuccess}
          </span>
        </Alert>
      )}

      {actionError && (
        <Alert variant="destructive" className="mt-6">
          {actionError}
        </Alert>
      )}

      {/* Filters */}
      <div className="mt-5 flex gap-2">
        {['all', 'active', 'completed'].map((f) => (
          <Button
            key={f}
            variant={filter === f ? 'default' : 'outline'}
            size="sm"
            className="h-10 px-4"
            onClick={() => setFilter(f)}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </Button>
        ))}
      </div>

      {filteredRequests.length === 0 ? (
        <Card className="mt-6">
          <CardContent className="flex flex-col items-center py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-muted">
              <ClipboardList className="size-5 text-muted-foreground" />
            </span>
            <h2 className="mt-4 text-lg font-semibold">No bookings yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Find a verified pro near you and send your first request.
            </p>
            <Button className="mt-5" onClick={() => router.push('/workers')}>
              Find a professional
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {filteredRequests.map((request) => {
            const status = statusConfig[request.status] || statusConfig.PENDING;
            const StatusIcon = status.icon;
            const workerName = `${request.worker?.firstName ?? ''} ${
              request.worker?.lastName || ''
            }`.trim();
            const profession = request.worker?.professions?.find((p) => p.isPrimary)?.name;
            const busy = busyActionId === request.id;

            return (
              <Card key={request.id}>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={status.variant}>
                      <StatusIcon className="size-3.5" />
                      {status.label}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {new Date(request.createdAt).toLocaleDateString()}
                    </span>
                    {request.estimatedPrice != null && (
                      <span className="ml-auto text-sm font-medium">
                        ₹{request.estimatedPrice}
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-base font-semibold">{workerName || 'Worker'}</h2>
                    {profession && (
                      <p className="text-sm text-muted-foreground">{profession}</p>
                    )}
                  </div>

                  <p className="text-sm">{request.description}</p>

                  <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="size-3.5" />
                      {request.serviceAddress || 'Address not provided'}
                    </span>
                    {request.preferredDate && (
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="size-3.5" />
                        {new Date(request.preferredDate).toLocaleDateString()}
                        {request.preferredTimeSlot && ` · ${request.preferredTimeSlot}`}
                      </span>
                    )}
                  </div>

                  {(request.status === 'ACCEPTED' ||
                    request.status === 'IN_PROGRESS' ||
                    request.status === 'COMPLETED') && (
                    <section className="rounded-lg border border-border bg-muted/30 p-3 sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">Service timeline</h3>
                        <Badge variant={request.verificationMode === 'QUICK' ? 'outline' : 'secondary'}>
                          {request.verificationMode === 'QUICK' ? 'Quick · not OTP-verified' : 'OTP verification'}
                        </Badge>
                      </div>
                      <ol className="mt-3 space-y-3 text-sm">
                        <li className="flex items-start justify-between gap-3">
                          <span>Booking confirmed</span>
                          <span className="text-right text-muted-foreground">
                            {request.acceptedAt
                              ? new Date(request.acceptedAt).toLocaleString()
                              : request.status === 'ACCEPTED'
                                ? 'Awaiting worker acceptance'
                                : request.createdAt ? new Date(request.createdAt).toLocaleString() : '—'}
                          </span>
                        </li>
                        {request.status !== 'ACCEPTED' && request.checkedInAt && (
                          <li className="flex items-start justify-between gap-3">
                            <span>Worker checked in · {request.checkInOtpVerified ? 'OTP verified' : 'not OTP-verified'}</span>
                            <span className="text-right text-muted-foreground">
                              {new Date(request.checkedInAt).toLocaleString()}
                            </span>
                          </li>
                        )}
                        {request.checkedOutAt && (
                          <li className="flex items-start justify-between gap-3">
                            <span>Service checked out · {request.checkOutOtpVerified ? 'OTP verified' : 'not OTP-verified'}</span>
                            <span className="text-right text-muted-foreground">
                              {new Date(request.checkedOutAt).toLocaleString()}
                            </span>
                          </li>
                        )}
                      </ol>
                      {request.serviceDurationMinutes != null && (
                        <p className="mt-3 border-t border-border pt-3 text-sm font-semibold">
                          Total service duration: {formatDuration(request.serviceDurationMinutes)}
                        </p>
                      )}
                      {request.verificationMode !== 'QUICK' && request.status === 'ACCEPTED' && request.checkInOtp && (
                        <p className="mt-3 rounded-md bg-background p-3 text-sm">
                          Share this check-in code with your worker:{' '}
                          <strong className="font-mono text-lg tracking-widest">{request.checkInOtp}</strong>
                        </p>
                      )}
                      {request.status === 'IN_PROGRESS' && request.verificationMode !== 'QUICK' && request.checkOutOtp && (
                        <p className="mt-3 rounded-md bg-background p-3 text-sm">
                          Share this check-out code when work is complete:{' '}
                          <strong className="font-mono text-lg tracking-widest">{request.checkOutOtp}</strong>
                        </p>
                      )}
                      <p className="mt-3 text-xs text-muted-foreground">
                        OTPs verify service milestones only. They do not confirm anyone’s physical safety.
                      </p>
                    </section>
                  )}

                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    {request.status === 'ACCEPTED' && request.worker?.phone && (
                      <a
                        href={`tel:${request.worker.phone}`}
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                      >
                        <Phone className="size-4" />
                        Call
                      </a>
                    )}
                    {request.status === 'ACCEPTED' &&
                      request.estimatedPrice != null &&
                      !request.priceConfirmedAt && (
                        <Button                         size="sm"
                        className="h-10"
                        onClick={() => confirmPrice(request)}
                        disabled={busy}
                      >
                          Confirm ₹{request.estimatedPrice}
                        </Button>
                      )}
                    {request.status === 'IN_PROGRESS' && (
                      <div className="flex w-full flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">Need emergency help?</p>
                          <p className="text-xs text-muted-foreground">
                            SOS alerts support. Call 112 directly for immediate danger.
                          </p>
                        </div>
                        {sosSentFor[request.id] || request.sosIncidents?.some((incident) => incident.status !== 'RESOLVED') ? (
                          <Badge variant="destructive">SOS sent · support alerted</Badge>
                        ) : (
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={busy}
                            onClick={() => sendSos(request)}
                          >
                            {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldAlert className="size-4" />}
                            Send SOS
                          </Button>
                        )}
                        <a
                          href="tel:112"
                          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'border-destructive/40 text-destructive')}
                        >
                          Call 112
                        </a>
                      </div>
                    )}
                    {request.status === 'COMPLETED' && !request.customerConfirmedAt && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => confirmCompletion(request)}
                        disabled={busy}
                      >
                        Confirm job done
                      </Button>
                    )}
                    {request.status === 'COMPLETED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => rebook(request)}
                        disabled={busy}
                      >
                        Book again
                      </Button>
                    )}
                    {['PENDING', 'ACCEPTED'].includes(request.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCancel(request.id)}
                        disabled={busy}
                      >
                        Cancel
                      </Button>
                    )}
                    {request.status === 'COMPLETED' &&
                      (reviewStateFor(request.id)?.canReview === false ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled
                          title={reviewStateFor(request.id)?.reason || undefined}
                          className="ml-auto"
                        >
                          {reviewButtonLabel(reviewStateFor(request.id)?.reason)}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          className="ml-auto"
                          onClick={() => {
                            setReviewSuccess('');
                            setReviewError('');
                            setRating(0);
                            setReviewTitle('');
                            setComment('');
                            setReviewTarget(request);
                          }}
                        >
                          <Star className="size-4" />
                          Review
                        </Button>
                      ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Review dialog */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-card p-6 ring-1 ring-foreground/10">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Rate your worker</h2>
                <p className="text-sm text-muted-foreground">
                  {`${reviewTarget.worker?.firstName || ''} ${
                    reviewTarget.worker?.lastName || ''
                  }`.trim()}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close review dialog"
                onClick={resetReviewDialog}
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="mb-4 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`${value} star${value === 1 ? '' : 's'}`}
                  aria-pressed={value <= rating}
                  onClick={() => setRating(value)}
                  className="p-1"
                >
                  <Star
                    className={cn(
                      'size-8',
                      value <= rating
                        ? 'fill-chart-3 text-chart-3'
                        : 'text-muted-foreground',
                    )}
                  />
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3">
              <Field>
                <FieldLabel htmlFor="review-title">Title (optional)</FieldLabel>
                <Input
                  id="review-title"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  maxLength={100}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="review-comment">Comment (optional)</FieldLabel>
                <Textarea
                  id="review-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={1000}
                  placeholder="How was the service?"
                  className="min-h-[110px]"
                />
                <p className="text-xs text-muted-foreground">{comment.length}/1000</p>
              </Field>
            </div>

            {reviewError && (
              <Alert variant="destructive" className="mt-3">
                {reviewError}
              </Alert>
            )}

            <div className="mt-4 flex gap-2">
              <Button variant="outline" onClick={resetReviewDialog} disabled={isSubmittingReview}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={submitReview} disabled={isSubmittingReview}>
                {isSubmittingReview ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  'Submit review'
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      <MobileTabBar className="sm:hidden" />
    </main>
  );
}
