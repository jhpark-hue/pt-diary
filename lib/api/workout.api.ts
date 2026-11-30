import { apiRequest } from "@/lib/query-client";

export interface WorkoutRecord {
  id: string;
  record_type: string;
  data: any;
  created_at: number;
}

export interface RoutineUsagePayload {
  routineId: string;
  routineType: "standard" | "trainer" | "ai" | "outdoor";
  routineName: string;
  duration?: number;
}

export interface VideoFeedbackPayload {
  exerciseName: string;
  memberMessage?: string;
  frameBase64?: string;
  feedbackType: "trainer" | "ai";
  aiAnalysis?: any;
}

export const workoutApi = {
  async getRecords(type: "pt_lesson" | "personal_exercise" | "condition_check"): Promise<WorkoutRecord[]> {
    const res = await apiRequest("GET", `/api/workout-records?type=${type}`);
    return await res.json();
  },

  async saveRecord(id: string, recordType: string, data: any, createdAt: number): Promise<void> {
    await apiRequest("POST", "/api/workout-records", { id, recordType, data, createdAt });
  },

  async deleteRecord(id: string): Promise<void> {
    await apiRequest("DELETE", `/api/workout-records/${id}`);
  },

  async syncRecords(records: Array<{ id: string; recordType: string; data: any; createdAt: number }>): Promise<WorkoutRecord[]> {
    const res = await apiRequest("POST", "/api/workout-records/sync", { records });
    return await res.json();
  },

  async logRoutineUsage(payload: RoutineUsagePayload): Promise<void> {
    await apiRequest("POST", "/api/routine-usage", payload);
  },

  async getTrainerRoutinesForUser(): Promise<{ trainer: any; routines: any[] }> {
    const res = await apiRequest("GET", "/api/trainer/routines/for-user");
    return await res.json();
  },

  async submitVideoFeedback(payload: VideoFeedbackPayload): Promise<{ success: boolean; id: string }> {
    const res = await apiRequest("POST", "/api/video-feedback", payload);
    return await res.json();
  },

  async getMyFeedbackRequests(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/video-feedback/my-requests");
    return await res.json();
  },

  async getFeedbackDetail(id: string): Promise<any> {
    const res = await apiRequest("GET", `/api/video-feedback/${id}/detail`);
    return await res.json();
  },

  async getPostureTracking(exerciseName?: string): Promise<{ records: any[]; exercises: any[] }> {
    const query = exerciseName ? `?exerciseName=${encodeURIComponent(exerciseName)}` : "";
    const res = await apiRequest("GET", `/api/posture-tracking${query}`);
    return await res.json();
  },

  async requestPostureReanalysis(feedbackId: string): Promise<any> {
    const res = await apiRequest("POST", "/api/posture-tracking/ai-reanalysis", { feedbackId });
    return await res.json();
  },
};
