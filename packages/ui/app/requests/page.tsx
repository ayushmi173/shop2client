'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle,
  ClipboardList,
  Clock,
  CreditCard,
  FileText,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Repeat,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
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
  Select,
  Textarea,
  buttonVariants,
} from '@/components/design/ui';
import { MobileTabBar } from '@/components/layout/mobile-tab-bar';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LiveTrackingModal } from '@/components/tracking/live-tracking-modal';
import { DigitalEstimateModal } from '@/components/estimates/digital-estimate-modal';
import { PhotoGallery } from '@/components/ui/photo-gallery';
import { api } from '@/lib/api';
import { openRazorpayCheckout } from '@/lib/razorpay';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/lib/utils';

const pendingRequestsCount = (requests: ServiceRequest[]) =>
  requests.filter((r) => r.status === 'PENDING' && !r.worker).length;
const REQUEST_PAGE_SIZE = 20;

const quotesWaitingCount = (
  requests: ServiceRequest[],
  quotesByRequest: Record<string, any[]>,
) =>
  requests
    .filter((r) => r.status === 'PENDING' && !r.worker)
    .reduce((acc, r) => acc + (quotesByRequest[r.id] ?? []).length, 0);

interface RepeatPlan {
  id: string;
  title: string;
  intervalDays: number;
  autoBook: boolean;
  isActive: boolean;
  nextRunAt: string;
  lastRunAt?: string | null;
  runsCount: number;
  profession?: { id: string; name: string; slug: string };
}

interface ServiceRequest {
  id: string;
  requestNumber?: string;
  title?: string;
  status: string;
  responseTimedOut?: boolean;
  description: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
  serviceAddress?: string;
  createdAt: string;
  acceptedAt?: string | null;
  enRouteAt?: string | null;
  etaMinutes?: number | null;
  estimatedArrivalAt?: string | null;
  workerLatitude?: number | null;
  workerLongitude?: number | null;
  workerLocationUpdatedAt?: string | null;
  workerIdentity?: string | null;
  vehicleDetails?: string | null;
  arrivalNotifiedAt?: string | null;
  trackingSharedWith?: string[];
  estimatedPrice?: number;
  finalPrice?: number;
  completedAt?: string | null;
  labourCharges?: number;
  materialCharges?: number;
  visitingCharges?: number;
  additionalCharges?: number;
  warrantyMonths?: number;
  estimateApprovedByWorker?: boolean;
  estimateApprovedByCustomer?: boolean;
  sitePhotos?: string[];
  completionPhotos?: string[];
  priceConfirmedAt?: string | null;
  paymentStatus?: 'UNPAID' | 'PAID';
  paymentMethod?: 'ONLINE' | 'CASH' | 'LATER' | null;
  paidAt?: string | null;
  customerConfirmedAt?: string | null;
  verificationMode?: 'VERIFIED' | 'QUICK';
  checkInOtp?: string;
  checkOutOtp?: string;
  checkInOtpVerified?: boolean;
  checkOutOtpVerified?: boolean;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  serviceDurationMinutes?: number | null;
  profession?: { id: string; name: string; slug: string };
  sosIncidents?: Array<{ id: string; status: string; createdAt: string }>;
  worker?: {
    id: string;
    firstName: string;
    lastName?: string;
    phone?: string;
    professions?: Array<{ name: string; isPrimary: boolean }>;
  };
}

interface RequestPagination {
  page: number;
  totalPages: number;
  totalItems: number;
  hasNextPage: boolean;
}

type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'outline'
  | 'destructive'
  | 'success'
  | 'warning';

const statusConfig: Record<
  string,
  { label: string; variant: BadgeVariant; icon: typeof Clock }
> = {
  PENDING: { label: 'Pending', variant: 'warning', icon: Clock },
  ACCEPTED: { label: 'Accepted', variant: 'secondary', icon: CheckCircle },
  IN_PROGRESS: { label: 'In progress', variant: 'secondary', icon: Loader2 },
  COMPLETED: { label: 'Completed', variant: 'success', icon: CheckCircle },
  CANCELLED: { label: 'Cancelled', variant: 'outline', icon: XCircle },
  REJECTED: { label: 'Not confirmed', variant: 'destructive', icon: XCircle },
};

