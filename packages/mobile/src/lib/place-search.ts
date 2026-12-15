/**
 * Address search for the booking screen.
 * Uses Google Places Autocomplete and Google Geocoding when
 * EXPO_PUBLIC_GOOGLE_MAPS_API_KEY is set, with Photon (Komoot) as fallback.
 */

export interface PlaceSuggestion {
  id: string;
  displayName: string;
  city?: string;
  state?: string;
  latitude?: number;
  longitude?: number;
}

const PHOTON_API = 'https://photon.komoot.io/api/';
const PHOTON_REVERSE = 'https://photon.komoot.io/reverse';
const GOOGLE_PLACES_AUTOCOMPLETE_API =
  'https://places.googleapis.com/v1/places:autocomplete';
const GOOGLE_PLACE_DETAILS_API = 'https://places.googleapis.com/v1/places/';
const GOOGLE_GEOCODE_API = 'https://maps.googleapis.com/maps/api/geocode/json';
const MIN_QUERY_LENGTH = 3;

function googleMapsApiKey(): string {
  return (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '').trim();
}

function formatPhotonName(props: {
  name?: string;
  street?: string;
  city?: string;
  town?: string;
  village?: string;
  district?: string;
  state?: string;
  country?: string;
}): string {
  const parts = [
    props.name || props.street,
    props.city || props.town || props.village || props.district,
    props.state,
    props.country,
  ].filter(Boolean);
  return parts.join(', ') || 'Unknown place';
}

async function searchWithGoogle(
  query: string,
  limit: number,
  apiKey: string,
): Promise<PlaceSuggestion[] | null> {
  try {
    const res = await fetch(GOOGLE_PLACES_AUTOCOMPLETE_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
      },
      body: JSON.stringify({
        input: query,
        languageCode: 'en',
        includedRegionCodes: ['in'],
      }),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      suggestions?: Array<{
        placePrediction?: {
          placeId?: string;
          text?: { text?: string };
          structuredFormat?: {
            mainText?: { text?: string };
            secondaryText?: { text?: string };
          };
        };
      }>;
    };

    return (data.suggestions ?? [])
      .slice(0, limit)
      .map((item): PlaceSuggestion | null => {
        const prediction = item.placePrediction;
        if (!prediction?.placeId) return null;
        const displayName =
          prediction.text?.text ||
          [
            prediction.structuredFormat?.mainText?.text,
            prediction.structuredFormat?.secondaryText?.text,
          ]
            .filter(Boolean)
            .join(', ');
        if (!displayName) return null;
        const secondaryText =
          prediction.structuredFormat?.secondaryText?.text ?? '';
        const locationParts = secondaryText
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean);
        return {
          id: prediction.placeId,
          displayName,
          city: locationParts[0],
          state: locationParts[1],
        };
      })
      .filter((item): item is PlaceSuggestion => item !== null);
  } catch {
    return null;
  }
}

async function searchWithPhoton(
  query: string,
  limit: number,
): Promise<PlaceSuggestion[]> {
  try {
    const params = new URLSearchParams({
      q: query,
      limit: String(limit),
      lang: 'en',
    });
    const res = await fetch(`${PHOTON_API}?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];

    const data = (await res.json()) as {
      features?: Array<{
        properties?: Parameters<typeof formatPhotonName>[0] & {
          osmid?: number;
        };
        geometry?: { coordinates?: [number, number] };
      }>;
    };

    return (data.features ?? []).map((feature, index) => {
      const props = feature.properties ?? {};
      const coords = feature.geometry?.coordinates;
      return {
        id: props.osmid
          ? String(props.osmid)
          : `${index}-${props.name ?? query}`,
        displayName: formatPhotonName(props),
        city: props.city || props.town || props.village || props.district,
        state: props.state,
        latitude: coords ? coords[1] : undefined,
        longitude: coords ? coords[0] : undefined,
      };
    });
  } catch {
    return [];
  }
}

/** Search addresses and places as the user types. */
export async function searchPlaces(
  query: string,
  limit = 6,
): Promise<PlaceSuggestion[]> {
  const text = query.trim();
  if (text.length < MIN_QUERY_LENGTH) return [];

  const apiKey = googleMapsApiKey();
  if (apiKey) {
    const googleResults = await searchWithGoogle(text, limit, apiKey);
    if (googleResults !== null) return googleResults;
  }

  return searchWithPhoton(text, limit);
}

/**
 * Get the address and coordinates for a suggestion. Google predictions carry
 * only a place id, so ask Places Details for the rest.
 */
export async function resolvePlace(
  suggestion: PlaceSuggestion,
): Promise<PlaceSuggestion | null> {
  if (
    typeof suggestion.latitude === 'number' &&
    typeof suggestion.longitude === 'number'
  ) {
    return suggestion;
  }

  const apiKey = googleMapsApiKey();
  if (!apiKey) return null;

  try {
    const params = new URLSearchParams({
      fields: 'location,formattedAddress',
      key: apiKey,
    });
    const res = await fetch(
      `${GOOGLE_PLACE_DETAILS_API}${encodeURIComponent(
        suggestion.id,
      )}?${params.toString()}`,
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      location?: { latitude?: number; longitude?: number };
      formattedAddress?: string;
    };
    if (
      typeof data.location?.latitude !== 'number' ||
      typeof data.location?.longitude !== 'number'
    ) {
      return null;
    }

    return {
      ...suggestion,
      id: suggestion.id,
      displayName: data.formattedAddress || suggestion.displayName,
      latitude: data.location.latitude,
      longitude: data.location.longitude,
    };
  } catch {
    return null;
  }
}

/** Turn the device position into a full address. */
export async function reverseGeocodePlace(
  latitude: number,
  longitude: number,
): Promise<PlaceSuggestion | null> {
  const apiKey = googleMapsApiKey();
  if (apiKey) {
    try {
      const params = new URLSearchParams({
        latlng: `${latitude},${longitude}`,
        key: apiKey,
        language: 'en',
      });
      const res = await fetch(`${GOOGLE_GEOCODE_API}?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          status?: string;
          results?: Array<{ place_id?: string; formatted_address?: string }>;
        };
        const first = data.results?.[0];
        if (data.status === 'OK' && first?.formatted_address) {
          return {
            id: first.place_id ?? `${latitude},${longitude}`,
            displayName: first.formatted_address,
            latitude,
            longitude,
          };
        }
      }
    } catch {
      // Fall through to Photon.
    }
  }

  try {
    const params = new URLSearchParams({
      lat: String(latitude),
      lon: String(longitude),
      lang: 'en',
    });
    const res = await fetch(`${PHOTON_REVERSE}?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      features?: Array<{ properties?: Parameters<typeof formatPhotonName>[0] }>;
    };
    const props = data.features?.[0]?.properties;
    if (!props) return null;
    return {
      id: `${latitude},${longitude}`,
      displayName: formatPhotonName(props),
      latitude,
      longitude,
    };
  } catch {
    return null;
  }
}
