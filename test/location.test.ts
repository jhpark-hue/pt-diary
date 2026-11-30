/**
 * Unit tests for the reverse-geocoding cache logic in lib/geocache.ts.
 *
 * Imports lib/geocache.ts directly — that module has no react-native
 * dependency, so no loader mocking is needed.
 *
 * Run with:
 *   npm run test:location
 */

import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  haversineDistanceM,
  reverseGeocodeAsync,
  _resetForTesting,
} from '../lib/geocache.ts';

// ─── helpers ─────────────────────────────────────────────────────────────────

/** Coordinates of Seoul City Hall (reference point). */
const SEOUL = { latitude: 37.5665, longitude: 126.978 };

/**
 * Return a point approximately `metres` north of `origin`.
 * 1 degree of latitude ≈ 111 320 m.
 */
function northBy(
  origin: { latitude: number; longitude: number },
  metres: number
) {
  return {
    latitude: origin.latitude + metres / 111_320,
    longitude: origin.longitude,
  };
}

/**
 * Return a point approximately `metres` east of `origin`.
 * 1 degree of longitude ≈ 111 320 m × cos(latitude).
 */
function eastBy(
  origin: { latitude: number; longitude: number },
  metres: number
) {
  return {
    latitude: origin.latitude,
    longitude:
      origin.longitude +
      metres / (111_320 * Math.cos((origin.latitude * Math.PI) / 180)),
  };
}

// ─── haversineDistanceM ───────────────────────────────────────────────────────

describe('haversineDistanceM', () => {
  it('returns 0 for the same point', () => {
    const d = haversineDistanceM(37.5665, 126.978, 37.5665, 126.978);
    assert.strictEqual(d, 0);
  });

  it('returns ≈ 20 015 km for antipodal points (0,0) and (0,180)', () => {
    const d = haversineDistanceM(0, 0, 0, 180);
    // Half the Earth's circumference ≈ 20 015 km
    assert.ok(
      Math.abs(d - 20_015_000) < 2_000,
      `Expected ≈ 20 015 000 m, got ${d}`
    );
  });

  it('returns > 50 m for two points 100 m apart', () => {
    const near = northBy(SEOUL, 100);
    const d = haversineDistanceM(
      SEOUL.latitude, SEOUL.longitude,
      near.latitude, near.longitude
    );
    assert.ok(d > 50, `Expected > 50 m, got ${d}`);
    assert.ok(d < 200, `Sanity: expected < 200 m, got ${d}`);
  });

  it('returns < 50 m for two points 30 m apart', () => {
    const near = northBy(SEOUL, 30);
    const d = haversineDistanceM(
      SEOUL.latitude, SEOUL.longitude,
      near.latitude, near.longitude
    );
    assert.ok(d < 50, `Expected < 50 m, got ${d}`);
  });
});

// ─── reverseGeocodeAsync — cache behaviour ────────────────────────────────────

/**
 * Build a minimal Nominatim-style JSON response.
 */
function makeNominatimPayload(city: string) {
  return { address: { city, country: 'South Korea', state: 'Seoul' } };
}

