import { apiRequest, queryClient, setAuthToken, setRefreshToken, getApiUrl, getAuthToken } from "@/lib/query-client";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  provider?: string;
  instagramHandle: string | null;
  inbodyData: any;
  profileImage: string | null;
  bodyImage: string | null;
  predictedBodyImage: string | null;
}

export interface LoginResponse {
  id: string;
  email: string;
  name: string;
  instagramHandle: string | null;
  inbodyData: any;
  token: string;
  refreshToken: string;
}

export const authApi = {
  async login(email: string, password: string): Promise<LoginResponse> {
    const res = await apiRequest("POST", "/api/auth/login", { email, password });
    return await res.json();
  },

  async register(email: string, password: string, name: string): Promise<LoginResponse> {
    const res = await apiRequest("POST", "/api/auth/register", { email, password, name });
    return await res.json();
  },

  async logout(): Promise<void> {
    try {
      await apiRequest("POST", "/api/auth/logout");
    } catch {}
  },

  async getMe(): Promise<AuthUser | null> {
    const baseUrl = getApiUrl();
    const url = new URL("/api/auth/me", baseUrl);
    const { fetch } = await import("expo/fetch");
    const token = await getAuthToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(url.toString(), { headers, credentials: "include" });
    if (res.status === 401) return null;
    if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
    const data = await res.json();
    if (data.token) {
      await setAuthToken(data.token);
    }
    return data;
  },

  async updateProfile(data: Partial<AuthUser>): Promise<AuthUser> {
    const res = await apiRequest("PUT", "/api/user/profile", data);
    return await res.json();
  },

  async handleLoginSuccess(data: LoginResponse): Promise<void> {
    if (data.token) {
      await setAuthToken(data.token);
    }
    if (data.refreshToken) {
      await setRefreshToken(data.refreshToken);
    }
    queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
  },

  async handleLogoutSuccess(): Promise<void> {
    await setAuthToken(null);
    await setRefreshToken(null);
    queryClient.setQueryData(["/api/auth/me"], null);
    queryClient.clear();
  },

  getSocialLoginUrl(provider: "kakao" | "naver" | "google"): string {
    const baseUrl = getApiUrl();
    return `${baseUrl}api/auth/${provider}`;
  },
};
