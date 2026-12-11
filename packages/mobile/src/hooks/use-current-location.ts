import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useWorkerStore } from '../stores/worker';
import {
  DEFAULT_RADIUS_KM,
  LocationUnavailableError,
  detectCurrentLocation,
  getSavedLocation,
} from '../lib/location';

/**
 * Shared "near me" behaviour for the Home and Explore screens: restores the
 * cached location on mount, asks the device for a fresh one on demand, and
 * keeps the row label in sync with the worker filters.
 */
export function useCurrentLocation() {
  const setFilters = useWorkerStore((state) => state.setFilters);
  const filters = useWorkerStore((state) => state.filters);

  const [label, setLabel] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  // A ref keeps a double tap out even before the state update has rendered.
  const inFlight = useRef(false);

  const applyCoordinates = useCallback(
    (coordinates: { latitude: number; longitude: number }) =>
      setFilters({
        city: undefined,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        radiusKm: DEFAULT_RADIUS_KM,
      }),
    [setFilters],
  );

  /**
   * Re-apply the cached location so "near you" survives restarts. Returns false
   * when nothing was applied, letting the caller run its own initial fetch.
   */
  const restoreSavedLocation = useCallback(async () => {
    const current = useWorkerStore.getState().filters;
    // A city or coordinates already chosen by the user wins over the cache.
    if (current.city || current.latitude != null) return false;

    const saved = await getSavedLocation();
    if (!saved) return false;

    setLabel(saved.label);
    applyCoordinates(saved);
    return true;
  }, [applyCoordinates]);

  /** Ask the device for its position and search around it. */
  const detectLocation = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLocating(true);

    try {
      const detected = await detectCurrentLocation();
      setLabel(detected.label);
      applyCoordinates(detected);
    } catch (error) {
      Alert.alert(
        'Location unavailable',
        error instanceof LocationUnavailableError
          ? error.message
          : "We couldn't get your current location. Please try again.",
      );
    } finally {
      inFlight.current = false;
      setLocating(false);
    }
  }, [applyCoordinates]);

  const displayLabel = locating
    ? 'Finding your location…'
    : filters.city ??
      (filters.latitude != null ? label ?? 'Near you' : 'All of India');

  return {
    label,
    locating,
    displayLabel,
    detectLocation,
    restoreSavedLocation,
  };
}
