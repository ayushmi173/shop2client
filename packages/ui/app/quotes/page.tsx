'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle,
  Clock3,
  Hammer,
  Gavel,
  IndianRupee,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Star,
  Tag,
  Timer,
  TrendingDown,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  buttonVariants,
} from '@/components/design/ui';
import { VerifiedBadge } from '@/components/design/verified-badge';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/lib/utils';

type BidType = 'FIXED' | 'HOURLY' | 'VISIT';

type FeedWorker = {
  id: string;
  name: string;
  avatarUrl: string | null;
  rating: number;
  totalReviews: number;
  completedJobs: number;
  verificationStatus: string | null;
  hourlyRate: number | null;
} | null;

type FeedItem = {
  id: string;
  kind: 'BID' | 'DIRECT_QUOTE';
  quoteId: string | null;
  requestId: string;
  requestNumber: string;
  requestTitle: string;
  requestStatus: string;
  profession: string | null;
  urgency: 'NORMAL' | 'URGENT' | 'EMERGENCY';
  preferredDate: string | null;
  preferredTimeSlot: string | null;
  serviceAddress: string | null;
  requestCreatedAt: string;
  amount: number;
  estimatedHours: number | null;
  bidType: BidType;
  note: string | null;
  quoteStatus: 'PENDING' | 'ACCEPTED';
  createdAt: string;
  worker: FeedWorker;
  isLowestBid: boolean;
  canAccept: boolean;
  canConfirmPrice: boolean;
};

type FeedStats = {
  bids: number;
  openRequests: number;
  requestsWithQuotes: number;
  totalRequests: number;
  bestBid: number | null;
  averageBid: number | null;
};

type UncoveredRequest = {
  requestId: string;
  requestNumber: string;
  requestTitle: string;
  profession: string | null;
  serviceAddress: string | null;
  prosInRadius: number;
  nearestProKm: number | null;
};

type Feed = {
  items: FeedItem[];
  stats: FeedStats;
  uncoveredRequests?: UncoveredRequest[];
};

const BID_TYPE_COPY: Record<BidType, { label: string; hint: string }> = {
  FIXED: { label: 'Fixed price', hint: 'One price for the whole job' },
  HOURLY: { label: 'Hourly rate', hint: 'Price for the estimated hours' },
  VISIT: { label: 'Visit & inspect', hint: 'Visit fee; final price on site' },
};

const FILTERS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All quotes' },
  { id: 'FIXED', label: 'Fixed price' },
  { id: 'HOURLY', label: 'Hourly' },
  { id: 'VISIT', label: 'Visit fee' },
  { id: 'DIRECT', label: 'Direct quotes' },
];

