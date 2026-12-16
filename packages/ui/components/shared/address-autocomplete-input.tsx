'use client';

import { useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import { Input } from '@/components/design/ui';
import { useLocationSuggestions } from '@/lib/hooks/use-location-suggestions';
import {
  resolveLocationSuggestion,
  type LocationSuggestionItem,
} from '@/lib/location-suggestions';

interface AddressAutocompleteInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onSelect?: (suggestion: LocationSuggestionItem) => void;
  placeholder?: string;
  className?: string;
  'aria-label'?: string;
}

/** Address field with debounced place suggestions shared across web forms. */
export function AddressAutocompleteInput({
  id,
  value,
  onChange,
  onSelect,
  placeholder = 'Start typing an address…',
  className,
  ...ariaProps
}: AddressAutocompleteInputProps) {
  const [focused, setFocused] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const { apiSuggestions, isLoading } = useLocationSuggestions(value, {
    enabled: focused,
  });
  const showSuggestions = Boolean(focused && value.trim().length >= 2);

  return (
    <div className="relative">
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          // Give suggestion buttons time to handle their pointer/mouse event.
          window.setTimeout(() => setFocused(false), 120);
        }}
        placeholder={placeholder}
        autoComplete="street-address"
        className={className}
        {...ariaProps}
      />
      {showSuggestions ? (
        <div
          role="listbox"
          aria-label="Address suggestions"
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-lg"
        >
          {isLoading && (
            <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Finding addresses…
            </div>
          )}
          {apiSuggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.displayName}-${index}`}
              type="button"
              role="option"
              aria-selected="false"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setFocused(false);
                setSelecting(true);
                void resolveLocationSuggestion(suggestion)
                  .then((resolved) => {
                    onChange(resolved.displayName);
                    onSelect?.(resolved);
                  })
                  .finally(() => setSelecting(false));
              }}
              className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            >
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block line-clamp-2">
                  {suggestion.displayName}
                </span>
                {(suggestion.city || suggestion.state) && (
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {[suggestion.city, suggestion.state]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                )}
              </span>
            </button>
          ))}
          {!isLoading && !selecting && apiSuggestions.length === 0 && (
            <p className="px-3 py-2.5 text-xs text-muted-foreground">
              No matching places. You can still enter the address manually.
            </p>
          )}
          {selecting && (
            <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Selecting address…
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
