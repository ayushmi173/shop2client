'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  BadgeCheck,
  Car,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { Alert, Badge, Button, Input } from '@/components/design/ui';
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

const LiveTrackingMap = dynamic(
  () => import('./live-tracking-map').then((m) => m.LiveTrackingMap),
  { ssr: false },
);

export interface TrackingSnapshot {
  id: string;
  requestNumber: string;
  title: string;
  status: string;
  professionName?: string;
  serviceAddress?: string | null;
  serviceLatitude?: number | null;
  serviceLongitude?: number | null;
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
  shareToken?: string;
  sharePath?: string;
  worker?: {
    id?: string;
    firstName: string;
    lastName?: string | null;
    avatarUrl?: string | null;
    phone?: string | null;
    isVerified?: boolean;
  } | null;
}

export function LiveTrackingModal({
  open,
  requestId,
  onOpenChange,
  onUpdated,
}: {
  open: boolean;
  requestId: string | null;
  onOpenChange: (open: boolean) => void;
  onUpdated?: () => void;
}) {
  const [data, setData] = useState<TrackingSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contactInput, setContactInput] = useState('');
  const [savingShare, setSavingShare] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchTracking = useCallback(async () => {
    if (!requestId) return;
    try {
      setError(null);
      const res = await api.get<TrackingSnapshot>(
        `/api/v1/service-requests/${requestId}/tracking`,
      );
      if (res.data) setData(res.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load live tracking',
      );
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    if (!open || !requestId) return;
    setLoading(true);
    fetchTracking();
    const timer = setInterval(fetchTracking, 10_000);
    return () => clearInterval(timer);
  }, [open, requestId, fetchTracking]);

  const workerName = data?.worker
    ? `${data.worker.firstName} ${data.worker.lastName ?? ''}`.trim()
    : 'Assigned professional';

  const shareUrl =
    typeof window !== 'undefined' && data?.sharePath
      ? `${window.location.origin}${data.sharePath}`
      : '';

  const copyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError(
        'Could not copy link automatically. Please copy it from the box.',
      );
    }
  };

  const updateFamilyContacts = async (nextContacts: string[]) => {
    if (!requestId) return;
    setSavingShare(true);
    setError(null);
    try {
      const res = await api.post<{
        trackingSharedWith: string[];
        shareToken: string;
        sharePath: string;
      }>(`/api/v1/service-requests/${requestId}/tracking/share`, {
        contacts: nextContacts,
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              trackingSharedWith: res.data?.trackingSharedWith ?? nextContacts,
              shareToken: res.data?.shareToken ?? prev.shareToken,
              sharePath: res.data?.sharePath ?? prev.sharePath,
            }
          : prev,
      );
      onUpdated?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not update shared contacts',
      );
    } finally {
      setSavingShare(false);
    }
  };

  const addFamilyContact = async () => {
    const trimmed = contactInput.trim();
    if (!trimmed) return;
    const current = data?.trackingSharedWith ?? [];
    if (current.includes(trimmed)) {
      setContactInput('');
      return;
    }
    await updateFamilyContacts([...current, trimmed]);
    setContactInput('');
  };

  const removeFamilyContact = async (contact: string) => {
    const current = data?.trackingSharedWith ?? [];
    await updateFamilyContacts(current.filter((item) => item !== contact));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Navigation className="size-4 text-primary" />
            <DialogTitle>Live Worker Tracking</DialogTitle>
          </div>
          <DialogDescription>
            {data
              ? `${data.title} · #${data.requestNumber}`
              : 'Real-time location, arrival time, and verified worker details.'}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {error && <Alert variant="destructive">{error}</Alert>}

          {loading && !data ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Loading live tracking…
            </div>
          ) : data ? (
            <>
              {/* Arrival or ETA banner */}
              {data.arrivalNotifiedAt ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-emerald-900 dark:text-emerald-200">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-sm font-semibold">
                        Your professional has arrived!
                      </p>
                      <p className="text-xs opacity-80">
                        Arrived at{' '}
                        {new Date(data.arrivalNotifiedAt).toLocaleTimeString(
                          [],
                          {
                            hour: '2-digit',
                            minute: '2-digit',
                          },
                        )}
                      </p>
                    </div>
                  </div>
                  <Badge className="bg-emerald-600 text-white">Arrived</Badge>
                </div>
              ) : data.enRouteAt ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Clock className="size-5 shrink-0 text-primary" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        On the way · ETA ~{data.etaMinutes ?? 15} mins
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {data.estimatedArrivalAt
                          ? `Expected by ${new Date(
                              data.estimatedArrivalAt,
                            ).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : `Started at ${new Date(
                              data.enRouteAt,
                            ).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`}
                        {data.workerLocationUpdatedAt &&
                          ` · GPS updated ${new Date(
                            data.workerLocationUpdatedAt,
                          ).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={fetchTracking}>
                    <RefreshCw className="mr-1.5 size-3.5" />
                    Refresh
                  </Button>
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                  The professional hasn&apos;t started travelling yet. Live GPS
                  &amp; ETA will appear here once they are on the way.
                </div>
              )}

              {/* Live Map */}
              <LiveTrackingMap
                workerLat={data.workerLatitude}
                workerLng={data.workerLongitude}
                serviceLat={data.serviceLatitude}
                serviceLng={data.serviceLongitude}
                workerName={workerName}
                arrived={Boolean(data.arrivalNotifiedAt)}
                className="h-64 w-full"
              />

              {/* Worker Identity & Vehicle Details */}
              <div className="grid gap-3 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {data.worker?.avatarUrl ? (
                      <img
                        src={data.worker.avatarUrl}
                        alt={workerName}
                        className="size-full object-cover"
                      />
                    ) : (
                      workerName[0] || 'P'
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold">
                        {workerName}
                      </p>
                      {data.worker?.isVerified && (
                        <BadgeCheck className="size-4 shrink-0 text-primary" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {data.workerIdentity ||
                        data.professionName ||
                        'Verified Service Pro'}
                    </p>
                    {data.worker?.phone && (
                      <a
                        href={`tel:${data.worker.phone}`}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <Phone className="size-3" />
                        {data.worker.phone}
                      </a>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-foreground">
                    <Car className="size-4 shrink-0 text-muted-foreground" />
                    <span>
                      <strong className="font-medium">Vehicle:</strong>{' '}
                      {data.vehicleDetails ||
                        'Not specified (walking / public transit)'}
                    </span>
                  </div>
                  {data.serviceAddress && (
                    <div className="flex items-start gap-2 text-muted-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0" />
                      <span className="line-clamp-2">
                        {data.serviceAddress}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Share tracking with family members */}
              {shareUrl && (
                <div className="space-y-3 rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Share2 className="size-4 text-primary" />
                      <h3 className="text-sm font-semibold">
                        Share tracking with family
                      </h3>
                    </div>
                    <Badge variant="outline" className="text-[11px]">
                      <Users className="mr-1 size-3" />
                      {(data.trackingSharedWith ?? []).length} added
                    </Badge>
                  </div>

                  <div className="flex gap-2">
                    <Input
                      readOnly
                      value={shareUrl}
                      className="h-9 bg-muted/40 text-xs font-mono"
                      aria-label="Live tracking share link"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={copyShareLink}
                      className="shrink-0"
                    >
                      {copied ? (
                        <>
                          <Check className="mr-1.5 size-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="mr-1.5 size-3.5" />
                          Copy link
                        </>
                      )}
                    </Button>
                    {data?.sharePath && (
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="shrink-0"
                      >
                        <a
                          href={data.sharePath}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink className="mr-1.5 size-3.5" />
                          Open page
                        </a>
                      </Button>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Input
                      placeholder="Family member name, phone, or email…"
                      value={contactInput}
                      onChange={(e) => setContactInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addFamilyContact();
                        }
                      }}
                      className="h-9 text-sm"
                    />
                    <Button
                      size="sm"
                      onClick={addFamilyContact}
                      disabled={savingShare || !contactInput.trim()}
                    >
                      <Plus className="mr-1 size-3.5" />
                      Add
                    </Button>
                  </div>

                  {(data.trackingSharedWith ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {(data.trackingSharedWith ?? []).map((contact) => (
                        <span
                          key={contact}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs"
                        >
                          {contact}
                          <button
                            type="button"
                            aria-label={`Remove ${contact}`}
                            disabled={savingShare}
                            onClick={() => removeFamilyContact(contact)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
