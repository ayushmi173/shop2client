'use client';

import { useState, useRef, useEffect } from 'react';
import { Search, MapPin } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/design/ui';
import { cn } from '@/lib/utils';
import { useLocationSuggestions } from '@/lib/hooks/use-location-suggestions';
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value';
import type { Profession } from '@/types';

export interface FilterBarFilters {
  search: string;
  professionSlug: string;
  minRating: string;
  availableNow: boolean;
  isVerified: string;
  sortBy: string;
  /** Optional coordinates when user selects an address (for distance-based search) */
  latitude?: number;
  longitude?: number;
}

export interface LocationSuggestion {
  city: string;
  workerCount: number;
}

export interface FilterBarProps {
  filters: FilterBarFilters;
  onFiltersChange: (filters: FilterBarFilters) => void;
  professions?: Profession[];
  resultCount?: number;
  /** Cities from current worker results (for "X workers in Y" suggestions) */
  resultLocationSuggestions?: LocationSuggestion[];
  onClearFilters?: () => void;
  activeFilterCount?: number;
  className?: string;
}

const SORT_OPTIONS = [
  { value: 'trustScore', label: 'Trust Score' },
  { value: 'rating', label: 'Rating' },
  { value: 'distance', label: 'Distance' },
  { value: 'price', label: 'Price' },
  { value: 'experience', label: 'Experience' },
];