describe('reverseGeocodeAsync — cache eviction', () => {
  /** Number of times the mocked fetch was actually called. */
  let fetchCallCount: number;
  let savedFetch: typeof globalThis.fetch;

  before(() => {
    savedFetch = globalThis.fetch;
  });

  beforeEach(() => {
    // Clear the module-level cache and reset the Nominatim rate limiter.
    _resetForTesting();
    fetchCallCount = 0;

    // Install a fast mock that returns alternating city names so we can
    // confirm whether the cache was bypassed.
    (globalThis as any).fetch = async (_url: string) => {
      fetchCallCount++;
      const city = fetchCallCount === 1 ? 'Seoul' : 'Incheon';
      return {
        ok: true,
        headers: { get: () => null },
        json: async () => makeNominatimPayload(city),
      };
    };
  });

  it('serves the second call from cache when coordinates round to the same 4 d.p. key (within ~11 m)', async () => {
    // The cache key rounds lat/lng to 4 decimal places (≈ 11 m per cell).
    // Coordinates within the same cell share the same key and get a cache hit.
    // A point 5 m north is still in the same grid cell as SEOUL.
    const first = SEOUL;
    const second = northBy(SEOUL, 5); // ~5 m north — same 4 d.p. key

    await reverseGeocodeAsync(first);
    await reverseGeocodeAsync(second);

    assert.strictEqual(
      fetchCallCount,
      1,
      'Expected 1 fetch call — second result should be served from cache (same grid cell)'
    );
  });

  it('makes a new fetch when the user has moved more than 50 m', async () => {
    const first = SEOUL;
    const second = northBy(SEOUL, 200); // 200 m north — beyond eviction threshold

    await reverseGeocodeAsync(first);
    await reverseGeocodeAsync(second);

    assert.strictEqual(
      fetchCallCount,
      2,
      'Expected 2 fetch calls — cache should be evicted after moving > 50 m'
    );
  });

  it('does not evict the cache when coordinates are identical', async () => {
    await reverseGeocodeAsync(SEOUL);
    await reverseGeocodeAsync(SEOUL);

    assert.strictEqual(fetchCallCount, 1, 'Identical coordinates must hit cache');
  });

  it('treats a position exactly 50 m away as a cache hit (boundary: dist > 50, not >=)', async () => {
    // northBy(SEOUL, 50) produces a haversine distance of ≈ 49.94 m — just inside
    // the 50 m boundary.  The eviction condition is `dist > 50`, so this must NOT
    // evict the cache and the second call should be served from cache (fetchCallCount === 1).
    const exactly50m = northBy(SEOUL, 50);

    await reverseGeocodeAsync(SEOUL);
    await reverseGeocodeAsync(exactly50m);

    assert.strictEqual(
      fetchCallCount,
      1,
      'Expected 1 fetch call — a position ~50 m away must still be a cache hit (boundary is exclusive)'
    );
  });

  it('evicts the cache and re-fetches when the user is 51 m away', async () => {
    // northBy(SEOUL, 51) produces a haversine distance of ≈ 50.94 m — just past
    // the 50 m boundary.  The eviction condition `dist > 50` fires, so the second
    // call must trigger a fresh Nominatim request (fetchCallCount === 2).
    const just51m = northBy(SEOUL, 51);

    await reverseGeocodeAsync(SEOUL);
    await reverseGeocodeAsync(just51m);

    assert.strictEqual(
      fetchCallCount,
      2,
      'Expected 2 fetch calls — a position > 50 m away must evict the cache and trigger a fresh fetch'
    );
  });

  it('treats a position ≈50 m east as a cache hit (east–west boundary, exclusive)', async () => {
    // eastBy uses the longitude scale factor (111 320 × cos(lat)), so this
    // point is ≈ 50 m away by haversine — just inside the exclusive boundary.
    const east50m = eastBy(SEOUL, 50);

    await reverseGeocodeAsync(SEOUL);
    await reverseGeocodeAsync(east50m);

    assert.strictEqual(
      fetchCallCount,
      1,
      'Expected 1 fetch call — a position ~50 m east must still be a cache hit (boundary is exclusive)'
    );
  });

  it('evicts the cache and re-fetches when the user is 51 m east', async () => {
    const east51m = eastBy(SEOUL, 51);

    await reverseGeocodeAsync(SEOUL);
    await reverseGeocodeAsync(east51m);

    assert.strictEqual(
      fetchCallCount,
      2,
      'Expected 2 fetch calls — a position > 50 m east must evict the cache and trigger a fresh fetch'
    );
  });

  it('returns distinct results after the cache is evicted', async () => {
    const near = SEOUL;
    const far = northBy(SEOUL, 300);

    const [r1] = await reverseGeocodeAsync(near);
    const [r2] = await reverseGeocodeAsync(far);

    assert.strictEqual(r1.city, 'Seoul', 'First result should be Seoul');
    assert.strictEqual(r2.city, 'Incheon', 'Second result should be Incheon (fresh fetch)');
  });
});