function timeAgo(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function formatDate(value: string | null) {
  if (!value) return null;
  return new Date(value).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export default function QuotesPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    isLoading: authLoading,
    hydrated,
    user,
    appMode,
  } = useAuthStore();
  const [feed, setFeed] = useState<Feed | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState<'newest' | 'lowest'>('newest');
  const [refreshing, setRefreshing] = useState(false);

  const loadFeed = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const response = await api.get<Feed>(
        '/api/v1/service-requests/quotes-feed',
      );
      if (response.data) setFeed(response.data);
      setError('');
    } catch (err: any) {
      setError(err?.error?.message || 'Could not load your quotes.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!authLoading && !isAuthenticated) {
      router.replace('/auth?return=/quotes');
      return;
    }
    if (isAuthenticated && user?.role === 'WORKER' && appMode === 'WORKER') {
      router.replace('/worker/dashboard');
      return;
    }
    if (isAuthenticated) {
      void loadFeed();
    }
  }, [
    authLoading,
    hydrated,
    isAuthenticated,
    user?.role,
    appMode,
    router,
    loadFeed,
  ]);

  // New bids arrive while the page is open, so poll in the background.
  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setInterval(() => {
      void loadFeed();
    }, 20000);
    return () => clearInterval(timer);
  }, [isAuthenticated, loadFeed]);

  const acceptQuote = async (item: FeedItem) => {
    if (!item.quoteId) return;
    setBusyId(item.id);
    setError('');
    setNotice('');
    try {
      await api.post(
        `/api/v1/service-requests/${item.requestId}/quotes/${item.quoteId}/accept`,
      );
      setNotice(
        `${
          item.worker?.name ?? 'The professional'
        } is booked. Say hello in messages.`,
      );
      await loadFeed();
    } catch (err: any) {
      setError(err?.error?.message || 'Could not accept this quote.');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDirectPrice = async (item: FeedItem) => {
    setBusyId(item.id);
    setError('');
    setNotice('');
    try {
      await api.post(
        `/api/v1/service-requests/${item.requestId}/confirm-price`,
      );
      setNotice('Price confirmed. Your professional can start the job.');
      await loadFeed();
    } catch (err: any) {
      setError(err?.error?.message || 'Could not confirm the price.');
    } finally {
      setBusyId(null);
    }
  };

  const items = useMemo(() => feed?.items ?? [], [feed?.items]);
  const stats = feed?.stats;
  // Only warn when no pro covers the area. If pros are in range, quotes can
  // still arrive, so the customer does not need a warning.
  const uncoveredRequests = (feed?.uncoveredRequests ?? []).filter(
    (request) => request.prosInRadius === 0,
  );

  const visible = useMemo(() => {
    const filtered = items.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'DIRECT') return item.kind === 'DIRECT_QUOTE';
      return item.kind === 'BID' && item.bidType === filter;
    });
    const sorted = [...filtered];
    if (sort === 'lowest') sorted.sort((a, b) => a.amount - b.amount);
    else
      sorted.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    return sorted;
  }, [items, filter, sort]);

  const bidCountByRequest = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      if (item.kind !== 'BID' || item.quoteStatus !== 'PENDING') continue;
      counts[item.requestId] = (counts[item.requestId] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  if (authLoading || (!hydrated && isLoading)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="relative mx-auto w-full max-w-6xl px-4 pb-24 pt-4 sm:px-8 sm:py-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-gradient-to-b from-primary/[0.07] via-primary/[0.02] to-transparent" />

      <header className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/[0.09] via-card to-card p-5 shadow-sm sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
              <Gavel className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Live bids
              </p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                Quote feed
              </h1>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Every price from pros on your open jobs, in one place. Compare
                the bid type, the amount and the rating, then book the best one.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              variant="outline"
              className="h-11 gap-2 rounded-xl"
              onClick={() => void loadFeed(true)}
              disabled={refreshing}
            >
              <RefreshCw
                className={cn('size-4', refreshing && 'animate-spin')}
              />
              Refresh
            </Button>
            <Link
              href="/requests/new"
              className={cn(
                buttonVariants({ variant: 'default', size: 'lg' }),
                'h-11 gap-2 rounded-xl shadow-sm',
              )}
            >
              <Sparkles className="size-4" />
              Post a job
            </Link>
          </div>
        </div>
      </header>

      {notice && (
        <Alert className="mt-5 rounded-xl border-success/30 bg-success/10 text-foreground">
          <span className="flex items-start gap-2">
            <CheckCircle className="mt-0.5 size-4 shrink-0 text-success" />
            {notice}
          </span>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive" className="mt-5 rounded-xl">
          {error}
        </Alert>
      )}

      {uncoveredRequests.length > 0 && (
        <div className="mt-5 flex flex-col gap-2">
          {uncoveredRequests.map((request) => (
            <Alert
              key={request.requestId}
              className="rounded-xl border-amber-500/30 bg-amber-500/10 text-foreground"
            >
              <span className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-amber-600" />
                <span className="text-sm leading-relaxed">
                  <strong className="font-semibold">
                    No pro is near{' '}
                    {request.serviceAddress ?? request.requestTitle} yet.
                  </strong>{' '}
                  No quote can come for this job until a pro covers the area.
                  {request.nearestProKm != null
                    ? ` The closest pro is about ${request.nearestProKm} km away.`
                    : ' We found no pro for this trade near this address.'}{' '}
                  Pick a pro yourself and book directly, or post the job with a
                  different address.
                </span>
              </span>
            </Alert>
          ))}
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          {
            label: 'Open jobs',
            value: stats?.openRequests ?? 0,
            icon: Wrench,
            tone: 'bg-primary/10 text-primary',
          },
          {
            label: 'Quotes received',
            value: stats?.bids ?? 0,
            icon: Users,
            tone: 'bg-violet-500/10 text-violet-600',
          },
          {
            label: 'Lowest quote',
            value: stats?.bestBid != null ? `₹${stats.bestBid}` : '—',
            icon: TrendingDown,
            tone: 'bg-emerald-500/10 text-emerald-600',
          },
          {
            label: 'Average quote',
            value: stats?.averageBid != null ? `₹${stats.averageBid}` : '—',
            icon: IndianRupee,
            tone: 'bg-amber-500/10 text-amber-600',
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

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
          {FILTERS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={filter === option.id}
              onClick={() => setFilter(option.id)}
              className={cn(
                'h-9 rounded-lg px-3.5 text-sm font-medium transition-colors',
                filter === option.id
                  ? 'bg-card text-foreground shadow-sm ring-1 ring-border/60'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-xl border border-border/60 bg-muted/40 p-1">
          {[
            { id: 'newest' as const, label: 'Newest' },
            { id: 'lowest' as const, label: 'Lowest price' },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={sort === option.id}
              onClick={() => setSort(option.id)}
              className={cn(
                'h-9 rounded-lg px-3.5 text-sm font-medium transition-colors',
                sort === option.id
                  ? 'bg-card text-foreground shadow-sm ring-1 ring-border/60'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="size-7 animate-spin text-primary" />
        </div>
      ) : visible.length === 0 ? (
        <Card className="mt-6 rounded-2xl border-border/60 shadow-sm">
          <CardContent className="flex flex-col items-center py-16 text-center">
            <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-primary/10">
              <Gavel className="size-8 text-primary" />
            </div>
            <h2 className="text-xl font-semibold">
              {items.length === 0
                ? 'No quotes yet'
                : 'No quotes with this filter'}
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {items.length > 0
                ? 'Choose another filter to see your other quotes.'
                : uncoveredRequests.length > 0
                ? 'No pro covers your open job, so no quotes can arrive. Book a pro directly or post the job with another address.'
                : 'Post an open job and nearby verified pros will send their bids here. You can compare them side by side.'}
            </p>
            {items.length === 0 && (
              <Link
                href="/requests/new"
                className={cn(
                  buttonVariants({ variant: 'default', size: 'lg' }),
                  'mt-6 h-11 rounded-xl px-5',
                )}
              >
                Post an open job
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {visible.map((item) => {
            const bid = BID_TYPE_COPY[item.bidType] ?? BID_TYPE_COPY.FIXED;
            const perHour =
              item.bidType === 'HOURLY' && item.estimatedHours
                ? Math.round(item.amount / item.estimatedHours)
                : null;
            const isBooked = item.quoteStatus === 'ACCEPTED';
            const busy = busyId === item.id;
            const otherBids = (bidCountByRequest[item.requestId] ?? 1) - 1;
            const date = formatDate(item.preferredDate);

            return (
              <Card
                key={item.id}
                className={cn(
                  'rounded-2xl border-border/60 p-0 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lg',
                  item.isLowestBid &&
                    'border-emerald-500/35 ring-1 ring-emerald-500/20',
                )}
              >
                <CardContent className="flex flex-col gap-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {item.worker?.avatarUrl ? (
                        <img
                          src={item.worker.avatarUrl}
                          alt={item.worker.name}
                          className="size-11 shrink-0 rounded-full object-cover ring-1 ring-border"
                        />
                      ) : (
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                          {(item.worker?.name ?? 'P').charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="truncate text-base font-semibold">
                            {item.worker?.name ?? 'Professional'}
                          </h2>
                          {item.worker?.verificationStatus === 'VERIFIED' && (
                            <VerifiedBadge size={15} />
                          )}
                          {item.isLowestBid && (
                            <Badge variant="success" className="gap-1">
                              <TrendingDown className="size-3" />
                              Lowest bid
                            </Badge>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Star className="size-3.5 fill-chart-3 text-chart-3" />
                            {item.worker?.rating
                              ? `${item.worker.rating.toFixed(1)} (${
                                  item.worker.totalReviews
                                })`
                              : 'New pro'}
                          </span>
                          {item.worker?.completedJobs != null &&
                            item.worker.completedJobs > 0 && (
                              <>
                                <span>·</span>
                                <span>
                                  {item.worker.completedJobs} jobs done
                                </span>
                              </>
                            )}
                          <span>·</span>
                          <span>{timeAgo(item.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <p className="font-display text-2xl font-semibold tracking-tight">
                        ₹{Math.round(item.amount)}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="gap-1">
                          {item.bidType === 'HOURLY' ? (
                            <Timer className="size-3" />
                          ) : item.bidType === 'VISIT' ? (
                            <Hammer className="size-3" />
                          ) : (
                            <Tag className="size-3" />
                          )}
                          {item.kind === 'DIRECT_QUOTE'
                            ? 'Direct quote'
                            : bid.label}
                        </Badge>
                      </div>
                      {perHour != null && (
                        <p className="text-[11px] text-muted-foreground">
                          ≈ ₹{perHour}/hr · {item.estimatedHours} hr
                        </p>
                      )}
                      {item.bidType === 'VISIT' && (
                        <p className="text-[11px] text-muted-foreground">
                          + work cost
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/50 bg-muted/30 p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                        {item.profession ?? 'Service'}
                      </span>
                      <Badge
                        variant={
                          item.urgency === 'EMERGENCY'
                            ? 'destructive'
                            : item.urgency === 'URGENT'
                            ? 'warning'
                            : 'secondary'
                        }
                      >
                        {item.urgency === 'NORMAL' ? 'Normal' : item.urgency}
                      </Badge>
                      <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                        #{item.requestNumber}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium">
                      {item.requestTitle}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                      {date && (
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="size-3.5 text-primary/70" />
                          {date}
                          {item.preferredTimeSlot
                            ? ` · ${item.preferredTimeSlot}`
                            : ''}
                        </span>
                      )}
                      {item.serviceAddress && (
                        <span className="inline-flex items-start gap-1.5">
                          <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary/70" />
                          <span className="line-clamp-1">
                            {item.serviceAddress}
                          </span>
                        </span>
                      )}
                      {otherBids > 0 && (
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="size-3.5 text-primary/70" />
                          {otherBids} more bid{otherBids === 1 ? '' : 's'} on
                          this job
                        </span>
                      )}
                    </div>
                  </div>

                  {item.note && (
                    <p className="rounded-lg border-l-2 border-primary/40 bg-muted/20 px-3 py-2 text-sm text-foreground/90">
                      “{item.note}”
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
                    {item.kind === 'DIRECT_QUOTE' ? (
                      isBooked ? (
                        <Badge variant="success" className="gap-1">
                          <CheckCircle className="size-3.5" />
                          Price confirmed
                        </Badge>
                      ) : (
                        <Button
                          className="h-10 rounded-xl px-4"
                          onClick={() => void confirmDirectPrice(item)}
                          disabled={busy}
                        >
                          {busy ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <CheckCircle className="size-4" />
                          )}
                          Confirm ₹{Math.round(item.amount)}
                        </Button>
                      )
                    ) : isBooked ? (
                      <Badge variant="success" className="gap-1">
                        <CheckCircle className="size-3.5" />
                        Booked
                      </Badge>
                    ) : item.canAccept ? (
                      <Button
                        className="h-10 rounded-xl px-4"
                        onClick={() => void acceptQuote(item)}
                        disabled={busy}
                      >
                        {busy ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Zap className="size-4" />
                        )}
                        Accept &amp; book · ₹{Math.round(item.amount)}
                      </Button>
                    ) : (
                      <Badge variant="outline" className="gap-1">
                        <Clock3 className="size-3.5" />
                        {item.requestStatus === 'PENDING'
                          ? 'Waiting for you to choose'
                          : 'Job already assigned'}
                      </Badge>
                    )}

                    {item.worker && (
                      <Link
                        href={`/worker/${item.worker.id}`}
                        className={cn(
                          buttonVariants({ variant: 'outline', size: 'sm' }),
                          'h-10 gap-1.5 rounded-xl px-3',
                        )}
                      >
                        <BadgeCheck className="size-4" />
                        View profile
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    )}
                    <Link
                      href="/requests"
                      className={cn(
                        buttonVariants({ variant: 'ghost', size: 'sm' }),
                        'ml-auto h-10 gap-1.5 rounded-xl px-3',
                      )}
                    >
                      Open booking
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-xs text-muted-foreground">
        Bid types: fixed price is one amount for the job. Hourly is a rate for
        the estimated hours. Visit-and-inspect is a visit fee, with the final
        price agreed on site. The newest quotes appear first.
      </p>
    </main>
  );
}
