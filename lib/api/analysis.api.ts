import { apiRequest } from "@/lib/query-client";

export interface BodyAnalysisPayload {
  photoBase64: string;
  gender?: string;
  age?: number;
  height?: number;
  weight?: number;
}

export interface PostureAnalysisPayload {
  frameBase64: string;
  exerciseName?: string;
}

export interface AnalysisRecord {
  id: string;
  type: string;
  result: any;
  photoBase64?: string;
  createdAt: string;
}

export interface FitnessStatePayload {
  recentExercises: any[];
  conditionChecks: any[];
  ptLessons: any[];
  bodyAnalysis?: any;
  inbodyData?: any;
}

export const analysisApi = {
  async bodyAnalysis(payload: BodyAnalysisPayload): Promise<any> {
    const res = await apiRequest("POST", "/api/ai/body-analysis", payload);
    return await res.json();
  },

  async postureAnalysis(payload: PostureAnalysisPayload): Promise<any> {
    const res = await apiRequest("POST", "/api/ai/posture-analysis", payload);
    return await res.json();
  },

  async predictBody(payload: any): Promise<any> {
    const res = await apiRequest("POST", "/api/ai/predict-body", payload);
    return await res.json();
  },

  async fitnessStateVector(payload: FitnessStatePayload): Promise<any> {
    const res = await apiRequest("POST", "/api/ai/fitness-state-vector", payload);
    return await res.json();
  },

  async athenaChat(messages: Array<{ role: string; content: string }>): Promise<any> {
    const res = await apiRequest("POST", "/api/ai/athena-chat", { messages });
    return await res.json();
  },

  async speechToText(audioBase64: string): Promise<{ text: string }> {
    const res = await apiRequest("POST", "/api/ai/speech-to-text", { audioBase64 });
    return await res.json();
  },

  async outdoorPlan(payload: any): Promise<any> {
    const res = await apiRequest("POST", "/api/ai/outdoor-plan", payload);
    return await res.json();
  },

  async identifyEquipment(payload: { imageBase64: string }): Promise<any> {
    const res = await apiRequest("POST", "/api/ai/identify-equipment", payload);
    return await res.json();
  },

  async getPersonalizedRoutines(): Promise<any> {
    const res = await apiRequest("GET", "/api/ai/personalized-routines");
    return await res.json();
  },

  async saveAnalysisRecord(record: { type: string; result: any; photoBase64?: string }): Promise<void> {
    await apiRequest("POST", "/api/analysis-records", record);
  },

  async getAnalysisRecords(type?: string): Promise<AnalysisRecord[]> {
    const query = type ? `?type=${type}` : "";
    const res = await apiRequest("GET", `/api/analysis-records${query}`);
    return await res.json();
  },

  async compareAnalysisRecords(payload: { recordId1: string; recordId2: string }): Promise<any> {
    const res = await apiRequest("POST", "/api/analysis-records/compare", payload);
    return await res.json();
  },
};