// ─── reverseGeocodeAsync — TTL expiry ─────────────────────────────────────────

/** Cache TTL in ms — must match GEOCODE_CACHE_TTL_MS in lib/geocache.ts */
const GEOCODE_CACHE_TTL_MS = 5 * 60 * 1_000;

describe('reverseGeocodeAsync — TTL expiry', () => {
  let fetchCallCount: number;
  let savedFetch: typeof globalThis.fetch;
  let savedDateNow: () => number;

  /** Simulated clock value in ms. */
  let fakeNow: number;

  before(() => {
    savedFetch = globalThis.fetch;
    savedDateNow = Date.now;
  });

  beforeEach(() => {
    _resetForTesting();
    fetchCallCount = 0;
    fakeNow = 1_000_000; // arbitrary stable start time

    // Install a clock mock so we can advance time without waiting.
    Date.now = () => fakeNow;

    // Minimal fetch mock — alternates city names so we can detect re-fetches.
    (globalThis as any).fetch = async (_url: string) => {
      fetchCallCount++;
      const city = fetchCallCount === 1 ? 'Seoul' : 'Incheon';
      return {
        ok: true,
        headers: { get: () => null },
        json: async () => makeNominatimPayload(city),
      };
    };
  });

  // Restore globals after every test so other suites are unaffected.
  // node:test doesn't have afterEach, so we piggyback on the next beforeEach
  // and also restore at the end of each individual test body.

  it('hits the cache when called again before the TTL elapses', async () => {
    await reverseGeocodeAsync(SEOUL);

    // Advance clock to just before expiry (TTL - 1 ms).
    fakeNow += GEOCODE_CACHE_TTL_MS - 1;

    await reverseGeocodeAsync(SEOUL);

    Date.now = savedDateNow;

    assert.strictEqual(
      fetchCallCount,
      1,
      'Expected 1 fetch call — second request should be served from cache (TTL not yet elapsed)'
    );
  });

  it('re-fetches from Nominatim after the TTL has elapsed', async () => {
    await reverseGeocodeAsync(SEOUL);

    // Advance clock past the TTL so the cached entry is stale.
    fakeNow += GEOCODE_CACHE_TTL_MS + 1;

    await reverseGeocodeAsync(SEOUL);

    Date.now = savedDateNow;

    assert.strictEqual(
      fetchCallCount,
      2,
      'Expected 2 fetch calls — cache entry should be treated as expired after TTL'
    );
  });

  it('returns a fresh result after TTL expiry, not the stale cached value', async () => {
    const [first] = await reverseGeocodeAsync(SEOUL);
    assert.strictEqual(first.city, 'Seoul', 'First call should return Seoul');

    // Advance past TTL.
    fakeNow += GEOCODE_CACHE_TTL_MS + 1;

    const [second] = await reverseGeocodeAsync(SEOUL);

    Date.now = savedDateNow;

    assert.strictEqual(
      second.city,
      'Incheon',
      'Second call after TTL expiry should return the fresh Nominatim result (Incheon)'
    );
  });
});

// ─── reverseGeocodeAsync — non-OK HTTP responses ──────────────────────────────

