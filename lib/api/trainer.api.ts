import { apiRequest, queryClient, setTrainerToken, getApiUrl, getTrainerToken } from "@/lib/query-client";

export interface TrainerUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  bio: string | null;
  specialties: string | null;
  career: string | null;
  certifications: string | null;
  profilePhoto: string | null;
  fullBodyPhoto: string | null;
  philosophy: string | null;
  approved: boolean;
}

export interface TrainerLoginResponse {
  id: string;
  email: string;
  name: string;
  token: string;
}

export const trainerApi = {
  async login(email: string, password: string): Promise<TrainerLoginResponse> {
    const res = await apiRequest("POST", "/api/trainer/login", { email, password });
    return await res.json();
  },

  async register(email: string, password: string, name: string, phone?: string): Promise<any> {
    const res = await apiRequest("POST", "/api/trainer/register", { email, password, name, phone });
    return await res.json();
  },

  async logout(): Promise<void> {
    try {
      await apiRequest("POST", "/api/trainer/logout");
    } catch {}
  },

  async getMe(): Promise<TrainerUser | null> {
    const baseUrl = getApiUrl();
    const url = new URL("/api/trainer/me", baseUrl);
    const { fetch } = await import("expo/fetch");
    const token = await getTrainerToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(url.toString(), { headers, credentials: "include" });
    if (res.status === 401) return null;
    if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
    const data = await res.json();
    if (data.token) {
      await setTrainerToken(data.token);
    }
    return data;
  },

  async updateProfile(data: Partial<TrainerUser>): Promise<TrainerUser> {
    const res = await apiRequest("PUT", "/api/trainer/profile", data);
    return await res.json();
  },

  async handleLoginSuccess(data: TrainerLoginResponse): Promise<void> {
    if (data.token) {
      await setTrainerToken(data.token);
    }
    queryClient.invalidateQueries({ queryKey: ["/api/trainer/me"] });
  },

  async handleLogoutSuccess(): Promise<void> {
    await setTrainerToken(null);
    queryClient.setQueryData(["/api/trainer/me"], null);
    queryClient.clear();
  },

  async getMembers(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainer/members");
    return await res.json();
  },

  async createMember(data: any): Promise<any> {
    const res = await apiRequest("POST", "/api/trainer/members", data);
    return await res.json();
  },

  async updateMember(id: string, data: any): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/members/${id}`, data);
    return await res.json();
  },

  async deleteMember(id: string): Promise<void> {
    await apiRequest("DELETE", `/api/trainer/members/${id}`);
  },

  async getSchedules(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainer/schedules");
    return await res.json();
  },

  async createSchedule(data: any): Promise<any> {
    const res = await apiRequest("POST", "/api/trainer/schedules", data);
    return await res.json();
  },

  async updateSchedule(id: string, data: any): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/schedules/${id}`, data);
    return await res.json();
  },

  async deleteSchedule(id: string): Promise<void> {
    await apiRequest("DELETE", `/api/trainer/schedules/${id}`);
  },

  async getRoutines(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainer/routines");
    return await res.json();
  },

  async createRoutine(data: any): Promise<any> {
    const res = await apiRequest("POST", "/api/trainer/routines", data);
    return await res.json();
  },

  async updateRoutine(id: string, data: any): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/routines/${id}`, data);
    return await res.json();
  },

  async deleteRoutine(id: string): Promise<void> {
    await apiRequest("DELETE", `/api/trainer/routines/${id}`);
  },

  async getExerciseGuides(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainer/exercise-guides");
    return await res.json();
  },

  async createExerciseGuide(data: any): Promise<any> {
    const res = await apiRequest("POST", "/api/trainer/exercise-guides", data);
    return await res.json();
  },

  async updateExerciseGuide(id: string, data: any): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/exercise-guides/${id}`, data);
    return await res.json();
  },

  async deleteExerciseGuide(id: string): Promise<void> {
    await apiRequest("DELETE", `/api/trainer/exercise-guides/${id}`);
  },

  async getVideos(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainer/videos");
    return await res.json();
  },

  async createVideo(data: any): Promise<any> {
    const res = await apiRequest("POST", "/api/trainer/videos", data);
    return await res.json();
  },

  async updateVideo(id: string, data: any): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/videos/${id}`, data);
    return await res.json();
  },

  async deleteVideo(id: string): Promise<void> {
    await apiRequest("DELETE", `/api/trainer/videos/${id}`);
  },

  async getVideoFeedback(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainer/video-feedback");
    return await res.json();
  },

  async updateVideoFeedback(id: string, data: any): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/video-feedback/${id}`, data);
    return await res.json();
  },

  async getConnectRequests(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainer/connect-requests");
    return await res.json();
  },

  async updateConnectRequest(id: string, data: { status: string }): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/connect-requests/${id}`, data);
    return await res.json();
  },

  async getRoutineStats(): Promise<any> {
    const res = await apiRequest("GET", "/api/trainer/routine-stats");
    return await res.json();
  },

  async getRevenues(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainer/revenues");
    return await res.json();
  },

  async createRevenue(data: any): Promise<any> {
    const res = await apiRequest("POST", "/api/trainer/revenues", data);
    return await res.json();
  },

  async updateRevenue(id: string, data: any): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/revenues/${id}`, data);
    return await res.json();
  },

  async deleteRevenue(id: string): Promise<void> {
    await apiRequest("DELETE", `/api/trainer/revenues/${id}`);
  },

  async getEvents(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainer/events");
    return await res.json();
  },

  async createEvent(data: any): Promise<any> {
    const res = await apiRequest("POST", "/api/trainer/events", data);
    return await res.json();
  },

  async updateEvent(id: string, data: any): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/events/${id}`, data);
    return await res.json();
  },

  async deleteEvent(id: string): Promise<void> {
    await apiRequest("DELETE", `/api/trainer/events/${id}`);
  },

  async getMemberPTLessons(memberId: string): Promise<any[]> {
    const res = await apiRequest("GET", `/api/trainer/members/${memberId}/pt-lessons`);
    return await res.json();
  },

  async createMemberPTLesson(memberId: string, data: any): Promise<any> {
    const res = await apiRequest("POST", `/api/trainer/members/${memberId}/pt-lessons`, data);
    return await res.json();
  },

  async updateMemberPTLesson(memberId: string, lessonId: string, data: any): Promise<any> {
    const res = await apiRequest("PUT", `/api/trainer/members/${memberId}/pt-lessons/${lessonId}`, data);
    return await res.json();
  },

  async getMemberConditionChecks(memberId: string): Promise<any[]> {
    const res = await apiRequest("GET", `/api/trainer/members/${memberId}/condition-checks`);
    return await res.json();
  },

  async sendConnectRequest(trainerId: string, message?: string): Promise<any> {
    const res = await apiRequest("POST", `/api/trainer/${trainerId}/connect-request`, { message });
    return await res.json();
  },

  async getMyConnectRequests(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/my-connect-requests");
    return await res.json();
  },

  async getRecommendedTrainers(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/trainers/recommended");
    return await res.json();
  },

  async getActiveEvents(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/events/active");
    return await res.json();
  },

  async registerForEvent(eventId: string, userName: string): Promise<any> {
    const res = await apiRequest("POST", `/api/events/${eventId}/register`, { userName });
    return await res.json();
  },

  async cancelEventRegistration(eventId: string): Promise<void> {
    await apiRequest("DELETE", `/api/events/${eventId}/register`);
  },

  async getMyEventRegistrations(): Promise<any[]> {
    const res = await apiRequest("GET", "/api/events/my-registrations");
    return await res.json();
  },
};