export default function RequestsPage() {
  const router = useRouter();
  const {
    user,
    appMode,
    isAuthenticated,
    isLoading: authLoading,
    hydrated,
  } = useAuthStore();
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [requestLoadError, setRequestLoadError] = useState('');
  const [requestPagination, setRequestPagination] =
    useState<RequestPagination | null>(null);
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
  const [rescheduleTarget, setRescheduleTarget] =
    useState<ServiceRequest | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newCustomTime, setNewCustomTime] = useState('');
  const [disputeTarget, setDisputeTarget] = useState<ServiceRequest | null>(
    null,
  );
  const [disputeReason, setDisputeReason] = useState('Work not completed');
  const [disputeDescription, setDisputeDescription] = useState('');
  const [dialogBusy, setDialogBusy] = useState(false);
  const [repeatTarget, setRepeatTarget] = useState<ServiceRequest | null>(null);
  const [repeatInterval, setRepeatInterval] = useState('90');
  const [repeatAutoBook, setRepeatAutoBook] = useState(false);
  const [repeatPlans, setRepeatPlans] = useState<RepeatPlan[]>([]);
  const [repeatError, setRepeatError] = useState('');
  const [repeatBusy, setRepeatBusy] = useState(false);
  const [quotesByRequest, setQuotesByRequest] = useState<Record<string, any[]>>(
    {},
  );
  const [openQuotesId, setOpenQuotesId] = useState<string | null>(null);
  const [quotesLoadingId, setQuotesLoadingId] = useState<string | null>(null);
  const [trackingRequestId, setTrackingRequestId] = useState<string | null>(
    null,
  );
  const [estimateTarget, setEstimateTarget] = useState<ServiceRequest | null>(
    null,
  );

  const toggleQuotes = async (requestId: string) => {
    if (openQuotesId === requestId) {
      setOpenQuotesId(null);
      return;
    }
    setOpenQuotesId(requestId);
    setQuotesLoadingId(requestId);
    try {
      const res = await api.get<any[]>(
        `/api/v1/service-requests/${requestId}/quotes`,
      );
      setQuotesByRequest((prev) => ({ ...prev, [requestId]: res.data ?? [] }));
    } catch {
      setQuotesByRequest((prev) => ({ ...prev, [requestId]: [] }));
    } finally {
      setQuotesLoadingId(null);
    }
  };

  const handleAcceptQuote = async (requestId: string, quoteId: string) => {
    setActionError('');
    setBusyActionId(requestId);
    try {
      await api.post(
        `/api/v1/service-requests/${requestId}/quotes/${quoteId}/accept`,
      );
      setOpenQuotesId(null);
      await fetchRequests();
    } catch (err: any) {
      setActionError(err?.error?.message || 'Could not accept this quote.');
    } finally {
      setBusyActionId(null);
    }
  };

  const loadEligibility = useCallback(async (requestList: ServiceRequest[]) => {
    const completed = requestList.filter(
      (request) => request.status === 'COMPLETED',
    );
    if (completed.length === 0) return;

    const results = await Promise.all(
      completed.map(async (request) => {
        try {
          const response = await api.get<{
            canReview: boolean;
            reason: string | null;
          }>(`/api/v1/reviews/eligibility/${request.id}`);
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
  }, []);

  const reviewStateFor = (requestId: string) => eligibility[requestId];

  const reviewButtonLabel = (reason: string | null | undefined) => {
    if (!reason) return 'Review unavailable';
    if (/already reviewed/i.test(reason)) return 'Reviewed';
    if (/within \d+ days/i.test(reason)) return 'Review window closed';
    return 'Review unavailable';
  };

  const patchRequest = (id: string, patch: Partial<ServiceRequest>) => {
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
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
      await api.post(
        `/api/v1/service-requests/${request.id}/confirm-completion`,
      );
      patchRequest(request.id, {
        customerConfirmedAt: new Date().toISOString(),
      });
      setReviewSuccess('Thanks for confirming the job was completed.');
    } catch (err: any) {
      setActionError(err.error?.message || 'Could not confirm completion');
    } finally {
      setBusyActionId(null);
    }
  };

  const payOnline = async (request: ServiceRequest) => {
    setActionError('');
    setBusyActionId(request.id);
    try {
      const durationMatch = request.description?.match(
        /Estimated duration:\s*(\d+)\s*hour/i,
      );
      const parsedHours = durationMatch ? Number(durationMatch[1]) : 2;
      const durationHours =
        Number.isFinite(parsedHours) && parsedHours >= 1 ? parsedHours : 2;
      const orderResponse = await api.post<{
        requestId: string;
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
        description: string;
      }>(`/api/v1/service-requests/${request.id}/payment/order`, {
        durationHours,
      });

      const order = orderResponse.data;
      if (!order?.orderId) {
        throw { error: { message: 'Could not start the payment.' } };
      }

      const payment = await openRazorpayCheckout({
        keyId: order.keyId,
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'MistriPe',
        description: order.description,
        prefill: {
          name: user
            ? `${user.firstName} ${user.lastName ?? ''}`.trim()
            : undefined,
          contact: user?.phone ?? undefined,
        },
      });

      if (!payment) {
        return;
      }

      await api.post(`/api/v1/service-requests/${request.id}/payment/verify`, {
        orderId: payment.razorpay_order_id,
        razorpayPaymentId: payment.razorpay_payment_id,
        razorpaySignature: payment.razorpay_signature,
      });

      patchRequest(request.id, {
        paymentStatus: 'PAID',
        paymentMethod: 'ONLINE',
        paidAt: new Date().toISOString(),
      });
      setReviewSuccess('Payment received. Your booking is now paid.');
    } catch (err: any) {
      setActionError(
        err?.error?.message ||
          err?.message ||
          'The online payment could not be completed.',
      );
    } finally {
      setBusyActionId(null);
    }
  };

  const sendSos = async (request: ServiceRequest) => {
    setActionError('');
    setBusyActionId(request.id);
    let location: { latitude?: number; longitude?: number; accuracy?: number } =
      {};
    if ('geolocation' in navigator) {
      try {
        location = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (position) =>
              resolve({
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
      setActionError(
        err?.error?.message ||
          'Could not send the SOS alert. Call 112 if you are in immediate danger.',
      );
    } finally {
      setBusyActionId(null);
    }
  };

  const formatDuration = (minutes?: number | null) => {
    if (minutes == null) return null;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return (
      [hours ? `${hours}h` : '', remainder ? `${remainder}m` : '']
        .filter(Boolean)
        .join(' ') || '0m'
    );
  };

  const rebook = async (request: ServiceRequest) => {
    setActionError('');
    setBusyActionId(request.id);
    try {
      const response = await api.post(
        `/api/v1/service-requests/${request.id}/rebook`,
      );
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

  const loadRepeatPlans = useCallback(async () => {
    try {
      const response = await api.get<RepeatPlan[]>('/api/v1/recurring');
      if (response.success && response.data) {
        setRepeatPlans(response.data);
      }
    } catch {
      // The page still works when the repeat list cannot load.
    }
  }, []);

  const saveRepeatPlan = async () => {
    if (!repeatTarget || repeatBusy) return;
    setRepeatBusy(true);
    setRepeatError('');
    try {
      const response = await api.post('/api/v1/recurring', {
        requestId: repeatTarget.id,
        intervalDays: Number(repeatInterval),
        autoBook: repeatAutoBook,
      });
      if (response.success) {
        setRepeatTarget(null);
        setReviewSuccess(
          repeatAutoBook
            ? 'Repeat job saved. We will book it for you on time.'
            : 'Repeat job saved. We will remind you on time.',
        );
        await loadRepeatPlans();
      }
    } catch (err: any) {
      setRepeatError(err?.error?.message || 'Could not save the repeat job');
    } finally {
      setRepeatBusy(false);
    }
  };

  const updateRepeatPlan = async (
    plan: RepeatPlan,
    patch: { autoBook?: boolean; isActive?: boolean; intervalDays?: number },
  ) => {
    setRepeatError('');
    try {
      await api.patch(`/api/v1/recurring/${plan.id}`, patch);
      await loadRepeatPlans();
    } catch (err: any) {
      setRepeatError(err?.error?.message || 'Could not change the repeat job');
    }
  };

  const deleteRepeatPlan = async (plan: RepeatPlan) => {
    setRepeatError('');
    try {
      await api.delete(`/api/v1/recurring/${plan.id}`);
      await loadRepeatPlans();
    } catch (err: any) {
      setRepeatError(err?.error?.message || 'Could not stop the repeat job');
    }
  };

  const openReschedule = (request: ServiceRequest) => {
    const timeWindows = [
      '09:00-12:00',
      '12:00-15:00',
      '15:00-18:00',
      '18:00-21:00',
    ];
    const preferred = request.preferredTimeSlot ?? '';
    setRescheduleTarget(request);
    setNewDate(
      request.preferredDate
        ? new Date(request.preferredDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
    );
    setNewTime(
      preferred ? (timeWindows.includes(preferred) ? preferred : 'custom') : '',
    );
    setNewCustomTime(timeWindows.includes(preferred) ? '' : preferred);
  };

  const submitReschedule = async () => {
    if (!rescheduleTarget) return;
    const preferredTimeSlot =
      newTime === 'custom' ? newCustomTime.trim() : newTime.trim();
    if (!newDate || !preferredTimeSlot) {
      setActionError(
        newTime === 'custom'
          ? 'Choose a new date and enter your preferred time.'
          : 'Choose a new date and time.',
      );
      return;
    }
    setDialogBusy(true);
    setActionError('');
    try {
      await api.post(
        `/api/v1/service-requests/${rescheduleTarget.id}/reschedule`,
        {
          preferredDate: newDate,
          preferredTimeSlot,
        },
      );
      patchRequest(rescheduleTarget.id, {
        preferredDate: newDate,
        preferredTimeSlot,
      });
      setReviewSuccess(
        'Booking rescheduled. The other person has been notified.',
      );
      setRescheduleTarget(null);
    } catch (err: any) {
      setActionError(
        err?.error?.message || 'Could not reschedule the booking.',
      );
    } finally {
      setDialogBusy(false);
    }
  };

  const openDispute = (request: ServiceRequest) => {
    setDisputeTarget(request);
    setDisputeReason('Work not completed');
    setDisputeDescription('');
  };

  const submitDispute = async () => {
    if (!disputeTarget) return;
    if (disputeDescription.trim().length < 10) {
      setActionError('Describe the problem in at least 10 characters.');
      return;
    }
    setDialogBusy(true);
    setActionError('');
    try {
      await api.post(`/api/v1/service-requests/${disputeTarget.id}/disputes`, {
        reason: disputeReason,
        description: disputeDescription.trim(),
      });
      setReviewSuccess(
        'Dispute submitted. Support will review it and contact both sides.',
      );
      setDisputeTarget(null);
    } catch (err: any) {
      setActionError(err?.error?.message || 'Could not submit the dispute.');
    } finally {
      setDialogBusy(false);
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
      setReviewError(
        'Please write at least 10 characters, or leave the comment empty',
      );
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
        [reviewedId]: {
          canReview: false,
          reason: 'You already reviewed this request',
        },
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
          [reviewTarget.id]: {
            canReview: false,
            reason: 'You already reviewed this request',
          },
        }));
      }
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const fetchRequests = useCallback(async (page = 1, append = false) => {
    setRequestLoadError('');
    if (append) setIsLoadingMore(true);
    try {
      const response = await api.get<ServiceRequest[]>(
        `/api/v1/service-requests/my-requests?page=${page}&limit=${REQUEST_PAGE_SIZE}`,
      );
      if (response.success && response.data) {
        const list = response.data || [];
        setRequests((current) =>
          append
            ? [
                ...current,
                ...list.filter(
                  (item) =>
                    !current.some((existing) => existing.id === item.id),
                ),
              ]
            : list,
        );
        setRequestPagination(
          response.meta ?? {
            page,
            totalPages: page,
            totalItems: list.length,
            hasNextPage: false,
          },
        );
        loadEligibility(list);
        // Load the quote counts up front so the banner shows the real number
        // before the customer taps "Compare quotes".
        const open = list.filter(
          (request) => request.status === 'PENDING' && !request.worker,
        );
        await Promise.all(
          open.map(async (request) => {
            try {
              const res = await api.get<any[]>(
                `/api/v1/service-requests/${request.id}/quotes`,
              );
              setQuotesByRequest((prev) => ({
                ...prev,
                [request.id]: res.data ?? [],
              }));
            } catch {
              // A failed count must not break the page.
            }
          }),
        );
      }
    } catch (error) {
      console.error('Failed to fetch requests:', error);
      if (append) {
        setRequestLoadError('Could not load older bookings. Please try again.');
      }
    } finally {
      if (append) {
        setIsLoadingMore(false);
      } else {
        setIsLoading(false);
      }
    }
  }, [loadEligibility]);

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.replace('/auth?return=/requests');
      return;
    }

    if (isAuthenticated && user?.role === 'WORKER' && appMode === 'WORKER') {
      router.replace('/worker/dashboard');
      return;
    }

    if (isAuthenticated && user?.role === 'ADMIN') {
      router.replace('/admin');
      return;
    }

    if (isAuthenticated) {
      fetchRequests();
      void loadRepeatPlans();
    }
  }, [
    user?.role,
    isAuthenticated,
    authLoading,
    hydrated,
    router,
    appMode,
    fetchRequests,
    loadRepeatPlans,
  ]);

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
    if (filter === 'active')
      return ['PENDING', 'ACCEPTED', 'IN_PROGRESS'].includes(r.status);
    if (filter === 'completed') return r.status === 'COMPLETED';
    return true;
  });

  if (authLoading || isLoading || !hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 animate-fade-in">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Loading your bookings…
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="relative mx-auto w-full max-w-5xl px-4 pb-24 pt-4 sm:px-8 sm:py-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-gradient-to-b from-primary/[0.07] via-primary/[0.02] to-transparent" />

      <header className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/[0.09] via-card to-card p-5 shadow-sm sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
              <CalendarDays className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Bookings
              </p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                My bookings
              </h1>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
                {requests.length} service request
                {requests.length !== 1 ? 's' : ''} · confirm prices, track
                progress, and leave a review.
              </p>
            </div>
          </div>
          <a
            href="/workers"
            className={cn(
              buttonVariants({ variant: 'default', size: 'lg' }),
              'h-11 w-full shrink-0 justify-center gap-2 rounded-xl shadow-sm sm:w-auto',
            )}
          >
            <Sparkles className="size-4" />
            Book a service
          </a>
        </div>
      </header>

      {reviewSuccess && (
        <Alert className="mt-5 rounded-xl border-success/30 bg-success/10 text-foreground">
          <span className="flex items-start gap-2">
            <CheckCircle className="mt-0.5 size-4 shrink-0 text-success" />
            {reviewSuccess}
          </span>
        </Alert>
      )}

      {actionError && (
        <Alert variant="destructive" className="mt-5 rounded-xl">
          {actionError}
        </Alert>
      )}
      {requestLoadError && (
        <Alert variant="destructive" className="mt-5 rounded-xl">
          {requestLoadError}
        </Alert>
      )}

      {/* Stat cards */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          {
            label: 'Total requests',
            value: requests.length,
            icon: ClipboardList,
            tone: 'bg-primary/10 text-primary',
          },
          {
            label: 'Active',
            value: filteredRequests.filter((r) =>
              ['PENDING', 'ACCEPTED', 'IN_PROGRESS'].includes(r.status),
            ).length,
            icon: Clock,
            tone: 'bg-amber-500/10 text-amber-600',
          },
          {
            label: 'Completed',
            value: filteredRequests.filter((r) => r.status === 'COMPLETED')
              .length,
            icon: CheckCircle,
            tone: 'bg-emerald-500/10 text-emerald-600',
          },
          {
            label: 'Est. value',
            value: `₹${requests.reduce(
              (sum, r) => sum + (r.estimatedPrice ?? 0),
              0,
            )}`,
            icon: MapPin,
            tone: 'bg-violet-500/10 text-violet-600',
          },
        ].map((stat) => {
          const StatIcon = stat.icon;
          return (
            <Card
              key={stat.label}
              className="rounded-2xl border-border/60 p-0 shadow-sm"
            >
              <CardContent className="flex items-center justify-between gap-3 p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {stat.label}
                  </p>
                  <p className="mt-2 font-display text-2xl font-semibold tracking-tight">
                    {stat.value}
                  </p>
                </div>
                <span
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-xl sm:size-11',
                    stat.tone,
                  )}
                >
                  <StatIcon className="size-5" />
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="mt-6 flex items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border/60 bg-muted/40 p-1">
          {['all', 'active', 'completed'].map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                'h-9 rounded-lg px-4 text-sm font-medium capitalize transition-colors',
                filter === f
                  ? 'bg-card text-foreground shadow-sm ring-1 ring-border/60'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {f === 'completed' ? 'History' : f}
            </button>
          ))}
        </div>
        <span className="hidden text-xs text-muted-foreground sm:block">
          {filteredRequests.length} shown
        </span>
      </div>

      {repeatPlans.length > 0 && (
        <Card className="mt-6 rounded-2xl border-border/60 p-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Repeat className="size-4 text-primary" />
                Repeat jobs
              </h3>
              <span className="text-xs text-muted-foreground">
                {repeatPlans.filter((plan) => plan.isActive).length} active
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {repeatPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/25 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{plan.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Every {plan.intervalDays} days ·{' '}
                      {plan.isActive
                        ? `next on ${new Date(
                            plan.nextRunAt,
                          ).toLocaleDateString()}`
                        : 'paused'}{' '}
                      ·{' '}
                      {plan.autoBook ? 'books automatically' : 'reminder only'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void updateRepeatPlan(plan, {
                          autoBook: !plan.autoBook,
                        })
                      }
                    >
                      {plan.autoBook ? 'Ask me first' : 'Book for me'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void updateRepeatPlan(plan, {
                          isActive: !plan.isActive,
                        })
                      }
                    >
                      {plan.isActive ? 'Pause' : 'Resume'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void deleteRepeatPlan(plan)}
                    >
                      Stop
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            {repeatError && (
              <p className="mt-3 text-xs text-destructive">{repeatError}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Hero banner for pending quotes */}
      {pendingRequestsCount(requests) > 0 && (
        <Card className="mt-6 overflow-hidden rounded-2xl border-primary/20 bg-gradient-to-br from-primary/[0.07] to-primary/[0.02] p-0">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                <Star className="size-5" />
              </span>
              <div>
                <h3 className="text-base font-semibold">
                  Compare quotes from nearby pros
                </h3>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Received {quotesWaitingCount(requests, quotesByRequest)} quote
                  {quotesWaitingCount(requests, quotesByRequest) !== 1
                    ? 's'
                    : ''}{' '}
                  on {pendingRequestsCount(requests)} pending{' '}
                  {pendingRequestsCount(requests) !== 1
                    ? 'requests'
                    : 'request'}
                  .
                </p>
              </div>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button
                size="lg"
                variant="outline"
                className="h-11 w-full rounded-xl sm:w-auto"
                onClick={() => {
                  const firstPending = requests.find(
                    (r) => r.status === 'PENDING' && !r.worker,
                  );
                  if (firstPending) {
                    setOpenQuotesId(firstPending.id);
                    toggleQuotes(firstPending.id);
                  }
                }}
              >
                Compare quotes now
              </Button>
              <Button
                size="lg"
                className="h-11 w-full rounded-xl sm:w-auto"
                onClick={() => router.push('/quotes')}
              >
                Open quote feed
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {filteredRequests.length === 0 ? (
        <Card className="mt-6 rounded-2xl border-border/60 shadow-sm">
          <CardContent className="flex flex-col items-center py-16 text-center">
            <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-primary/10">
              <ClipboardList className="size-8 text-primary" />
            </div>
            <h2 className="text-xl font-semibold">
              {requestPagination?.hasNextPage
                ? 'No matching bookings on this page'
                : filter === 'completed'
                ? 'No completed bookings yet'
                : 'No bookings yet'}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {requestPagination?.hasNextPage
                ? 'There may be matching bookings on an older page. Load older bookings to continue.'
                : 'Find a verified pro near you and send your first request.'}
            </p>
            {!requestPagination?.hasNextPage && (
              <Button
                className="mt-6 h-11 rounded-xl px-5"
                onClick={() => router.push('/workers')}
              >
                Find a professional
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {filteredRequests.map((request) => {
            const status =
              request.status === 'PENDING' && request.worker
                ? {
                    ...statusConfig.PENDING,
                    label: 'Awaiting confirmation',
                  }
                : statusConfig[request.status] || statusConfig.PENDING;
            const StatusIcon = status.icon;
            const workerName = `${request.worker?.firstName ?? ''} ${
              request.worker?.lastName || ''
            }`.trim();
            const profession = request.worker?.professions?.find(
              (p) => p.isPrimary,
            )?.name;
            const busy = busyActionId === request.id;

            return (
              <Card
                key={request.id}
                className="group rounded-2xl border-border/60 p-0 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lg"
              >
                <CardContent className="flex flex-col gap-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={status.variant}>
                      <StatusIcon className="size-3.5" />
                      {status.label}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {new Date(
                        request.status === 'COMPLETED' && request.completedAt
                          ? request.completedAt
                          : request.createdAt,
                      ).toLocaleDateString(undefined, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    {request.paymentStatus === 'PAID' ? (
                      <Badge variant="success">Paid online</Badge>
                    ) : request.paymentMethod === 'ONLINE' ? (
                      <Badge variant="warning">Payment pending</Badge>
                    ) : null}
                    {request.requestNumber && (
                      <span className="ml-auto hidden font-mono text-[11px] text-muted-foreground sm:block">
                        #{request.requestNumber}
                      </span>
                    )}
                  </div>
                  {request.status === 'PENDING' && request.worker && (
                    <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">
                      Waiting for this professional to accept. Your visit is not
                      confirmed until they do.
                    </p>
                  )}
                  {request.status === 'ACCEPTED' && (
                    <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-900 dark:text-emerald-200">
                      The professional accepted your request. Watch for their
                      travel updates here; acceptance alone does not confirm
                      arrival.
                    </p>
                  )}
                  {request.status === 'REJECTED' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                      <span>
                        {request.responseTimedOut
                          ? 'The professional did not respond in time. This visit was not confirmed; please choose another professional.'
                          : 'The professional declined this request. This visit was not confirmed; please choose another professional.'}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          router.push(
                            `/workers?profession=${encodeURIComponent(
                              request.profession?.slug ?? '',
                            )}`,
                          )
                        }
                      >
                        Find another professional
                      </Button>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 text-sm font-semibold text-primary ring-1 ring-primary/10">
                      {(workerName || 'W').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h2 className="truncate text-base font-semibold">
                          {workerName || 'Worker'}
                        </h2>
                        {profession && (
                          <span className="text-xs text-muted-foreground">
                            {profession}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                        {request.description}
                      </p>
                    </div>
                    {(request.status === 'COMPLETED'
                      ? request.finalPrice ?? request.estimatedPrice
                      : request.estimatedPrice) != null && (
                      <div className="shrink-0 rounded-xl bg-primary/[0.06] px-3 py-2 text-right ring-1 ring-primary/10">
                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          {request.status === 'COMPLETED' &&
                          request.finalPrice != null
                            ? 'Final bill'
                            : 'Estimate'}
                        </p>
                        <p className="mt-0.5 text-base font-semibold text-primary">
                          ₹
                          {request.status === 'COMPLETED'
                            ? request.finalPrice ?? request.estimatedPrice
                            : request.estimatedPrice}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="grid gap-2 rounded-xl border border-border/50 bg-muted/30 p-3.5 text-sm sm:grid-cols-2">
                    <span className="inline-flex items-start gap-2 text-muted-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-primary/70" />
                      <span className="min-w-0 break-words">
                        {request.serviceAddress || 'Address not provided'}
                      </span>
                    </span>
                    {request.preferredDate && (
                      <span className="inline-flex items-start gap-2 text-muted-foreground">
                        <CalendarDays className="mt-0.5 size-4 shrink-0 text-primary/70" />
                        <span className="min-w-0">
                          {new Date(request.preferredDate).toLocaleDateString(
                            undefined,
                            {
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                            },
                          )}
                          {request.preferredTimeSlot &&
                            ` · ${request.preferredTimeSlot}`}
                        </span>
                      </span>
                    )}
                  </div>

                  {request.sitePhotos && request.sitePhotos.length > 0 && (
                    <PhotoGallery
                      photos={request.sitePhotos}
                      label="Site photos"
                    />
                  )}
                  {request.completionPhotos &&
                    request.completionPhotos.length > 0 && (
                      <PhotoGallery
                        photos={request.completionPhotos}
                        label="Completion photos"
                      />
                    )}

                  {(request.status === 'ACCEPTED' ||
                    request.status === 'IN_PROGRESS' ||
                    request.status === 'COMPLETED') && (
                    <section className="rounded-xl border border-border/60 bg-muted/30 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 text-sm font-semibold">
                          <Clock className="size-4 text-primary" />
                          Service timeline
                        </h3>
                        <Badge
                          variant={
                            request.verificationMode === 'QUICK'
                              ? 'outline'
                              : 'secondary'
                          }
                        >
                          {request.verificationMode === 'QUICK'
                            ? 'Quick · not OTP-verified'
                            : 'OTP verification'}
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
                              : request.createdAt
                              ? new Date(request.createdAt).toLocaleString()
                              : '—'}
                          </span>
                        </li>
                        {request.status === 'ACCEPTED' &&
                        request.arrivalNotifiedAt ? (
                          <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-500/15 px-3 py-2 text-emerald-900 dark:text-emerald-200">
                            <span className="flex items-center gap-1.5 font-semibold">
                              <ShieldCheck className="size-4 text-emerald-600" />
                              Your professional has arrived!
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => setTrackingRequestId(request.id)}
                            >
                              <Navigation className="mr-1 size-3" />
                              Live map &amp; share
                            </Button>
                          </li>
                        ) : request.status === 'ACCEPTED' &&
                          request.enRouteAt ? (
                          <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-emerald-800 dark:text-emerald-200">
                            <div>
                              <span className="font-medium">
                                Pro is on the way · ETA ~
                                {request.etaMinutes ?? 15} mins
                              </span>
                              {request.vehicleDetails && (
                                <p className="text-xs opacity-80">
                                  Vehicle: {request.vehicleDetails}
                                </p>
                              )}
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => setTrackingRequestId(request.id)}
                            >
                              <Navigation className="mr-1 size-3" />
                              Track live &amp; share
                            </Button>
                          </li>
                        ) : request.status === 'ACCEPTED' ? (
                          <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/80 px-3 py-2">
                            <span className="text-xs text-muted-foreground">
                              Live tracking &amp; family sharing ready once pro
                              starts travelling
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => setTrackingRequestId(request.id)}
                            >
                              <Navigation className="mr-1 size-3" />
                              Tracking &amp; share
                            </Button>
                          </li>
                        ) : null}
                        {request.status !== 'ACCEPTED' &&
                          request.checkedInAt && (
                            <li className="flex items-start justify-between gap-3">
                              <span>
                                Worker checked in ·{' '}
                                {request.checkInOtpVerified
                                  ? 'OTP verified'
                                  : 'not OTP-verified'}
                              </span>
                              <span className="text-right text-muted-foreground">
                                {new Date(request.checkedInAt).toLocaleString()}
                              </span>
                            </li>
                          )}
                        {request.checkedOutAt && (
                          <li className="flex items-start justify-between gap-3">
                            <span>
                              Service checked out ·{' '}
                              {request.checkOutOtpVerified
                                ? 'OTP verified'
                                : 'not OTP-verified'}
                            </span>
                            <span className="text-right text-muted-foreground">
                              {new Date(request.checkedOutAt).toLocaleString()}
                            </span>
                          </li>
                        )}
                      </ol>
                      {request.serviceDurationMinutes != null && (
                        <p className="mt-3 border-t border-border pt-3 text-sm font-semibold">
                          Total service duration:{' '}
                          {formatDuration(request.serviceDurationMinutes)}
                        </p>
                      )}
                      {request.verificationMode !== 'QUICK' &&
                        request.status === 'ACCEPTED' &&
                        request.checkInOtp && (
                          <p className="mt-4 rounded-xl border border-primary/15 bg-background p-4 text-sm">
                            Share this check-in code with your worker:{' '}
                            <strong className="ml-1 font-mono text-lg tracking-[0.25em] text-primary">
                              {request.checkInOtp}
                            </strong>
                          </p>
                        )}
                      {request.status === 'IN_PROGRESS' &&
                        request.verificationMode !== 'QUICK' &&
                        request.checkOutOtp && (
                          <p className="mt-4 rounded-xl border border-primary/15 bg-background p-4 text-sm">
                            Share this check-out code when work is complete:{' '}
                            <strong className="ml-1 font-mono text-lg tracking-[0.25em] text-primary">
                              {request.checkOutOtp}
                            </strong>
                          </p>
                        )}
                      <p className="mt-3 text-xs text-muted-foreground">
                        OTPs verify service milestones only. They do not confirm
                        anyone’s physical safety.
                      </p>
                    </section>
                  )}

                  <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
                    {request.status === 'ACCEPTED' && (
                      <Button
                        size="sm"
                        variant={request.enRouteAt ? 'default' : 'outline'}
                        className="h-9 rounded-lg px-3"
                        onClick={() => setTrackingRequestId(request.id)}
                      >
                        <Navigation className="mr-1.5 size-4" />
                        {request.arrivalNotifiedAt
                          ? 'Arrived · Track'
                          : request.enRouteAt
                          ? 'Track live'
                          : 'Track & share'}
                      </Button>
                    )}
                    {request.status === 'ACCEPTED' && request.worker?.phone && (
                      <a
                        href={`tel:${request.worker.phone}`}
                        className={cn(
                          buttonVariants({ variant: 'outline', size: 'sm' }),
                          'h-9 rounded-lg px-3',
                        )}
                      >
                        <Phone className="size-4" />
                        Call
                      </a>
                    )}
                    {request.status === 'ACCEPTED' &&
                      request.estimatedPrice != null &&
                      !request.priceConfirmedAt && (
                        <Button
                          size="sm"
                          className="h-9 rounded-lg px-4"
                          onClick={() => confirmPrice(request)}
                          disabled={busy}
                        >
                          Confirm ₹{request.estimatedPrice}
                        </Button>
                      )}
                    {(request.status === 'ACCEPTED' ||
                      request.status === 'IN_PROGRESS' ||
                      request.status === 'COMPLETED') && (
                      <Button
                        size="sm"
                        variant={
                          request.estimateApprovedByWorker &&
                          !request.estimateApprovedByCustomer
                            ? 'default'
                            : 'outline'
                        }
                        className="h-9 rounded-lg px-3"
                        onClick={() => setEstimateTarget(request)}
                      >
                        <FileText className="mr-1.5 size-4" />
                        {request.status === 'COMPLETED'
                          ? 'Final bill & warranty'
                          : request.estimateApprovedByWorker &&
                            !request.estimateApprovedByCustomer
                          ? 'Review & approve estimate'
                          : 'Digital estimate'}
                      </Button>
                    )}
                    {request.status === 'IN_PROGRESS' && (
                      <div className="flex w-full flex-wrap items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/[0.04] p-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">
                            Need emergency help?
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            SOS alerts support. Call 112 directly for immediate
                            danger.
                          </p>
                        </div>
                        {sosSentFor[request.id] ||
                        request.sosIncidents?.some(
                          (incident) => incident.status !== 'RESOLVED',
                        ) ? (
                          <Badge variant="destructive">
                            SOS sent · support alerted
                          </Badge>
                        ) : (
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={busy}
                            onClick={() => sendSos(request)}
                          >
                            {busy ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <ShieldAlert className="size-4" />
                            )}
                            Send SOS
                          </Button>
                        )}
                        <a
                          href="tel:112"
                          className={cn(
                            buttonVariants({ variant: 'outline', size: 'sm' }),
                            'border-destructive/40 text-destructive',
                          )}
                        >
                          Call 112
                        </a>
                      </div>
                    )}
                    {request.status === 'COMPLETED' &&
                      !request.customerConfirmedAt &&
                      !request.checkedOutAt && (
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
                    {request.status === 'COMPLETED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRepeatError('');
                          setRepeatInterval('90');
                          setRepeatAutoBook(false);
                          setRepeatTarget(request);
                        }}
                        disabled={busy}
                      >
                        <Repeat className="size-4" />
                        Repeat
                      </Button>
                    )}
                    {['PENDING', 'ACCEPTED'].includes(request.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openReschedule(request)}
                        disabled={busy}
                      >
                        <CalendarDays className="size-4" />
                        Reschedule
                      </Button>
                    )}
                    {['ACCEPTED', 'IN_PROGRESS', 'COMPLETED'].includes(
                      request.status,
                    ) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openDispute(request)}
                        disabled={busy}
                      >
                        <AlertTriangle className="size-4" />
                        Report a problem
                      </Button>
                    )}
                    {request.paymentStatus !== 'PAID' &&
                      request.paymentMethod === 'ONLINE' &&
                      !['CANCELLED', 'REJECTED'].includes(request.status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => payOnline(request)}
                          disabled={busy}
                        >
                          {busy ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <CreditCard className="size-4" />
                          )}
                          Pay online
                        </Button>
                      )}
                    {request.status === 'PENDING' && !request.worker && (
                      <Button
                        size="lg"
                        variant="default"
                        className="w-full"
                        onClick={() => void toggleQuotes(request.id)}
                        disabled={busy}
                      >
                        {openQuotesId === request.id
                          ? 'Hide quotes'
                          : 'Compare quotes'}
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
                    {openQuotesId === request.id && (
                      <div className="mt-2 w-full basis-full rounded-xl border border-border/60 bg-muted/25 p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <h4 className="text-sm font-semibold">
                            Quotes from nearby pros
                          </h4>
                          <span className="text-xs text-muted-foreground">
                            {(quotesByRequest[request.id] ?? []).length}{' '}
                            received
                          </span>
                        </div>
                        {quotesLoadingId === request.id ? (
                          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                            <Loader2 className="size-4 animate-spin" /> Loading
                            quotes…
                          </div>
                        ) : (quotesByRequest[request.id] ?? []).length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No quotes yet. A quote shows here as soon as a pro
                            bids on this job.
                          </p>
                        ) : (
                          <div className="grid gap-3 sm:grid-cols-2">
                            {(quotesByRequest[request.id] ?? []).map(
                              (quote) => {
                                const proName =
                                  `${quote.worker?.firstName ?? ''} ${
                                    quote.worker?.lastName ?? ''
                                  }`.trim() || 'Local pro';
                                const profile = quote.worker?.workerProfile;
                                return (
                                  <div
                                    key={quote.id}
                                    className="flex flex-col justify-between gap-3 rounded-xl border border-border/60 bg-card p-4 shadow-sm"
                                  >
                                    <div>
                                      <div className="flex items-start justify-between gap-2">
                                        <div>
                                          <p className="font-semibold">
                                            {proName}
                                          </p>
                                          <p className="text-xs text-muted-foreground">
                                            {profile?.averageRating
                                              ? `★ ${profile.averageRating.toFixed(
                                                  1,
                                                )}`
                                              : 'New pro'}
                                            {profile?.completedJobs
                                              ? ` · ${profile.completedJobs} jobs`
                                              : ''}
                                          </p>
                                          <p className="mt-1 text-[11px] font-medium text-muted-foreground">
                                            {quote.bidType === 'HOURLY'
                                              ? 'Hourly rate'
                                              : quote.bidType === 'VISIT'
                                              ? 'Visit & inspect'
                                              : 'Fixed price'}
                                          </p>
                                        </div>
                                        <div className="rounded-lg bg-primary/[0.06] px-2.5 py-1.5 text-right ring-1 ring-primary/10">
                                          <p className="text-base font-bold text-primary">
                                            ₹{Math.round(quote.amount)}
                                          </p>
                                          <p className="text-[11px] text-muted-foreground">
                                            ~{quote.estimatedHours} hrs
                                          </p>
                                        </div>
                                      </div>
                                      {quote.note && (
                                        <p className="mt-2 text-xs text-muted-foreground">
                                          {quote.note}
                                        </p>
                                      )}
                                    </div>
                                    <Button
                                      size="sm"
                                      className="h-9 w-full rounded-lg"
                                      onClick={() =>
                                        void handleAcceptQuote(
                                          request.id,
                                          quote.id,
                                        )
                                      }
                                      disabled={busy}
                                    >
                                      Accept &amp; Book
                                    </Button>
                                  </div>
                                );
                              },
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    {request.status === 'COMPLETED' &&
                      (reviewStateFor(request.id)?.canReview === false ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled
                          title={
                            reviewStateFor(request.id)?.reason || undefined
                          }
                          className="ml-auto"
                        >
                          {reviewButtonLabel(
                            reviewStateFor(request.id)?.reason,
                          )}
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
      {requestPagination?.hasNextPage && (
        <div className="mt-5 flex flex-col items-center gap-2">
          <p className="text-xs text-muted-foreground">
            Showing {requests.length} of {requestPagination.totalItems} bookings
          </p>
          <Button
            variant="outline"
            disabled={isLoadingMore}
            onClick={() => void fetchRequests(requestPagination.page + 1, true)}
          >
            {isLoadingMore ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Loading…
              </>
            ) : (
              'Load older bookings'
            )}
          </Button>
        </div>
      )}

      {/* Repeat job dialog */}
      <Dialog
        open={Boolean(repeatTarget)}
        onOpenChange={(open) => {
          if (!open && !repeatBusy) setRepeatTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Repeat this job</DialogTitle>
            <DialogDescription>
              {repeatTarget?.title || 'This job'} — we can remind you, or book
              the same professional again.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="repeat-interval" className="text-sm font-medium">
                How often?
              </label>
              <select
                id="repeat-interval"
                value={repeatInterval}
                onChange={(event) => setRepeatInterval(event.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-card px-3 text-sm"
              >
                <option value="30">Every month</option>
                <option value="60">Every 2 months</option>
                <option value="90">Every 3 months</option>
                <option value="180">Every 6 months</option>
                <option value="365">Every year</option>
              </select>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium">What should we do?</span>
              <div className="grid gap-2">
                <button
                  type="button"
                  onClick={() => setRepeatAutoBook(false)}
                  className={cn(
                    'rounded-xl border p-3 text-left transition',
                    !repeatAutoBook
                      ? 'border-primary bg-primary/[0.06]'
                      : 'border-border/60',
                  )}
                >
                  <p className="text-sm font-medium">Remind me first</p>
                  <p className="text-xs text-muted-foreground">
                    You get a notification. You book in one tap.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setRepeatAutoBook(true)}
                  className={cn(
                    'rounded-xl border p-3 text-left transition',
                    repeatAutoBook
                      ? 'border-primary bg-primary/[0.06]'
                      : 'border-border/60',
                  )}
                >
                  <p className="text-sm font-medium">Book it for me</p>
                  <p className="text-xs text-muted-foreground">
                    A new request goes to the same professional.
                  </p>
                </button>
              </div>
            </div>
            {repeatError && (
              <p className="text-sm text-destructive">{repeatError}</p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRepeatTarget(null)}
              disabled={repeatBusy}
            >
              Cancel
            </Button>
            <Button onClick={() => void saveRepeatPlan()} disabled={repeatBusy}>
              {repeatBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Repeat className="size-4" />
              )}
              Save repeat job
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review dialog */}
      <Dialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open && !isSubmittingReview) resetReviewDialog();
        }}
      >
        <DialogContent
          className="max-w-md"
          closeDisabled={isSubmittingReview}
          onEscapeKeyDown={(event) => {
            if (isSubmittingReview) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (isSubmittingReview) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Rate your worker</DialogTitle>
            {reviewTarget && (
              <DialogDescription>
                {`${reviewTarget.worker?.firstName || ''} ${
                  reviewTarget.worker?.lastName || ''
                }`.trim()}
              </DialogDescription>
            )}
          </DialogHeader>

          <DialogBody className="space-y-4">
            <div className="flex justify-center gap-2 rounded-xl border border-border/60 bg-muted/30 py-4">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`${value} star${value === 1 ? '' : 's'}`}
                  aria-pressed={value <= rating}
                  onClick={() => setRating(value)}
                  className="rounded-lg p-1 transition-transform hover:scale-105"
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
                <FieldLabel htmlFor="review-comment">
                  Comment (optional)
                </FieldLabel>
                <Textarea
                  id="review-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={1000}
                  placeholder="How was the service?"
                  className="min-h-[110px]"
                />
                <p className="text-xs text-muted-foreground">
                  {comment.length}/1000
                </p>
              </Field>
            </div>

            {reviewError && <Alert variant="destructive">{reviewError}</Alert>}
          </DialogBody>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={resetReviewDialog}
              disabled={isSubmittingReview}
            >
              Cancel
            </Button>
            <Button onClick={submitReview} disabled={isSubmittingReview}>
              {isSubmittingReview ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                'Submit review'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reschedule dialog */}
      <Dialog
        open={Boolean(rescheduleTarget)}
        onOpenChange={(open) => {
          if (!open && !dialogBusy) setRescheduleTarget(null);
        }}
      >
        <DialogContent
          className="max-w-lg"
          closeDisabled={dialogBusy}
          onEscapeKeyDown={(event) => {
            if (dialogBusy) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (dialogBusy) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Reschedule booking</DialogTitle>
            {rescheduleTarget && (
              <DialogDescription>
                {`${rescheduleTarget.worker?.firstName ?? ''} ${
                  rescheduleTarget.worker?.lastName ?? ''
                }`.trim()}
              </DialogDescription>
            )}
          </DialogHeader>

          <DialogBody className="flex flex-col gap-3">
            <Field>
              <FieldLabel htmlFor="new-date">New date</FieldLabel>
              <Input
                id="new-date"
                type="date"
                value={newDate}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(event) => setNewDate(event.target.value)}
                className="h-11 rounded-xl"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="new-time">Preferred time</FieldLabel>
              <Select
                id="new-time"
                value={newTime}
                onChange={(event) => setNewTime(event.target.value)}
                className="h-11 rounded-xl"
                placeholder="Select a time window"
                options={[
                  { value: '09:00-12:00', label: 'Morning (9 AM - 12 PM)' },
                  { value: '12:00-15:00', label: 'Afternoon (12 PM - 3 PM)' },
                  { value: '15:00-18:00', label: 'Evening (3 PM - 6 PM)' },
                  { value: '18:00-21:00', label: 'Night (6 PM - 9 PM)' },
                  { value: 'custom', label: 'Custom time…' },
                ]}
              />
            </Field>
            {newTime === 'custom' && (
              <Field>
                <FieldLabel htmlFor="new-custom-time">
                  Your preferred time
                </FieldLabel>
                <Input
                  id="new-custom-time"
                  type="time"
                  value={newCustomTime}
                  onChange={(event) => setNewCustomTime(event.target.value)}
                  className="h-11 rounded-xl"
                />
                <p className="text-xs text-muted-foreground">
                  The professional will confirm this exact time with you.
                </p>
              </Field>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRescheduleTarget(null)}
              disabled={dialogBusy}
            >
              Cancel
            </Button>
            <Button onClick={submitReschedule} disabled={dialogBusy}>
              {dialogBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                'Confirm new time'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dispute dialog */}
      <Dialog
        open={Boolean(disputeTarget)}
        onOpenChange={(open) => {
          if (!open && !dialogBusy) setDisputeTarget(null);
        }}
      >
        <DialogContent
          className="max-w-md"
          closeDisabled={dialogBusy}
          onEscapeKeyDown={(event) => {
            if (dialogBusy) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (dialogBusy) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Report a problem</DialogTitle>
            <DialogDescription>
              Support will review this booking and contact both sides.
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-3">
            <Field>
              <FieldLabel htmlFor="dispute-reason">What went wrong?</FieldLabel>
              <Select
                id="dispute-reason"
                value={disputeReason}
                onChange={(event) => setDisputeReason(event.target.value)}
                className="h-11"
                options={[
                  { value: 'Work not completed', label: 'Work not completed' },
                  { value: 'Work quality issue', label: 'Work quality issue' },
                  {
                    value: 'Charged more than quoted',
                    label: 'Charged more than quoted',
                  },
                  { value: 'Safety concern', label: 'Safety concern' },
                  { value: 'Refund request', label: 'Refund request' },
                  { value: 'Other', label: 'Other' },
                ]}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="dispute-description">Details</FieldLabel>
              <Textarea
                id="dispute-description"
                value={disputeDescription}
                onChange={(event) => setDisputeDescription(event.target.value)}
                maxLength={2000}
                className="min-h-[120px]"
                placeholder="Explain what happened and what would resolve it."
              />
              <p className="text-xs text-muted-foreground">
                {disputeDescription.length}/2000
              </p>
            </Field>
          </DialogBody>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDisputeTarget(null)}
              disabled={dialogBusy}
            >
              Cancel
            </Button>
            <Button onClick={submitDispute} disabled={dialogBusy}>
              {dialogBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                'Submit dispute'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <LiveTrackingModal
        open={Boolean(trackingRequestId)}
        requestId={trackingRequestId}
        onOpenChange={(open) => {
          if (!open) setTrackingRequestId(null);
        }}
        onUpdated={fetchRequests}
      />

      <DigitalEstimateModal
        open={Boolean(estimateTarget)}
        request={estimateTarget}
        role="customer"
        onOpenChange={(open) => {
          if (!open) setEstimateTarget(null);
        }}
        onSuccess={fetchRequests}
      />

      <MobileTabBar className="sm:hidden" />
    </main>
  );
}