describe('reverseGeocodeAsync — non-OK HTTP responses', () => {
  let fetchCallCount: number;
  let savedFetch: typeof globalThis.fetch;

  before(() => {
    savedFetch = globalThis.fetch;
  });

  beforeEach(() => {
    _resetForTesting();
    fetchCallCount = 0;
  });

  /**
   * Install a fetch mock that always responds with the given HTTP status.
   * Optionally includes a Retry-After header.
   */
  function mockFetchWithStatus(status: number, retryAfter?: string) {
    (globalThis as any).fetch = async (_url: string) => {
      fetchCallCount++;
      return {
        ok: false,
        status,
        headers: {
          get: (name: string) =>
            name.toLowerCase() === 'retry-after' ? (retryAfter ?? null) : null,
        },
        json: async () => ({}),
      };
    };
  }

  it('returns an array with all-null fields when fetch responds with 429', async () => {
    mockFetchWithStatus(429);
    const result = await reverseGeocodeAsync(SEOUL);

    assert.strictEqual(result.length, 1, 'Should return exactly one result entry');
    const [entry] = result;
    assert.strictEqual(entry.city, null, 'city should be null');
    assert.strictEqual(entry.district, null, 'district should be null');
    assert.strictEqual(entry.subregion, null, 'subregion should be null');
    assert.strictEqual(entry.region, null, 'region should be null');
    assert.strictEqual(entry.country, null, 'country should be null');
    assert.strictEqual(entry.postalCode, null, 'postalCode should be null');
    assert.strictEqual(entry.street, null, 'street should be null');
    assert.strictEqual(entry.name, null, 'name should be null');

    globalThis.fetch = savedFetch;
  });

  it('returns an array with all-null fields when fetch responds with 500', async () => {
    mockFetchWithStatus(500);
    const result = await reverseGeocodeAsync(SEOUL);

    assert.strictEqual(result.length, 1, 'Should return exactly one result entry');
    const [entry] = result;
    assert.strictEqual(entry.city, null, 'city should be null on 500 error');
    assert.strictEqual(entry.country, null, 'country should be null on 500 error');

    globalThis.fetch = savedFetch;
  });

  it('does NOT cache the empty result — a subsequent identical call still hits the network', async () => {
    // First call: server returns 500, result should be empty.
    mockFetchWithStatus(500);
    await reverseGeocodeAsync(SEOUL);

    assert.strictEqual(fetchCallCount, 1, 'First call should have hit the network');

    // Second call with identical coordinates: if the empty result were cached,
    // fetchCallCount would stay at 1.  It must reach 2 because the failure
    // must not populate the cache.
    await reverseGeocodeAsync(SEOUL);

    assert.strictEqual(
      fetchCallCount,
      2,
      'Second identical call must hit the network — empty/error results must not be cached'
    );

    globalThis.fetch = savedFetch;
  });

  it('does NOT cache the empty result on 429 — a subsequent identical call still hits the network', async () => {
    // First call: server returns 429.
    mockFetchWithStatus(429);
    await reverseGeocodeAsync(SEOUL);

    assert.strictEqual(fetchCallCount, 1, 'First call should have hit the network');

    // Second call must also go to the network because the 429 result was not cached.
    await reverseGeocodeAsync(SEOUL);

    assert.strictEqual(
      fetchCallCount,
      2,
      'Second identical call must hit the network — 429 error must not be cached'
    );

    globalThis.fetch = savedFetch;
  });

  it('honours Retry-After: sets a 30 s back-off after a 429 and waits out the remainder when called before the window ends', async () => {
    const savedDateNow = Date.now;
    const savedSetTimeout = globalThis.setTimeout;
    let fakeNow = 1_000_000;
    Date.now = () => fakeNow;

    /** Delays passed to setTimeout by the rate limiter. */
    const observedWaits: number[] = [];
    // Stub setTimeout: record the delay, advance the fake clock, fire immediately.
    (globalThis as any).setTimeout = (fn: () => void, ms?: number) => {
      observedWaits.push(ms ?? 0);
      fakeNow += ms ?? 0;
      fn();
      return 0 as any;
    };

    try {
      // First call: 429 with Retry-After: 30 → nominatimNextAllowedMs = now + 30 000.
      mockFetchWithStatus(429, '30');
      await reverseGeocodeAsync(SEOUL);
      assert.strictEqual(fetchCallCount, 1, 'First call should hit the network');

      // Advance the clock by only 10 s — still inside the 30 s back-off window.
      fakeNow += 10_000;

      // Second call must defer: it should wait out the remaining ~20 s
      // before issuing the fetch.
      await reverseGeocodeAsync(SEOUL);

      assert.strictEqual(fetchCallCount, 2, 'Second call should eventually hit the network');
      assert.strictEqual(observedWaits.length, 1, 'Exactly one deferral wait expected');
      assert.strictEqual(
        observedWaits[0],
        20_000,
        `Expected the second call to wait the remaining 20 000 ms of the Retry-After window, got ${observedWaits[0]}`
      );
    } finally {
      Date.now = savedDateNow;
      globalThis.setTimeout = savedSetTimeout;
      globalThis.fetch = savedFetch;
    }
  });

  it('proceeds immediately (no deferral) once the Retry-After window has fully elapsed', async () => {
    const savedDateNow = Date.now;
    const savedSetTimeout = globalThis.setTimeout;
    let fakeNow = 1_000_000;
    Date.now = () => fakeNow;

    const observedWaits: number[] = [];
    (globalThis as any).setTimeout = (fn: () => void, ms?: number) => {
      observedWaits.push(ms ?? 0);
      fakeNow += ms ?? 0;
      fn();
      return 0 as any;
    };

    try {
      // First call: 429 with Retry-After: 30.
      mockFetchWithStatus(429, '30');
      await reverseGeocodeAsync(SEOUL);
      assert.strictEqual(fetchCallCount, 1, 'First call should hit the network');

      // Advance the clock past the 30 s back-off window.
      fakeNow += 30_001;

      // Second call must proceed with no deferral at all.
      await reverseGeocodeAsync(SEOUL);

      assert.strictEqual(fetchCallCount, 2, 'Second call should hit the network');
      assert.strictEqual(
        observedWaits.length,
        0,
        `Expected no setTimeout deferral after the Retry-After window elapsed, but observed waits: ${JSON.stringify(observedWaits)}`
      );
    } finally {
      Date.now = savedDateNow;
      globalThis.setTimeout = savedSetTimeout;
      globalThis.fetch = savedFetch;
    }
  });

  it('falls back to the normal 1.1 s gap when Retry-After is not a number', async () => {
    const savedDateNow = Date.now;
    const savedSetTimeout = globalThis.setTimeout;
    let fakeNow = 1_000_000;
    Date.now = () => fakeNow;

    const observedWaits: number[] = [];
    (globalThis as any).setTimeout = (fn: () => void, ms?: number) => {
      observedWaits.push(ms ?? 0);
      fakeNow += ms ?? 0;
      fn();
      return 0 as any;
    };

    try {
      // 429 with a malformed Retry-After header → parseInt yields NaN,
      // so only the standard 1.1 s gap applies.
      mockFetchWithStatus(429, 'not-a-number');
      await reverseGeocodeAsync(SEOUL);

      // Advance clock by 2 s — beyond the 1.1 s gap.
      fakeNow += 2_000;

      await reverseGeocodeAsync(SEOUL);

      assert.strictEqual(fetchCallCount, 2, 'Second call should hit the network');
      assert.strictEqual(
        observedWaits.length,
        0,
        'Malformed Retry-After must not impose a long back-off beyond the 1.1 s gap'
      );
    } finally {
      Date.now = savedDateNow;
      globalThis.setTimeout = savedSetTimeout;
      globalThis.fetch = savedFetch;
    }
  });

  it('returns a real result on retry after a transient failure', async () => {
    // First call: server returns 500 → empty result, not cached.
    mockFetchWithStatus(500);
    const [errorResult] = await reverseGeocodeAsync(SEOUL);
    assert.strictEqual(errorResult.city, null, 'Error result should have null city');

    // Second call: server is back online → should return real data.
    (globalThis as any).fetch = async (_url: string) => {
      fetchCallCount++;
      return {
        ok: true,
        headers: { get: () => null },
        json: async () => makeNominatimPayload('Seoul'),
      };
    };

    const [retryResult] = await reverseGeocodeAsync(SEOUL);
    assert.strictEqual(
      retryResult.city,
      'Seoul',
      'Retry after transient failure should return real geocode data'
    );

    globalThis.fetch = savedFetch;
  });
});
