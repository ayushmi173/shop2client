'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Briefcase,
  MapPin,
  Medal,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { VerifiedBadge } from '@/components/design/verified-badge';
import { api } from '@/lib/api';
import {
  Button,
  Card,
  CardContent,
  Input,
  Select,
} from '@/components/design/ui';

type Period = 'week' | 'month' | 'year';
interface LeaderboardEntry {
  workerId: string;
  name: string;
  avatarUrl: string | null;
  profession: { name: string; slug: string } | null;
  location: { city: string; state: string } | null;
  completedJobs: number;
  averageRating: number;
  reviewCount: number;
  qualityScore: number;
  rank: number;
}
interface LeaderboardData {
  period: Period;
  start: string;
  end: string;
  minimumCompletedJobs: number;
  minimumReviews: number;
  entries: LeaderboardEntry[];
}

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'year', label: 'This year' },
];

function dateLabel(date: string) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function WorkerAvatar({
  entry,
  featured = false,
}: {
  entry: LeaderboardEntry;
  featured?: boolean;
}) {
  const size = featured ? 'size-20' : 'size-12';
  return entry.avatarUrl ? (
    <img
      src={entry.avatarUrl}
      alt=""
      className={`${size} shrink-0 rounded-full object-cover ring-4 ring-white`}
    />
  ) : (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary ring-4 ring-white`}
    >
      {initials(entry.name)}
    </span>
  );
}

function FeaturedWorker({
  entry,
  periodLabel,
}: {
  entry: LeaderboardEntry;
  periodLabel: string;
}) {
  const place = entry.rank === 1 ? '1st' : entry.rank === 2 ? '2nd' : '3rd';
  const style =
    entry.rank === 1
      ? 'border-amber-300 bg-gradient-to-b from-amber-50 via-white to-white shadow-lg shadow-amber-900/5 md:order-2 md:-translate-y-3'
      : entry.rank === 2
      ? 'border-slate-200 bg-gradient-to-b from-slate-50 to-white md:order-1'
      : 'border-orange-200 bg-gradient-to-b from-orange-50/70 to-white md:order-3';
  const medalColor =
    entry.rank === 1
      ? 'text-amber-600'
      : entry.rank === 2
      ? 'text-slate-500'
      : 'text-orange-700';

  return (
    <Card className={`relative overflow-visible border ${style}`}>
      <CardContent className="flex h-full flex-col items-center px-5 pb-5 pt-6 text-center sm:px-6">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold ${medalColor} ring-1 ring-border`}
        >
          <Medal className="size-4" />
          {place} place · {periodLabel}
        </span>
        <Link
          href={`/worker/${entry.workerId}`}
          className="mt-5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <WorkerAvatar entry={entry} featured />
        </Link>
        <Link
          href={`/worker/${entry.workerId}`}
          className="mt-4 max-w-full truncate text-lg font-bold tracking-tight hover:text-primary"
        >
          {entry.name}
        </Link>
        <div className="mt-1 flex min-w-0 items-center justify-center gap-1.5 text-sm text-muted-foreground">
          <span className="truncate">
            {entry.profession?.name ?? 'Local professional'}
          </span>
          {entry.location?.city && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex min-w-0 items-center gap-1 truncate">
                <MapPin className="size-3.5 shrink-0" />
                {entry.location.city}
              </span>
            </>
          )}
        </div>
        <div className="mt-5 grid w-full grid-cols-3 divide-x divide-border rounded-xl bg-white/80 py-3 ring-1 ring-border/70">
          <div>
            <div className="inline-flex items-center gap-1 font-semibold">
              <Star className="size-4 fill-amber-400 text-amber-500" />
              {entry.averageRating.toFixed(1)}
            </div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              rating
            </div>
          </div>
          <div>
            <div className="font-semibold">{entry.completedJobs}</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              jobs done
            </div>
          </div>
          <div>
            <div className="font-semibold">{entry.reviewCount}</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              reviews
            </div>
          </div>
        </div>
        <Button
          asChild
          variant={entry.rank === 1 ? 'default' : 'outline'}
          className="mt-4 w-full"
        >
          <Link href={`/worker/${entry.workerId}`}>
            View professional
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<Period>('month');
  const [profession, setProfession] = useState('');
  const [city, setCity] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [professions, setProfessions] = useState<
    Array<{ name: string; slug: string }>
  >([]);
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const periodLabel =
    PERIODS.find((item) => item.key === period)?.label.toLowerCase() ??
    'this period';

  useEffect(() => {
    api
      .get<Array<{ name: string; slug: string }>>('/api/v1/professions')
      .then((response) => setProfessions(response.data ?? []))
      .catch(() => setProfessions([]));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setCityFilter(city.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [city]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ period });
    if (profession) params.set('profession', profession);
    if (cityFilter) params.set('city', cityFilter);
    try {
      const response = await api.get<LeaderboardData>(
        `/api/v1/workers/leaderboard?${params}`,
      );
      setData(response.data ?? null);
    } catch (requestError: any) {
      setError(
        requestError?.error?.message ||
          'Could not load the leaderboard. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [period, profession, cityFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="mx-auto min-h-[70vh] w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
      <div className="relative overflow-hidden rounded-3xl border border-amber-200/70 bg-gradient-to-br from-amber-50 via-white to-indigo-50/70 px-5 py-8 sm:px-10 sm:py-10">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-amber-800">
            <Trophy className="size-4" />
            MistriPe Great Work
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            Good work gets noticed.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            Meet verified local professionals earning customer trust through
            excellent completed jobs—not just high booking volume.
          </p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <VerifiedBadge size={16} className="text-emerald-600" /> Verified
              professionals
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Star className="size-4 fill-amber-400 text-amber-500" />{' '}
              Customer-reviewed work
            </span>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-5 -top-12 hidden size-64 items-center justify-center rounded-full border border-amber-200/60 bg-amber-100/30 md:flex">
          <div className="flex size-40 items-center justify-center rounded-full border border-amber-200/70 bg-white/70 text-amber-500/80">
            <Trophy className="size-20" strokeWidth={1.1} />
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        <div
          className="flex rounded-xl bg-muted p-1"
          role="tablist"
          aria-label="Leaderboard period"
        >
          {PERIODS.map(({ key, label }) => (
            <button
              key={key}
              role="tab"
              aria-selected={period === key}
              onClick={() => setPeriod(key)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                period === key
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
          <Select
            aria-label="Filter by service"
            value={profession}
            onChange={(event) => setProfession(event.target.value)}
            placeholder="All services"
            className="h-10 w-full text-sm sm:w-44"
            options={professions.map((item) => ({
              value: item.slug,
              label: item.name,
            }))}
          />
          <Input
            aria-label="Filter by city"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="Filter by city"
            className="h-10 min-w-0 sm:w-44"
          />
        </div>
      </div>

      {data && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Top professionals{' '}
              {period === 'year'
                ? 'this year'
                : period === 'month'
                ? 'this month'
                : 'this week'}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {dateLabel(data.start)} – {dateLabel(data.end)} · India time
            </p>
          </div>
          {!loading && (
            <div className="flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">
              <Users className="size-4" />
              {data.entries.length} recognized{' '}
              {data.entries.length === 1 ? 'professional' : 'professionals'}
            </div>
          )}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-destructive/10 p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {loading ? (
        <div className="mt-8 space-y-3" aria-label="Loading leaderboard">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-2xl bg-muted"
            />
          ))}
        </div>
      ) : data?.entries.length ? (
        <div className="mt-7">
          <div className="grid items-stretch gap-4 md:grid-cols-3 md:items-end">
            {data.entries.slice(0, 3).map((entry) => (
              <FeaturedWorker
                key={entry.workerId}
                entry={entry}
                periodLabel={periodLabel}
              />
            ))}
          </div>

          {data.entries.length > 3 && (
            <section className="mt-10" aria-labelledby="more-recognized">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <h2
                    id="more-recognized"
                    className="text-lg font-semibold tracking-tight"
                  >
                    Also doing great work
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    More verified pros customers are recommending.
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  Ranked #{4}–#{data.entries.length}
                </span>
              </div>
              <div className="overflow-hidden rounded-2xl border border-border bg-card">
                {data.entries.slice(3).map((entry, index) => (
                  <Link
                    key={entry.workerId}
                    href={`/worker/${entry.workerId}`}
                    className={`group flex items-center gap-3 px-4 py-4 transition-colors hover:bg-muted/50 sm:gap-4 sm:px-5 ${
                      index ? 'border-t border-border' : ''
                    }`}
                  >
                    <span className="w-8 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
                      #{entry.rank}
                    </span>
                    <WorkerAvatar entry={entry} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold group-hover:text-primary">
                          {entry.name}
                        </span>
                        <VerifiedBadge size={16} className="text-emerald-600" />
                      </span>
                      <span className="mt-1 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                        <span className="truncate">
                          {entry.profession?.name ?? 'Local professional'}
                        </span>
                        {entry.location?.city && (
                          <>
                            <span>·</span>
                            <span className="truncate">
                              {entry.location.city}
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                    <span className="hidden items-center gap-1 text-sm font-semibold sm:flex">
                      <Star className="size-4 fill-amber-400 text-amber-500" />
                      {entry.averageRating.toFixed(1)}
                      <span className="font-normal text-muted-foreground">
                        ({entry.reviewCount})
                      </span>
                    </span>
                    <span className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
                      <Briefcase className="size-4" />
                      {entry.completedJobs} jobs
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <Award className="mx-auto size-9 text-muted-foreground" />
          <h2 className="mt-4 text-lg font-semibold">
            The leaderboard is taking shape
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
            We list opted-in, verified professionals after they have completed
            at least 3 jobs and received 2 approved reviews during this period.
            Try another period or service.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/workers">Explore professionals</Link>
          </Button>
        </div>
      )}

      <details className="group mt-8 rounded-2xl border border-border bg-card">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-semibold marker:hidden">
          <span className="inline-flex items-center gap-2">
            <Award className="size-4 text-primary" /> How the leaderboard works
          </span>
          <span className="text-muted-foreground transition-transform group-open:rotate-180">
            ⌄
          </span>
        </summary>
        <div className="grid gap-4 border-t border-border px-4 py-4 text-sm text-muted-foreground sm:grid-cols-3">
          <div>
            <p className="font-semibold text-foreground">Real completed work</p>
            <p className="mt-1 leading-5">
              Only jobs completed in the selected period and approved reviews
              from those bookings count.
            </p>
          </div>
          <div>
            <p className="font-semibold text-foreground">Fairer ratings</p>
            <p className="mt-1 leading-5">
              Ratings are adjusted for review count, so a tiny sample doesn’t
              automatically beat a consistent record.
            </p>
          </div>
          <div>
            <p className="font-semibold text-foreground">Clear eligibility</p>
            <p className="mt-1 leading-5">
              Pros must be verified, opt in, and reach{' '}
              {data?.minimumCompletedJobs ?? 3} completed jobs and{' '}
              {data?.minimumReviews ?? 2} approved reviews.
            </p>
          </div>
        </div>
      </details>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        Rankings recognize marketplace activity; they are not a guarantee of
        future service quality.
      </p>
    </main>
  );
}
