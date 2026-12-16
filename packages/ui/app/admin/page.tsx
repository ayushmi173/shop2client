'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Shield,
  Clock,
  CheckCircle,
  X,
  Loader2,
  LayoutDashboard,
  Users,
  Star,
  FileText,
  Camera,
  MapPin,
  Phone,
  Mail,
  ExternalLink,
  ShieldAlert,
  Search,
  ChevronLeft,
  ChevronRight,
  Wallet,
  AlertTriangle,
  RefreshCw,
  MessageSquareWarning,
} from 'lucide-react';
import {
  Button,
  Input,
  Select,
  Card,
  CardContent,
  Badge,
} from '@/components/design/ui';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { withAccessToken } from '@/lib/media-url';
import { useAuthStore } from '@/stores/auth';

interface PendingWorker {
  id: string;
  userId: string;
  firstName: string;
  lastName?: string;
  phone: string;
  email?: string;
  profession: string;
  city?: string;
  state?: string;
  experience?: number;
  hourlyRate?: number;
  submittedAt: string;
  verificationStatus: string;
}

interface WorkerItem extends PendingWorker {
  isActive: boolean;
  isBlocked: boolean;
  verifiedAt?: Date;
}

interface SafetyIncident {
  id: string;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  createdAt: string;
  latitude?: number | null;
  longitude?: number | null;
  locationAddress?: string | null;
  message?: string | null;
  actions: Array<{
    action: string;
    timestamp: string;
    note: string;
    performedById?: string;
  }>;
  serviceRequest: {
    id: string;
    requestNumber: string;
    title: string;
    status: string;
    user?: { firstName: string; lastName?: string; phone?: string };
    worker?: { firstName: string; lastName?: string; phone?: string };
  };
  reportedBy: { firstName: string; lastName?: string; phone?: string };
}

interface WorkerDocumentDetail {
  id: string;
  documentType: string;
  documentUrl: string;
  aadhaarNumber?: string | null;
  isVerified: boolean;
  rejectionReason?: string | null;
  createdAt: string;
}

interface AdminReview {
  id: string;
  rating: number;
  title?: string | null;
  comment?: string | null;
  status: string;
  reportCount: number;
  authorName: string;
  workerName: string;
  requestTitle?: string;
  createdAt: string;
}

interface OperationsSummary {
  generatedAt: string;
  payments: {
    held: number;
    released: number;
    failed: number;
    captured: number;
  };
  openDisputes: number;
  openSafetyIncidents: number;
  failedNotifications24h: number;
  pendingVerifications: number;
}

interface AdminDispute {
  id: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'REJECTED';
  reason: string;
  description: string;
  resolution?: string | null;
  refundAmount?: string | number | null;
  createdAt: string;
  serviceRequest: {
    id: string;
    requestNumber: string;
    title: string;
    status: string;
  };
  raisedBy: {
    id: string;
    firstName: string;
    lastName?: string;
    phone?: string;
  };
  against: { id: string; firstName: string; lastName?: string; phone?: string };
}

interface AdminPayment {
  id: string;
  orderId: string;
  providerPaymentId?: string | null;
  amount: number;
  currency: string;
  status: string;
  method?: string | null;
  failureReason?: string | null;
  refundAmount?: number | null;
  createdAt: string;
  user?: { id: string; firstName: string; lastName?: string; phone?: string };
  serviceRequest?: {
    id: string;
    requestNumber: string;
    title: string;
    status: string;
  };
}

interface AdminPageMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

