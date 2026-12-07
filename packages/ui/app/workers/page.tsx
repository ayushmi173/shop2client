'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheck,
  ChevronRight,
  MapPin,
  Search,
  SearchX,
  Star,
} from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionDetails,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
} from '@/components/design/ui';
import { MobileTabBar } from '@/components/layout/mobile-tab-bar';
import {
  DiscoverWorkerRow,
  FeaturedWorkerCard,
  ServiceTiles,
} from '@/components/workers/discover-remix';
import { api } from '@/lib/api';
import type { Profession, WorkerListItem } from '@/types';

const PAGE_SIZE = 12;

const CITIES = [
  'Mumbai',
  'Delhi',
  'Bangalore',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Pune',
  'Ahmedabad',
  'Jaipur',
  'Lucknow',
  'Kanpur',
  'Nagpur',
];

const RATINGS = [
  { value: '', label: 'All ratings' },
  { value: '4.5', label: '4.5+' },
  { value: '4.0', label: '4.0+' },
  { value: '3.5', label: '3.5+' },
];

function initials(first?: string, last?: string) {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase() || 'P';
}

function WorkerCard({ worker }: { worker: WorkerListItem }) {
  const primary = worker.professions.find((p) => p.isPrimary) ?? worker.professions[0];
  const name = `${worker.user.firstName} ${worker.user.lastName ?? ''}`.trim();

  const meta = `${primary?.name ?? 'Local professional'}${
    worker.location?.city ? ` · ${worker.location.city}` : ''
  }`;
  const price =
    worker.hourlyRate != null ? `₹${Math.round(worker.hourlyRate)}/hr` : 'Rate on request';
  const rating = worker.averageRating ? worker.averageRating.toFixed(1) : 'New';

  return (
    <Card className="overflow-hidden p-0">
      {/* Phone: compact list row, as in the mobile discover screen */}
      <Link
        href={`/worker/${worker.id}`}
        className="flex items-start gap-3 p-4 sm:hidden"
      >
        <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
          {worker.user.avatarUrl ? (
            <img src={worker.user.avatarUrl} alt={name} className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center text-lg font-semibold text-muted-foreground">
              {initials(worker.user.firstName, worker.user.lastName)}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-base font-semibold">{name}</h3>
            {worker.verificationStatus === 'VERIFIED' && (
              <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Verified" />
            )}
          </div>
          <p className="truncate text-sm text-muted-foreground">{meta}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
            <span className="inline-flex items-center gap-1">
              <Star className="size-3.5 fill-chart-3 text-chart-3" />
              <span className="font-medium">{rating}</span>
              <span className="text-muted-foreground">({worker.totalReviews})</span>
            </span>
            <span className="font-semibold">{price}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {worker.isAvailable ? 'Available today' : 'Currently unavailable'}
            {worker.distance != null ? ` · ${worker.distance.toFixed(1)} km away` : ''}
          </p>
        </div>
        <ChevronRight className="mt-1 size-5 shrink-0 text-muted-foreground" />
      </Link>

      {/* Tablet and up: image card */}
      <div className="hidden sm:block">
      <Link href={`/worker/${worker.id}`} className="block">
        <div className="relative h-44 w-full overflow-hidden bg-muted">
          {worker.user.avatarUrl ? (
            <img src={worker.user.avatarUrl} alt={name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-muted text-4xl font-semibold text-muted-foreground">
              {initials(worker.user.firstName, worker.user.lastName)}
            </div>
          )}
        </div>
      </Link>
      <CardContent className="flex flex-col gap-3 p-5">
        {worker.verificationStatus === 'VERIFIED' && (
          <Badge variant="secondary" className="w-fit gap-1">
            <BadgeCheck className="h-3.5 w-3.5" />
            Verified
          </Badge>
        )}
        <div>
          <Link href={`/worker/${worker.id}`} className="text-lg font-semibold hover:text-primary">
            {name}
          </Link>
          <p className="text-sm text-muted-foreground">{primary?.name ?? 'Local professional'}</p>
        </div>
        <div className="flex items-center gap-1 text-sm">
          <Star className="h-4 w-4 fill-chart-3 text-chart-3" />
          <span className="font-semibold">{worker.averageRating ? worker.averageRating.toFixed(1) : 'New'}</span>
          <span className="text-muted-foreground">({worker.totalReviews})</span>
        </div>
        <p className="text-lg font-semibold">
          {worker.hourlyRate != null ? `₹${Math.round(worker.hourlyRate)}/hr` : 'Rate on request'}
        </p>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" />
          {worker.location?.city ?? 'Nearby'}
          {worker.distance != null ? ` · ${worker.distance.toFixed(1)} km` : ''}
        </p>
        <p className="text-sm font-medium text-accent-foreground">
          {worker.isAvailable ? 'Available today' : 'Currently unavailable'}
        </p>
      </CardContent>
      </div>
    </Card>
  );
}

function WorkersSearchPage() {
  const searchParams = useSearchParams();
  const initialProfession = searchParams.get('profession') || '';
  const initialCity = searchParams.get('city') || '';
  const initialService = searchParams.get('search') || '';

  const [serviceQuery, setServiceQuery] = useState(initialService);
  const [professionSlug, setProfessionSlug] = useState(initialProfession);
  const [city, setCity] = useState(initialCity);
  const [minRating, setMinRating] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const { data: professions = [] } = useQuery({
    queryKey: ['professions'],
    queryFn: async () => {
      const response = await api.get<Profession[]>('/api/v1/professions');
      return response.data ?? [];
    },
  });

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['workers', serviceQuery, professionSlug, city, minRating, limit],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (serviceQuery.trim()) params.append('search', serviceQuery.trim());
      if (professionSlug) params.append('professionSlug', professionSlug);
      if (city) params.append('city', city);
      if (minRating) params.append('minRating', minRating);
      params.append('sortBy', 'trustScore');
      params.append('page', '1');
      params.append('limit', String(limit));

      const response = await api.get<WorkerListItem[]>(`/api/v1/workers/search?${params.toString()}`);
      return { workers: response.data ?? [], meta: response.meta };
    },
  });

  const workers = data?.workers ?? [];
  const total = data?.meta?.totalItems ?? workers.length;
  const ratedWorkers = workers.filter((worker) => worker.averageRating > 0);
  const averageRating = ratedWorkers.length
    ? ratedWorkers.reduce((sum, worker) => sum + worker.averageRating, 0) / ratedWorkers.length
    : null;
  const completedJobs = workers.reduce((sum, worker) => sum + worker.completedJobs, 0);
  const professionOptions = useMemo(
    () => [
      { value: '', label: 'All services' },
      ...professions.map((profession) => ({ value: profession.slug, label: profession.name })),
    ],
    [professions],
  );

  return (
    <div className="bg-background text-foreground">
      <main className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-8 sm:pb-12">
        <section className="pt-6 sm:pt-10">
          <div className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="size-4 text-primary" />
            <span>{city ? `${city}, India` : 'All of India'}</span>
          </div>
          <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Good help is closer than you think.
          </h1>
          <p className="mt-2 text-sm text-muted-foreground sm:text-lg">
            Book a trusted local pro in just a few taps.
          </p>
        </section>

        <section className="mt-5 flex flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:mt-8 sm:p-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search local pros"
              placeholder="Plumber, electrician, cleaner…"
              value={serviceQuery}
              onChange={(event) => {
                setServiceQuery(event.target.value);
                setLimit(PAGE_SIZE);
              }}
              className="h-12 rounded-lg pl-10 text-base"
            />
          </div>

          <FieldGroup className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4">
              <Field className="hidden sm:flex">
                <FieldLabel>Profession</FieldLabel>
                <Select
                  aria-label="Profession"
                  value={professionSlug}
                  onChange={(event) => {
                    setProfessionSlug(event.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                  options={professionOptions}
                  className="h-11 min-w-0 px-2 text-xs sm:px-3 sm:text-sm"
                />
              </Field>
              <Field>
                <FieldLabel>City</FieldLabel>
                <Select
                  aria-label="City"
                  value={city}
                  onChange={(event) => {
                    setCity(event.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                  options={[{ value: '', label: 'All cities' }, ...CITIES.map((item) => ({ value: item, label: item }))]}
                  className="h-11 min-w-0 px-2 text-xs sm:px-3 sm:text-sm"
                />
              </Field>
              <Field>
                <FieldLabel>Rating</FieldLabel>
                <Select
                  aria-label="Minimum rating"
                  value={minRating}
                  onChange={(event) => {
                    setMinRating(event.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                  options={RATINGS}
                  className="h-11 min-w-0 px-2 text-xs sm:px-3 sm:text-sm"
                />
            </Field>
          </FieldGroup>
        </section>

        <ServiceTiles
          professions={professions}
          activeSlug={professionSlug}
          onSelect={(slug) => {
            setProfessionSlug(slug);
            setLimit(PAGE_SIZE);
          }}
        />

        <div className="mt-7 grid grid-cols-1 items-start gap-8 lg:mt-10 lg:grid-cols-12">
          <section className="lg:col-span-9" aria-label="Worker results">
            <div className="mb-5 hidden flex-wrap items-center justify-between gap-3 sm:flex">
              <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Trusted around you
              </h2>
              <span className="text-sm text-muted-foreground">
                {isLoading ? 'Finding pros…' : `${total} ${total === 1 ? 'professional' : 'professionals'} found`}
              </span>
            </div>

            {error ? (
              <div className="rounded-xl border border-border bg-card p-10 text-center">
                <SearchX className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
                <h3 className="font-semibold">We couldn&apos;t load professionals</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Check your connection and try again.
                </p>
                <Button className="mt-4" onClick={() => window.location.reload()}>
                  Try again
                </Button>
              </div>
            ) : isLoading ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-80 animate-pulse rounded-xl border border-border bg-muted" />
                ))}
              </div>
            ) : workers.length === 0 ? (
              <div className="rounded-xl border border-border bg-card p-10 text-center">
                <SearchX className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
                <h3 className="font-semibold">No pros match those filters</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try a service like plumber, electrician, or cleaner.
                </p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => {
                    setServiceQuery('');
                    setProfessionSlug('');
                    setCity('');
                    setMinRating('');
                  }}
                >
                  Clear filters
                </Button>
              </div>
            ) : (
              <>
                <div className="sm:hidden">
                  <div className="mb-4 flex items-end justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-semibold tracking-tight">Trusted around you</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Top-rated pros, ready when you are
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0 rounded-full">
                      {total} nearby
                    </Badge>
                  </div>

                  {workers[0] && <FeaturedWorkerCard worker={workers[0]} />}

                  {workers.length > 1 && (
                    <div className="mt-6 flex items-center justify-between">
                      <h3 className="font-semibold">More trusted pros</h3>
                      <span className="text-xs text-muted-foreground">
                        {workers.length - 1} nearby
                      </span>
                    </div>
                  )}

                  <div className="mt-3 flex flex-col gap-3">
                    {workers.slice(1).map((worker) => (
                      <DiscoverWorkerRow key={worker.id} worker={worker} />
                    ))}
                  </div>
                </div>

                <div className="hidden gap-5 sm:grid sm:grid-cols-2 xl:grid-cols-3">
                  {workers.map((worker) => (
                    <WorkerCard key={worker.id} worker={worker} />
                  ))}
                </div>
              </>
            )}

            {!isLoading && data?.meta?.hasNextPage && (
              <Button
                variant="outline"
                className="mt-6 h-12 w-full"
                onClick={() => setLimit((value) => value + PAGE_SIZE)}
                disabled={isFetching}
              >
                {isFetching ? 'Loading…' : 'Load more pros'}
              </Button>
            )}
          </section>

          <aside className="flex flex-col gap-5 lg:col-span-3">
            <Card>
              <CardHeader>
                <CardTitle>Local pros, verified for peace of mind</CardTitle>
                <CardDescription>
                  Identity and skill documents are checked before profiles go live.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-xl font-semibold">
                    {averageRating != null ? averageRating.toFixed(1) : '—'}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">average rating</p>
                </div>
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-xl font-semibold">{completedJobs}+</p>
                  <p className="mt-1 text-sm text-muted-foreground">completed jobs</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Support</CardTitle>
                <CardDescription>Need a hand choosing a pro?</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href="/support">
                  <Button variant="outline" className="w-full">
                    Contact support
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </aside>
        </div>

        <section className="mt-10">
          <Accordion>
            <AccordionDetails defaultOpen>
              <AccordionItem>
                <AccordionTrigger>How are pros verified?</AccordionTrigger>
                <AccordionContent>
                  Every professional completes identity and skill-document checks before their
                  profile is activated.
                </AccordionContent>
              </AccordionItem>
            </AccordionDetails>
            <AccordionDetails>
              <AccordionItem>
                <AccordionTrigger>When do I pay?</AccordionTrigger>
                <AccordionContent>
                  You can contact a pro directly or confirm a booking. Any estimate is shown
                  before work begins.
                </AccordionContent>
              </AccordionItem>
            </AccordionDetails>
          </Accordion>
        </section>

        <MobileTabBar className="sm:hidden" />
      </main>
    </div>
  );
}

function Fallback() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-8">
      <div className="h-9 w-64 animate-pulse rounded bg-muted" />
      <div className="mt-3 h-5 w-80 animate-pulse rounded bg-muted" />
      <div className="mt-8 h-40 animate-pulse rounded-xl bg-muted" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-80 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

export default function WorkersPage() {
  return (
    <Suspense fallback={<Fallback />}>
      <WorkersSearchPage />
    </Suspense>
  );
}
