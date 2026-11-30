/**
 * Pure geocoding utilities — no React Native dependency.
 *
 * Extracted so that unit tests can import this file in a plain Node.js
 * environment without needing any native-module mocking.
 *
 * lib/location.ts re-exports everything from here; callers should
 * continue to import from lib/location.ts.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ReverseGeocodeResult {
  district: string | null;
  subregion: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  postalCode: string | null;
  street: string | null;
  name: string | null;
}

// ─── Cache ───────────────────────────────────────────────────────────────────

/** Cache TTL: 5 minutes */
const GEOCODE_CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Single-entry cache — only the most recent geocode result is kept.
 * Storing raw coordinates (not rounded keys) lets eviction and hit-checks
 * use the actual Haversine distance, preventing duplicate entries for
 * positions that are e.g. 20 m apart but fall into different 4 d.p. grid cells.
 */
interface GeocodeCacheEntry {
  result: ReverseGeocodeResult[];
  expiresAt: number;
  latitude: number;
  longitude: number;
}

let geocodeSingleEntry: GeocodeCacheEntry | null = null;

// ─── Haversine ───────────────────────────────────────────────────────────────

/**
 * Haversine distance between two coordinates, in metres.
 * Exported so unit tests can exercise edge cases directly.
 */
export function haversineDistanceM(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6_371_000; // Earth radius in metres
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─── Cache eviction ──────────────────────────────────────────────────────────

/**
 * Evict the single cached entry if its stored coordinates are more than ~50 m
 * from the supplied position.  Called before every cache lookup so that a user
 * who has physically moved far enough always gets a fresh reverse-geocode result.
 */
const GEOCODE_EVICT_DISTANCE_M = 50;

function evictStaleCacheEntries(latitude: number, longitude: number): void {
  if (geocodeSingleEntry === null) return;
  const dist = haversineDistanceM(
    latitude, longitude,
    geocodeSingleEntry.latitude, geocodeSingleEntry.longitude
  );
  if (dist > GEOCODE_EVICT_DISTANCE_M) {
    geocodeSingleEntry = null;
  }
}

// ─── Rate limiter ─────────────────────────────────────────────────────────────

/**
 * Tracks when the next Nominatim request is allowed (1 req/s rate limit).
 * Also honours Retry-After headers when the server signals back-off.
 */
let nominatimNextAllowedMs = 0;

/**
 * Base URL of our backend geocode proxy.  All Nominatim traffic goes through
 * the backend (which caches and rate-limits centrally) instead of hitting
 * nominatim.openstreetmap.org directly from every device.
 *
 * Kept dependency-free (no expo/AsyncStorage imports) so this module stays
 * importable from plain Node.js unit tests.
 */
function geocodeApiBase(): string {
  const host = typeof process !== "undefined" ? process.env?.EXPO_PUBLIC_DOMAIN : undefined;
  return host ? `https://${host}` : "";
}

// ─── Reset (test only) ───────────────────────────────────────────────────────

/**
 * Reset in-memory cache and rate-limit state.
 * FOR TESTING ONLY — not for use in production code.
 */
export function _resetForTesting(): void {
  geocodeSingleEntry = null;
  nominatimNextAllowedMs = 0;
}

// ─── Reverse geocode ─────────────────────────────────────────────────────────

function emptyGeoResult(): ReverseGeocodeResult {
  return {
    district: null,
    subregion: null,
    city: null,
    region: null,
    country: null,
    postalCode: null,
    street: null,
    name: null,
  };
}

export async function reverseGeocodeAsync(
  location: { latitude: number; longitude: number }
): Promise<ReverseGeocodeResult[]> {
  try {
    const { latitude, longitude } = location;

    // Evict any cached entry whose coordinates are > ~50 m from the new
    // position.  This prevents stale location names when the user physically
    // moves to a new area within the 5-minute TTL window.
    evictStaleCacheEntries(latitude, longitude);

    // Return cached result if still fresh and close enough.
    if (geocodeSingleEntry && Date.now() < geocodeSingleEntry.expiresAt) {
      return geocodeSingleEntry.result;
    }

    // Enforce 1 req/s towards Nominatim.
    const now = Date.now();
    if (now < nominatimNextAllowedMs) {
      const wait = nominatimNextAllowedMs - now;
      await new Promise<void>((resolve) => setTimeout(resolve, wait));
    }

    const url = `${geocodeApiBase()}/api/geocode/reverse?lat=${latitude}&lon=${longitude}`;
    const resp = await fetch(url);

    // Mark next allowed time immediately after the request.
    nominatimNextAllowedMs = Date.now() + 1100; // 1.1 s gap for safety

    if (!resp.ok) {
      // Respect Retry-After if the server asks us to back off.
      const retryAfter = resp.headers.get("Retry-After");
      if (retryAfter) {
        const seconds = parseInt(retryAfter, 10);
        if (!isNaN(seconds)) {
          nominatimNextAllowedMs = Date.now() + seconds * 1000;
        }
      }
      return [emptyGeoResult()];
    }

    const data = await resp.json();
    const addr = data.address ?? {};
    const result: ReverseGeocodeResult[] = [
      {
        district: addr.suburb ?? addr.quarter ?? addr.neighbourhood ?? null,
        subregion: addr.county ?? addr.city_district ?? null,
        city: addr.city ?? addr.town ?? addr.village ?? null,
        region: addr.state ?? null,
        country: addr.country ?? null,
        postalCode: addr.postcode ?? null,
        street: addr.road ?? null,
        name: addr.amenity ?? addr.building ?? null,
      },
    ];

    // Replace the single cache entry with the latest result and its raw coordinates.
    geocodeSingleEntry = { result, expiresAt: Date.now() + GEOCODE_CACHE_TTL_MS, latitude, longitude };

    return result;
  } catch {
    return [emptyGeoResult()];
  }
}
