'use client';

import { useEffect, useState } from 'react';
import {
  Check,
  Crosshair,
  Globe,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { Button, Input } from '@/components/design/ui';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
        active
          ? 'bg-primary/8 ring-1 ring-primary/25'
          : 'hover:bg-muted/70'
      }`}
    >
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
          active
            ? 'bg-primary/15 text-primary'
            : 'bg-muted text-muted-foreground'
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-foreground">
          {label}
        </span>
        {hint && (
          <span className="block truncate text-xs text-muted-foreground">
            {hint}
          </span>
        )}
      </span>
      {active && (
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-3" />
        </span>
      )}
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

  const { apiSuggestions, staticSuggestions, isLoading } =
    useLocationSuggestions(query, {
      enabled: open,
    });

  useEffect(() => {
    if (!open) {
      setQuery('');
      setError(null);
      setLocating(false);
    }
  }, [open]);

  if (!open) return null;

  const choose = (location: PickedLocation) => {
    onSelect(location);
    onClose();
  };

  const useCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError(
        'Your browser does not share location. Search for your city below.',
      );
      return;
    }

    setLocating(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const place = await reverseGeocode(coords.latitude, coords.longitude);
        setLocating(false);

        if (!place?.city) {
          setError(
            "We couldn't find your city from your location. Search for it below.",
          );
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
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent className="max-w-md overflow-hidden p-0">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-base font-semibold">
            Choose location
          </DialogTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Select your city or area to find nearby pros
          </p>
        </DialogHeader>

        <DialogBody className="space-y-3 px-5 py-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search city or area"
              placeholder="Search city, area, or address…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-11 rounded-xl border-border/80 bg-muted/40 pl-10 pr-9 text-sm transition-colors focus:bg-background"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={useCurrentLocation}
            disabled={locating}
            className="flex w-full items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5 text-left transition-all hover:border-primary/35 hover:bg-primary/10 disabled:opacity-60"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              {locating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Crosshair className="size-4" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-primary">
                {locating ? 'Detecting your location…' : 'Use current location'}
              </span>
              <span className="block text-xs text-muted-foreground">
                Automatically detect via GPS
              </span>
            </span>
          </button>

          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
            <Row
              label="All of India"
              hint="Browse pros across all cities"
              icon={<Globe className="size-4" />}
              active={!selectedCity}
              onClick={() => choose(ALL_INDIA)}
            />

            {isLoading && (
              <div className="flex items-center gap-2 px-2.5 py-2 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                <span>Searching places…</span>
              </div>
            )}

            {apiSuggestions.length > 0 && (
              <div className="pt-2">
                <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Addresses &amp; places
                </p>
                <div className="space-y-1">
                  {apiSuggestions.map((item, index) => (
                    <Row
                      key={`${item.displayName}-${index}`}
                      label={item.city ?? item.displayName}
                      hint={item.displayName}
                      icon={<MapPin className="size-4" />}
                      active={
                        Boolean(selectedCity) && selectedCity === item.city
                      }
                      onClick={() =>
                        choose({
                          city: item.city ?? item.displayName,
                          label: item.city ?? item.displayName,
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {staticSuggestions.length > 0 && (
              <div className="pt-2">
                <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {groupingLabel}
                </p>
                <div className="space-y-1">
                  {staticSuggestions.map((city) => (
                    <Row
                      key={city}
                      label={city}
                      icon={<MapPin className="size-4" />}
                      active={selectedCity === city}
                      onClick={() => choose({ city, label: city })}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