function AdminPager({
  meta,
  onPageChange,
}: {
  meta: AdminPageMeta | null;
  onPageChange: (page: number) => void;
}) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
      <p className="text-xs text-muted-foreground">
        Page {meta.page} of {meta.totalPages} · {meta.totalItems} results
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-label="Previous page"
          disabled={!meta.hasPrevPage}
          onClick={() => onPageChange(meta.page - 1)}
        >
          <ChevronLeft className="size-4" />
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label="Next page"
          disabled={!meta.hasNextPage}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function formatWaitingSince(value: string) {
  const elapsedMs = Math.max(0, Date.now() - new Date(value).getTime());
  const hours = Math.floor(elapsedMs / 3_600_000);
  if (hours < 1) return 'Waiting less than 1 hour';
  if (hours < 24) return `Waiting ${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.floor(hours / 24);
  return `Waiting ${days} day${days === 1 ? '' : 's'}`;
}

interface WorkerDetail {
  id: string;
  userId: string;
  bio?: string | null;
  experience?: number | null;
  serviceRadius: number;
  hourlyRate?: number | null;
  minimumCharge?: number | null;
  isAvailable: boolean;
  emergencyAvailable: boolean;
  verificationStatus: string;
  completedJobs: number;
  averageRating: number;
  totalReviews: number;
  trustScore: number;
  createdAt: string;
  user: {
    firstName: string;
    lastName?: string | null;
    phone: string;
    email?: string | null;
    avatarUrl?: string | null;
    isBlocked: boolean;
    location?: {
      city?: string | null;
      state?: string | null;
      address?: string | null;
    } | null;
  };
  professions: Array<{ id: string; name: string; isPrimary: boolean }>;
  documents: WorkerDocumentDetail[];
  availabilitySlots: Array<{
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    isActive: boolean;
  }>;
  verificationLogs: Array<{
    action: string;
    newStatus: string;
    notes?: string | null;
    createdAt: string;
  }>;
}

const documentLabels: Record<string, string> = {
  SELFIE: 'Live Photo',
  AADHAAR_FRONT: 'Aadhaar Front',
  AADHAAR_BACK: 'Aadhaar Back',
  PAN_CARD: 'PAN Card',
};

const dayLabels: Record<string, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

export default function AdminPage() {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    hydrated,
  } = useAuthStore();
  const [activeTab, setActiveTab] = useState<
    'overview' | 'pending' | 'all' | 'reviews' | 'safety' | 'operations'
  >('overview');
  const [pendingWorkers, setPendingWorkers] = useState<PendingWorker[]>([]);
  const [pendingMeta, setPendingMeta] = useState<AdminPageMeta | null>(null);
  const [pendingPage, setPendingPage] = useState(1);
  const [pendingSearch, setPendingSearch] = useState('');
  const [allWorkers, setAllWorkers] = useState<WorkerItem[]>([]);
  const [allWorkersMeta, setAllWorkersMeta] = useState<AdminPageMeta | null>(
    null,
  );
  const [allWorkersPage, setAllWorkersPage] = useState(1);
  const [allWorkersSearch, setAllWorkersSearch] = useState('');
  const [allWorkersStatus, setAllWorkersStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [totalWorkerCount, setTotalWorkerCount] = useState(0);
  const [reviewQueueCount, setReviewQueueCount] = useState(0);
  const [rejectNote, setRejectNote] = useState('');
  const [rejectWorkerId, setRejectWorkerId] = useState<string | null>(null);
  const [detail, setDetail] = useState<WorkerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Review moderation
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [reviewStatusFilter, setReviewStatusFilter] = useState<string>('ALL');
  const [reviewsMeta, setReviewsMeta] = useState<AdminPageMeta | null>(null);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsSearch, setReviewsSearch] = useState('');
  const [removeReviewId, setRemoveReviewId] = useState<string | null>(null);
  const [removeReviewNote, setRemoveReviewNote] = useState('');
  const [safetyIncidents, setSafetyIncidents] = useState<SafetyIncident[]>([]);
  const [safetyMeta, setSafetyMeta] = useState<AdminPageMeta | null>(null);
  const [safetyPage, setSafetyPage] = useState(1);
  const [safetySearch, setSafetySearch] = useState('');
  const [safetyStatusFilter, setSafetyStatusFilter] = useState('OPEN');
  const [openSafetyCount, setOpenSafetyCount] = useState(0);
  const [acknowledgedSafetyCount, setAcknowledgedSafetyCount] = useState(0);
  const [queueLoading, setQueueLoading] = useState(false);

  // Operations: payments, disputes and notification health
  const [operationsSummary, setOperationsSummary] =
    useState<OperationsSummary | null>(null);
  const [disputes, setDisputes] = useState<AdminDispute[]>([]);
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [operationsLoading, setOperationsLoading] = useState(false);
  const [disputeBusyId, setDisputeBusyId] = useState<string | null>(null);

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) {
      router.replace('/auth?return=/admin');
      return;
    }
    if (!isAdmin) {
      router.replace(user?.role === 'WORKER' ? '/worker/dashboard' : '/');
      return;
    }
    loadStats();
    loadReviewQueueCount();
    loadSafetySummary();
  }, [isAuthenticated, isAdmin, hydrated, router, user?.role]);

  const loadStats = async () => {
    try {
      const response = await api.get<any>(
        '/api/v1/admin/workers?limit=1&status=PENDING',
      );
      setPendingCount(response?.meta?.totalItems || 0);
    } catch {}
    try {
      const response = await api.get<any>(
        '/api/v1/admin/workers?limit=1&status=VERIFIED',
      );
      setVerifiedCount(response?.meta?.totalItems || 0);
    } catch {}
    try {
      const response = await api.get<any>(
        '/api/v1/admin/workers?limit=1&status=REJECTED',
      );
      setRejectedCount(response?.meta?.totalItems || 0);
    } catch {}
    try {
      const response = await api.get<any>('/api/v1/admin/workers?limit=1');
      setTotalWorkerCount(response?.meta?.totalItems || 0);
    } catch {}
  };

  const loadReviewQueueCount = async () => {
    try {
      const [pendingResponse, flaggedResponse] = await Promise.all([
        api.get<any>('/api/v1/admin/reviews?status=PENDING&limit=1'),
        api.get<any>('/api/v1/admin/reviews?status=FLAGGED&limit=1'),
      ]);
      setReviewQueueCount(
        (pendingResponse?.meta?.totalItems ??
          pendingResponse?.data?.length ??
          0) +
          (flaggedResponse?.meta?.totalItems ??
            flaggedResponse?.data?.length ??
            0),
      );
    } catch {}
  };

  const loadPendingWorkers = useCallback(
    async (page: number, search: string) => {
      setQueueLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '20' });
        if (search.trim()) params.set('search', search.trim());
        const response = await api.get<PendingWorker[]>(
          `/api/v1/admin/workers/pending?${params}`,
        );
        setPendingWorkers(response.data || []);
        setPendingMeta(response.meta ?? null);
      } catch (err: any) {
        setError(err.error?.message || 'Failed to load pending workers');
      } finally {
        setQueueLoading(false);
      }
    },
    [],
  );

  const loadAllWorkers = useCallback(
    async (page: number, status: string, search: string) => {
      setQueueLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '20' });
        if (status) params.set('status', status);
        if (search.trim()) params.set('search', search.trim());
        const response = await api.get<WorkerItem[]>(
          `/api/v1/admin/workers?${params}`,
        );
        setAllWorkers(response.data || []);
        setAllWorkersMeta(response.meta ?? null);
      } catch (err: any) {
        setError(err.error?.message || 'Failed to load workers');
      } finally {
        setQueueLoading(false);
      }
    },
    [],
  );

  const loadReviews = useCallback(
    async (status: string, page: number, search: string) => {
      setQueueLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '20' });
        if (status !== 'ALL') params.set('status', status);
        if (search.trim()) params.set('search', search.trim());
        const response = await api.get<AdminReview[]>(
          `/api/v1/admin/reviews?${params}`,
        );
        setReviews(response.data || []);
        setReviewsMeta(response.meta ?? null);
      } catch (err: any) {
        setError(err.error?.message || 'Failed to load reviews');
      } finally {
        setQueueLoading(false);
      }
    },
    [],
  );

  const loadSafetyIncidents = useCallback(
    async (page: number, status: string, search: string) => {
      setQueueLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '20' });
        if (status !== 'ALL') params.set('status', status);
        if (search.trim()) params.set('search', search.trim());
        const response = await api.get<SafetyIncident[]>(
          `/api/v1/service-requests/admin/safety-incidents?${params}`,
        );
        setSafetyIncidents(response.data || []);
        setSafetyMeta(response.meta ?? null);
      } catch (err: any) {
        setError(err.error?.message || 'Failed to load safety incidents');
      } finally {
        setQueueLoading(false);
      }
    },
    [],
  );

  const loadSafetySummary = async () => {
    try {
      const [open, acknowledged] = await Promise.all([
        api.get<SafetyIncident[]>(
          '/api/v1/service-requests/admin/safety-incidents?page=1&limit=1&status=OPEN',
        ),
        api.get<SafetyIncident[]>(
          '/api/v1/service-requests/admin/safety-incidents?page=1&limit=1&status=ACKNOWLEDGED',
        ),
      ]);
      setOpenSafetyCount(open.meta?.totalItems ?? 0);
      setAcknowledgedSafetyCount(acknowledged.meta?.totalItems ?? 0);
    } catch {}
  };

  const loadOperations = useCallback(async () => {
    setOperationsLoading(true);
    try {
      const [summary, disputeResponse, paymentResponse] = await Promise.all([
        api.get<OperationsSummary>('/api/v1/admin/operations/summary'),
        api.get<AdminDispute[]>('/api/v1/service-requests/admin/disputes'),
        api.get<AdminPayment[]>('/api/v1/admin/operations/payments?limit=50'),
      ]);
      setOperationsSummary(summary.data ?? null);
      setDisputes(disputeResponse.data ?? []);
      setPayments(paymentResponse.data ?? []);
    } catch (err: any) {
      setError(err.error?.message || 'Could not load the operations dashboard');
    } finally {
      setOperationsLoading(false);
    }
  }, []);

  const resolveDispute = async (
    dispute: AdminDispute,
    action: 'UNDER_REVIEW' | 'RESOLVE' | 'REJECT',
  ) => {
    const resolution = window.prompt(
      action === 'UNDER_REVIEW'
        ? 'Add an internal note for this review:'
        : action === 'RESOLVE'
        ? 'Describe the resolution for both parties:'
        : 'Why is this dispute being rejected?',
    );
    if (!resolution?.trim()) return;

    let refundAmount: number | undefined;
    if (action === 'RESOLVE') {
      const input = window.prompt(
        'Refund amount in ₹ (leave blank for no refund):',
        '',
      );
      if (input === null) return;
      if (input.trim()) {
        const parsed = Number(input);
        if (!Number.isFinite(parsed) || parsed < 0) {
          setError('Enter a valid refund amount.');
          return;
        }
        refundAmount = parsed;
      }
    }

    setDisputeBusyId(dispute.id);
    setError('');
    setSuccessMessage('');
    try {
      await api.post(
        `/api/v1/service-requests/admin/disputes/${dispute.id}/resolve`,
        {
          action,
          resolution: resolution.trim(),
          refundAmount,
        },
      );
      setSuccessMessage(
        action === 'UNDER_REVIEW'
          ? 'Dispute marked as under review.'
          : action === 'RESOLVE'
          ? 'Dispute resolved and participants notified.'
          : 'Dispute rejected and participants notified.',
      );
      await loadOperations();
    } catch (err: any) {
      setError(err.error?.message || 'Could not update the dispute');
    } finally {
      setDisputeBusyId(null);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    const timer = window.setTimeout(() => {
      if (activeTab === 'pending') {
        void loadPendingWorkers(pendingPage, pendingSearch);
      } else if (activeTab === 'all') {
        void loadAllWorkers(allWorkersPage, allWorkersStatus, allWorkersSearch);
      } else if (activeTab === 'reviews') {
        void loadReviews(reviewStatusFilter, reviewsPage, reviewsSearch);
      } else if (activeTab === 'safety') {
        void loadSafetyIncidents(safetyPage, safetyStatusFilter, safetySearch);
      } else if (activeTab === 'operations') {
        void loadOperations();
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    isAdmin,
    activeTab,
    pendingPage,
    pendingSearch,
    allWorkersPage,
    allWorkersStatus,
    allWorkersSearch,
    reviewStatusFilter,
    reviewsPage,
    reviewsSearch,
    safetyPage,
    safetyStatusFilter,
    safetySearch,
    loadPendingWorkers,
    loadAllWorkers,
    loadReviews,
    loadSafetyIncidents,
    loadOperations,
  ]);

  const updateSafetyIncident = async (
    incidentId: string,
    action: 'ACKNOWLEDGE' | 'RESOLVE',
  ) => {
    if (
      action === 'RESOLVE' &&
      !window.confirm(
        'Resolve this safety incident? Add a resolution note next.',
      )
    ) {
      return;
    }
    const note = window.prompt(
      action === 'ACKNOWLEDGE'
        ? 'Add a note about your response and follow-up:'
        : 'Add a resolution note for the incident record:',
    );
    if (!note?.trim()) return;
    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      await api.post(
        `/api/v1/service-requests/admin/safety-incidents/${incidentId}/action`,
        {
          action,
          note: note.trim(),
        },
      );
      await Promise.all([
        loadSafetyIncidents(safetyPage, safetyStatusFilter, safetySearch),
        loadSafetySummary(),
      ]);
      setSuccessMessage(
        action === 'ACKNOWLEDGE'
          ? 'Incident acknowledged and moved to the acknowledged queue.'
          : 'Incident resolved and recorded.',
      );
    } catch (err: any) {
      setError(err.error?.message || 'Could not update the safety incident');
    } finally {
      setLoading(false);
    }
  };

  const moderateReview = async (
    reviewId: string,
    action: 'approve' | 'remove' | 'restore',
    note?: string,
  ) => {
    setLoading(true);
    try {
      await api.post(`/api/v1/admin/reviews/${reviewId}/moderate`, {
        action,
        note,
      });
      setRemoveReviewId(null);
      setRemoveReviewNote('');
      await loadReviews(reviewStatusFilter, reviewsPage, reviewsSearch);
      await loadReviewQueueCount();
    } catch (err: any) {
      setError(err.error?.message || 'Failed to moderate review');
    } finally {
      setLoading(false);
    }
  };

  const openReview = async (workerId: string) => {
    setDetailLoading(true);
    setError('');
    try {
      const response = await api.get<WorkerDetail>(
        `/api/v1/admin/workers/${workerId}`,
      );
      if (response.success && response.data) {
        setDetail(response.data);
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to load worker profile');
    } finally {
      setDetailLoading(false);
    }
  };

  const verifyWorker = async (
    workerId: string,
    action: 'approve' | 'reject',
    note?: string,
  ) => {
    setLoading(true);
    try {
      await api.post(`/api/v1/admin/workers/${workerId}/verify`, {
        workerId,
        action,
        note,
      });
      setPendingWorkers((prev) => prev.filter((w) => w.id !== workerId));
      setAllWorkers((prev) =>
        prev.map((w) =>
          w.id === workerId
            ? {
                ...w,
                verificationStatus:
                  action === 'approve' ? 'VERIFIED' : 'REJECTED',
              }
            : w,
        ),
      );
      setRejectWorkerId(null);
      setRejectNote('');
      setDetail((prev) =>
        prev && prev.id === workerId
          ? {
              ...prev,
              verificationStatus:
                action === 'approve' ? 'VERIFIED' : 'REJECTED',
            }
          : prev,
      );
      loadStats();
    } catch (err: any) {
      setError(err.error?.message || `Failed to ${action} worker`);
    } finally {
      setLoading(false);
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Badge variant="warning">Pending</Badge>;
      case 'OPEN':
        return <Badge variant="warning">Open</Badge>;
      case 'UNDER_REVIEW':
        return <Badge variant="warning">Under review</Badge>;
      case 'RESOLVED':
        return <Badge variant="success">Resolved</Badge>;
      case 'CREATED':
        return <Badge variant="secondary">Awaiting payment</Badge>;
      case 'PAID':
        return <Badge variant="success">Paid</Badge>;
      case 'RELEASED':
        return <Badge variant="success">Released</Badge>;
      case 'REFUNDED':
        return <Badge variant="secondary">Refunded</Badge>;
      case 'FAILED':
        return <Badge variant="destructive">Failed</Badge>;
      case 'VERIFIED':
        return <Badge variant="success">Verified</Badge>;
      case 'APPROVED':
        return <Badge variant="success">Approved</Badge>;
      case 'FLAGGED':
        return <Badge variant="warning">Flagged</Badge>;
      case 'REMOVED':
        return <Badge variant="destructive">Removed</Badge>;
      case 'REJECTED':
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (!hydrated || (authLoading && !user)) {
    return (
      <div className="container py-8 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="text-center py-12">
            <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-bold">Admin Access Required</h2>
            <p className="text-muted-foreground mt-2">
              You must be an administrator to access this page.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-10">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">
            MistriPe operations
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Admin dashboard
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Review marketplace activity and take action where it matters.
          </p>
        </div>
        <Button
          onClick={() => router.push('/workers')}
          variant="outline"
          className="w-fit"
        >
          <LayoutDashboard className="mr-2 size-4" />
          View marketplace
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 mb-6">
          {error}
        </div>
      )}
      {successMessage && (
        <div
          className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          role="status"
        >
          {successMessage}
        </div>
      )}

      {/* Operational overview */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-4 lg:grid-cols-5">
        {[
          {
            label: 'Needs approval',
            value: pendingCount,
            icon: Clock,
            tab: 'pending' as const,
            highlight: true,
          },
          {
            label: 'Verified workers',
            value: verifiedCount,
            icon: CheckCircle,
            tab: 'all' as const,
          },
          {
            label: 'Total workers',
            value: totalWorkerCount,
            icon: Users,
            tab: 'all' as const,
          },
          {
            label: 'Review queue',
            value: reviewQueueCount,
            icon: Star,
            tab: 'reviews' as const,
          },
          {
            label: 'Unresolved safety',
            value: openSafetyCount + acknowledgedSafetyCount,
            icon: ShieldAlert,
            tab: 'safety' as const,
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => setActiveTab(item.tab)}
            className="rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Card className="h-full transition-colors hover:border-primary/40 hover:bg-muted/30">
              <CardContent className="flex min-h-24 flex-col gap-1 p-4 sm:p-5">
                <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                  {item.label}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-2xl font-semibold tracking-tight sm:text-3xl ${
                      item.highlight ? 'text-primary' : ''
                    }`}
                  >
                    {item.value}
                  </p>
                  <item.icon
                    className={`size-5 shrink-0 ${
                      item.highlight ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  />
                </div>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <section className="mb-8 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <Card>
            <CardContent className="p-5 sm:p-6">
              <h2 className="text-base font-semibold">Priority queue</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Work through requests that may need an administrator’s
                attention.
              </p>
              <div className="mt-5 divide-y divide-border">
                {[
                  {
                    label: 'Worker applications',
                    detail:
                      'Review identity documents and approve qualified professionals.',
                    count: pendingCount,
                    tab: 'pending' as const,
                    icon: Clock,
                  },
                  {
                    label: 'Reviews to moderate',
                    detail: 'Check pending or flagged customer reviews.',
                    count: reviewQueueCount,
                    tab: 'reviews' as const,
                    icon: Star,
                  },
                  {
                    label: 'Safety incidents',
                    detail: 'Follow up on incidents until they are resolved.',
                    count: openSafetyCount + acknowledgedSafetyCount,
                    tab: 'safety' as const,
                    icon: ShieldAlert,
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setActiveTab(item.tab)}
                    className="flex w-full items-center gap-3 py-4 text-left first:pt-0 last:pb-0"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <item.icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {item.detail}
                      </span>
                    </span>
                    <Badge variant={item.count > 0 ? 'default' : 'secondary'}>
                      {item.count}
                    </Badge>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 sm:p-6">
              <h2 className="text-base font-semibold">Marketplace health</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Current worker verification totals.
              </p>
              <div className="mt-5 space-y-4">
                {[
                  {
                    label: 'Verified',
                    value: verifiedCount,
                    color: 'bg-emerald-500',
                  },
                  {
                    label: 'Pending',
                    value: pendingCount,
                    color: 'bg-amber-500',
                  },
                  {
                    label: 'Rejected',
                    value: rejectedCount,
                    color: 'bg-rose-500',
                  },
                ].map((item) => {
                  const percentage =
                    totalWorkerCount > 0
                      ? Math.min(100, (item.value / totalWorkerCount) * 100)
                      : 0;
                  return (
                    <div key={item.label}>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          {item.label}
                        </span>
                        <span className="font-medium">{item.value}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full ${item.color}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                {totalWorkerCount} total professional
                {totalWorkerCount === 1 ? '' : 's'} in the marketplace.
              </p>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Admin work areas */}
      <div className="mb-6 flex gap-2 overflow-x-auto border-b border-border pb-2 sm:gap-4 sm:overflow-visible sm:pb-0">
        <Button
          onClick={() => setActiveTab('overview')}
          variant={activeTab === 'overview' ? 'default' : 'outline'}
          className="shrink-0 px-3 sm:px-5"
        >
          <LayoutDashboard className="mr-2 size-4" />
          Overview
        </Button>
        <Button
          onClick={() => setActiveTab('pending')}
          variant={activeTab === 'pending' ? 'default' : 'outline'}
          className="shrink-0 px-3 sm:px-5"
        >
          <Clock className="w-4 h-4 mr-2" />
          Approvals ({pendingCount})
        </Button>
        <Button
          onClick={() => setActiveTab('all')}
          variant={activeTab === 'all' ? 'default' : 'outline'}
          className="shrink-0 px-3 sm:px-5"
        >
          <Users className="w-4 h-4 mr-2" />
          All Workers ({totalWorkerCount})
        </Button>
        <Button
          onClick={() => setActiveTab('reviews')}
          variant={activeTab === 'reviews' ? 'default' : 'outline'}
          className="shrink-0 px-3 sm:px-5"
        >
          <Star className="w-4 h-4 mr-2" />
          Reviews ({reviewQueueCount} to review)
        </Button>
        <Button
          onClick={() => setActiveTab('safety')}
          variant={activeTab === 'safety' ? 'destructive' : 'outline'}
          className="shrink-0 px-3 sm:px-5"
        >
          <ShieldAlert className="mr-2 size-4" />
          Safety incidents ({openSafetyCount + acknowledgedSafetyCount})
        </Button>
        <Button
          onClick={() => setActiveTab('operations')}
          variant={activeTab === 'operations' ? 'default' : 'outline'}
          className="shrink-0 px-3 sm:px-5"
        >
          <Wallet className="mr-2 size-4" />
          Operations
        </Button>
      </div>

      {activeTab === 'operations' && (
        <section className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Payments & disputes</h2>
              <p className="text-sm text-muted-foreground">
                Reconcile online payments, settle disputes and check
                notification delivery.
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => void loadOperations()}
              disabled={operationsLoading}
            >
              {operationsLoading ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 size-4" />
              )}
              Refresh
            </Button>
          </div>

          {operationsSummary && (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {[
                {
                  label: 'Held in escrow',
                  value: operationsSummary.payments.held,
                  icon: Wallet,
                },
                {
                  label: 'Failed payments',
                  value: operationsSummary.payments.failed,
                  icon: AlertTriangle,
                  highlight: operationsSummary.payments.failed > 0,
                },
                {
                  label: 'Open disputes',
                  value: operationsSummary.openDisputes,
                  icon: MessageSquareWarning,
                  highlight: operationsSummary.openDisputes > 0,
                },
                {
                  label: 'Failed messages (24h)',
                  value: operationsSummary.failedNotifications24h,
                  icon: RefreshCw,
                  highlight: operationsSummary.failedNotifications24h > 0,
                },
              ].map((item) => (
                <Card key={item.label}>
                  <CardContent className="flex min-h-24 flex-col gap-1 p-4 sm:p-5">
                    <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                      {item.label}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-2xl font-semibold tracking-tight sm:text-3xl ${
                          item.highlight ? 'text-destructive' : ''
                        }`}
                      >
                        {item.value}
                      </p>
                      <item.icon
                        className={`size-5 shrink-0 ${
                          item.highlight
                            ? 'text-destructive'
                            : 'text-muted-foreground'
                        }`}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardContent className="p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold">Disputes</h3>
                  <Badge
                    variant={disputes.length > 0 ? 'warning' : 'secondary'}
                  >
                    {disputes.length}
                  </Badge>
                </div>
                {operationsLoading && disputes.length === 0 ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="size-5 animate-spin" />
                  </div>
                ) : disputes.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No disputes have been raised.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {disputes.map((dispute) => (
                      <div
                        key={dispute.id}
                        className="py-4 first:pt-0 last:pb-0"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {statusBadge(dispute.status)}
                          <span className="text-sm font-medium">
                            {dispute.reason}
                          </span>
                          <span className="ml-auto text-xs text-muted-foreground">
                            {new Date(dispute.createdAt).toLocaleDateString(
                              'en-IN',
                            )}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {dispute.serviceRequest.requestNumber} ·{' '}
                          {dispute.serviceRequest.title}
                        </p>
                        <p className="mt-2 text-sm">{dispute.description}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {dispute.raisedBy.firstName}{' '}
                          {dispute.raisedBy.lastName ?? ''} vs{' '}
                          {dispute.against.firstName}{' '}
                          {dispute.against.lastName ?? ''}
                          {dispute.raisedBy.phone
                            ? ` · ${dispute.raisedBy.phone}`
                            : ''}
                        </p>
                        {dispute.resolution && (
                          <p className="mt-2 rounded-lg bg-muted p-2 text-xs">
                            Resolution: {dispute.resolution}
                            {dispute.refundAmount
                              ? ` · Refund ₹${Number(dispute.refundAmount)}`
                              : ''}
                          </p>
                        )}
                        {['OPEN', 'UNDER_REVIEW'].includes(dispute.status) && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {dispute.status === 'OPEN' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  void resolveDispute(dispute, 'UNDER_REVIEW')
                                }
                                disabled={disputeBusyId === dispute.id}
                              >
                                Mark under review
                              </Button>
                            )}
                            <Button
                              size="sm"
                              onClick={() =>
                                void resolveDispute(dispute, 'RESOLVE')
                              }
                              disabled={disputeBusyId === dispute.id}
                            >
                              Resolve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() =>
                                void resolveDispute(dispute, 'REJECT')
                              }
                              disabled={disputeBusyId === dispute.id}
                            >
                              Reject
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold">
                    Payments needing attention
                  </h3>
                  <Badge
                    variant={payments.length > 0 ? 'warning' : 'secondary'}
                  >
                    {payments.length}
                  </Badge>
                </div>
                {operationsLoading && payments.length === 0 ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="size-5 animate-spin" />
                  </div>
                ) : payments.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No pending or failed online payments.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {payments.map((payment) => (
                      <div
                        key={payment.id}
                        className="py-4 first:pt-0 last:pb-0"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {statusBadge(payment.status)}
                          <span className="text-sm font-medium">
                            ₹{(payment.amount / 100).toFixed(2)}
                          </span>
                          <span className="ml-auto text-xs text-muted-foreground">
                            {new Date(payment.createdAt).toLocaleString(
                              'en-IN',
                            )}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {payment.serviceRequest
                            ? `${payment.serviceRequest.requestNumber} · ${payment.serviceRequest.title}`
                            : payment.orderId}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {payment.user
                            ? `${payment.user.firstName} ${
                                payment.user.lastName ?? ''
                              }`.trim()
                            : 'Unknown customer'}
                          {payment.user?.phone
                            ? ` · ${payment.user.phone}`
                            : ''}
                          {payment.method ? ` · ${payment.method}` : ''}
                        </p>
                        {payment.failureReason && (
                          <p className="mt-2 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">
                            {payment.failureReason}
                          </p>
                        )}
                        {payment.serviceRequest &&
                          payment.status === 'PAID' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="mt-3"
                              disabled={disputeBusyId === payment.id}
                              onClick={async () => {
                                setDisputeBusyId(payment.id);
                                try {
                                  await api.post(
                                    `/api/v1/service-requests/admin/payments/${
                                      payment.serviceRequest!.id
                                    }/refund`,
                                  );
                                  setSuccessMessage('Refund retry completed.');
                                  await loadOperations();
                                } catch (err: any) {
                                  setError(
                                    err.error?.message ||
                                      'Could not retry the refund.',
                                  );
                                } finally {
                                  setDisputeBusyId(null);
                                }
                              }}
                            >
                              Retry refund
                            </Button>
                          )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {operationsSummary && (
            <Card>
              <CardContent className="p-5 sm:p-6">
                <h3 className="text-base font-semibold">System checks</h3>
                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-xs text-muted-foreground">
                      Released payments
                    </p>
                    <p className="mt-1 text-lg font-semibold">
                      {operationsSummary.payments.released}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-xs text-muted-foreground">
                      Open SOS incidents
                    </p>
                    <p className="mt-1 text-lg font-semibold">
                      {operationsSummary.openSafetyIncidents}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-xs text-muted-foreground">
                      Pending verifications
                    </p>
                    <p className="mt-1 text-lg font-semibold">
                      {operationsSummary.pendingVerifications}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-xs text-muted-foreground">
                  Snapshot generated{' '}
                  {new Date(operationsSummary.generatedAt).toLocaleString(
                    'en-IN',
                  )}
                  . Health endpoint: <code>/api/v1/health</code>.
                </p>
              </CardContent>
            </Card>
          )}
        </section>
      )}

      {activeTab === 'safety' && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search safety incidents"
                placeholder="Search request, people, phone, or location"
                value={safetySearch}
                onChange={(event) => {
                  setSafetySearch(event.target.value);
                  setSafetyPage(1);
                }}
                className="pl-9"
              />
            </div>
            <div className="sm:w-52">
              <Select
                aria-label="Filter safety incidents by status"
                value={safetyStatusFilter}
                onChange={(event) => {
                  setSafetyStatusFilter(event.target.value);
                  setSafetyPage(1);
                }}
                options={[
                  { value: 'OPEN', label: `Open (${openSafetyCount})` },
                  {
                    value: 'ACKNOWLEDGED',
                    label: `Acknowledged (${acknowledgedSafetyCount})`,
                  },
                  { value: 'RESOLVED', label: 'Resolved' },
                  { value: 'ALL', label: 'All statuses' },
                ]}
              />
            </div>
          </div>
          {queueLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading safety
                cases…
              </CardContent>
            </Card>
          ) : safetyIncidents.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center">
                <p className="font-medium">
                  {safetyStatusFilter === 'OPEN'
                    ? 'No open safety cases'
                    : 'No matching safety cases'}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {safetyStatusFilter === 'OPEN'
                    ? 'New reports will appear here for immediate follow-up.'
                    : 'Try another status or search term.'}
                </p>
              </CardContent>
            </Card>
          ) : (
            safetyIncidents.map((incident) => (
              <Card
                key={incident.id}
                className={
                  incident.status !== 'RESOLVED' ? 'border-destructive/40' : ''
                }
              >
                <CardContent className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-semibold">
                        {incident.serviceRequest.requestNumber} ·{' '}
                        {incident.serviceRequest.title}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Reported {new Date(incident.createdAt).toLocaleString()}{' '}
                        by {incident.reportedBy.firstName}{' '}
                        {incident.reportedBy.lastName || ''}
                      </p>
                      {incident.status !== 'RESOLVED' && (
                        <p className="mt-1 text-xs font-medium text-destructive">
                          {formatWaitingSince(incident.createdAt)}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={
                        incident.status === 'RESOLVED'
                          ? 'success'
                          : 'destructive'
                      }
                    >
                      {incident.status}
                    </Badge>
                  </div>
                  <div className="grid gap-2 text-sm sm:grid-cols-2">
                    <p>
                      Customer: {incident.serviceRequest.user?.firstName}{' '}
                      {incident.serviceRequest.user?.lastName || ''} ·{' '}
                      {incident.serviceRequest.user?.phone ||
                        incident.reportedBy.phone ||
                        'No phone'}
                    </p>
                    <p>
                      Worker:{' '}
                      {incident.serviceRequest.worker?.firstName ||
                        'Unassigned'}{' '}
                      {incident.serviceRequest.worker?.lastName || ''} ·{' '}
                      {incident.serviceRequest.worker?.phone || 'No phone'}
                    </p>
                    <p>Booking status: {incident.serviceRequest.status}</p>
                    <p>
                      Location:{' '}
                      {incident.locationAddress ||
                        (incident.latitude != null && incident.longitude != null
                          ? `${incident.latitude}, ${incident.longitude}`
                          : 'Not shared')}
                    </p>
                  </div>
                  {incident.message && (
                    <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-destructive">
                        Reported details
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm">
                        {incident.message}
                      </p>
                    </div>
                  )}
                  {incident.latitude != null && incident.longitude != null && (
                    <a
                      href={`https://maps.google.com/?q=${incident.latitude},${incident.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sm text-primary underline"
                    >
                      Open reported location <ExternalLink className="size-3" />
                    </a>
                  )}
                  {incident.actions?.length > 0 && (
                    <ol className="space-y-2 border-l-2 border-border pl-4 text-sm">
                      {incident.actions.map((action, index) => (
                        <li key={`${action.timestamp}-${index}`}>
                          <span className="font-medium">{action.action}</span>
                          <span className="ml-2 text-muted-foreground">
                            {new Date(action.timestamp).toLocaleString()}
                          </span>
                          <p className="text-muted-foreground">{action.note}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                  {incident.status !== 'RESOLVED' && (
                    <div className="flex flex-wrap gap-2">
                      {incident.status === 'OPEN' && (
                        <Button
                          size="sm"
                          onClick={() =>
                            updateSafetyIncident(incident.id, 'ACKNOWLEDGE')
                          }
                          disabled={loading}
                        >
                          Acknowledge & record response
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateSafetyIncident(incident.id, 'RESOLVE')
                        }
                        disabled={loading}
                      >
                        Resolve incident
                      </Button>
                    </div>
                  )}
                  <p className="text-xs font-medium text-destructive">
                    In immediate danger: contact emergency services directly on
                    112. Do not rely only on internal support.
                  </p>
                </CardContent>
              </Card>
            ))
          )}
          <AdminPager meta={safetyMeta} onPageChange={setSafetyPage} />
        </section>
      )}

      {/* Pending Workers Tab */}
      {activeTab === 'pending' && (
        <Card>
          <CardContent className="p-0">
            <div className="border-b border-border p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Search pending worker applications"
                  placeholder="Search name, phone, email, or profession"
                  value={pendingSearch}
                  onChange={(event) => {
                    setPendingSearch(event.target.value);
                    setPendingPage(1);
                  }}
                  className="pl-9"
                />
              </div>
            </div>
            {queueLoading && (
              <p className="px-4 py-2 text-xs text-muted-foreground">
                Updating applications…
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm text-left">
                <thead className="bg-muted/60">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Worker
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Profession
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Location
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Experience
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Rate
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Submitted
                    </th>
                    <th className="p-4 font-semibold text-muted-foreground text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pendingWorkers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-8 text-center text-muted-foreground"
                      >
                        {queueLoading
                          ? 'Loading applications…'
                          : pendingSearch
                          ? 'No applications match this search.'
                          : 'No pending workers.'}
                      </td>
                    </tr>
                  ) : (
                    pendingWorkers.map((w) => (
                      <tr key={w.id} className="border-b">
                        <td className="p-4">
                          <div className="font-medium">
                            {w.firstName} {w.lastName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {w.phone}
                          </div>
                        </td>
                        <td className="p-4">{w.profession}</td>
                        <td className="p-4">
                          {w.city && w.state && `${w.city}, ${w.state}`}
                        </td>
                        <td className="p-4">{w.experience ?? '-'} yrs</td>
                        <td className="p-4">
                          {w.hourlyRate != null ? `₹${w.hourlyRate}/hr` : '-'}
                        </td>
                        <td className="p-4 text-muted-foreground">
                          {new Date(w.submittedAt).toLocaleDateString()}
                          <span className="mt-1 block text-xs">
                            {formatWaitingSince(w.submittedAt)}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openReview(w.id)}
                              disabled={detailLoading}
                            >
                              Review
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => verifyWorker(w.id, 'approve')}
                              disabled={loading}
                            >
                              Approve
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => {
                                setRejectWorkerId(w.id);
                                setRejectNote('');
                              }}
                              disabled={loading}
                            >
                              Reject
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <AdminPager meta={pendingMeta} onPageChange={setPendingPage} />
          </CardContent>
        </Card>
      )}

      {/* All Workers Tab */}
      {activeTab === 'all' && (
        <Card>
          <CardContent className="p-0">
            <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Search workers"
                  placeholder="Search name, phone, email, or profession"
                  value={allWorkersSearch}
                  onChange={(event) => {
                    setAllWorkersSearch(event.target.value);
                    setAllWorkersPage(1);
                  }}
                  className="pl-9"
                />
              </div>
              <div className="sm:w-52">
                <Select
                  aria-label="Filter workers by verification status"
                  value={allWorkersStatus}
                  onChange={(event) => {
                    setAllWorkersStatus(event.target.value);
                    setAllWorkersPage(1);
                  }}
                  placeholder="All verification statuses"
                  options={[
                    { value: 'PENDING', label: 'Pending' },
                    { value: 'VERIFIED', label: 'Verified' },
                    { value: 'REJECTED', label: 'Rejected' },
                  ]}
                />
              </div>
            </div>
            {queueLoading && (
              <p className="px-4 py-2 text-xs text-muted-foreground">
                Updating workers…
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm text-left">
                <thead className="bg-muted/60">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Worker
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Profession
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Status
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Location
                    </th>
                    <th className="p-4 font-semibold text-muted-foreground text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {allWorkers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="p-8 text-center text-muted-foreground"
                      >
                        {queueLoading
                          ? 'Loading workers…'
                          : allWorkersSearch || allWorkersStatus
                          ? 'No workers match these filters.'
                          : 'No workers found.'}
                      </td>
                    </tr>
                  ) : (
                    allWorkers.map((w) => (
                      <tr key={w.id} className="border-b">
                        <td className="p-4">
                          <div className="font-medium">
                            {w.firstName} {w.lastName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {w.phone}
                          </div>
                        </td>
                        <td className="p-4">{w.profession}</td>
                        <td className="p-4">
                          {statusBadge(w.verificationStatus)}
                        </td>
                        <td className="p-4">
                          {w.city && w.state && `${w.city}, ${w.state}`}
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openReview(w.id)}
                              disabled={detailLoading}
                            >
                              Review
                            </Button>
                            {w.verificationStatus === 'PENDING' && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => verifyWorker(w.id, 'approve')}
                                  disabled={loading}
                                >
                                  Approve
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => {
                                    setRejectWorkerId(w.id);
                                    setRejectNote('');
                                  }}
                                  disabled={loading}
                                >
                                  Reject
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <AdminPager
              meta={allWorkersMeta}
              onPageChange={setAllWorkersPage}
            />
          </CardContent>
        </Card>
      )}

      {/* Worker review panel (full profile + uploaded images) */}
      <Dialog
        open={Boolean(detail)}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
      >
        {detail && (
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 shrink-0 rounded-full bg-muted overflow-hidden flex items-center justify-center text-lg font-semibold text-muted-foreground">
                  {detail.user.avatarUrl ? (
                    <img
                      src={detail.user.avatarUrl}
                      alt={detail.user.firstName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    detail.user.firstName?.[0] || 'W'
                  )}
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-xl font-bold">
                    {detail.user.firstName} {detail.user.lastName}
                  </DialogTitle>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mt-1">
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />
                      {detail.user.phone}
                    </span>
                    {detail.user.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5" />
                        {detail.user.email}
                      </span>
                    )}
                  </div>
                  <div className="mt-2">
                    {statusBadge(detail.verificationStatus)}
                  </div>
                </div>
              </div>
            </DialogHeader>

            <DialogBody className="space-y-6">
              {/* Identity documents */}
              <div>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-primary" />
                  Identity Documents
                </h3>
                {detail.documents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No documents uploaded.
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-3">
                    {detail.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="border rounded-xl overflow-hidden"
                      >
                        <a
                          href={withAccessToken(doc.documentUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="block relative h-40 bg-muted group"
                        >
                          <img
                            src={withAccessToken(doc.documentUrl)}
                            alt={
                              documentLabels[doc.documentType] ||
                              doc.documentType
                            }
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-medium gap-1">
                            <ExternalLink className="w-4 h-4" />
                            Open full size
                          </span>
                          <span
                            className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-xs font-medium ${
                              doc.isVerified
                                ? 'bg-green-500 text-white'
                                : 'bg-amber-500 text-white'
                            }`}
                          >
                            {doc.isVerified ? 'Verified' : 'Pending'}
                          </span>
                        </a>
                        <div className="p-3">
                          <p className="text-sm font-medium flex items-center gap-1.5">
                            {doc.documentType === 'SELFIE' ? (
                              <Camera className="w-3.5 h-3.5 text-muted-foreground" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                            )}
                            {documentLabels[doc.documentType] ||
                              doc.documentType}
                          </p>
                          {doc.aadhaarNumber && (
                            <p className="text-xs text-muted-foreground mt-1 font-mono">
                              {doc.aadhaarNumber}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">
                            Uploaded{' '}
                            {new Date(doc.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Profile summary */}
              <div>
                <h3 className="text-sm font-semibold mb-3">Profile</h3>
                {detail.bio && (
                  <p className="text-sm text-muted-foreground mb-4">
                    {detail.bio}
                  </p>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Professions</p>
                    <p className="font-medium">
                      {detail.professions.map((p) => p.name).join(', ') ||
                        'Not specified'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Experience</p>
                    <p className="font-medium">
                      {detail.experience ?? 0} years
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Hourly Rate</p>
                    <p className="font-medium">
                      {detail.hourlyRate != null
                        ? `₹${detail.hourlyRate}/hr`
                        : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Service Radius
                    </p>
                    <p className="font-medium">{detail.serviceRadius} km</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Availability
                    </p>
                    <p className="font-medium">
                      {detail.isAvailable ? 'Available' : 'Unavailable'}
                      {detail.emergencyAvailable && ' · Emergency'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Location</p>
                    <p className="font-medium flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                      {[detail.user.location?.city, detail.user.location?.state]
                        .filter(Boolean)
                        .join(', ') || 'Not set'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Jobs Completed
                    </p>
                    <p className="font-medium">{detail.completedJobs}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Rating</p>
                    <p className="font-medium">
                      {detail.averageRating?.toFixed(1) || '0.0'} (
                      {detail.totalReviews})
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Trust Score</p>
                    <p className="font-medium">
                      {detail.trustScore?.toFixed(2) || '0.00'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Weekly availability */}
              <div>
                <h3 className="text-sm font-semibold mb-3">
                  Weekly Availability
                </h3>
                {detail.availabilitySlots.filter((s) => s.isActive).length ===
                0 ? (
                  <p className="text-sm text-muted-foreground">
                    No availability slots set.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {detail.availabilitySlots
                      .filter((slot) => slot.isActive)
                      .map((slot) => (
                        <Badge key={slot.dayOfWeek} variant="outline">
                          {dayLabels[slot.dayOfWeek] || slot.dayOfWeek}{' '}
                          {slot.startTime}-{slot.endTime}
                        </Badge>
                      ))}
                  </div>
                )}
              </div>
            </DialogBody>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDetail(null)}>
                Close
              </Button>
              {detail.verificationStatus !== 'REJECTED' && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    setRejectWorkerId(detail.id);
                    setRejectNote('');
                    setDetail(null);
                  }}
                  disabled={loading}
                >
                  Reject
                </Button>
              )}
              {detail.verificationStatus !== 'VERIFIED' && (
                <Button
                  onClick={() => verifyWorker(detail.id, 'approve')}
                  disabled={loading}
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Approve
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Reviews moderation */}
      {activeTab === 'reviews' && (
        <Card>
          <CardContent className="p-0">
            <div className="space-y-3 border-b p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Search reviews"
                  placeholder="Search reviewer, worker, request, or review text"
                  value={reviewsSearch}
                  onChange={(event) => {
                    setReviewsSearch(event.target.value);
                    setReviewsPage(1);
                  }}
                  className="pl-9"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {['ALL', 'PENDING', 'APPROVED', 'FLAGGED', 'REMOVED'].map(
                  (option) => (
                    <Button
                      key={option}
                      size="sm"
                      variant={
                        reviewStatusFilter === option ? 'default' : 'outline'
                      }
                      onClick={() => {
                        setReviewStatusFilter(option);
                        setReviewsPage(1);
                      }}
                    >
                      {option}
                    </Button>
                  ),
                )}
              </div>
            </div>

            {queueLoading && (
              <p className="px-4 py-2 text-xs text-muted-foreground">
                Updating reviews…
              </p>
            )}
            {reviews.length === 0 ? (
              <p className="p-8 text-center text-muted-foreground">
                {queueLoading
                  ? 'Loading reviews…'
                  : reviewsSearch || reviewStatusFilter !== 'ALL'
                  ? 'No reviews match these filters.'
                  : 'No reviews found.'}
              </p>
            ) : (
              <div className="divide-y">
                {reviews.map((review) => (
                  <div
                    key={review.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-start gap-4"
                  >
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-medium">{review.authorName}</span>
                        <span className="text-xs text-muted-foreground">
                          → {review.workerName}
                        </span>
                        {statusBadge(review.status)}
                        {review.reportCount > 0 && (
                          <Badge variant="destructive">
                            {review.reportCount} report(s)
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 mb-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={
                              i < review.rating
                                ? 'w-3.5 h-3.5 fill-yellow-400 text-yellow-400'
                                : 'w-3.5 h-3.5 text-muted'
                            }
                          />
                        ))}
                        <span className="text-xs text-muted-foreground ml-2">
                          {new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {review.title && (
                        <p className="text-sm font-medium">{review.title}</p>
                      )}
                      {review.comment && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {review.comment}
                        </p>
                      )}
                      {review.requestTitle && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {review.requestTitle}
                        </p>
                      )}
                    </div>

                    <div className="flex sm:flex-col gap-2">
                      {review.status !== 'APPROVED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => moderateReview(review.id, 'approve')}
                          disabled={loading}
                        >
                          Approve
                        </Button>
                      )}
                      {review.status !== 'REMOVED' && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            setRemoveReviewId(review.id);
                            setRemoveReviewNote('');
                          }}
                          disabled={loading}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <AdminPager meta={reviewsMeta} onPageChange={setReviewsPage} />
          </CardContent>
        </Card>
      )}

      {/* Remove review reason */}
      {removeReviewId && (
        <Card className="mt-6">
          <CardContent className="p-6">
            <h2 className="text-lg font-bold mb-2">Remove review</h2>
            <p className="text-sm text-muted-foreground mb-4">
              A reason is required. The worker's rating will be recalculated
              without this review.
            </p>
            <Input
              value={removeReviewNote}
              onChange={(e) => setRemoveReviewNote(e.target.value)}
              placeholder="Reason for removal..."
              className="mb-4"
            />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setRemoveReviewId(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() =>
                  moderateReview(
                    removeReviewId,
                    'remove',
                    removeReviewNote || undefined,
                  )
                }
                disabled={loading || !removeReviewNote.trim()}
              >
                Confirm removal
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Reject confirmation inline */}
      {rejectWorkerId && (
        <Card className="mt-6">
          <CardContent className="p-6">
            <h2 className="text-lg font-bold mb-2">Reject Worker</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Enter a reason for rejecting this worker (optional).
            </p>
            <Input
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Reason for rejection..."
              className="mb-4"
            />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setRejectWorkerId(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() =>
                  verifyWorker(
                    rejectWorkerId!,
                    'reject',
                    rejectNote || undefined,
                  )
                }
                disabled={loading}
              >
                Confirm Reject
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
