'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  LayoutDashboard,
  ClipboardList,
  Clock,
  CheckCircle,
  XCircle,
  Star,
  TrendingUp,
  Calendar,
  Car,
  FileText,
  Navigation,
  Settings,
  Loader2,
  Phone,
  MapPin,
  X,
  MessageCircle,
  Pencil,
  ShieldCheck,
  Sparkles,
  Crown,
  Eye,
  Search,
  Zap,
} from 'lucide-react';
import { Button, Field, FieldLabel, Input } from '@/components/design/ui';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/design/ui';
import { Badge } from '@/components/design/ui';
import { VerifiedBadge } from '@/components/design/verified-badge';
import { DigitalEstimateModal } from '@/components/estimates/digital-estimate-modal';
import { PhotoGallery } from '@/components/ui/photo-gallery';
import { DashboardSkeleton } from '@/components/ui/skeletons';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { useLanguageStore } from '@/stores/language';

interface WorkerStats {
  pendingRequests: number;
  activeRequests: number;
  completedJobs: number;
  averageRating: number;
  totalReviews: number;
  totalEarnings: number;
  trustScore: number;
}

interface WorkerAnalytics {
  profileViewsTotal: number;
  profileViewsLast7Days: number;
  callsTotal: number;
  callsLast7Days: number;
  acceptanceRate: number;
  estimatedEarnings: number;
}

interface OpenLead {
  id: string;
  requestNumber: string;
  title: string;
  description: string;
  urgency: string;
  profession: { id: string; name: string; slug: string };
  distanceKm?: number;
  preferredDate?: string;
  sitePhotos?: string[];
  preferredTimeSlot?: string;
  createdAt: string;
}

interface ServiceRequest {
  id: string;
  requestNumber: string;
  status: string;
  description: string;
  title: string;
  scheduledDate?: string;
  serviceAddress?: string;
  createdAt: string;
  enRouteAt?: string | null;
  etaMinutes?: number | null;
  estimatedArrivalAt?: string | null;
  arrivalNotifiedAt?: string | null;
  vehicleDetails?: string | null;
  estimatedPrice?: number;
  finalPrice?: number;
  labourCharges?: number;
  materialCharges?: number;
  visitingCharges?: number;
  additionalCharges?: number;
  warrantyMonths?: number;
  estimateApprovedByWorker?: boolean;
  estimateApprovedByCustomer?: boolean;
  sitePhotos?: string[];
  verificationMode?: 'VERIFIED' | 'QUICK';
  user?: {
    firstName: string;
    lastName?: string;
    phone?: string;
  };
}

interface WorkerProfile {
  id: string;
  bio: string;
  experience: number;
  serviceRadius: number;
  hourlyRate: number;
  isAvailable: boolean;
  emergencyAvailable: boolean;
  verificationStatus: string;
  professions: Array<{ id: string; name: string; isPrimary: boolean }>;
}

