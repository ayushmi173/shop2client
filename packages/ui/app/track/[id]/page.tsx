'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  BadgeCheck,
  Car,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
} from '@/components/design/ui';
import { api } from '@/lib/api';
import type { TrackingSnapshot } from '@/components/tracking/live-tracking-modal';

const LiveTrackingMap = dynamic(
  () =>
    import('@/components/tracking/live-tracking-map').then(
      (m) => m.LiveTrackingMap,
    ),
  { ssr: false },
);

function PublicTrackContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const requestId = params?.id;
  const token = searchParams?.get('token');

  const [data, setData] = useState<TrackingSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!requestId) return;
    try {
      setError(null);
      const endpoint = token
        ? `/api/v1/service-requests/${requestId}/tracking/public?token=${encodeURIComponent(
            token,
          )}`
        : `/api/v1/service-requests/${requestId}/tracking`;
      const res = await api.get<TrackingSnapshot>(endpoint);
      if (res.data) setData(res.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load live tracking. The link may have expired.',
      );
    } finally {
      setLoading(false);
    }
  }, [requestId, token]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [load]);

  const workerName = data?.worker
    ? `${data.worker.firstName} ${data.worker.lastName ?? ''}`.trim()
    : 'Service Professional';

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Navigation className="size-3.5" />
            Live Worker Tracking
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">
            {data ? data.title : 'Track your service professional'}
          </h1>
          {data && (
            <p className="text-sm text-muted-foreground">
              Booking #{data.requestNumber} · {data.professionName ?? 'Service'}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/requests">My Requests</Link>
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4">
          {error}
        </Alert>
      )}

      {loading && !data ? (
        <Card>
          <CardContent className="flex items-center justify-center py-16 text-sm text-muted-foreground">
            <Loader2 className="mr-2 size-4 animate-spin" />
            Loading live location…
          </CardContent>
        </Card>
      ) : data ? (
        <div className="space-y-4">
          {data.arrivalNotifiedAt ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-emerald-900 dark:text-emerald-200">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-semibold">
                    {workerName} has arrived!
                  </p>
                  <p className="text-xs opacity-80">
                    Arrival confirmed at{' '}
                    {new Date(data.arrivalNotifiedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
              <Badge className="bg-emerald-600 text-white">Arrived</Badge>
            </div>
          ) : data.enRouteAt ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Clock className="size-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold">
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
                      : 'En route'}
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
              <Badge variant="outline">Live</Badge>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
              The professional has not started travelling yet. This page
              refreshes automatically every 10 seconds.
            </div>
          )}

          <LiveTrackingMap
            workerLat={data.workerLatitude}
            workerLng={data.workerLongitude}
            serviceLat={data.serviceLatitude}
            serviceLng={data.serviceLongitude}
            workerName={workerName}
            arrived={Boolean(data.arrivalNotifiedAt)}
            className="h-80 w-full"
          />

          <Card>
            <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-base font-semibold text-primary">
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
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold">{workerName}</p>
                    {data.worker?.isVerified && (
                      <BadgeCheck className="size-4 text-primary" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {data.workerIdentity ||
                      data.professionName ||
                      'Verified Service Pro'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex items-center gap-2">
                  <Car className="size-4 text-muted-foreground" />
                  <span>
                    <strong>Vehicle:</strong>{' '}
                    {data.vehicleDetails || 'Not specified'}
                  </span>
                </div>
                {data.serviceAddress && (
                  <div className="flex items-start gap-2 text-xs text-muted-foreground">
                    <MapPin className="mt-0.5 size-4 shrink-0" />
                    <span>{data.serviceAddress}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </main>
  );
}

export default function PublicTrackPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-muted-foreground">
          Loading live tracking…
        </main>
      }
    >
      <PublicTrackContent />
    </Suspense>
  );
}
