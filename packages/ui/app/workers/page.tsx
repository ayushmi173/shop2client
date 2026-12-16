'use client';

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  X,
  Loader2,
  Lock,
  MapPin,
  Search,
  SearchX,
  Star,
  Zap,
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
  FavoriteButton,
  NearbyWorkerCard,
  ServiceTiles,
} from '@/components/workers/discover-remix';
import {
  LocationPicker,
  type PickedLocation,
} from '@/components/workers/location-picker';
import { reverseGeocode } from '@/lib/location-suggestions';
import { VerifiedBadge } from '@/components/design/verified-badge';
import {
  WorkersSearchSkeleton,
  WorkerListSkeleton,
} from '@/components/ui/skeletons';
import { api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value';
import { useAuthStore } from '@/stores/auth';
import type { Profession, WorkerListItem } from '@/types';

const PAGE_SIZE = 12;
/** Guests can browse this many pros before the login gate stops the list. */
const GUEST_VISIBLE_LIMIT = 20;
/** Large screens show four columns, so they get more profiles before the gate. */
const GUEST_VISIBLE_LIMIT_LARGE = 40;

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
  const primary =
    worker.professions.find((p) => p.isPrimary) ?? worker.professions[0];
  const name = `${worker.user.firstName} ${worker.user.lastName ?? ''}`.trim();

  const rating = worker.averageRating ? worker.averageRating.toFixed(1) : null;

  const extraTrades = Math.max(0, worker.professions.length - 1);

  return (
    <Card className="group relative hidden h-full min-w-0 flex-col overflow-hidden rounded-2xl border-border/80 bg-card p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-xl hover:shadow-primary/5 md:flex">
      <div className="flex h-full gap-4">
        {/* Left square worker portrait */}
        <div className="relative size-36 shrink-0 self-start overflow-hidden rounded-2xl bg-muted ring-1 ring-black/5">
          <Link
            href={`/worker/${worker.id}`}
            aria-label={`View ${name}'s profile`}
            className="block size-full"
          >
            {worker.user.avatarUrl ? (
              <img
                src={worker.user.avatarUrl}
                alt={name}
                className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex size-full items-center justify-center bg-primary/10 text-3xl font-bold text-primary">
                {initials(worker.user.firstName, worker.user.lastName)}
              </div>
            )}
          </Link>

          <span
            className={`pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm backdrop-blur-md ${
              worker.isAvailable
                ? 'bg-white/95 text-emerald-700'
                : 'bg-white/90 text-muted-foreground'
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                worker.isAvailable
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-muted-foreground/40'
              }`}
            />
            {worker.isAvailable ? 'Available today' : 'Busy'}
          </span>
        </div>

        {/* Right details column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Link
                href={`/worker/${worker.id}`}
                className="inline-flex max-w-full min-w-0 items-center gap-1.5 text-lg font-bold tracking-tight transition-colors group-hover:text-primary"
              >
                <span className="truncate">{name}</span>
                {worker.verificationStatus === 'VERIFIED' && (
                  <VerifiedBadge size={16} className="shrink-0 text-primary" />
                )}
              </Link>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm">
                <span className="font-medium text-primary/90">
                  {primary?.name ?? 'Local professional'}
                </span>
                {extraTrades > 0 && (
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    +{extraTrades}
                  </span>
                )}
                {worker.experience ? (
                  <span className="text-xs text-muted-foreground">
                    · {worker.experience} yrs exp
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {worker.emergencyAvailable && (
                <span
                  title="Available for urgent requests"
                  className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700"
                >
                  <Zap className="size-3 fill-amber-500 text-amber-500" />
                  Urgent
                </span>
              )}
              <FavoriteButton workerId={worker.userId} name={name} />
            </div>
          </div>

          {/* Rating, completed jobs & city */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            {rating ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-200/70">
                <Star className="size-3 fill-amber-500 text-amber-500" />
                {rating}
                <span className="font-normal text-amber-800/75">
                  ({worker.totalReviews})
                </span>
              </span>
            ) : (
              <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-muted-foreground">
                New pro
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
              <span>{worker.completedJobs} jobs</span>
            </span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="size-3.5 shrink-0 text-primary/70" />
              <span className="truncate">
                {worker.location?.city ?? 'Nearby'}
                {worker.distance != null
                  ? ` · ${worker.distance.toFixed(1)} km`
                  : ''}
              </span>
            </span>
          </div>

          {/* Hairline rate + text availability CTA */}
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-border/60 pt-3">
            <div className="flex items-baseline gap-1 min-w-0">
              <span className="text-lg font-bold tracking-tight text-foreground">
                {worker.hourlyRate != null
                  ? `₹${Math.round(worker.hourlyRate)}`
                  : 'Rate on request'}
              </span>
              {worker.hourlyRate != null && (
                <span className="text-xs font-medium text-muted-foreground">
                  /hr
                </span>
              )}
            </div>
            <Link
              href={`/worker/${worker.id}`}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-primary transition-colors hover:underline group-hover:underline"
            >
              Check availability
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}

function WorkersSearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialProfession = searchParams.get('profession') || '';
  const initialCity = searchParams.get('city') || '';
  const allIndiaSelected = searchParams.get('location') === 'all';
  const initialService = searchParams.get('search') || '';
  const initialRating = searchParams.get('minRating') || '';

  const [serviceQuery, setServiceQuery] = useState(initialService);
  // Keep filter controls responsive while coalescing API requests.
  const debouncedServiceQuery = useDebouncedValue(serviceQuery, 500);
  const [professionSlug, setProfessionSlug] = useState(initialProfession);
  const debouncedProfessionSlug = useDebouncedValue(professionSlug, 500);
  const [location, setLocation] = useState<PickedLocation>({
    city: initialCity,
    label: initialCity ? `${initialCity}, India` : 'All of India',
  });
  const [locationReady, setLocationReady] = useState(
    Boolean(initialCity || allIndiaSelected),
  );
  const [minRating, setMinRating] = useState(initialRating);
  const debouncedMinRating = useDebouncedValue(minRating, 500);
  const debouncedCity = useDebouncedValue(location.city, 500);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const locationChoiceMade = useRef(false);

  const updateUrlParam = useCallback(
    (key: string, value: string) => {
      if ((searchParams.get(key) ?? '') === value) return;
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set(key, value);
      else params.delete(key);
      const query = params.toString();
      router.replace(`/workers${query ? `?${query}` : ''}`, { scroll: false });
    },
    [router, searchParams],
  );

  // Keep the shareable URL in sync after typing pauses, not on every keypress.
  useEffect(() => {
    updateUrlParam('search', debouncedServiceQuery.trim());
  }, [debouncedServiceQuery, updateUrlParam]);

  const clearAllFilters = () => {
    setServiceQuery('');
    setProfessionSlug('');
    setMinRating('');
    locationChoiceMade.current = true;
    setLocation({ city: '', label: 'All of India' });

    const params = new URLSearchParams(searchParams.toString());
    ['search', 'profession', 'minRating', 'city'].forEach((key) =>
      params.delete(key),
    );
    params.set('location', 'all');
    const query = params.toString();
    router.replace(`/workers${query ? `?${query}` : ''}`, { scroll: false });
  };

  const updateCity = useCallback(
    (nextCity: string) => {
      locationChoiceMade.current = true;
      setLocation({
        city: nextCity,
        label: nextCity ? `${nextCity}, India` : 'All of India',
      });
      const params = new URLSearchParams(searchParams.toString());
      if (nextCity) {
        params.set('city', nextCity);
        params.delete('location');
      } else {
        params.delete('city');
        // Remember an explicit All of India choice so geolocation does not
        // silently restore a city after the user clears it.
        params.set('location', 'all');
      }
      const query = params.toString();
      router.replace(`/workers${query ? `?${query}` : ''}`, { scroll: false });
    },
    [router, searchParams],
  );

  // Keep the location chip in sync with the URL when returning to this page.
  useEffect(() => {
    if (initialCity) {
      setLocation({ city: initialCity, label: `${initialCity}, India` });
    } else if (allIndiaSelected) {
      setLocation({ city: '', label: 'All of India' });
    }
  }, [initialCity, allIndiaSelected]);

  // Auto-detect user's location on mount via browser geolocation permission
  useEffect(() => {
    if (initialCity || allIndiaSelected) {
      setLocationReady(true);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationReady(true);
      return;
    }

    setIsDetectingLocation(true);

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        if (locationChoiceMade.current) {
          setIsDetectingLocation(false);
          setLocationReady(true);
          return;
        }
        try {
          const place = await reverseGeocode(coords.latitude, coords.longitude);
          if (place?.city) {
            updateCity(place.city);
          } else {
            updateCity('');
          }
        } catch {
          updateCity('');
        } finally {
          setIsDetectingLocation(false);
          setLocationReady(true);
        }
      },
      () => {
        // A dismissed or denied location prompt means stay on All of India
        // instead of asking again on every visit.
        if (!locationChoiceMade.current) updateCity('');
        setIsDetectingLocation(false);
        setLocationReady(true);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }, [initialCity, allIndiaSelected, updateCity]);

  const { data: professions = [] } = useQuery({
    queryKey: ['professions'],
    queryFn: async () => {
      const response = await api.get<Profession[]>('/api/v1/professions');
      return response.data ?? [];
    },
  });

  const {
    data,
    isLoading,
    error,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: [
      'workers',
      debouncedServiceQuery,
      debouncedProfessionSlug,
      debouncedCity,
      debouncedMinRating,
    ],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      if (debouncedServiceQuery.trim())
        params.append('search', debouncedServiceQuery.trim());
      if (debouncedProfessionSlug)
        params.append('professionSlug', debouncedProfessionSlug);
      if (debouncedCity) params.append('city', debouncedCity);
      if (debouncedMinRating) params.append('minRating', debouncedMinRating);
      params.append('sortBy', 'trustScore');
      params.append('page', String(pageParam));
      params.append('limit', String(PAGE_SIZE));

      const response = await api.get<WorkerListItem[]>(
        `/api/v1/workers/search?${params.toString()}`,
      );
      return { workers: response.data ?? [], meta: response.meta };
    },
    getNextPageParam: (lastPage) =>
      lastPage.meta?.hasNextPage ? (lastPage.meta.page ?? 1) + 1 : undefined,
    enabled: locationReady,
  });

  const workers = data?.pages.flatMap((page) => page.workers) ?? [];
  const total = data?.pages[0]?.meta?.totalItems ?? workers.length;
  const filtersSettled =
    serviceQuery === debouncedServiceQuery &&
    professionSlug === debouncedProfessionSlug &&
    location.city === debouncedCity &&
    minRating === debouncedMinRating;

  const { isAuthenticated, hydrated } = useAuthStore();
  const [guestLimit, setGuestLimit] = useState(GUEST_VISIBLE_LIMIT);

  // Large screens show more cards per row, so show more before the gate.
  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const sync = () =>
      setGuestLimit(
        media.matches ? GUEST_VISIBLE_LIMIT_LARGE : GUEST_VISIBLE_LIMIT,
      );
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  const guestLocked =
    hydrated && !isAuthenticated && workers.length >= guestLimit;
  const visibleWorkers = guestLocked ? workers.slice(0, guestLimit) : workers;
  const ratedWorkers = workers.filter((worker) => worker.averageRating > 0);
  const averageRating = ratedWorkers.length
    ? ratedWorkers.reduce((sum, worker) => sum + worker.averageRating, 0) /
      ratedWorkers.length
    : null;
  const completedJobs = workers.reduce(
    (sum, worker) => sum + worker.completedJobs,
    0,
  );
  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasNextPage || isFetchingNextPage || guestLocked) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void fetchNextPage();
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, guestLocked]);
  const professionOptions = useMemo(
    () => [
      { value: '', label: 'All services' },
      ...professions.map((profession) => ({
        value: profession.slug,
        label: profession.name,
      })),
    ],
    [professions],
  );
  const cityOptions = useMemo(
    () => [
      { value: '', label: 'All cities' },
      ...(location.city && !CITIES.includes(location.city)
        ? [{ value: location.city, label: location.city }]
        : []),
      ...CITIES.map((item) => ({ value: item, label: item })),
    ],
    [location.city],
  );

  return (
    <div className="bg-background text-foreground">
      <main className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-8 sm:pb-12">
        <section className="pt-6 sm:pt-10">
          <button
            type="button"
            onClick={() => setLocationPickerOpen(true)}
            className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <MapPin className="size-4 shrink-0 text-primary" />
            <span className="max-w-[16rem] truncate">{location.label}</span>
            {isDetectingLocation && (
              <span className="size-3 shrink-0 animate-pulse rounded-full bg-primary" />
            )}
          </button>
          <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Good help is closer than you think.
          </h1>
          <p className="mt-2 text-sm text-muted-foreground sm:text-lg">
            Book a trusted local pro in just a few taps.
          </p>
        </section>

        <section
          className="mt-6 space-y-3 sm:mt-8"
          aria-label="Search professionals"
        >
          <div className="grid items-end gap-3 lg:grid-cols-12">
            <div className="relative lg:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search local pros"
                placeholder="Try “plumber”, “AC repair” or “home cleaning”"
                value={serviceQuery}
                onChange={(event) => {
                  setServiceQuery(event.target.value);
                }}
                className="h-12 rounded-xl border-border bg-card pl-10 text-base"
              />
            </div>

            <FieldGroup className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:col-span-7 lg:grid-cols-7">
              <Field className="hidden sm:flex sm:col-span-1 lg:col-span-2">
                <FieldLabel className="text-xs text-muted-foreground">
                  Profession
                </FieldLabel>
                <Select
                  aria-label="Profession"
                  value={professionSlug}
                  onChange={(event) => {
                    setProfessionSlug(event.target.value);
                    updateUrlParam('profession', event.target.value);
                  }}
                  options={professionOptions}
                  className="h-12 min-w-0 rounded-xl pl-2.5 pr-8 text-xs sm:pl-3 sm:pr-9 sm:text-sm"
                />
              </Field>
              <Field className="sm:col-span-1 lg:col-span-3">
                <FieldLabel className="text-xs text-muted-foreground">
                  City
                </FieldLabel>
                <Select
                  aria-label="City"
                  value={location.city}
                  onChange={(event) => {
                    updateCity(event.target.value);
                  }}
                  options={cityOptions}
                  className="h-12 min-w-0 rounded-xl pl-2.5 pr-8 text-xs sm:pl-3 sm:pr-9 sm:text-sm"
                />
              </Field>
              <Field className="sm:col-span-1 lg:col-span-2">
                <FieldLabel className="text-xs text-muted-foreground">
                  Rating
                </FieldLabel>
                <Select
                  aria-label="Minimum rating"
                  value={minRating}
                  onChange={(event) => {
                    setMinRating(event.target.value);
                    updateUrlParam('minRating', event.target.value);
                  }}
                  options={RATINGS}
                  className="h-12 min-w-0 rounded-xl pl-2.5 pr-8 text-xs sm:pl-3 sm:pr-9 sm:text-sm"
                />
              </Field>
            </FieldGroup>
          </div>
          {(serviceQuery || professionSlug || location.city || minRating) && (
            <div className="relative flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <span className="mr-1 text-xs font-medium text-muted-foreground">
                Active filters
              </span>
              {serviceQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setServiceQuery('');
                    updateUrlParam('search', '');
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
                >
                  “{serviceQuery}” <X className="size-3" />
                </button>
              )}
              {professionSlug && (
                <button
                  type="button"
                  onClick={() => {
                    setProfessionSlug('');
                    updateUrlParam('profession', '');
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
                >
                  {professions.find((item) => item.slug === professionSlug)
                    ?.name ?? 'Service'}{' '}
                  <X className="size-3" />
                </button>
              )}
              {location.city && (
                <button
                  type="button"
                  onClick={() => updateCity('')}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
                >
                  {location.city} <X className="size-3" />
                </button>
              )}
              {minRating && (
                <button
                  type="button"
                  onClick={() => {
                    setMinRating('');
                    updateUrlParam('minRating', '');
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
                >
                  <Star className="size-3 fill-current" /> {minRating}+{' '}
                  <X className="size-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  clearAllFilters();
                }}
                className="ml-auto text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Clear all
              </button>
            </div>
          )}
        </section>

        <ServiceTiles
          professions={professions}
          activeSlug={professionSlug}
          onSelect={(slug) => {
            setProfessionSlug(slug);
            updateUrlParam('profession', slug);
          }}
        />

        <div className="mt-7 grid grid-cols-1 items-start gap-8 lg:mt-10 xl:grid-cols-12">
          <section className="xl:col-span-9" aria-label="Worker results">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                  Trusted around you
                </h2>
                <span className="text-xs text-muted-foreground sm:text-sm">
                  {isLoading || !filtersSettled
                    ? 'Finding pros…'
                    : guestLocked
                    ? `${Math.min(
                        visibleWorkers.length,
                        GUEST_VISIBLE_LIMIT,
                      )} of ${total} professionals`
                    : `${total} ${
                        total === 1 ? 'professional' : 'professionals'
                      } found`}
                </span>
              </div>
              <Link
                href={(() => {
                  const matchedProf = professions.find(
                    (p) => p.slug === professionSlug,
                  );
                  return matchedProf
                    ? `/requests/new?profession=${encodeURIComponent(
                        matchedProf.id,
                      )}`
                    : '/requests/new';
                })()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-colors hover:bg-primary/90 sm:text-sm"
              >
                <Zap className="size-3.5" />
                Post open job · Get quotes
              </Link>
            </div>

            {error ? (
              <div className="rounded-xl border border-border bg-card p-10 text-center">
                <SearchX className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
                <h3 className="font-semibold">
                  We couldn&apos;t load professionals
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Check your connection and try again.
                </p>
                <Button
                  className="mt-4"
                  onClick={() => window.location.reload()}
                >
                  Try again
                </Button>
              </div>
            ) : isLoading || !locationReady || !filtersSettled ? (
              <WorkerListSkeleton
                count={6}
                gridClassName="grid grid-cols-2 gap-3 sm:gap-4 lg:gap-5"
              />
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
                    clearAllFilters();
                  }}
                >
                  Clear filters
                </Button>
              </div>
            ) : (
              <>
                <div className="lg:hidden">
                  <div className="mb-4 flex items-end justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-semibold tracking-tight">
                        Top rated near you
                      </h2>
                    </div>
                    <Badge variant="outline" className="shrink-0 rounded-full">
                      {total} pros
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    {visibleWorkers.map((worker, index) => (
                      <div
                        key={worker.id}
                        aria-disabled={index >= GUEST_VISIBLE_LIMIT}
                        className={
                          index >= GUEST_VISIBLE_LIMIT
                            ? 'pointer-events-none select-none opacity-50'
                            : ''
                        }
                      >
                        <NearbyWorkerCard worker={worker} />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="hidden gap-5 lg:grid lg:grid-cols-2">
                  {visibleWorkers.map((worker, index) => (
                    <div
                      key={worker.id}
                      aria-disabled={index >= GUEST_VISIBLE_LIMIT}
                      className={
                        index >= GUEST_VISIBLE_LIMIT
                          ? 'pointer-events-none select-none opacity-50'
                          : ''
                      }
                    >
                      <WorkerCard worker={worker} />
                    </div>
                  ))}
                </div>
              </>
            )}

            {guestLocked ? (
              <div className="mt-8 rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
                <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-primary/10">
                  <Lock className="size-5 text-primary" />
                </span>
                <h3 className="mt-3 text-base font-semibold">
                  Log in to see all pros
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                  You have seen {visibleWorkers.length} of {total} pros near
                  you. Log in to keep browsing.
                </p>
                <Link
                  href="/auth?return=/workers"
                  className="mx-auto mt-4 block w-full max-w-sm"
                >
                  <Button className="h-11 w-full rounded-xl">Log in</Button>
                </Link>
                <Link
                  href="/auth?mode=signup&return=/workers"
                  className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
                >
                  New here? Create an account
                </Link>
              </div>
            ) : hasNextPage ? (
              <div
                ref={loadMoreRef}
                className="mt-6 flex min-h-10 items-center justify-center"
                aria-live="polite"
                aria-label="More professionals"
              >
                {isFetchingNextPage && (
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Finding more professionals…
                  </span>
                )}
                {isFetchNextPageError && (
                  <Button variant="outline" onClick={() => fetchNextPage()}>
                    Retry loading professionals
                  </Button>
                )}
              </div>
            ) : null}
          </section>

          <aside className="hidden flex-col gap-5 xl:flex xl:col-span-3">
            <Card>
              <CardHeader>
                <CardTitle>Local pros, verified for peace of mind</CardTitle>
                <CardDescription>
                  Identity and skill documents are checked before profiles go
                  live.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-xl font-semibold">
                    {averageRating != null ? averageRating.toFixed(1) : '—'}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    average rating
                  </p>
                </div>
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-xl font-semibold">{completedJobs}+</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    completed jobs
                  </p>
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
                  Every professional completes identity and skill-document
                  checks before their profile is activated.
                </AccordionContent>
              </AccordionItem>
            </AccordionDetails>
            <AccordionDetails>
              <AccordionItem>
                <AccordionTrigger>When do I pay?</AccordionTrigger>
                <AccordionContent>
                  You can contact a pro directly or confirm a booking. Any
                  estimate is shown before work begins.
                </AccordionContent>
              </AccordionItem>
            </AccordionDetails>
          </Accordion>
        </section>

        <LocationPicker
          open={locationPickerOpen}
          selectedCity={location.city}
          onSelect={(picked) => updateCity(picked.city)}
          onClose={() => setLocationPickerOpen(false)}
        />
        <MobileTabBar className="sm:hidden" />
      </main>
    </div>
  );
}

function Fallback() {
  return <WorkersSearchSkeleton />;
}

export default function WorkersPage() {
  return (
    <Suspense fallback={<Fallback />}>
      <WorkersSearchPage />
    </Suspense>
  );
}
