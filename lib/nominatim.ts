import { reportUpstreamFailure } from './report';
import { PIPELINE } from './pipeline-config';

export interface LocationInfo {
  city: string | null;
  municipality: string | null;
  region: string | null;
  state: string | null;
  country: string | null;
  countryCode: string | null;
  postcode: string | null;
  displayName: string;
}

/**
 * Reverse geocode GPS coordinates using OpenStreetMap Nominatim.
 * Free, no API key required. Server-side only (respects Nominatim usage policy).
 * Returns a structured location with a human-readable display name.
 */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<LocationInfo | null> {
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('lat', latitude.toString());
    url.searchParams.set('lon', longitude.toString());
    url.searchParams.set('format', 'json');
    url.searchParams.set('zoom', '14');
    url.searchParams.set('addressdetails', '1');

    const response = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'BioJalisco-SpeciesID/1.1 (biojalisco.cushlabs.ai)',
        'Accept-Language': 'en,es',
      },
      signal: AbortSignal.timeout(PIPELINE.nominatim.timeoutMs),
    });

    if (!response.ok) {
      reportUpstreamFailure('nominatim', { status: response.status, path: '/reverse' });
      return null;
    }

    const data = await response.json();
    if (!data.address) return null;

    const addr = data.address;

    const city = addr.city || addr.town || addr.village || addr.hamlet || null;
    const municipality = addr.county || addr.municipality || null;
    const region = addr.state_district || null;
    const state = addr.state || null;
    const country = addr.country || null;
    const countryCode = addr.country_code?.toUpperCase() || null;
    const postcode = addr.postcode || null;

    // Build a concise display name: "City, State, Country" or best available
    const parts = [city, state, country].filter(Boolean);
    const displayName = parts.length > 0 ? parts.join(', ') : data.display_name || 'Unknown location';

    return { city, municipality, region, state, country, countryCode, postcode, displayName };
  } catch (error) {
    // Nominatim unavailable or timed out — non-fatal, but worth knowing about
    reportUpstreamFailure('nominatim', { error, path: '/reverse' });
    return null;
  }
}

export interface ForwardGeocodeResult {
  latitude: number;
  longitude: number;
  displayName: string;
}

/**
 * Forward geocode a place name to GPS coordinates using OpenStreetMap Nominatim.
 * Returns the top result, or null if no match found.
 * Client-safe: called from an API route, not directly from the browser.
 */
export async function forwardGeocode(
  query: string,
): Promise<ForwardGeocodeResult[]> {
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', '5');
    url.searchParams.set('addressdetails', '1');

    const response = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'BioJalisco-SpeciesID/1.1 (biojalisco.cushlabs.ai)',
        'Accept-Language': 'en,es',
      },
      signal: AbortSignal.timeout(PIPELINE.nominatim.timeoutMs),
    });

    if (!response.ok) return [];

    const data = await response.json();
    return data.map((item: { lat: string; lon: string; display_name: string }) => ({
      latitude: parseFloat(item.lat),
      longitude: parseFloat(item.lon),
      displayName: item.display_name,
    }));
  } catch {
    return [];
  }
}
