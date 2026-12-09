'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ClipboardList,
  Clock,
  CheckCircle,
  XCircle,
  Star,
  TrendingUp,
  Calendar,
  Settings,
  Loader2,
  Phone,
  MapPin,
  X,
  MessageCircle,
  Pencil,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/design/ui';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/design/ui';
import { Badge } from '@/components/design/ui';
import { VerifiedBadge } from '@/components/design/verified-badge';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';

interface WorkerStats {
  pendingRequests: number;
  activeRequests: number;
  completedJobs: number;
  averageRating: number;
  totalReviews: number;
  totalEarnings: number;
  trustScore: number;
}

interface ServiceRequest {
  id: string;
  requestNumber?: string;
  status: string;
  description: string;
  title?: string;
  scheduledDate?: string;
  serviceAddress?: string;
  createdAt: string;
  estimatedPrice?: number;
  verificationMode?: 'VERIFIED' | 'QUICK';
  user: {
    firstName: string;
    lastName?: string;
    phone: string;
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
  const { user, isAuthenticated, isLoading: authLoading, hydrated } = useAuthStore();
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [stats, setStats] = useState<WorkerStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  // Shown only after the registration form was actually submitted.
  const [showRegisteredNotice, setShowRegisteredNotice] = useState(false);
  const [stageRequest, setStageRequest] = useState<ServiceRequest | null>(null);
  const [stageAction, setStageAction] = useState<'start' | 'complete' | null>(null);
  const [stageOtp, setStageOtp] = useState('');
  const [finalPrice, setFinalPrice] = useState('');
  const [stageError, setStageError] = useState('');

  // Reviews received from customers
  const [reviews, setReviews] = useState<any[]>([]);
  const [respondTarget, setRespondTarget] = useState<string | null>(null);
  const [respondText, setRespondText] = useState('');
  const [respondError, setRespondError] = useState('');
  const [respondLoading, setRespondLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (new URLSearchParams(window.location.search).get('registered') === 'true') {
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
      const [profileOutcome, requestsOutcome] = await Promise.allSettled([
        api.get<WorkerProfile>('/api/v1/workers/me/profile'),
        api.get<{ items: ServiceRequest[] }>('/api/v1/service-requests/worker-requests'),
      ]);

      const profileRes = profileOutcome.status === 'fulfilled' ? profileOutcome.value : null;
      const requestsRes = requestsOutcome.status === 'fulfilled' ? requestsOutcome.value : null;

      if (profileRes?.success && profileRes.data) {
        setProfile(profileRes.data);
        // Calculate stats from profile
        setStats({
          pendingRequests: 0,
          activeRequests: 0,
          completedJobs: (profileRes.data as any).completedJobs || 0,
          averageRating: (profileRes.data as any).averageRating || 0,
          totalReviews: (profileRes.data as any).totalReviews || 0,
          totalEarnings: 0,
          trustScore: (profileRes.data as any).trustScore || 0,
        });
      }

      if (requestsRes?.success && requestsRes.data) {
        setRequests(requestsRes.data.items || []);
        // Update stats with request counts
        const pending = requestsRes.data.items?.filter((r) => r.status === 'PENDING').length || 0;
        const active = requestsRes.data.items?.filter((r) =>
          ['ACCEPTED', 'IN_PROGRESS'].includes(r.status)
        ).length || 0;
        setStats((prev) =>
          prev ? { ...prev, pendingRequests: pending, activeRequests: active } : null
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
      const response = await api.get<any[]>('/api/v1/reviews/received?limit=20');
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
      await api.post(`/api/v1/reviews/${respondTarget}/respond`, { response: trimmed });
      setRespondTarget(null);
      setRespondText('');
      fetchReviews();
    } catch (err: any) {
      setRespondError(err.error?.message || 'Failed to add your response');
    } finally {
      setRespondLoading(false);
    }
  };

  const handleAction = async (requestId: string, action: 'accept' | 'reject' | 'start' | 'complete') => {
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
      fetchDashboardData();
    } catch (error) {
      console.error(`Failed to ${action} request:`, error);
    } finally {
      setActionLoading(null);
    }
  };

  const submitStageAction = async () => {
    if (!stageRequest || !stageAction) return;
    if (stageRequest.verificationMode !== 'QUICK' && !/^\d{4}$/.test(stageOtp)) {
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
      const payload = stageAction === 'start'
        ? { otp: stageRequest.verificationMode === 'QUICK' ? undefined : stageOtp }
        : {
            otp: stageRequest.verificationMode === 'QUICK' ? undefined : stageOtp,
            finalPrice: price,
          };
      await api.post(`/api/v1/service-requests/${stageRequest.id}/${stageAction}`, payload);
      setStageRequest(null);
      setStageAction(null);
      fetchDashboardData();
    } catch (error: any) {
      setStageError(error?.error?.message || `Could not ${stageAction === 'start' ? 'check in' : 'check out'}.`);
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
      setProfile((prev) => (prev ? { ...prev, isAvailable: !prev.isAvailable } : null));
    } catch (error) {
      console.error('Failed to toggle availability:', error);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="container py-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-12 text-center">
            <h3 className="text-lg font-semibold mb-2">Worker profile not found</h3>
            <Button onClick={() => router.push('/worker/register')}>
              Register as Worker
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const pendingRequests = requests.filter((r) => r.status === 'PENDING');
  const activeRequests = requests.filter((r) => ['ACCEPTED', 'IN_PROGRESS'].includes(r.status));

  return (
    <div className="container py-8">
      {showRegisteredNotice && (
        <div className="mb-6 bg-green-50 border border-green-100 rounded-xl p-4 flex items-start gap-3">
          <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium text-green-800">
              Aadhaar details submitted
            </p>
            <p className="text-xs text-green-700 mt-0.5">
              Your documents will be verified within 24-48 hours.
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setShowRegisteredNotice(false)}
            className="text-green-700 hover:text-green-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <LayoutDashboard className="h-7 w-7 shrink-0 text-primary sm:h-8 sm:w-8" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Worker Dashboard
            </h1>
            <p className="text-muted-foreground">
              Welcome back, {user?.firstName}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant={profile.isAvailable ? 'default' : 'outline'}
            onClick={toggleAvailability}
          >
            {profile.isAvailable ? 'Available' : 'Unavailable'}
          </Button>
          <Button variant="outline" onClick={() => router.push('/worker/dashboard/settings')}>
            <Settings className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-4 lg:grid-cols-4">
        {[
          { label: 'Pending requests', value: stats?.pendingRequests ?? 0, icon: Clock },
          { label: 'Active jobs', value: stats?.activeRequests ?? 0, icon: ClipboardList },
          { label: 'Completed', value: stats?.completedJobs ?? 0, icon: CheckCircle },
          {
            label: 'Rating',
            value: (stats?.averageRating ?? 0).toFixed(1),
            icon: TrendingUp,
            suffix: <Star className="size-4 fill-chart-3 text-chart-3" />,
          },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="flex flex-col gap-1 p-4 sm:p-5">
              <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                {item.label}
              </p>
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-2xl font-semibold tracking-tight">
                  {item.value}
                  {item.suffix}
                </p>
                <item.icon className="size-5 shrink-0 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Requests */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="size-4 text-muted-foreground" />
              Pending requests ({pendingRequests.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pendingRequests.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No pending requests yet.
              </p>
            ) : (
              <div className="space-y-4">
                {pendingRequests.slice(0, 5).map((request) => (
                  <div
                    key={request.id}
                    className="space-y-3 rounded-lg border border-border p-3 sm:p-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium">
                          {request.user.firstName} {request.user.lastName}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {request.description}
                        </p>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(request.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="w-3 h-3" />
                      {request.serviceAddress || 'Address not provided'}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleAction(request.id, 'accept')}
                        disabled={actionLoading === request.id}
                      >
                        {actionLoading === request.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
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
                      <Button size="sm" variant="ghost" asChild>
                        <a href={`tel:${request.user.phone}`}>
                          <Phone className="w-4 h-4" />
                        </a>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Active Jobs */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5" />
              Active jobs ({activeRequests.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activeRequests.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No active jobs
              </p>
            ) : (
              <div className="space-y-4">
                {activeRequests.map((request) => (
                  <div
                    key={request.id}
                    className="space-y-3 rounded-lg border border-border p-3 sm:p-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium">
                            {request.user.firstName} {request.user.lastName}
                          </p>
                          <Badge
                            variant={request.status === 'ACCEPTED' ? 'secondary' : 'default'}
                          >
                            {request.status === 'ACCEPTED' ? 'Accepted' : 'In Progress'}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {request.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="w-3 h-3" />
                      {request.serviceAddress || 'Address not provided'}
                    </div>
                    <div className="flex gap-2">
                      {request.status === 'ACCEPTED' && (
                        <Button
                          size="sm"
                          onClick={() => handleAction(request.id, 'start')}
                          disabled={actionLoading === request.id}
                        >
                          Start Work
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
                      {(request.status === 'ACCEPTED' || request.status === 'IN_PROGRESS') && (
                        <Badge variant={request.verificationMode === 'QUICK' ? 'outline' : 'secondary'}>
                          {request.verificationMode === 'QUICK' ? 'Quick · no OTP' : 'OTP verified mode'}
                        </Badge>
                      )}
                      <Button size="sm" variant="outline" asChild>
                        <a href={`tel:${request.user.phone}`}>
                          <Phone className="w-4 h-4 mr-1" />
                          Call
                        </a>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Profile Summary */}
      <Card className="mt-6 overflow-hidden sm:mt-8">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-4">
          <div>
            <CardTitle>Your profile</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Your services and professional details
            </p>
          </div>
          <Badge
            variant={profile.verificationStatus === 'VERIFIED' ? 'success' : 'secondary'}
            className="shrink-0"
          >
            {profile.verificationStatus === 'VERIFIED' ? (
              <VerifiedBadge size={14} className="mr-1" />
            ) : (
              <ShieldCheck className="mr-1 size-3.5" />
            )}
            {profile.verificationStatus === 'VERIFIED' ? 'Verified' : profile.verificationStatus}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-5">
          <section aria-label="Your professions">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Professions
            </p>
            <div className="flex flex-wrap gap-2">
              {profile.professions.map((profession) => (
                <Badge
                  key={profession.id}
                  variant={profession.isPrimary ? 'default' : 'secondary'}
                  className="rounded-full px-3 py-1"
                >
                  {profession.name}
                  {profession.isPrimary && <span className="ml-1 opacity-80">· Primary</span>}
                </Badge>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Hourly rate', value: `₹${profile.hourlyRate}/hr`, icon: TrendingUp },
              { label: 'Service radius', value: `${profile.serviceRadius} km`, icon: MapPin },
              {
                label: 'Experience',
                value: `${profile.experience} ${profile.experience === 1 ? 'year' : 'years'}`,
                icon: Calendar,
              },
              { label: 'Trust score', value: stats?.trustScore.toFixed(2) ?? '0.00', icon: Star },
            ].map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="min-w-0 rounded-xl border border-border bg-muted/50 p-3 sm:p-4"
              >
                <Icon className="mb-3 size-4 text-primary" aria-hidden="true" />
                <p className="truncate text-lg font-semibold tracking-tight sm:text-xl">{value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>

          <div className="flex gap-2 border-t border-border pt-4">
            <Button
              variant="outline"
              size="sm"
              className="min-w-0 flex-1 sm:flex-none"
              onClick={() => router.push('/worker/dashboard/settings')}
            >
              <Pencil className="size-4" />
              Edit profile
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="min-w-0 flex-1 sm:flex-none"
              onClick={() => router.push('/worker/documents')}
            >
              <ShieldCheck className="size-4" />
              Documents
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Reviews from customers */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-primary" />
            Reviews ({reviews.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reviews yet.</p>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <div key={review.id} className="border-b pb-4 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{review.authorName}</span>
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
                              ? 'w-4 h-4 fill-yellow-400 text-yellow-400'
                              : 'w-4 h-4 text-muted'
                          }
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">
                    {new Date(review.createdAt).toLocaleDateString()}
                  </p>
                  {review.title && <p className="text-sm font-medium">{review.title}</p>}
                  {review.comment && (
                    <p className="text-sm text-muted-foreground mt-1">{review.comment}</p>
                  )}

                  {review.workerResponse ? (
                    <div className="mt-3 pl-3 border-l-2 border-primary/30">
                      <p className="text-xs font-medium text-muted-foreground">Your response</p>
                      <p className="text-sm mt-1">{review.workerResponse}</p>
                    </div>
                  ) : review.status === 'APPROVED' ? (
                    respondTarget === review.id ? (
                      <div className="mt-3">
                        <textarea
                          value={respondText}
                          onChange={(e) => setRespondText(e.target.value)}
                          maxLength={500}
                          placeholder="Reply to this review..."
                          className="w-full p-3 border rounded-xl text-sm min-h-[80px]"
                        />
                        {respondError && (
                          <p className="text-xs text-destructive mt-1">{respondError}</p>
                        )}
                        <div className="flex gap-2 mt-2">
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
                            Cancel
                          </Button>
                          <Button size="sm" onClick={submitResponse} disabled={respondLoading}>
                            {respondLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Post reply'}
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
                        Respond
                      </Button>
                    )
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {stageRequest && stageAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-stage-title"
            className="w-full max-w-md rounded-xl bg-card p-5 shadow-xl sm:p-6"
          >
            <h2 id="service-stage-title" className="text-lg font-semibold">
              {stageAction === 'start' ? 'Verify check-in' : 'Verify check-out'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {stageRequest.verificationMode === 'QUICK'
                ? 'Quick mode was explicitly selected for this booking. The service time will still be recorded without OTP verification.'
                : `Ask the customer for their 4-digit ${stageAction === 'start' ? 'check-in' : 'check-out'} code.`}
            </p>
            {stageRequest.verificationMode !== 'QUICK' && (
              <label className="mt-4 block text-sm font-medium" htmlFor="stage-otp">
                Customer OTP
                <input
                  id="stage-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  value={stageOtp}
                  onChange={(event) => setStageOtp(event.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-center font-mono text-lg tracking-[0.4em]"
                  placeholder="••••"
                />
              </label>
            )}
            {stageAction === 'complete' && (
              <label className="mt-4 block text-sm font-medium" htmlFor="final-price">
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
            <p className="mt-3 text-xs text-muted-foreground">
              Verification confirms a service milestone only; it is not proof of physical safety.
            </p>
            {stageError && <p role="alert" className="mt-3 text-sm text-destructive">{stageError}</p>}
            <div className="mt-5 flex justify-end gap-2">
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
              <Button onClick={submitStageAction} disabled={actionLoading === stageRequest.id}>
                {actionLoading === stageRequest.id
                  ? <Loader2 className="size-4 animate-spin" />
                  : stageAction === 'start' ? 'Confirm check-in' : 'Confirm check-out'}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
