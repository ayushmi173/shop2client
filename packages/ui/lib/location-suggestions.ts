/**
 * Real-time location/address search & reverse geocoding.
 * Uses Google Places (Autocomplete) + Google Geocoding when
 * NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set, with Photon (Komoot) as fallback.
 */

export interface LocationSuggestionItem {
  displayName: string;
  city?: string;
  state?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  placeId?: string;
}

const PHOTON_API = 'https://photon.komoot.io/api/';
const GOOGLE_PLACES_AUTOCOMPLETE_API =
  'https://places.googleapis.com/v1/places:autocomplete';
const GOOGLE_PLACE_DETAILS_API = 'https://places.googleapis.com/v1/places/';
const GOOGLE_GEOCODE_API = 'https://maps.googleapis.com/maps/api/geocode/json';
const MIN_QUERY_LENGTH = 2;

function getGoogleMapsApiKey(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? '';
}

/** Build display string from Photon feature properties */
function formatPhotonDisplayName(props: {
  name?: string;
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  [key: string]: string | undefined;
}): string {
  const parts = [
    props.name || props.street,
    props.city,
    props.state,
    props.country,
  ].filter(Boolean);
  return parts.join(', ') || 'Unknown';
}

async function fetchGoogleLocationSuggestions(
  query: string,
  limit: number,
  apiKey: string,
): Promise<LocationSuggestionItem[] | null> {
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

    const suggestions = data.suggestions ?? [];
    return suggestions
      .slice(0, limit)
      .map((item): LocationSuggestionItem | null => {
        const pred = item.placePrediction;
        if (!pred) return null;
        const mainText = pred.structuredFormat?.mainText?.text;
        const secondaryText = pred.structuredFormat?.secondaryText?.text;
        const displayName =
          pred.text?.text ||
          [mainText, secondaryText].filter(Boolean).join(', ') ||
          'Unknown';
        const secondaryParts = secondaryText
          ? secondaryText.split(',').map((s) => s.trim())
          : [];
        return {
          displayName,
          city: mainText || secondaryParts[0],
          state: secondaryParts.length >= 2 ? secondaryParts[0] : undefined,
          country:
            secondaryParts.length >= 1
              ? secondaryParts[secondaryParts.length - 1]
              : undefined,
          placeId: pred.placeId,
        };
      })
      .filter((item): item is LocationSuggestionItem => item !== null);
  } catch {
    return null;
  }
}

/**
 * Fetch real-time location suggestions.
 * Uses Google Places Autocomplete when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set,
 * falling back to Photon (OSM-based, free, no API key).
 */
