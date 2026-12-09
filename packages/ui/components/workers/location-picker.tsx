'use client';

import { useEffect, useState } from 'react';
import { Check, Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { Button, Input } from '@/components/design/ui';
import { useLocationSuggestions } from '@/lib/hooks/use-location-suggestions';
import { reverseGeocode } from '@/lib/location-suggestions';

export interface PickedLocation {
  /** City name sent to the worker search API ('' means all of India). */
  city: string;
  /** Short label shown in the location chip. */
  label: string;
}

const ALL_INDIA: PickedLocation = { city: '', label: 'All of India' };

function Row({
  label,
  hint,
  active,
  icon,
  onClick,
}: {
  label: string;
  hint?: string;
  active?: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
    >
      <span className="shrink-0 text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-foreground">{label}</span>
        {hint && <span className="block truncate text-xs text-muted-foreground">{hint}</span>}
      </span>
      {active && <Check className="size-4 shrink-0 text-primary" />}
    </button>
  );
}

export function LocationPicker({
  open,
  selectedCity,
  onSelect,
  onClose,
}: {
  open: boolean;
  selectedCity: string;
  onSelect: (location: PickedLocation) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { apiSuggestions, staticSuggestions, isLoading } = useLocationSuggestions(query, {
    enabled: open,
  });

  useEffect(() => {
    if (!open) {
      setQuery('');
      setError(null);
      setLocating(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const choose = (location: PickedLocation) => {
    onSelect(location);
    onClose();
  };

  const useCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Your browser does not share location. Search for your city below.');
      return;
    }

    setLocating(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const place = await reverseGeocode(coords.latitude, coords.longitude);
        setLocating(false);

        if (!place?.city) {
          setError("We couldn't find your city from your location. Search for it below.");
          return;
        }

        choose({ city: place.city, label: place.city });
      },
      (geoError) => {
        setLocating(false);
        setError(
          geoError.code === geoError.PERMISSION_DENIED
            ? 'Location permission was denied. Search for your city below.'
            : "We couldn't get your current location. Search for your city below.",
        );
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const groupingLabel = query.trim() ? 'Cities' : 'Popular cities';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-picker-title"
        onClick={(event) => event.stopPropagation()}
        className="mx-auto w-full max-w-[calc(100vw-2rem)] sm:max-w-md max-h-[85vh] flex flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 id="location-picker-title" className="text-base font-semibold">
            Choose location
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close location picker"
            className="size-9"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <Button
            variant="outline"
            className="h-11 w-full justify-start gap-2"
            onClick={useCurrentLocation}
            disabled={locating}
          >
            {locating ? (
              <Loader2 className="size-4 animate-spin text-primary" />
            ) : (
              <Crosshair className="size-4 text-primary" />
            )}
            {locating ? 'Finding your location…' : 'Use my current location'}
          </Button>
          {error && <p className="mt-2 text-xs text-destructive">{error}</p>}

          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search city or area"
              placeholder="Search city or area…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-11 pl-9"
            />
          </div>

          <div className="mt-3 flex flex-col">
            <Row
              label="All of India"
              hint="See pros everywhere"
              icon={<MapPin className="size-4" />}
              active={!selectedCity}
              onClick={() => choose(ALL_INDIA)}
            />

            {isLoading && (
              <p className="px-2 py-2 text-sm text-muted-foreground">Searching places…</p>
            )}

            {apiSuggestions.length > 0 && (
              <>
                <p className="mt-2 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Addresses &amp; places
                </p>
                {apiSuggestions.map((item, index) => (
                  <Row
                    key={`${item.displayName}-${index}`}
                    label={item.city ?? item.displayName}
                    hint={item.displayName}
                    icon={<MapPin className="size-4" />}
                    active={Boolean(selectedCity) && selectedCity === item.city}
                    onClick={() =>
                      choose({
                        city: item.city ?? item.displayName,
                        label: item.city ?? item.displayName,
                      })
                    }
                  />
                ))}
              </>
            )}

            {staticSuggestions.length > 0 && (
              <>
                <p className="mt-2 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {groupingLabel}
                </p>
                {staticSuggestions.map((city) => (
                  <Row
                    key={city}
                    label={city}
                    icon={<MapPin className="size-4" />}
                    active={selectedCity === city}
                    onClick={() => choose({ city, label: city })}
                  />
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
