'use client';

import { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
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
  submittedAt: Date;
  verificationStatus: string;
}

interface WorkerItem extends PendingWorker {
  isActive: boolean;
  isBlocked: boolean;
  verifiedAt?: Date;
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
    location?: { city?: string | null; state?: string | null; address?: string | null } | null;
  };
  professions: Array<{ id: string; name: string; isPrimary: boolean }>;
  documents: WorkerDocumentDetail[];
  availabilitySlots: Array<{
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    isActive: boolean;
  }>;
  verificationLogs: Array<{ action: string; newStatus: string; notes?: string | null; createdAt: string }>;
}

const documentLabels: Record<string, string> = {
  SELFIE: 'Live Photo',
  AADHAAR_FRONT: 'Aadhaar Front',
  AADHAAR_BACK: 'Aadhaar Back',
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
  const { user, isAuthenticated, isLoading: authLoading, hydrated } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'pending' | 'all' | 'reviews'>('pending');
  const [pendingWorkers, setPendingWorkers] = useState<PendingWorker[]>([]);
  const [allWorkers, setAllWorkers] = useState<WorkerItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [rejectNote, setRejectNote] = useState('');
  const [rejectWorkerId, setRejectWorkerId] = useState<string | null>(null);
  const [detail, setDetail] = useState<WorkerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Review moderation
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [reviewStatusFilter, setReviewStatusFilter] = useState<string>('ALL');
  const [removeReviewId, setRemoveReviewId] = useState<string | null>(null);
  const [removeReviewNote, setRemoveReviewNote] = useState('');

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated || !isAdmin) {
      router.push('/auth?return=/admin');
      return;
    }
    loadStats();
    loadPendingWorkers();
    loadAllWorkers();
    loadReviews();
  }, [isAuthenticated, isAdmin, hydrated, router]);

  const loadStats = async () => {
    try {
      const response = await api.get<any>('/api/v1/admin/workers?limit=1&status=PENDING');
      setPendingCount(response?.meta?.totalItems || 0);
    } catch {}
    try {
      const response = await api.get<any>('/api/v1/admin/workers?limit=1&status=VERIFIED');
      setVerifiedCount(response?.meta?.totalItems || 0);
    } catch {}
    try {
      const response = await api.get<any>('/api/v1/admin/workers?limit=1&status=REJECTED');
      setRejectedCount(response?.meta?.totalItems || 0);
    } catch {}
  };

  const loadPendingWorkers = async () => {
    setLoading(true);
    try {
      const response = await api.get<PendingWorker[]>(
        '/api/v1/admin/workers/pending?limit=50',
      );
      setPendingWorkers(response.data || []);
    } catch (err: any) {
      setError(err.error?.message || 'Failed to load pending workers');
    } finally {
      setLoading(false);
    }
  };

  const loadAllWorkers = async () => {
    try {
      const response = await api.get<WorkerItem[]>(
        '/api/v1/admin/workers?limit=100',
      );
      setAllWorkers(response.data || []);
    } catch (err: any) {
      setError(err.error?.message || 'Failed to load workers');
    }
  };

  const loadReviews = async (status?: string) => {
    try {
      const query = status && status !== 'ALL' ? `?status=${status}&limit=100` : '?limit=100';
      const response = await api.get<AdminReview[]>(`/api/v1/admin/reviews${query}`);
      setReviews(response.data || []);
    } catch (err: any) {
      setError(err.error?.message || 'Failed to load reviews');
    }
  };

  const moderateReview = async (reviewId: string, action: 'approve' | 'remove' | 'restore', note?: string) => {
    setLoading(true);
    try {
      await api.post(`/api/v1/admin/reviews/${reviewId}/moderate`, { action, note });
      setRemoveReviewId(null);
      setRemoveReviewNote('');
      await loadReviews(reviewStatusFilter);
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
      const response = await api.get<WorkerDetail>(`/api/v1/admin/workers/${workerId}`);
      if (response.success && response.data) {
        setDetail(response.data);
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to load worker profile');
    } finally {
      setDetailLoading(false);
    }
  };

  const verifyWorker = async (workerId: string, action: 'approve' | 'reject', note?: string) => {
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
            ? { ...w, verificationStatus: action === 'approve' ? 'VERIFIED' : 'REJECTED' }
            : w,
        ),
      );
      setRejectWorkerId(null);
      setRejectNote('');
      setDetail((prev) =>
        prev && prev.id === workerId
          ? { ...prev, verificationStatus: action === 'approve' ? 'VERIFIED' : 'REJECTED' }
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
    <div className="container py-8">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6 mb-8">
        <div>
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">
            Manage worker verifications and user accounts
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => router.push('/workers')}
            variant="outline"
          >
            <LayoutDashboard className="w-4 h-4 mr-2" />
            View Public Workers
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 mb-6">
          {error}
        </div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <Card>
          <CardContent className="flex flex-row items-center justify-between p-6">
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Pending Verification</span>
              <span className="text-2xl font-bold">{pendingCount}</span>
            </div>
            <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-row items-center justify-between p-6">
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Verified Workers</span>
              <span className="text-2xl font-bold">{verifiedCount}</span>
            </div>
            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
              <CheckCircle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-row items-center justify-between p-6">
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Rejected Workers</span>
              <span className="text-2xl font-bold">{rejectedCount}</span>
            </div>
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600">
              <X className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-row items-center justify-between p-6">
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Total Workers</span>
              <span className="text-2xl font-bold">{allWorkers.length}</span>
            </div>
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-4 mb-6 border-b border-slate-200">
        <Button
          onClick={() => setActiveTab('pending')}
          variant={activeTab === 'pending' ? 'default' : 'outline'}
          className="px-6"
        >
          <Clock className="w-4 h-4 mr-2" />
          Pending Verification ({pendingCount})
        </Button>
        <Button
          onClick={() => setActiveTab('all')}
          variant={activeTab === 'all' ? 'default' : 'outline'}
          className="px-6"
        >
          <Users className="w-4 h-4 mr-2" />
          All Workers ({allWorkers.length})
        </Button>
        <Button
          onClick={() => setActiveTab('reviews')}
          variant={activeTab === 'reviews' ? 'default' : 'outline'}
          className="px-6"
        >
          <Star className="w-4 h-4 mr-2" />
          Reviews ({reviews.length})
        </Button>
      </div>

      {/* Pending Workers Tab */}
      {activeTab === 'pending' && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-4 font-semibold text-slate-600">Worker</th>
                    <th className="p-4 font-semibold text-slate-600">Profession</th>
                    <th className="p-4 font-semibold text-slate-600">Location</th>
                    <th className="p-4 font-semibold text-slate-600">Experience</th>
                    <th className="p-4 font-semibold text-slate-600">Rate</th>
                    <th className="p-4 font-semibold text-slate-600">Submitted</th>
                    <th className="p-4 font-semibold text-slate-600 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingWorkers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-muted-foreground">
                        No pending workers.
                      </td>
                    </tr>
                  ) : (
                    pendingWorkers.map((w) => (
                      <tr key={w.id} className="border-b">
                        <td className="p-4">
                          <div className="font-medium">{w.firstName} {w.lastName}</div>
                          <div className="text-xs text-muted-foreground">{w.phone}</div>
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
          </CardContent>
        </Card>
      )}

      {/* All Workers Tab */}
      {activeTab === 'all' && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-4 font-semibold text-slate-600">Worker</th>
                    <th className="p-4 font-semibold text-slate-600">Profession</th>
                    <th className="p-4 font-semibold text-slate-600">Status</th>
                    <th className="p-4 font-semibold text-slate-600">Location</th>
                    <th className="p-4 font-semibold text-slate-600 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {allWorkers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-muted-foreground">
                        No workers found.
                      </td>
                    </tr>
                  ) : (
                    allWorkers.map((w) => (
                      <tr key={w.id} className="border-b">
                        <td className="p-4">
                          <div className="font-medium">{w.firstName} {w.lastName}</div>
                          <div className="text-xs text-muted-foreground">{w.phone}</div>
                        </td>
                        <td className="p-4">{w.profession}</td>
                        <td className="p-4">{statusBadge(w.verificationStatus)}</td>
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
          </CardContent>
        </Card>
      )}

      {/* Worker review panel (full profile + uploaded images) */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl my-8">
            <div className="flex items-start justify-between gap-4 p-6 border-b">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center text-xl font-semibold text-slate-500">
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
                <div>
                  <h2 className="text-xl font-bold">
                    {detail.user.firstName} {detail.user.lastName}
                  </h2>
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
                  <div className="mt-2">{statusBadge(detail.verificationStatus)}</div>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setDetail(null)}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="p-6 space-y-6">
              {/* Identity documents */}
              <div>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-primary" />
                  Identity Documents
                </h3>
                {detail.documents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No documents uploaded.</p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-3">
                    {detail.documents.map((doc) => (
                      <div key={doc.id} className="border rounded-xl overflow-hidden">
                        <a
                          href={doc.documentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block relative h-40 bg-slate-50 group"
                        >
                          <img
                            src={doc.documentUrl}
                            alt={documentLabels[doc.documentType] || doc.documentType}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-medium gap-1">
                            <ExternalLink className="w-4 h-4" />
                            Open full size
                          </span>
                          <span
                            className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-xs font-medium ${
                              doc.isVerified ? 'bg-green-500 text-white' : 'bg-amber-500 text-white'
                            }`}
                          >
                            {doc.isVerified ? 'Verified' : 'Pending'}
                          </span>
                        </a>
                        <div className="p-3">
                          <p className="text-sm font-medium flex items-center gap-1.5">
                            {doc.documentType === 'SELFIE' ? (
                              <Camera className="w-3.5 h-3.5 text-gray-400" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-gray-400" />
                            )}
                            {documentLabels[doc.documentType] || doc.documentType}
                          </p>
                          {doc.aadhaarNumber && (
                            <p className="text-xs text-muted-foreground mt-1 font-mono">
                              {doc.aadhaarNumber}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">
                            Uploaded {new Date(doc.createdAt).toLocaleDateString()}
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
                {detail.bio && <p className="text-sm text-muted-foreground mb-4">{detail.bio}</p>}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Professions</p>
                    <p className="font-medium">
                      {detail.professions.map((p) => p.name).join(', ') || 'Not specified'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Experience</p>
                    <p className="font-medium">{detail.experience ?? 0} years</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Hourly Rate</p>
                    <p className="font-medium">
                      {detail.hourlyRate != null ? `₹${detail.hourlyRate}/hr` : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Service Radius</p>
                    <p className="font-medium">{detail.serviceRadius} km</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Availability</p>
                    <p className="font-medium">
                      {detail.isAvailable ? 'Available' : 'Unavailable'}
                      {detail.emergencyAvailable && ' · Emergency'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Location</p>
                    <p className="font-medium flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" />
                      {[detail.user.location?.city, detail.user.location?.state]
                        .filter(Boolean)
                        .join(', ') || 'Not set'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Jobs Completed</p>
                    <p className="font-medium">{detail.completedJobs}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Rating</p>
                    <p className="font-medium">
                      {detail.averageRating?.toFixed(1) || '0.0'} ({detail.totalReviews})
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Trust Score</p>
                    <p className="font-medium">{detail.trustScore?.toFixed(2) || '0.00'}</p>
                  </div>
                </div>
              </div>

              {/* Weekly availability */}
              <div>
                <h3 className="text-sm font-semibold mb-3">Weekly Availability</h3>
                {detail.availabilitySlots.filter((s) => s.isActive).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No availability slots set.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {detail.availabilitySlots
                      .filter((slot) => slot.isActive)
                      .map((slot) => (
                        <Badge key={slot.dayOfWeek} variant="outline">
                          {dayLabels[slot.dayOfWeek] || slot.dayOfWeek} {slot.startTime}-{slot.endTime}
                        </Badge>
                      ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 p-6 border-t bg-slate-50 rounded-b-xl">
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
                <Button onClick={() => verifyWorker(detail.id, 'approve')} disabled={loading}>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Approve
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reviews moderation */}
      {activeTab === 'reviews' && (
        <Card>
          <CardContent className="p-0">
            <div className="p-4 flex flex-wrap gap-2 border-b">
              {['ALL', 'PENDING', 'APPROVED', 'FLAGGED', 'REMOVED'].map((option) => (
                <Button
                  key={option}
                  size="sm"
                  variant={reviewStatusFilter === option ? 'default' : 'outline'}
                  onClick={() => {
                    setReviewStatusFilter(option);
                    loadReviews(option);
                  }}
                >
                  {option}
                </Button>
              ))}
            </div>

            {reviews.length === 0 ? (
              <p className="p-8 text-center text-muted-foreground">No reviews found.</p>
            ) : (
              <div className="divide-y">
                {reviews.map((review) => (
                  <div key={review.id} className="p-4 flex flex-col sm:flex-row sm:items-start gap-4">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-medium">{review.authorName}</span>
                        <span className="text-xs text-muted-foreground">→ {review.workerName}</span>
                        {statusBadge(review.status)}
                        {review.reportCount > 0 && (
                          <Badge variant="destructive">{review.reportCount} report(s)</Badge>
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
                      {review.title && <p className="text-sm font-medium">{review.title}</p>}
                      {review.comment && (
                        <p className="text-sm text-muted-foreground mt-1">{review.comment}</p>
                      )}
                      {review.requestTitle && (
                        <p className="text-xs text-muted-foreground mt-1">{review.requestTitle}</p>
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
          </CardContent>
        </Card>
      )}

      {/* Remove review reason */}
      {removeReviewId && (
        <Card className="mt-6">
          <CardContent className="p-6">
            <h2 className="text-lg font-bold mb-2">Remove review</h2>
            <p className="text-sm text-muted-foreground mb-4">
              A reason is required. The worker's rating will be recalculated without this review.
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
                onClick={() => moderateReview(removeReviewId, 'remove', removeReviewNote || undefined)}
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
              <Button
                variant="outline"
                onClick={() => setRejectWorkerId(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => verifyWorker(rejectWorkerId!, 'reject', rejectNote || undefined)}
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
