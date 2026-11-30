import type { ElevationPoint } from "@/types/workout";

export interface ElevationFetchResult {
  /** Elevation for each requested point (0 when unavailable). */
  points: ElevationPoint[];
  /** True when real elevation data could not be retrieved and zeros were used. */
  unavailable: boolean;
}

type FetchLike = (url: string) => Promise<{ json(): Promise<any> }>;

/**
 * Fetch elevation data from open-meteo for a list of coordinates.
 *
 * Never throws. When the API fails (network error, rate limit, malformed
 * response), it returns zero-elevation points with `unavailable: true` so
 * callers can surface a warning instead of silently pretending flat terrain.
 */
export async function fetchElevationData(
  points: { latitude: number; longitude: number }[],
  fetchImpl: FetchLike = fetch
): Promise<ElevationFetchResult> {
  try {
    const lats = points.map((p) => p.latitude).join(",");
    const lngs = points.map((p) => p.longitude).join(",");
    const response = await fetchImpl(
      `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`
    );
    const data = await response.json();
    if (data && Array.isArray(data.elevation) && data.elevation.length > 0) {
      return {
        points: points.map((p, i) => ({
          latitude: p.latitude,
          longitude: p.longitude,
          elevation: data.elevation[i] ?? 0,
        })),
        unavailable: false,
      };
    }
    console.warn("[elevation] open-meteo returned no elevation array; falling back to flat terrain");
  } catch (err) {
    console.warn("[elevation] elevation fetch failed; falling back to flat terrain:", err);
  }
  return {
    points: points.map((p) => ({ latitude: p.latitude, longitude: p.longitude, elevation: 0 })),
    unavailable: true,
  };
}
