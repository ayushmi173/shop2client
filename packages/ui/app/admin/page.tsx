'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  User,
  Shield,
  Clock,
  CheckCircle,
  X,
  Loader2,
  LayoutDashboard,
  Users,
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

export default function AdminPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, hydrated } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'pending' | 'all'>('pending');
  const [pendingWorkers, setPendingWorkers] = useState<PendingWorker[]>([]);
  const [allWorkers, setAllWorkers] = useState<WorkerItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [rejectNote, setRejectNote] = useState('');
  const [rejectWorkerId, setRejectWorkerId] = useState<string | null>(null);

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
      const response = await api.get<{ data: PendingWorker[]; meta: any }>(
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
      const response = await api.get<{ data: WorkerItem[]; meta: any }>(
        '/api/v1/admin/workers?limit=100',
      );
      setAllWorkers(response.data || []);
    } catch (err: any) {
      setError(err.error?.message || 'Failed to load workers');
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
                          {w.verificationStatus === 'PENDING' && (
                            <div className="flex justify-end gap-2">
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
                          )}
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
