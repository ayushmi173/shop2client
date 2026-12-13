import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

/** Radius (km) used when searching around the current location. */
export const DEFAULT_RADIUS_KM = 10;

const LOCATION_STORAGE_KEY = 'deviceLocation';
const PHOTON_REVERSE = 'https://photon.komoot.io/reverse';
const POSITION_TIMEOUT_MS = 15_000;
const GEOCODE_TIMEOUT_MS = 8_000;

export type DeviceLocation = {
  /** City used for display; empty when the coordinates could not be named. */
  city: string;
  state?: string;
  /** Full street address when a geocoder could name it. */
  address?: string;
  /** Short label for the location row ("Bengaluru", "Current location"). */
  label: string;
  latitude: number;
  longitude: number;
};

/** Thrown when the device location cannot be used; the message is user-safe. */
export class LocationUnavailableError extends Error {}

function buildLabel(city: string, state?: string) {
  if (!state || state.toLowerCase() === city.toLowerCase()) return city;
  return `${city}, ${state}`;
}

/**
 * Turn coordinates into a city name. Photon matches the web app's picker and
 * works on web; the device geocoder is tried first on native because it is fast
 * and needs no network round trip.
 */
async function reverseGeocode(latitude: number, longitude: number) {
  // expo-location has no web geocoder (it warns about the removed Geocoding API).
  if (Platform.OS === 'web')
    return reverseGeocodeWithPhoton(latitude, longitude);

  const fromDevice = async () => {
    try {
      const [place] = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });
      const city =
        place?.city || place?.subregion || place?.district || place?.region;
      if (!city) return null;
      const address = [
        place?.name,
        [place?.streetNumber, place?.street].filter(Boolean).join(' '),
        place?.district,
        city,
        place?.region,
        place?.postalCode,
      ]
        .filter((part): part is string => Boolean(part))
        .filter((part, index, list) => list.indexOf(part) === index)
        .join(', ');
      return { city, state: place?.region ?? undefined, address };
    } catch {
      return null;
    }
  };
  const devicePlace = await fromDevice();
  if (devicePlace?.city) return devicePlace;

  return reverseGeocodeWithPhoton(latitude, longitude);
}

async function reverseGeocodeWithPhoton(latitude: number, longitude: number) {
  try {
    // Never let a slow geocoder keep the user waiting on "Finding your location…".
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => controller?.abort(), GEOCODE_TIMEOUT_MS);

    const res = await fetch(
      `${PHOTON_REVERSE}?lat=${latitude}&lon=${longitude}&lang=en`,
      {
        headers: { Accept: 'application/json' },
        signal: controller?.signal,
      },
    ).finally(() => clearTimeout(timer));
    if (res.ok) {
      const data = (await res.json()) as {
        features?: Array<{
          properties?: {
            name?: string;
            street?: string;
            housenumber?: string;
            city?: string;
            town?: string;
            village?: string;
            district?: string;
            county?: string;
            state?: string;
            postcode?: string;
          };
        }>;
      };
      const props = data.features?.[0]?.properties;
      const city =
        props?.city ||
        props?.town ||
        props?.village ||
        props?.district ||
        props?.county;
      if (city) {
        const street = [props?.housenumber, props?.street]
          .filter(Boolean)
          .join(' ');
        const address = [
          props?.name && props.name !== city ? props.name : undefined,
          street,
          props?.district,
          city,
          props?.state,
          props?.postcode,
        ]
          .filter((part): part is string => Boolean(part))
          .filter((part, index, list) => list.indexOf(part) === index)
          .join(', ');
        return { city, state: props?.state, address };
      }
    }
  } catch {
    // Network geocoder unavailable — caller falls back to the device geocoder.
  }

  return null;
}

export async function getSavedLocation(): Promise<DeviceLocation | null> {
  try {
    const raw = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeviceLocation;
    if (
      typeof parsed?.latitude !== 'number' ||
      typeof parsed?.longitude !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function saveLocation(location: DeviceLocation) {
  try {
    await AsyncStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Caching is best-effort; the caller keeps the value in memory.
  }
}

/**
 * Ask for permission and return the device's current position, named when a
 * geocoder is available. Throws LocationUnavailableError with a message that can
 * be shown directly to the user.
 */
export async function detectCurrentLocation(): Promise<DeviceLocation> {
  const { status, canAskAgain } =
    await Location.requestForegroundPermissionsAsync();

  if (status !== 'granted') {
    throw new LocationUnavailableError(
      canAskAgain
        ? 'Location permission is needed to find pros near you.'
        : 'Location permission is turned off. Enable it in your phone settings, or pick a city instead.',
    );
  }

  let coords: { latitude: number; longitude: number };
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error('Location request timed out')),
          POSITION_TIMEOUT_MS,
        ),
      ),
    ]);
    coords = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
  } catch {
    throw new LocationUnavailableError(
      "We couldn't get your current location. Check that location services are on, or pick a city instead.",
    );
  }

  const place = await reverseGeocode(coords.latitude, coords.longitude);
  const location: DeviceLocation = {
    city: place?.city ?? '',
    state: place?.state,
    address: place?.address,
    label: place?.city
      ? buildLabel(place.city, place.state)
      : 'Current location',
    ...coords,
  };

  await saveLocation(location);
  return location;
}
