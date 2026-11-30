import type { OutdoorPlan, ElevationPoint } from "@/types/workout";

export interface OutdoorResultData {
  plan: OutdoorPlan;
  elevationPoints: ElevationPoint[];
  locationName: string;
  workoutMode: "walking" | "hiking";
  elevationUnavailable?: boolean;
}

const STORE_KEY = "__outdoor_result_data__";

export function setOutdoorResult(data: OutdoorResultData) {
  (global as any)[STORE_KEY] = data;
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(data));
    }
  } catch {}
}

export function getOutdoorResult(): OutdoorResultData | null {
  const fromGlobal = (global as any)[STORE_KEY] as OutdoorResultData | undefined;
  if (fromGlobal) return fromGlobal;
  try {
    if (typeof sessionStorage !== "undefined") {
      const raw = sessionStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as OutdoorResultData;
        (global as any)[STORE_KEY] = parsed;
        return parsed;
      }
    }
  } catch {}
  return null;
}

export function clearOutdoorResult() {
  (global as any)[STORE_KEY] = null;
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.removeItem(STORE_KEY);
    }
  } catch {}
}
