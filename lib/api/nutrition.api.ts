import { apiRequest } from "@/lib/query-client";

export interface MealRecord {
  id: string;
  userId: string;
  mealType: "breakfast" | "lunch" | "dinner" | "snack";
  photoBase64?: string;
  analysisResult: any;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  createdAt: string;
}

export interface MealAnalysisPayload {
  photoBase64: string;
  mealType?: string;
}

export interface DailySummary {
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  meals: MealRecord[];
}

export const nutritionApi = {
  async analyzeMeal(payload: MealAnalysisPayload): Promise<any> {
    const res = await apiRequest("POST", "/api/ai/meal-analysis", payload);
    return await res.json();
  },

  async getMealRecords(date?: string): Promise<MealRecord[]> {
    const query = date ? `?date=${date}` : "";
    const res = await apiRequest("GET", `/api/meal-records${query}`);
    return await res.json();
  },

  async saveMealRecord(data: Omit<MealRecord, "id" | "userId" | "createdAt">): Promise<MealRecord> {
    const res = await apiRequest("POST", "/api/meal-records", data);
    return await res.json();
  },

  async getDailySummary(date?: string): Promise<DailySummary> {
    const query = date ? `?date=${date}` : "";
    const res = await apiRequest("GET", `/api/meal-records/daily-summary${query}`);
    return await res.json();
  },
};
