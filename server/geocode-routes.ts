import type { Express, Request, Response } from "express";

/**
 * Backend proxy for Nominatim (OpenStreetMap) geocoding.
 *
 * Why: calling nominatim.openstreetmap.org directly from every user's device
 * violates the Nominatim usage policy (shared anonymous traffic, no caching,
 * no rate limiting) and risks the whole app getting blocked.  This proxy
 * gives us:
 *   - a single identifiable User-Agent from one origin
 *   - a server-side cache (search: 10 min, reverse: 1 h)
 *   - a single global rate limiter (max 1 upstream request per second)
 */

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";
const USER_AGENT = "A2T-Fitness-Diary/1.0 (backend proxy; fitness diary app)";

const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const REVERSE_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_CACHE_ENTRIES = 500;

interface CacheEntry {
  body: unknown;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

function cacheGet(key: string): unknown | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() >= entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.body;
}

function cacheSet(key: string, body: unknown, ttlMs: number): void {
  // Simple FIFO eviction to bound memory.
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { body, expiresAt: Date.now() + ttlMs });
}

// ─── Global upstream rate limiter (1 req/s, serialized) ─────────────────────

let upstreamChain: Promise<void> = Promise.resolve();
let nextAllowedAtMs = 0;

/**
 * Serializes all upstream Nominatim requests and enforces >= 1.1 s spacing.
 * Honours Retry-After on 429/403 responses.
 */
function fetchNominatim(path: string): Promise<{ status: number; body: unknown }> {
  const run = upstreamChain.then(async () => {
    const wait = nextAllowedAtMs - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));

    let status = 0;
    let body: unknown = null;
    try {
      const resp = await fetch(`${NOMINATIM_BASE}${path}`, {
        headers: { "User-Agent": USER_AGENT },
      });
      status = resp.status;
      nextAllowedAtMs = Date.now() + 1100;
      if (!resp.ok) {
        const retryAfter = parseInt(resp.headers.get("Retry-After") ?? "", 10);
        if (!isNaN(retryAfter)) {
          nextAllowedAtMs = Date.now() + retryAfter * 1000;
        }
      } else {
        body = await resp.json();
      }
    } catch {
      nextAllowedAtMs = Date.now() + 1100;
      status = 0;
    }
    return { status, body };
  });
  // Keep the chain alive even if a request fails.
  upstreamChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

// ─── Routes ──────────────────────────────────────────────────────────────────

export function registerGeocodeRoutes(app: Express): void {
  // GET /api/geocode/search?q=<query>
  app.get("/api/geocode/search", async (req: Request, res: Response) => {
    const q = String(req.query.q ?? "").trim();
    if (q.length < 2) {
      return res.status(400).json({ error: "query too short" });
    }
    const key = `s:${q.toLowerCase()}`;
    const cached = cacheGet(key);
    if (cached !== undefined) {
      return res.json(cached);
    }
    const { status, body } = await fetchNominatim(
      `/search?q=${encodeURIComponent(q)}&format=json&accept-language=ko&limit=8&addressdetails=1`
    );
    if (body === null) {
      return res
        .status(status === 0 ? 502 : 503)
        .json({ error: "geocoding service unavailable" });
    }
    cacheSet(key, body, SEARCH_CACHE_TTL_MS);
    return res.json(body);
  });

  // GET /api/geocode/reverse?lat=<lat>&lon=<lon>
  app.get("/api/geocode/reverse", async (req: Request, res: Response) => {
    const lat = parseFloat(String(req.query.lat ?? ""));
    const lon = parseFloat(String(req.query.lon ?? ""));
    if (
      isNaN(lat) || isNaN(lon) ||
      lat < -90 || lat > 90 || lon < -180 || lon > 180
    ) {
      return res.status(400).json({ error: "invalid coordinates" });
    }
    // Round to ~11 m so nearby lookups share a cache entry.
    const key = `r:${lat.toFixed(4)},${lon.toFixed(4)}`;
    const cached = cacheGet(key);
    if (cached !== undefined) {
      return res.json(cached);
    }
    const { status, body } = await fetchNominatim(
      `/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=ko`
    );
    if (body === null) {
      return res
        .status(status === 0 ? 502 : 503)
        .json({ error: "geocoding service unavailable" });
    }
    cacheSet(key, body, REVERSE_CACHE_TTL_MS);
    return res.json(body);
  });
}