export async function fetchLocationSuggestions(
  query: string,
  limit = 8,
): Promise<LocationSuggestionItem[]> {
  const q = query.trim();
  if (q.length < MIN_QUERY_LENGTH) return [];

  const apiKey = getGoogleMapsApiKey();
  if (apiKey) {
    const googleResults = await fetchGoogleLocationSuggestions(
      q,
      limit,
      apiKey,
    );
    if (googleResults !== null) return googleResults;
  }

  const params = new URLSearchParams({
    q,
    limit: String(limit),
    lang: 'en',
  });

  const res = await fetch(`${PHOTON_API}?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) return [];

  const data = (await res.json()) as {
    features?: Array<{
      properties?: {
        name?: string;
        street?: string;
        city?: string;
        state?: string;
        country?: string;
      };
      geometry?: { coordinates?: [number, number] };
    }>;
  };

  const features = data.features ?? [];
  return features.map((f) => {
    const props = f.properties ?? {};
    const coords = f.geometry?.coordinates;
    return {
      displayName: formatPhotonDisplayName(props),
      city: props.city,
      state: props.state,
      country: props.country,
      latitude: coords ? coords[1] : undefined,
      longitude: coords ? coords[0] : undefined,
    };
  });
}

/**
 * Resolves a Google Places prediction to an exact address and coordinates.
 * Photon suggestions already include coordinates and return unchanged.
 */
export async function resolveLocationSuggestion(
  suggestion: LocationSuggestionItem,
): Promise<LocationSuggestionItem> {
  if (
    typeof suggestion.latitude === 'number' &&
    typeof suggestion.longitude === 'number'
  ) {
    return suggestion;
  }
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey || !suggestion.placeId) return suggestion;

  try {
    const res = await fetch(
      `${GOOGLE_PLACE_DETAILS_API}${encodeURIComponent(suggestion.placeId)}`,
      {
        headers: {
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'location,formattedAddress',
        },
      },
    );
    if (!res.ok) return suggestion;
    const data = (await res.json()) as {
      location?: { latitude?: number; longitude?: number };
      formattedAddress?: string;
    };
    return {
      ...suggestion,
      displayName: data.formattedAddress || suggestion.displayName,
      latitude: data.location?.latitude,
      longitude: data.location?.longitude,
    };
  } catch {
    return suggestion;
  }
}

async function reverseGeocodeGoogle(
  latitude: number,
  longitude: number,
  apiKey: string,
): Promise<LocationSuggestionItem | null> {
  try {
    const params = new URLSearchParams({
      latlng: `${latitude},${longitude}`,
      key: apiKey,
      language: 'en',
    });

    const res = await fetch(`${GOOGLE_GEOCODE_API}?${params.toString()}`);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      status?: string;
      results?: Array<{
        place_id?: string;
        formatted_address?: string;
        address_components?: Array<{
          long_name: string;
          types: string[];
        }>;
      }>;
    };

    if (data.status !== 'OK' || !data.results?.length) return null;

    const first = data.results[0];
    const components = first.address_components ?? [];
    const findComponent = (type: string) =>
      components.find((c) => c.types.includes(type))?.long_name;

    const city =
      findComponent('locality') ||
      findComponent('administrative_area_level_2') ||
      findComponent('sublocality_level_1');

    return {
      displayName: first.formatted_address || city || 'Current location',
      city,
      state: findComponent('administrative_area_level_1'),
      country: findComponent('country'),
      latitude,
      longitude,
      placeId: first.place_id,
    };
  } catch {
    return null;
  }
}

/**
 * Resolve coordinates to a place name (used by "Use my current location").
 * Uses Google Geocoding when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set,
 * falling back to Photon.
 */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<LocationSuggestionItem | null> {
  const apiKey = getGoogleMapsApiKey();
  if (apiKey) {
    const googleResult = await reverseGeocodeGoogle(
      latitude,
      longitude,
      apiKey,
    );
    if (googleResult) return googleResult;
  }
  try {
    const params = new URLSearchParams({
      lat: String(latitude),
      lon: String(longitude),
      lang: 'en',
    });

    const res = await fetch(
      `https://photon.komoot.io/reverse?${params.toString()}`,
      {
        headers: { Accept: 'application/json' },
      },
    );

    if (!res.ok) return null;

    const data = (await res.json()) as {
      features?: Array<{
        properties?: {
          name?: string;
          street?: string;
          city?: string;
          town?: string;
          village?: string;
          district?: string;
          county?: string;
          state?: string;
          country?: string;
        };
      }>;
    };

    const props = data.features?.[0]?.properties;
    if (!props) return null;

    return {
      displayName: formatPhotonDisplayName(props),
      city:
        props.city ||
        props.town ||
        props.village ||
        props.district ||
        props.county,
      state: props.state,
      country: props.country,
      latitude,
      longitude,
    };
  } catch {
    return null;
  }
}

/** Static list for "popular" when input is empty or as fallback */
export const SUGGESTED_CITIES = [
  'Mumbai',
  'Delhi',
  'Bangalore',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Pune',
  'Ahmedabad',
  'Jaipur',
  'New Delhi',
  'Gurgaon',
  'Noida',
  'Chandigarh',
] as const;

export function getMatchingCities(query: string, limit = 8): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...SUGGESTED_CITIES].slice(0, limit);
  return SUGGESTED_CITIES.filter((city) =>
    city.toLowerCase().includes(q),
  ).slice(0, limit);
}
