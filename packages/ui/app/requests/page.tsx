'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardList, Clock, CheckCircle, XCircle, Loader2, Phone, MapPin, Star, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';

interface ServiceRequest {
  id: string;
  status: string;
  description: string;
  scheduledDate?: string;
  scheduledTime?: string;
  address: string;
  createdAt: string;
  estimatedPrice?: number;
  priceConfirmedAt?: string | null;
  customerConfirmedAt?: string | null;
  worker?: {
    id: string;
    firstName: string;
    lastName?: string;
    phone?: string;
    professions?: Array<{ name: string; isPrimary: boolean }>;
  };
}

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
  PENDING: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  ACCEPTED: { label: 'Accepted', color: 'bg-blue-100 text-blue-800', icon: CheckCircle },
  IN_PROGRESS: { label: 'In Progress', color: 'bg-purple-100 text-purple-800', icon: Loader2 },
  COMPLETED: { label: 'Completed', color: 'bg-green-100 text-green-800', icon: CheckCircle },
  CANCELLED: { label: 'Cancelled', color: 'bg-gray-100 text-gray-800', icon: XCircle },
  REJECTED: { label: 'Rejected', color: 'bg-red-100 text-red-800', icon: XCircle },
};

export default function RequestsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, hydrated } = useAuthStore();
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
      router.push('/auth?return=/requests');
      return;
    }

    if (isAuthenticated) {
      fetchRequests();
    }
  }, [isAuthenticated, authLoading, hydrated, router]);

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

  if (authLoading || isLoading) {
    return (
      <div className="container py-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="container py-8">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <ClipboardList className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">My Requests</h1>
            <p className="text-muted-foreground">
              {requests.length} service request{requests.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
      </div>

      {reviewSuccess && (
        <div className="mb-6 bg-green-50 border border-green-100 text-green-800 text-sm rounded-xl p-4 flex items-start gap-2">
          <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          {reviewSuccess}
        </div>
      )}

      {actionError && (
        <div className="mb-6 bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl p-4">
          {actionError}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2 mb-6">
        {['all', 'active', 'completed'].map((f) => (
          <Button
            key={f}
            variant={filter === f ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter(f)}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </Button>
        ))}
      </div>

      {filteredRequests.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <ClipboardList className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No requests yet</h3>
            <p className="text-muted-foreground mb-4">
              Find workers and request their services
            </p>
            <Button onClick={() => router.push('/workers')}>Find Workers</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((request) => {
            const status = statusConfig[request.status] || statusConfig.PENDING;
            const StatusIcon = status.icon;
            const workerName = `${request.worker?.firstName} ${request.worker?.lastName || ''}`.trim();
            const profession = request.worker?.professions?.find((p) => p.isPrimary)?.name;

            return (
              <Card key={request.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge className={status.color}>
                          <StatusIcon className="w-3 h-3 mr-1" />
                          {status.label}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {new Date(request.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <h3 className="font-semibold">{workerName}</h3>
                      {profession && (
                        <p className="text-sm text-muted-foreground">{profession}</p>
                      )}

                      <p className="text-sm mt-2">{request.description}</p>

                      <div className="flex items-center gap-1 mt-2 text-sm text-muted-foreground">
                        <MapPin className="w-3 h-3" />
                        {request.address}
                      </div>

                      {request.scheduledDate && (
                        <p className="text-sm text-muted-foreground mt-1">
                          Scheduled: {new Date(request.scheduledDate).toLocaleDateString()}
                          {request.scheduledTime && ` at ${request.scheduledTime}`}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 ml-4">
                      {request.status === 'ACCEPTED' && (
                        <Button size="sm" variant="outline" asChild>
                          <a href={`tel:${request.worker?.phone}`}>
                            <Phone className="w-4 h-4 mr-1" />
                            Call
                          </a>
                        </Button>
                      )}
                      {request.status === 'ACCEPTED' &&
                        request.estimatedPrice != null &&
                        !request.priceConfirmedAt && (
                          <Button
                            size="sm"
                            onClick={() => confirmPrice(request)}
                            disabled={busyActionId === request.id}
                          >
                            Confirm ₹{request.estimatedPrice}
                          </Button>
                        )}
                      {request.status === 'COMPLETED' && !request.customerConfirmedAt && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => confirmCompletion(request)}
                          disabled={busyActionId === request.id}
                        >
                          Confirm job done
                        </Button>
                      )}
                      {request.status === 'COMPLETED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => rebook(request)}
                          disabled={busyActionId === request.id}
                        >
                          Book again
                        </Button>
                      )}
                      {['PENDING', 'ACCEPTED'].includes(request.status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCancel(request.id)}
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
                          >
                            {reviewButtonLabel(reviewStateFor(request.id)?.reason)}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => {
                              setReviewSuccess('');
                              setReviewError('');
                              setRating(0);
                              setReviewTitle('');
                              setComment('');
                              setReviewTarget(request);
                            }}
                          >
                            Review
                          </Button>
                        ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Review dialog */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold">Rate your worker</h2>
                <p className="text-sm text-muted-foreground">
                  {`${reviewTarget.worker?.firstName || ''} ${reviewTarget.worker?.lastName || ''}`.trim()}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={resetReviewDialog}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center gap-2 mb-4">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`${value} star`}
                  onClick={() => setRating(value)}
                  className="p-1"
                >
                  <Star
                    className={
                      value <= rating
                        ? 'w-8 h-8 fill-yellow-400 text-yellow-400'
                        : 'w-8 h-8 text-muted-foreground'
                    }
                  />
                </button>
              ))}
            </div>

            <input
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              maxLength={100}
              placeholder="Title (optional)"
              className="w-full mb-3 p-3 border rounded-xl text-sm"
            />

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              placeholder="How was the service? (optional)"
              className="w-full p-3 border rounded-xl min-h-[110px] text-sm"
            />
            <p className="text-xs text-muted-foreground mt-1">{comment.length}/1000</p>

            {reviewError && (
              <div className="mt-3 bg-red-50 text-red-600 text-sm p-3 rounded-lg">
                {reviewError}
              </div>
            )}

            <div className="flex gap-2 mt-4">
              <Button variant="outline" onClick={resetReviewDialog} disabled={isSubmittingReview}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={submitReview} disabled={isSubmittingReview}>
                {isSubmittingReview ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Submit review'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