export function FilterBar({
  filters,
  onFiltersChange,
  professions = [],
  resultLocationSuggestions = [],
  onClearFilters,
  activeFilterCount = 0,
  className,
}: FilterBarProps) {
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState(filters.search);
  const debouncedSearch = useDebouncedValue(searchDraft, 500);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    if (debouncedSearch === searchDraft && debouncedSearch !== filters.search) {
      onFiltersChange({ ...filters, search: debouncedSearch });
    }
  }, [debouncedSearch, searchDraft, filters, onFiltersChange]);

  const { apiSuggestions, staticSuggestions, isLoading } =
    useLocationSuggestions(filters.search, {
      enabled: suggestionsOpen,
    });

  const update = (partial: Partial<FilterBarFilters>) => {
    onFiltersChange({ ...filters, ...partial });
  };

  const searchLower = filters.search.trim().toLowerCase();
  const resultCitiesFiltered = resultLocationSuggestions
    .filter((r) => r.city.toLowerCase().includes(searchLower))
    .slice(0, 5);

  const hasSuggestions =
    resultCitiesFiltered.length > 0 ||
    apiSuggestions.length > 0 ||
    staticSuggestions.length > 0 ||
    isLoading;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setSuggestionsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectLocation = (
    displayName: string,
    latLng?: { latitude: number; longitude: number },
  ) => {
    update({
      search: displayName,
      latitude: latLng?.latitude,
      longitude: latLng?.longitude,
    });
    setSuggestionsOpen(false);
  };

  return (
    <div
      className={cn(
        'sticky top-16 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1280px] space-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1" ref={containerRef}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none z-10" />
            <Input
              type="search"
              placeholder="Search address or city..."
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              onFocus={() => setSuggestionsOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.target as HTMLInputElement).blur();
                  setSuggestionsOpen(false);
                }
              }}
              className="h-10 rounded-lg border-input bg-background pl-9 pr-3 text-foreground placeholder:text-muted-foreground hover:border-ring/40"
              aria-label="Search workers by city"
              aria-expanded={suggestionsOpen && hasSuggestions}
              aria-haspopup="listbox"
              role="combobox"
            />

            {/* Location suggestions dropdown – real-time addresses & places */}
            {suggestionsOpen && hasSuggestions && (
              <div
                className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-border bg-background shadow-md z-20 max-h-[320px] overflow-y-auto py-1"
                role="listbox"
              >
                {resultCitiesFiltered.length > 0 && (
                  <div className="px-3 py-1.5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                      In your results
                    </p>
                    {resultCitiesFiltered.map(({ city, workerCount }) => (
                      <button
                        key={city}
                        type="button"
                        role="option"
                        aria-selected={false}
                        className="w-full flex items-center gap-2 px-2 py-2 text-left text-sm rounded-lg hover:bg-muted focus:bg-muted focus:outline-none"
                        onClick={() => selectLocation(city)}
                      >
                        <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <span className="font-medium text-foreground">
                          {city}
                        </span>
                        <span className="text-muted-foreground text-xs ml-auto">
                          {workerCount} worker{workerCount !== 1 ? 's' : ''}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {resultCitiesFiltered.length > 0 &&
                  (apiSuggestions.length > 0 ||
                    isLoading ||
                    staticSuggestions.length > 0) && (
                    <div className="border-t border-border my-1" />
                  )}
                {isLoading && (
                  <div className="px-3 py-2 text-sm text-muted-foreground">
                    Searching addresses…
                  </div>
                )}
                {!isLoading && apiSuggestions.length > 0 && (
                  <div className="px-3 py-1.5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                      Addresses & places
                    </p>
                    {apiSuggestions.map((item, idx) => (
                      <button
                        key={`${item.displayName}-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={false}
                        className="w-full flex items-center gap-2 px-2 py-2 text-left text-sm rounded-lg hover:bg-muted focus:bg-muted focus:outline-none"
                        onClick={() =>
                          selectLocation(
                            item.displayName,
                            item.latitude != null && item.longitude != null
                              ? {
                                  latitude: item.latitude,
                                  longitude: item.longitude,
                                }
                              : undefined,
                          )
                        }
                      >
                        <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <span className="font-medium text-foreground">
                          {item.displayName}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {!isLoading &&
                  apiSuggestions.length === 0 &&
                  staticSuggestions.length > 0 && (
                    <div className="px-3 py-1.5">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                        {filters.search.trim()
                          ? 'Popular cities'
                          : 'Suggestions'}
                      </p>
                      {staticSuggestions.map((city) => (
                        <button
                          key={city}
                          type="button"
                          role="option"
                          aria-selected={false}
                          className="w-full flex items-center gap-2 px-2 py-2 text-left text-sm rounded-lg hover:bg-muted focus:bg-muted focus:outline-none"
                          onClick={() => selectLocation(city)}
                        >
                          <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <span className="font-medium text-foreground">
                            {city}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[160px]">
              <Select
                value={filters.professionSlug}
                onChange={(e) => update({ professionSlug: e.target.value })}
                aria-label="Filter by profession"
                placeholder="All services"
                className="font-medium hover:border-ring/50"
                options={professions.map((p) => ({
                  value: p.slug,
                  label: p.name,
                }))}
              />
            </div>

            <div className="min-w-[130px]">
              <Select
                value={filters.minRating}
                onChange={(e) => update({ minRating: e.target.value })}
                aria-label="Filter by minimum rating"
                placeholder="Any rating"
                className="font-medium hover:border-ring/50"
                options={[
                  { value: '4.5', label: '4.5+' },
                  { value: '4', label: '4+' },
                  { value: '3.5', label: '3.5+' },
                  { value: '3', label: '3+' },
                ]}
              />
            </div>

            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-3 shadow-sm transition-colors hover:border-ring/50">
              <input
                type="checkbox"
                checked={filters.availableNow}
                onChange={(e) => update({ availableNow: e.target.checked })}
                className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
              />
              <span className="whitespace-nowrap text-sm font-medium text-foreground">
                Available now
              </span>
            </label>

            <div className="min-w-[140px]">
              <Select
                value={filters.isVerified}
                onChange={(e) => update({ isVerified: e.target.value })}
                aria-label="Filter by verification status"
                placeholder="All workers"
                className="font-medium hover:border-ring/50"
                options={[{ value: 'true', label: 'Verified only' }]}
              />
            </div>

            <div className="min-w-[145px]">
              <Select
                value={filters.sortBy}
                onChange={(e) => update({ sortBy: e.target.value })}
                aria-label="Sort results"
                className="font-medium hover:border-ring/50"
                options={SORT_OPTIONS}
              />
            </div>

            {activeFilterCount > 0 && onClearFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClearFilters}
                className="text-primary hover:text-primary/80"
              >
                Clear all
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