export default function WorkerDashboardPage() {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    hydrated,
  } = useAuthStore();
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [openLeads, setOpenLeads] = useState<OpenLead[]>([]);
  const [openLeadsError, setOpenLeadsError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<WorkerAnalytics | null>(null);
  const [stats, setStats] = useState<WorkerStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  // Shown only after the registration form was actually submitted.
  const [showRegisteredNotice, setShowRegisteredNotice] = useState(false);
  const [stageRequest, setStageRequest] = useState<ServiceRequest | null>(null);
  const [stageAction, setStageAction] = useState<'start' | 'complete' | null>(
    null,
  );
  const [stageOtp, setStageOtp] = useState('');
  const [finalPrice, setFinalPrice] = useState('');
  const [stageError, setStageError] = useState('');
  const [quotingLeadId, setQuotingLeadId] = useState<string | null>(null);
  const [quoteAmount, setQuoteAmount] = useState('');
  const [quoteHours, setQuoteHours] = useState('2');
  const [quoteNote, setQuoteNote] = useState('');
  const [quoteBidType, setQuoteBidType] = useState<
    'FIXED' | 'HOURLY' | 'VISIT'
  >('FIXED');
  const [quoteSentIds, setQuoteSentIds] = useState<Record<string, number>>({});
  const [quoteError, setQuoteError] = useState('');
  const [travelTarget, setTravelTarget] = useState<ServiceRequest | null>(null);
  const [travelEta, setTravelEta] = useState('15');
  const [travelVehicle, setTravelVehicle] = useState('');
  const [travelBusy, setTravelBusy] = useState(false);
  const [liveTrackingRequestId, setLiveTrackingRequestId] = useState<
    string | null
  >(null);
  const [estimateTarget, setEstimateTarget] = useState<ServiceRequest | null>(
    null,
  );

  const handleSendQuote = async (leadId: string) => {
    const amount = Number(quoteAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setQuoteError('Enter a valid quote amount.');
      return;
    }
    setActionLoading(leadId);
    setQuoteError('');
    try {
      await api.post(`/api/v1/service-requests/${leadId}/quotes`, {
        amount,
        estimatedHours: Number(quoteHours) || 2,
        bidType: quoteBidType,
        note: quoteNote.trim() || undefined,
      });
      setQuoteSentIds((prev) => ({ ...prev, [leadId]: amount }));
      setQuotingLeadId(null);
      setQuoteAmount('');
      setQuoteNote('');
    } catch (err: any) {
      setQuoteError(err?.error?.message || 'Could not submit quote.');
    } finally {
      setActionLoading(null);
    }
  };

  const getCurrentCoords = (): Promise<{
    latitude?: number;
    longitude?: number;
  }> =>
    new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({});
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        () => resolve({}),
        { enableHighAccuracy: true, timeout: 6000 },
      );
    });

  const startLiveTravel = async () => {
    if (!travelTarget) return;
    setTravelBusy(true);
    try {
      const coords = await getCurrentCoords();
      const eta = Math.min(180, Math.max(1, Number(travelEta) || 15));
      const res = await api.post<{
        enRouteAt: string;
        etaMinutes: number;
        estimatedArrivalAt: string;
        vehicleDetails?: string | null;
      }>(`/api/v1/service-requests/${travelTarget.id}/tracking/start`, {
        ...coords,
        etaMinutes: eta,
        vehicleDetails: travelVehicle.trim() || undefined,
      });
      setRequests((prev) =>
        prev.map((item) =>
          item.id === travelTarget.id
            ? {
                ...item,
                enRouteAt: res.data?.enRouteAt ?? new Date().toISOString(),
                etaMinutes: res.data?.etaMinutes ?? eta,
                estimatedArrivalAt: res.data?.estimatedArrivalAt ?? null,
                vehicleDetails:
                  res.data?.vehicleDetails ?? (travelVehicle.trim() || null),
                arrivalNotifiedAt: null,
              }
            : item,
        ),
      );
      setLiveTrackingRequestId(travelTarget.id);
      setTravelTarget(null);
    } finally {
      setTravelBusy(false);
    }
  };

  const markArrived = async (requestId: string) => {
    setActionLoading(requestId);
    try {
      const res = await api.post<{ arrivalNotifiedAt: string }>(
        `/api/v1/service-requests/${requestId}/tracking/arrived`,
      );
      setRequests((prev) =>
        prev.map((item) =>
          item.id === requestId
            ? {
                ...item,
                arrivalNotifiedAt:
                  res.data?.arrivalNotifiedAt ?? new Date().toISOString(),
                etaMinutes: 0,
              }
            : item,
        ),
      );
      if (liveTrackingRequestId === requestId) {
        setLiveTrackingRequestId(null);
      }
    } finally {
      setActionLoading(null);
    }
  };

  useEffect(() => {
    if (
      !liveTrackingRequestId ||
      typeof navigator === 'undefined' ||
      !navigator.geolocation
    ) {
      return;
    }
    let lastSent = 0;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastSent < 10_000) return;
        lastSent = now;
        void api
          .post(
            `/api/v1/service-requests/${liveTrackingRequestId}/tracking/location`,
            {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            },
          )
          .catch(() => undefined);
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 10_000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [liveTrackingRequestId]);

  // Reviews received from customers
  const [reviews, setReviews] = useState<any[]>([]);
  const [subStatus, setSubStatus] = useState<{
    planName: string;
    tier: string;
    status: string;
    daysRemaining: number;
    endsAt: string;
  } | null>(null);

  const sendOnMyWay = async (requestId: string, etaMinutes: number) => {
    setActionLoading(requestId);
    try {
      const res = await api.post<{ enRouteAt: string; etaMinutes: number }>(
        `/api/v1/service-requests/${requestId}/on-my-way`,
        { etaMinutes },
      );
      setRequests((prev) =>
        prev.map((item) =>
          item.id === requestId
            ? {
                ...item,
                enRouteAt: res.data?.enRouteAt ?? new Date().toISOString(),
                etaMinutes: res.data?.etaMinutes ?? etaMinutes,
              }
            : item,
        ),
      );
    } finally {
      setActionLoading(null);
    }
  };

  const [respondTarget, setRespondTarget] = useState<string | null>(null);
  const { language } = useLanguageStore();
  const [respondText, setRespondText] = useState('');
  const [respondError, setRespondError] = useState('');
  const [respondLoading, setRespondLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (
      new URLSearchParams(window.location.search).get('registered') === 'true'
    ) {
      setShowRegisteredNotice(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.push('/auth?return=/worker/dashboard');
      return;
    }

    if (isAuthenticated && user?.role !== 'WORKER') {
      router.push('/worker/register');
      return;
    }

    if (isAuthenticated && hydrated) {
      fetchDashboardData();
      fetchReviews();
    }
  }, [isAuthenticated, authLoading, hydrated, user, router]);

  const fetchDashboardData = async () => {
    try {
      // Fetch independently so a failure in one (e.g. requests are not
      // available yet for a PENDING worker) doesn't hide the worker profile.
      const [
        profileOutcome,
        requestsOutcome,
        openLeadsOutcome,
        analyticsOutcome,
        subStatusOutcome,
      ] = await Promise.allSettled([
        api.get<WorkerProfile>('/api/v1/workers/me/profile'),
        api.get<ServiceRequest[] | { items: ServiceRequest[] }>(
          '/api/v1/service-requests/worker-requests',
        ),
        api.get<OpenLead[]>('/api/v1/service-requests/open-leads?limit=10'),
        api.get<WorkerAnalytics>('/api/v1/workers/me/analytics'),
        api.get<any>('/api/v1/subscription/status'),
      ]);

      const profileRes =
        profileOutcome.status === 'fulfilled' ? profileOutcome.value : null;
      const requestsRes =
        requestsOutcome.status === 'fulfilled' ? requestsOutcome.value : null;
      const openLeadsRes =
        openLeadsOutcome.status === 'fulfilled' ? openLeadsOutcome.value : null;
      const analyticsRes =
        analyticsOutcome.status === 'fulfilled' ? analyticsOutcome.value : null;
      const subStatusRes =
        subStatusOutcome.status === 'fulfilled' ? subStatusOutcome.value : null;

      if (subStatusRes?.success && subStatusRes.data) {
        setSubStatus(subStatusRes.data);
      }

      if (openLeadsRes?.success && Array.isArray(openLeadsRes.data)) {
        setOpenLeads(openLeadsRes.data);
        setOpenLeadsError(null);
      } else if (openLeadsRes?.success === false) {
        setOpenLeadsError(
          openLeadsRes.error?.message || 'Unknown error fetching open leads',
        );
      } else {
        setOpenLeadsError('Could not fetch open leads. Please try again.');
      }

      if (analyticsRes?.success && analyticsRes.data) {
        setAnalytics(analyticsRes.data);
      }

      if (profileRes?.success && profileRes.data) {
        setProfile(profileRes.data);
        // Calculate stats from profile
        setStats({
          pendingRequests: 0,
          activeRequests: 0,
          completedJobs: (profileRes.data as any).completedJobs || 0,
          averageRating: (profileRes.data as any).averageRating || 0,
          totalReviews: (profileRes.data as any).totalReviews || 0,
          totalEarnings: analyticsRes?.data?.estimatedEarnings ?? 0,
          trustScore: (profileRes.data as any).trustScore || 0,
        });
      }

      if (requestsRes?.success && requestsRes.data) {
        const items = Array.isArray(requestsRes.data)
          ? requestsRes.data
          : requestsRes.data.items || [];
        setRequests(items);
        // Update stats with request counts
        const pending = items.filter((r) => r.status === 'PENDING').length;
        const active = items.filter((r) =>
          ['ACCEPTED', 'IN_PROGRESS'].includes(r.status),
        ).length;
        setStats((prev) =>
          prev
            ? { ...prev, pendingRequests: pending, activeRequests: active }
            : null,
        );
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchReviews = async () => {
    try {
      const response = await api.get<any[]>(
        '/api/v1/reviews/received?limit=20',
      );
      if (response.success) {
        setReviews(response.data || []);
      }
    } catch {
      // Reviews are optional on the dashboard; ignore failures here.
    }
  };

  const submitResponse = async () => {
    if (!respondTarget) return;

    const trimmed = respondText.trim();
    if (trimmed.length < 10) {
      setRespondError('Please write at least 10 characters');
      return;
    }

    setRespondLoading(true);
    setRespondError('');

    try {
      await api.post(`/api/v1/reviews/${respondTarget}/respond`, {
        response: trimmed,
      });
      setRespondTarget(null);
      setRespondText('');
      fetchReviews();
    } catch (err: any) {
      setRespondError(err.error?.message || 'Failed to add your response');
    } finally {
      setRespondLoading(false);
    }
  };

  const handleAction = async (
    requestId: string,
    action: 'accept' | 'reject' | 'start' | 'complete',
  ) => {
    if (action === 'start' || action === 'complete') {
      const request = requests.find((item) => item.id === requestId);
      if (!request) return;
      setStageRequest(request);
      setStageAction(action);
      setStageOtp('');
      setFinalPrice(String(request.estimatedPrice ?? ''));
      setStageError('');
      return;
    }
    setActionLoading(requestId);
    try {
      await api.post(`/api/v1/service-requests/${requestId}/${action}`, {});
      if (action === 'accept') {
        const request = requests.find((item) => item.id === requestId);
        const quote = window.prompt(
          'Set your quote in ₹ (optional; the customer can confirm it before work starts):',
          request?.estimatedPrice ? String(request.estimatedPrice) : '',
        );
        if (quote?.trim()) {
          const amount = Number(quote);
          if (!Number.isFinite(amount) || amount <= 0) {
            throw new Error('Enter a valid quote amount.');
          }
          await api.post(`/api/v1/service-requests/${requestId}/quote`, {
            amount,
          });
        }
      }
      fetchDashboardData();
    } catch (error: any) {
      console.error(`Failed to ${action} request:`, error);
      window.alert(
        error?.error?.message ||
          error?.message ||
          `Could not ${action} request.`,
      );
    } finally {
      setActionLoading(null);
    }
  };

  const submitStageAction = async () => {
    if (!stageRequest || !stageAction) return;
    if (
      stageRequest.verificationMode !== 'QUICK' &&
      !/^\d{4}$/.test(stageOtp)
    ) {
      setStageError('Enter the 4-digit code provided by the customer.');
      return;
    }
    const price = Number(finalPrice);
    if (stageAction === 'complete' && (!Number.isFinite(price) || price < 0)) {
      setStageError('Enter the final service price.');
      return;
    }
    setActionLoading(stageRequest.id);
    setStageError('');
    try {
      const payload =
        stageAction === 'start'
          ? {
              otp:
                stageRequest.verificationMode === 'QUICK'
                  ? undefined
                  : stageOtp,
            }
          : {
              otp:
                stageRequest.verificationMode === 'QUICK'
                  ? undefined
                  : stageOtp,
              finalPrice: price,
            };
      await api.post(
        `/api/v1/service-requests/${stageRequest.id}/${stageAction}`,
        payload,
      );
      setStageRequest(null);
      setStageAction(null);
      fetchDashboardData();
    } catch (error: any) {
      setStageError(
        error?.error?.message ||
          `Could not ${stageAction === 'start' ? 'check in' : 'check out'}.`,
      );
    } finally {
      setActionLoading(null);
    }
  };

  const updateQuote = async (request: ServiceRequest) => {
    const value = window.prompt(
      'Update your quote in ₹:',
      request.estimatedPrice ? String(request.estimatedPrice) : '',
    );
    if (!value?.trim()) return;
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) {
      window.alert('Enter a valid quote amount.');
      return;
    }
    setActionLoading(request.id);
    try {
      await api.post(`/api/v1/service-requests/${request.id}/quote`, {
        amount,
      });
      await fetchDashboardData();
    } catch (error: any) {
      window.alert(error?.error?.message || 'Could not update the quote.');
    } finally {
      setActionLoading(null);
    }
  };

  const toggleAvailability = async () => {
    if (!profile) return;
    try {
      await api.put('/api/v1/workers/me/profile', {
        isAvailable: !profile.isAvailable,
      });
      setProfile((prev) =>
        prev ? { ...prev, isAvailable: !prev.isAvailable } : null,
      );
    } catch (error) {
      console.error('Failed to toggle availability:', error);
    }
  };

  if (authLoading || isLoading) {
    return <DashboardSkeleton />;
  }

  if (!profile) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-12 text-center">
            <h3 className="text-lg font-semibold mb-2">
              Worker profile not found
            </h3>
            <Button onClick={() => router.push('/worker/register')}>
              Register as Worker
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const pendingRequests = requests.filter((r) => r.status === 'PENDING');
  const activeRequests = requests.filter((r) =>
    ['ACCEPTED', 'IN_PROGRESS'].includes(r.status),
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
      {showRegisteredNotice && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <CheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-600" />
          <div className="flex-1">
            <p className="text-sm font-medium text-emerald-900">
              Aadhaar details submitted
            </p>
            <p className="mt-0.5 text-xs text-emerald-700">
              Your documents will be verified within 24-48 hours.
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setShowRegisteredNotice(false)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header Hero */}
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-border/70 bg-gradient-to-r from-primary/[0.06] via-card to-amber-500/[0.05] p-5 shadow-sm sm:mb-8 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <LayoutDashboard className="size-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                Welcome back, {user?.firstName}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  profile.isAvailable
                    ? 'bg-emerald-500/15 text-emerald-700'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    profile.isAvailable
                      ? 'bg-emerald-500'
                      : 'bg-muted-foreground/50'
                  }`}
                />
                {profile.isAvailable ? 'Online for jobs' : 'Paused'}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Manage incoming requests, open leads, and your active schedule.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <Button
            variant="outline"
            onClick={() => router.push('/workers')}
          >
            <Search className="mr-1.5 h-4 w-4" />
            Browse Workers
          </Button>
          <Button
            variant="outline"
            onClick={() => router.push('/worker/subscription')}
          >
            <Crown className="mr-1.5 h-4 w-4 text-amber-500" />
            Pro Plans
          </Button>
          <Button
            variant={profile.isAvailable ? 'default' : 'outline'}
            onClick={toggleAvailability}
          >
            {profile.isAvailable ? 'Available' : 'Unavailable'}
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Settings"
            onClick={() => router.push('/worker/dashboard/settings')}
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          {
            label: 'Pending requests',
            value: stats?.pendingRequests ?? 0,
            icon: Clock,
            tone: 'bg-amber-500/10 text-amber-600',
          },
          {
            label: 'Active jobs',
            value: stats?.activeRequests ?? 0,
            icon: ClipboardList,
            tone: 'bg-primary/10 text-primary',
          },
          {
            label: 'Completed jobs',
            value: stats?.completedJobs ?? 0,
            icon: CheckCircle,
            tone: 'bg-emerald-500/10 text-emerald-600',
          },
          {
            label: 'Average rating',
            value: (stats?.averageRating ?? 0).toFixed(1),
            icon: TrendingUp,
            tone: 'bg-indigo-500/10 text-indigo-600',
            suffix: <Star className="size-4 fill-chart-3 text-chart-3" />,
          },
        ].map((item) => (
          <Card
            key={item.label}
            className="rounded-2xl border-border/70 shadow-sm"
          >
            <CardContent className="flex items-center justify-between gap-3 p-4 sm:p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                  {item.label}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold tracking-tight">
                  {item.value}
                  {item.suffix}
                </p>
              </div>
              <div
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}
              >
                <item.icon className="size-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Compact Analytics Summary Strip */}
      {analytics && (
        <div className="mb-6 grid grid-cols-2 divide-y divide-border/60 rounded-2xl border border-border/70 bg-card shadow-sm sm:mb-8 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3.5 sm:px-5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Eye className="size-3.5" /> Profile views (7d)
            </p>
            <p className="mt-1 text-lg font-bold">
              {analytics.profileViewsLast7Days}
            </p>
          </div>
          <div className="px-4 py-3.5 sm:px-5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Phone className="size-3.5" /> Calls logged (7d)
            </p>
            <p className="mt-1 text-lg font-bold">{analytics.callsLast7Days}</p>
          </div>
          <div className="px-4 py-3.5 sm:px-5">
            <p className="text-xs font-medium text-muted-foreground">
              Acceptance rate
            </p>
            <p className="mt-1 text-lg font-bold">
              {analytics.acceptanceRate}%
            </p>
          </div>
          <div className="px-4 py-3.5 sm:px-5">
            <p className="text-xs font-medium text-muted-foreground">
              Est. earnings
            </p>
            <p className="mt-1 text-lg font-bold text-emerald-700">
              ₹{Math.round(analytics.estimatedEarnings)}
            </p>
          </div>
        </div>
      )}

      {/* Open Broadcast Leads Nearby */}
      {!isLoading && openLeads.length === 0 && !openLeadsError && (
        <Card className="mb-6 border-dashed border-border/80 sm:mb-8">
          <CardContent className="flex flex-col items-center gap-1 py-8 text-center">
            <MapPin className="size-6 text-muted-foreground/60" />
            <p className="mt-1 text-sm font-medium">
              No open jobs inside your service radius
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              Jobs farther away are not shown because you cannot reach them in
              time. Widen your radius in{' '}
              <a
                href="/worker/dashboard/settings"
                className="font-medium text-primary hover:underline"
              >
                settings
              </a>{' '}
              to see more leads.
            </p>
          </CardContent>
        </Card>
      )}
      {openLeads.length > 0 && (
        <Card className="mb-6 border-primary/25 bg-primary/[0.02] sm:mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Zap className="size-4 text-primary" />
              Open leads in your area ({openLeads.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {openLeads.map((lead) => (
              <div
                key={lead.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-card p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                      {lead.profession.name}
                      {lead.distanceKm != null
                        ? ` · ${lead.distanceKm} km`
                        : ''}
                    </span>
                    <Badge
                      variant={
                        lead.urgency === 'EMERGENCY'
                          ? 'destructive'
                          : lead.urgency === 'URGENT'
                          ? 'warning'
                          : 'secondary'
                      }
                    >
                      {lead.urgency}
                    </Badge>
                  </div>
                  <p className="mt-1 font-medium">{lead.title}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {lead.description}
                  </p>
                  {lead.sitePhotos && lead.sitePhotos.length > 0 && (
                    <div className="mt-2">
                      <PhotoGallery
                        photos={lead.sitePhotos}
                        label="Site photos"
                      />
                    </div>
                  )}
                </div>
                {quotingLeadId === lead.id ? (
                  <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'FIXED' as const, label: 'Fixed price' },
                        { id: 'HOURLY' as const, label: 'Hourly' },
                        { id: 'VISIT' as const, label: 'Visit fee' },
                      ].map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={quoteBidType === option.id}
                          onClick={() => setQuoteBidType(option.id)}
                          className={`h-8 rounded-lg border px-1.5 text-xs font-medium transition-colors ${
                            quoteBidType === option.id
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-input bg-background text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min="1"
                        placeholder="Amount (₹)"
                        value={quoteAmount}
                        onChange={(e) => setQuoteAmount(e.target.value)}
                        className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm"
                      />
                      <input
                        type="number"
                        min="1"
                        max="24"
                        placeholder="Est. hours"
                        value={quoteHours}
                        onChange={(e) => setQuoteHours(e.target.value)}
                        className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Short note (optional, e.g. arrival time)"
                      value={quoteNote}
                      onChange={(e) => setQuoteNote(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                    />
                    {quoteError && (
                      <p className="text-xs text-destructive">{quoteError}</p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => void handleSendQuote(lead.id)}
                        disabled={actionLoading === lead.id}
                      >
                        {actionLoading === lead.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          'Submit quote'
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setQuotingLeadId(null);
                          setQuoteError('');
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      variant={quoteSentIds[lead.id] ? 'outline' : 'default'}
                      onClick={() => {
                        setQuotingLeadId(lead.id);
                        setQuoteAmount(
                          quoteSentIds[lead.id]
                            ? String(quoteSentIds[lead.id])
                            : '',
                        );
                        setQuoteError('');
                      }}
                    >
                      {quoteSentIds[lead.id]
                        ? `Quote sent: ₹${quoteSentIds[lead.id]} (Update)`
                        : 'Send quote'}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Main Workspace */}
        <div className="space-y-6 lg:col-span-8">
          {/* Active Jobs */}
          <Card className="rounded-2xl border-border/70 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ClipboardList className="size-4.5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    Active jobs
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Ongoing &amp; upcoming confirmed bookings
                  </p>
                </div>
              </div>
              <Badge variant="secondary" className="rounded-full px-2.5">
                {activeRequests.length}
              </Badge>
            </CardHeader>
            <CardContent>
              {activeRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/20 py-10 text-center">
                  <ClipboardList className="size-7 text-muted-foreground/50" />
                  <p className="mt-2.5 text-sm font-medium">
                    No active jobs right now
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Accept a pending request below or quote an open lead above
                    to get started.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {activeRequests.map((request) => (
                    <div
                      key={request.id}
                      className="space-y-3 rounded-xl border border-border/80 bg-card p-4 transition-colors hover:border-primary/30"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">
                              {request.user?.firstName ?? 'Customer'}{' '}
                              {request.user?.lastName ?? ''}
                            </p>
                            <Badge
                              variant={
                                request.status === 'ACCEPTED'
                                  ? 'secondary'
                                  : 'default'
                              }
                            >
                              {request.status === 'ACCEPTED'
                                ? 'Accepted'
                                : 'In Progress'}
                            </Badge>
                            <Badge
                              variant={
                                request.verificationMode === 'QUICK'
                                  ? 'outline'
                                  : 'secondary'
                              }
                            >
                              {request.verificationMode === 'QUICK'
                                ? 'Quick · no OTP'
                                : 'OTP verified'}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {request.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MapPin className="size-3.5 shrink-0 text-primary/70" />
                        <span className="truncate">
                          {request.serviceAddress || 'Address not provided'}
                        </span>
                      </div>
                      {request.sitePhotos && request.sitePhotos.length > 0 && (
                        <PhotoGallery
                          photos={request.sitePhotos}
                          label="Site photos"
                        />
                      )}
                      <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                        {request.status === 'ACCEPTED' && (
                          <Button
                            size="sm"
                            onClick={() => handleAction(request.id, 'start')}
                            disabled={actionLoading === request.id}
                          >
                            Start Work
                          </Button>
                        )}
                        {request.status === 'ACCEPTED' && (
                          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/40 px-2 py-1">
                            <span className="mr-1 text-[11px] font-medium text-muted-foreground">
                              {request.arrivalNotifiedAt
                                ? 'Arrived'
                                : request.enRouteAt
                                ? `ETA ~${request.etaMinutes ?? 15}m`
                                : 'On my way:'}
                            </span>
                            {[15, 30, 45].map((mins) => (
                              <button
                                key={mins}
                                type="button"
                                disabled={actionLoading === request.id}
                                onClick={() =>
                                  void sendOnMyWay(request.id, mins)
                                }
                                className={`rounded px-1.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                  request.enRouteAt &&
                                  request.etaMinutes === mins
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-background text-foreground hover:bg-primary/10 hover:text-primary'
                                }`}
                              >
                                {mins}m
                              </button>
                            ))}
                          </div>
                        )}
                        {request.status === 'ACCEPTED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setTravelTarget(request);
                              setTravelEta(String(request.etaMinutes || 15));
                              setTravelVehicle(request.vehicleDetails || '');
                            }}
                            disabled={actionLoading === request.id}
                          >
                            <Navigation className="mr-1.5 size-3.5" />
                            {request.enRouteAt
                              ? 'Update travel'
                              : 'Start travel'}
                          </Button>
                        )}
                        {request.status === 'ACCEPTED' &&
                          request.enRouteAt &&
                          !request.arrivalNotifiedAt && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-emerald-500/40 text-emerald-700 hover:bg-emerald-50"
                              onClick={() => void markArrived(request.id)}
                              disabled={actionLoading === request.id}
                            >
                              <CheckCircle className="mr-1.5 size-3.5" />
                              I&apos;ve arrived
                            </Button>
                          )}
                        {(request.status === 'ACCEPTED' ||
                          request.status === 'IN_PROGRESS') && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEstimateTarget(request)}
                            disabled={actionLoading === request.id}
                          >
                            <FileText className="mr-1.5 size-3.5" />
                            Digital estimate
                          </Button>
                        )}
                        {request.status === 'IN_PROGRESS' && (
                          <Button
                            size="sm"
                            onClick={() => handleAction(request.id, 'complete')}
                            disabled={actionLoading === request.id}
                          >
                            Mark Complete
                          </Button>
                        )}
                        {request.status === 'ACCEPTED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void updateQuote(request)}
                            disabled={actionLoading === request.id}
                          >
                            <Pencil className="mr-1.5 size-3.5" />
                            Update quote
                          </Button>
                        )}
                        {request.user?.phone && (
                          <Button size="sm" variant="outline" asChild>
                            <a href={`tel:${request.user.phone}`}>
                              <Phone className="mr-1.5 size-3.5" />
                              Call
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pending Requests */}
          <Card className="rounded-2xl border-border/70 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                  <Clock className="size-4.5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    Pending requests
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Direct customer invitations awaiting reply
                  </p>
                </div>
              </div>
              <Badge variant="secondary" className="rounded-full px-2.5">
                {pendingRequests.length}
              </Badge>
            </CardHeader>
            <CardContent>
              {pendingRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/20 py-9 text-center">
                  <Clock className="size-6 text-muted-foreground/50" />
                  <p className="mt-2 text-sm font-medium">
                    No pending direct requests
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    New bookings from customers will show up here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {pendingRequests.slice(0, 5).map((request) => (
                    <div
                      key={request.id}
                      className="space-y-3 rounded-xl border border-border/80 bg-card p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {request.user?.firstName ?? 'Customer'}{' '}
                            {request.user?.lastName ?? ''}
                          </p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {request.description}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {new Date(request.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MapPin className="size-3.5 shrink-0 text-primary/70" />
                        <span className="truncate">
                          {request.serviceAddress || 'Address not provided'}
                        </span>
                      </div>
                      {request.sitePhotos && request.sitePhotos.length > 0 && (
                        <PhotoGallery
                          photos={request.sitePhotos}
                          label="Site photos"
                        />
                      )}
                      <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                        <Button
                          size="sm"
                          onClick={() => handleAction(request.id, 'accept')}
                          disabled={actionLoading === request.id}
                        >
                          {actionLoading === request.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            'Accept'
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAction(request.id, 'reject')}
                          disabled={actionLoading === request.id}
                        >
                          Reject
                        </Button>
                        {request.user?.phone && (
                          <Button size="sm" variant="ghost" asChild>
                            <a href={`tel:${request.user.phone}`}>
                              <Phone className="mr-1.5 size-3.5" />
                              Call
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Reviews */}
          <Card className="rounded-2xl border-border/70 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                  <MessageCircle className="size-4.5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    Customer reviews
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Feedback from completed jobs
                  </p>
                </div>
              </div>
              <Badge
                variant="outline"
                className="gap-1 rounded-full border-amber-200 bg-amber-50 text-amber-900"
              >
                <Star className="size-3.5 fill-amber-500 text-amber-500" />
                {(stats?.averageRating ?? 0).toFixed(1)} · {reviews.length}
              </Badge>
            </CardHeader>
            <CardContent>
              {reviews.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/20 py-9 text-center">
                  <Star className="size-6 text-muted-foreground/50" />
                  <p className="mt-2 text-sm font-medium">No reviews yet</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Complete jobs to start building customer ratings.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map((review) => (
                    <div
                      key={review.id}
                      className="rounded-xl border border-border/70 bg-muted/20 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {review.authorName}
                          </span>
                          {review.status !== 'APPROVED' && (
                            <Badge variant="secondary">{review.status}</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={
                                i < review.rating
                                  ? 'size-3.5 fill-amber-400 text-amber-400'
                                  : 'size-3.5 text-muted'
                              }
                            />
                          ))}
                        </div>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </p>
                      {review.title && (
                        <p className="mt-2 text-sm font-medium">
                          {review.title}
                        </p>
                      )}
                      {review.comment && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {review.comment}
                        </p>
                      )}

                      {review.workerResponse ? (
                        <div className="mt-3 rounded-lg border-l-2 border-primary/40 bg-background/80 px-3 py-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                            Your reply
                          </p>
                          <p className="mt-0.5 text-sm">
                            {review.workerResponse}
                          </p>
                        </div>
                      ) : review.status === 'APPROVED' ? (
                        respondTarget === review.id ? (
                          <div className="mt-3 space-y-2">
                            <div className="flex flex-wrap gap-1.5">
                              {(language === 'hi'
                                ? [
                                    'आपकी समीक्षा के लिए बहुत धन्यवाद!',
                                    'आपके साथ काम करके अच्छा लगा।',
                                    'आपकी प्रतिक्रिया के लिए धन्यवाद।',
                                  ]
                                : [
                                    'Thank you for your kind review!',
                                    'Glad I could help!',
                                    'Appreciate your feedback.',
                                  ]
                              ).map((chip) => (
                                <button
                                  key={chip}
                                  type="button"
                                  onClick={() => setRespondText(chip)}
                                  className="rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs text-foreground transition-colors hover:bg-muted"
                                >
                                  {chip}
                                </button>
                              ))}
                            </div>
                            <textarea
                              lang={language === 'hi' ? 'hi' : 'en'}
                              value={respondText}
                              onChange={(e) => setRespondText(e.target.value)}
                              maxLength={500}
                              placeholder={
                                language === 'hi'
                                  ? 'ग्राहक को हिंदी या अंग्रेज़ी में धन्यवाद या जवाब लिखें...'
                                  : 'Thank the customer or share a note...'
                              }
                              className="min-h-[80px] w-full rounded-lg border border-input bg-background p-3 text-sm"
                            />
                            {respondError && (
                              <p className="text-xs text-destructive">
                                {respondError}
                              </p>
                            )}
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRespondTarget(null);
                                  setRespondText('');
                                  setRespondError('');
                                }}
                                disabled={respondLoading}
                              >
                                {language === 'hi' ? 'रद्द करें' : 'Cancel'}
                              </Button>
                              <Button
                                size="sm"
                                onClick={submitResponse}
                                disabled={respondLoading}
                              >
                                {respondLoading ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : language === 'hi' ? (
                                  'जवाब भेजें'
                                ) : (
                                  'Post reply'
                                )}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-3"
                            onClick={() => {
                              setRespondTarget(review.id);
                              setRespondText('');
                              setRespondError('');
                            }}
                          >
                            Reply
                          </Button>
                        )
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar: Pro Plans + Profile */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Pro Plans Card */}
          <Card className="overflow-hidden rounded-2xl border-primary/25 bg-gradient-to-br from-primary/[0.06] via-card to-amber-500/[0.06] shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Crown className="size-4 text-amber-500" />
                  MistriPe Pro
                </div>
                {subStatus?.status === 'ACTIVE' &&
                subStatus.daysRemaining > 0 ? (
                  <Badge variant="success" className="gap-1">
                    <CheckCircle className="size-3" />
                    Active
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1">
                    <Sparkles className="size-3 text-amber-500" />
                    Upgrade
                  </Badge>
                )}
              </div>
              <CardTitle className="mt-1 text-lg">
                {subStatus?.status === 'ACTIVE' && subStatus.daysRemaining > 0
                  ? `${subStatus.planName} Plan`
                  : 'Boost your profile visibility'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {subStatus?.status === 'ACTIVE' && subStatus.daysRemaining > 0 ? (
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                  <p className="font-semibold">
                    {subStatus.daysRemaining} days remaining
                  </p>
                  <p className="mt-0.5 text-emerald-800/80">
                    Active until{' '}
                    {new Date(subStatus.endsAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
              ) : (
                <ul className="space-y-2 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 shrink-0 text-emerald-600" />
                    Priority placement in local searches
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 shrink-0 text-emerald-600" />
                    Instant alerts on nearby open leads
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 shrink-0 text-emerald-600" />
                    Full 7-day profile &amp; call analytics
                  </li>
                </ul>
              )}
              <Button
                className="w-full"
                onClick={() => router.push('/worker/subscription')}
              >
                {subStatus?.status === 'ACTIVE' && subStatus.daysRemaining > 0
                  ? 'Manage Pro Plan'
                  : 'Explore Pro Plans'}
                <ArrowRight className="ml-1.5 size-4" />
              </Button>
            </CardContent>
          </Card>

          {/* Your Profile Card */}
          <Card className="overflow-hidden rounded-2xl border-border/70 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-4">
              <div>
                <CardTitle className="text-base font-semibold">
                  Your profile
                </CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Services &amp; trust status
                </p>
              </div>
              <Badge
                variant={
                  profile.verificationStatus === 'VERIFIED'
                    ? 'success'
                    : 'secondary'
                }
                className="shrink-0"
              >
                {profile.verificationStatus === 'VERIFIED' ? (
                  <VerifiedBadge size={14} className="mr-1" />
                ) : (
                  <ShieldCheck className="mr-1 size-3.5" />
                )}
                {profile.verificationStatus === 'VERIFIED'
                  ? 'Verified'
                  : profile.verificationStatus}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {profile.professions.map((profession) => (
                  <Badge
                    key={profession.id}
                    variant={profession.isPrimary ? 'default' : 'secondary'}
                    className="rounded-full px-2.5 py-0.5 text-xs"
                  >
                    {profession.name}
                    {profession.isPrimary && (
                      <span className="ml-1 opacity-80">· Primary</span>
                    )}
                  </Badge>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  {
                    label: 'Hourly rate',
                    value: `₹${profile.hourlyRate}/hr`,
                    icon: TrendingUp,
                  },
                  {
                    label: 'Radius',
                    value: `${profile.serviceRadius} km`,
                    icon: MapPin,
                  },
                  {
                    label: 'Experience',
                    value: `${profile.experience} ${
                      profile.experience === 1 ? 'yr' : 'yrs'
                    }`,
                    icon: Calendar,
                  },
                  {
                    label: 'Trust score',
                    value: stats?.trustScore.toFixed(2) ?? '0.00',
                    icon: Star,
                  },
                ].map(({ label, value, icon: Icon }) => (
                  <div
                    key={label}
                    className="min-w-0 rounded-xl border border-border/70 bg-muted/35 p-3"
                  >
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Icon
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                    </div>
                    <p className="mt-1 truncate text-base font-bold tracking-tight">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-border/70 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/worker/dashboard/settings')}
                >
                  <Pencil className="mr-1.5 size-3.5" />
                  Edit profile
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/worker/documents')}
                >
                  <ShieldCheck className="mr-1.5 size-3.5" />
                  Documents
                </Button>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      <Dialog
        open={Boolean(stageRequest && stageAction)}
        onOpenChange={(open) => {
          if (!open && actionLoading !== stageRequest?.id) {
            setStageRequest(null);
            setStageAction(null);
          }
        }}
      >
        {stageRequest && stageAction && (
          <DialogContent
            className="max-w-md"
            closeDisabled={actionLoading === stageRequest.id}
            onEscapeKeyDown={(event) => {
              if (actionLoading === stageRequest.id) event.preventDefault();
            }}
            onInteractOutside={(event) => {
              if (actionLoading === stageRequest.id) event.preventDefault();
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {stageAction === 'start'
                  ? 'Verify check-in'
                  : 'Verify check-out'}
              </DialogTitle>
              <DialogDescription>
                {stageRequest.verificationMode === 'QUICK'
                  ? 'Quick mode was explicitly selected for this booking. The service time will still be recorded without OTP verification.'
                  : `Ask the customer for their 4-digit ${
                      stageAction === 'start' ? 'check-in' : 'check-out'
                    } code.`}
              </DialogDescription>
            </DialogHeader>

            <DialogBody className="space-y-4">
              {stageRequest.verificationMode !== 'QUICK' && (
                <label
                  className="block text-sm font-medium"
                  htmlFor="stage-otp"
                >
                  Customer OTP
                  <input
                    id="stage-otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={4}
                    value={stageOtp}
                    onChange={(event) =>
                      setStageOtp(
                        event.target.value.replace(/\D/g, '').slice(0, 4),
                      )
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-center font-mono text-lg tracking-[0.4em]"
                    placeholder="••••"
                  />
                </label>
              )}
              {stageAction === 'complete' && (
                <label
                  className="block text-sm font-medium"
                  htmlFor="final-price"
                >
                  Final service price (₹)
                  <input
                    id="final-price"
                    type="number"
                    min="0"
                    step="1"
                    value={finalPrice}
                    onChange={(event) => setFinalPrice(event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3"
                  />
                </label>
              )}
              <p className="text-xs text-muted-foreground">
                Verification confirms a service milestone only; it is not proof
                of physical safety.
              </p>
              {stageError && (
                <p role="alert" className="text-sm text-destructive">
                  {stageError}
                </p>
              )}
            </DialogBody>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setStageRequest(null);
                  setStageAction(null);
                }}
                disabled={actionLoading === stageRequest.id}
              >
                Cancel
              </Button>
              <Button
                onClick={submitStageAction}
                disabled={actionLoading === stageRequest.id}
              >
                {actionLoading === stageRequest.id ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : stageAction === 'start' ? (
                  'Confirm check-in'
                ) : (
                  'Confirm check-out'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <Dialog
        open={Boolean(travelTarget)}
        onOpenChange={(open) => {
          if (!open && !travelBusy) setTravelTarget(null);
        }}
      >
        {travelTarget && (
          <DialogContent className="max-w-md" closeDisabled={travelBusy}>
            <DialogHeader>
              <div className="flex items-center gap-2">
                <Navigation className="size-4 text-primary" />
                <DialogTitle>Start travelling &amp; share live GPS</DialogTitle>
              </div>
              <DialogDescription>
                Share your live location, ETA, and vehicle details with the
                customer.
              </DialogDescription>
            </DialogHeader>
            <DialogBody className="space-y-4">
              <Field>
                <FieldLabel htmlFor="travel-eta">
                  Estimated arrival (minutes)
                </FieldLabel>
                <Input
                  id="travel-eta"
                  type="number"
                  min="1"
                  max="180"
                  value={travelEta}
                  onChange={(e) => setTravelEta(e.target.value)}
                  className="h-10"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="travel-vehicle">
                  <span className="inline-flex items-center gap-1.5">
                    <Car className="size-3.5 text-muted-foreground" />
                    Vehicle details (optional)
                  </span>
                </FieldLabel>
                <Input
                  id="travel-vehicle"
                  placeholder="e.g. Honda Activa · UP78 AB 1234"
                  value={travelVehicle}
                  onChange={(e) => setTravelVehicle(e.target.value)}
                  maxLength={200}
                  className="h-10"
                />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setTravelTarget(null)}
                disabled={travelBusy}
              >
                Cancel
              </Button>
              <Button onClick={startLiveTravel} disabled={travelBusy}>
                {travelBusy ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Navigation className="mr-1.5 size-4" />
                )}
                Start live tracking
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <DigitalEstimateModal
        open={Boolean(estimateTarget)}
        request={estimateTarget}
        role="worker"
        onOpenChange={(open) => {
          if (!open) setEstimateTarget(null);
        }}
        onSuccess={() => {
          void fetchDashboardData();
        }}
      />
    </div>
  );
}
