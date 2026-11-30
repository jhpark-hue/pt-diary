import AsyncStorage from "@react-native-async-storage/async-storage";
import type { RoutineStep } from "./routines";

const STORAGE_KEY = "fitlog_active_ai_routine";

interface ActiveRoutineData {
  id: string;
  label: string;
  duration: string;
  location: "gym" | "home";
  steps: (RoutineStep & { reason?: string })[];
}

export async function setActiveRoutine(routine: ActiveRoutineData): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(routine));
}

export async function getActiveRoutine(): Promise<ActiveRoutineData | null> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEY);
    if (data) {
      return JSON.parse(data) as ActiveRoutineData;
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearActiveRoutine(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
