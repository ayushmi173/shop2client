'use client';

import { Suspense, useState, useCallback, useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import {
  SlidersHorizontal,
  Map as MapIcon,
  X,
  Search,
  ShieldCheck,
  Star,
  IndianRupee,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FilterBar, type FilterBarFilters } from '@/components/workers/filter-bar';
import { WorkerList } from '@/components/workers/worker-list';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value';
import type { WorkerListItem, Profession } from '@/types';

const MapSection = dynamic(
  () => import('@/components/workers/map-section').then((m) => ({ default: m.MapSection })),
  {
    ssr: false,
    loading: () => (
      <div className="h-full min-h-[280px] w-full animate-pulse rounded-2xl bg-slate-100" />
    ),
  },
);

const LOCATION_SEARCH_DEBOUNCE_MS = 400;
const PAGE_SIZE = 20;

const defaultFilters: FilterBarFilters = {
  search: '',
  professionSlug: '',
  minRating: '',
  availableNow: false,
  isVerified: '',
  sortBy: 'trustScore',
  latitude: undefined,
  longitude: undefined,
};

function FilterChip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900',
      )}
    >
      {children}
    </button>
  );
}

function WorkersSearchPage() {
  const searchParams = useSearchParams();
  const initialProfession = searchParams.get('profession') || '';
  const initialCity = searchParams.get('city') || '';
  const initialService = searchParams.get('search') || '';

  const [filters, setFilters] = useState<FilterBarFilters>({
    ...defaultFilters,
    professionSlug: initialProfession,
    search: initialCity,
  });
  const [serviceQuery, setServiceQuery] = useState(initialService);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [showMapMobile, setShowMapMobile] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  const locationSearch = (filters.search || '').trim();
  const debouncedLocationSearch = useDebouncedValue(
    locationSearch,
    LOCATION_SEARCH_DEBOUNCE_MS,
  );

  const { data: professionsData } = useQuery({
    queryKey: ['professions'],
    queryFn: async () => {
      const response = await api.get<Profession[]>('/api/v1/professions');
      return response.data || [];
    },
  });

  const { data: workersData, isLoading, isFetching, error } = useQuery({
    queryKey: [
      'workers',
      serviceQuery,
      debouncedLocationSearch,
      filters.latitude,
      filters.longitude,
      filters.professionSlug,
      filters.minRating,
      filters.availableNow,
      filters.isVerified,
      filters.sortBy,
      limit,
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (serviceQuery.trim()) params.append('search', serviceQuery.trim());
      if (filters.professionSlug) params.append('professionSlug', filters.professionSlug);
      if (debouncedLocationSearch) params.append('city', debouncedLocationSearch);
      if (filters.latitude != null && filters.longitude != null) {
        params.append('latitude', String(filters.latitude));
        params.append('longitude', String(filters.longitude));
      }
      if (filters.minRating) params.append('minRating', filters.minRating);
      if (filters.availableNow) params.append('isAvailable', 'true');
      if (filters.isVerified) params.append('isVerified', filters.isVerified);
      params.append('sortBy', filters.sortBy);
      params.append('page', '1');
      params.append('limit', String(limit));

      const response = await api.get<WorkerListItem[]>(
        `/api/v1/workers/search?${params.toString()}`,
      );
      return { workers: response.data ?? [], meta: response.meta };
    },
  });

  const workers = workersData?.workers ?? [];
  const meta = workersData?.meta;
  const total = meta?.totalItems ?? workers.length;

  const resultLocationSuggestions = useMemo(() => {
    const byCity = new Map<string, number>();
    for (const w of workers) {
      const city = w.location?.city;
      if (city) byCity.set(city, (byCity.get(city) ?? 0) + 1);
    }
    return Array.from(byCity.entries())
      .map(([city, workerCount]) => ({ city, workerCount }))
      .sort((a, b) => b.workerCount - a.workerCount);
  }, [workers]);

  const clearFilters = useCallback(() => {
    setFilters({ ...defaultFilters });
    setServiceQuery('');
    setLimit(PAGE_SIZE);
  }, []);

  const activeFilterCount = [
    serviceQuery,
    filters.search,
    filters.professionSlug,
    filters.minRating,
    filters.availableNow,
    filters.isVerified,
  ].filter((v) => (typeof v === 'string' ? v !== '' : v === true)).length;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50/70">
      {/* Mobile filters */}
      {showFiltersMobile && (
        <>
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
            onClick={() => setShowFiltersMobile(false)}
            aria-hidden
          />
          <aside
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-white shadow-2xl lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Filters"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4">
              <h2 className="text-lg font-semibold text-slate-900">Filters</h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowFiltersMobile(false)}
                aria-label="Close filters"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <FilterBar
                filters={filters}
                onFiltersChange={setFilters}
                professions={professionsData}
                resultLocationSuggestions={resultLocationSuggestions}
                onClearFilters={clearFilters}
                activeFilterCount={activeFilterCount}
                className="!static !border-0 !bg-transparent !shadow-none !backdrop-blur-none"
              />
            </div>
            <div className="shrink-0 border-t border-slate-200 p-4">
              <Button className="w-full" onClick={() => setShowFiltersMobile(false)}>
                Show {total} {total === 1 ? 'result' : 'results'}
              </Button>
            </div>
          </aside>
        </>
      )}

      {/* Mobile map */}
      {showMapMobile && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white lg:hidden">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4">
            <h2 className="text-lg font-semibold text-slate-900">Map</h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowMapMobile(false)}
              aria-label="Close map"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
          <div className="min-h-0 flex-1">
            <MapSection
              workers={workers}
              selectedWorkerId={selectedWorkerId}
              onSelectWorker={setSelectedWorkerId}
              className="h-full"
            />
          </div>
        </div>
      )}

      {/* Search header */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-[1280px] px-4 pb-5 pt-8 sm:px-6 sm:pt-10 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            Find a pro
          </p>
          <div className="mt-2 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-3xl leading-tight text-slate-900 sm:text-4xl">
                Trusted local pros, ready when you are.
              </h1>
              <p className="mt-2 text-base leading-7 text-slate-600">
                Compare verified workers near you — real reviews, clear hourly rates and no
                hidden fees.
              </p>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
              <li className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                ID-verified workers
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                Reviews from real jobs
              </li>
              <li className="inline-flex items-center gap-1.5">
                <IndianRupee className="h-4 w-4 text-slate-400" />
                Transparent pricing
              </li>
            </ul>
          </div>

          <form
            onSubmit={(e) => e.preventDefault()}
            className="mt-6 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:flex-row sm:items-center"
            role="search"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={serviceQuery}
                onChange={(e) => setServiceQuery(e.target.value)}
                placeholder="What do you need help with? e.g. plumber, AC repair"
                aria-label="Search by service or worker name"
                className="h-11 w-full rounded-xl border-0 bg-transparent pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus-visible:ring-0"
              />
            </div>
            <Button type="submit" size="lg" className="h-11 rounded-xl px-6">
              <Search className="mr-2 h-4 w-4" />
              Search
            </Button>
          </form>

          {professionsData && professionsData.length > 0 && (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <FilterChip
                active={!filters.professionSlug}
                onClick={() => setFilters((f) => ({ ...f, professionSlug: '' }))}
              >
                All services
              </FilterChip>
              {professionsData.slice(0, 10).map((profession) => (
                <FilterChip
                  key={profession.slug}
                  active={filters.professionSlug === profession.slug}
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      professionSlug:
                        f.professionSlug === profession.slug ? '' : profession.slug,
                    }))
                  }
                >
                  {profession.name}
                </FilterChip>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Filter toolbar */}
      <FilterBar
        filters={filters}
        onFiltersChange={setFilters}
        professions={professionsData}
        resultLocationSuggestions={resultLocationSuggestions}
        onClearFilters={clearFilters}
        activeFilterCount={activeFilterCount}
      />

      {/* Results */}
      <section className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isLoading
                ? 'Finding pros near you…'
                : `${total} ${total === 1 ? 'pro' : 'pros'} found`}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {locationSearch ? `Near ${locationSearch}` : 'Sorted by trust score'} ·{' '}
              {filters.minRating ? `${filters.minRating}+ stars` : 'All ratings'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setShowMapMobile(true)}
            >
              <MapIcon className="mr-1.5 h-4 w-4" />
              Map
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="hidden lg:inline-flex"
              onClick={() => setMapOpen((open) => !open)}
              aria-pressed={mapOpen}
            >
              <MapIcon className="mr-1.5 h-4 w-4" />
              {mapOpen ? 'Hide map' : 'Show map'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setShowFiltersMobile(true)}
            >
              <SlidersHorizontal className="mr-1.5 h-4 w-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="ml-1.5 rounded-full bg-primary/10 px-1.5 text-xs font-semibold text-primary">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </div>
        </div>

        {mapOpen && (
          <div className="mb-5 hidden h-[360px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:block">
            <MapSection
              workers={workers}
              selectedWorkerId={selectedWorkerId}
              onSelectWorker={setSelectedWorkerId}
              className="h-full"
            />
          </div>
        )}

        {error ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <h3 className="text-lg font-semibold text-slate-900">
              We couldn&apos;t load workers
            </h3>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-600">
              Check your connection and try again. Your filters are still here.
            </p>
            <Button className="mt-5" onClick={() => window.location.reload()}>
              Try again
            </Button>
          </div>
        ) : (
          <WorkerList
            workers={workers}
            selectedWorkerId={selectedWorkerId}
            onSelectWorker={setSelectedWorkerId}
            isLoading={isLoading}
            onClearFilters={clearFilters}
            emptyMessage="Try a nearby city, widen your rating filter, or search for a different service."
          />
        )}

        {!isLoading && !error && meta?.hasNextPage && (
          <div className="mt-8 flex flex-col items-center gap-2">
            <Button
              variant="outline"
              size="lg"
              onClick={() => setLimit((value) => value + PAGE_SIZE)}
              disabled={isFetching}
            >
              {isFetching ? 'Loading…' : 'Load more pros'}
            </Button>
            <p className="text-xs text-slate-500">
              Showing {workers.length} of {meta.totalItems}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function WorkersSearchFallback() {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50/70">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-[1280px] px-4 pb-6 pt-10 sm:px-6 lg:px-8">
          <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
          <div className="mt-4 h-9 w-2/3 max-w-xl animate-pulse rounded bg-slate-100" />
          <div className="mt-3 h-4 w-1/2 max-w-md animate-pulse rounded bg-slate-100" />
          <div className="mt-6 h-16 w-full animate-pulse rounded-2xl bg-slate-100" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function WorkersPage() {
  return (
    <Suspense fallback={<WorkersSearchFallback />}>
      <WorkersSearchPage />
    </Suspense>
  );
}
