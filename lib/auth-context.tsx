import React, { createContext, useContext, useMemo, ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getQueryFn, apiRequest, getApiUrl, queryClient, setAuthToken, setRefreshToken } from "@/lib/query-client";
import { Linking } from "react-native";
import { syncLocalToServer } from "@/lib/storage";
import type { AuthUser, AuthContextValue } from "@/types/auth";

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useQuery<AuthUser | null>({
    queryKey: ["/api/auth/me"],
    queryFn: async ({ queryKey }) => {
      const baseUrl = getApiUrl();
      const url = new URL(queryKey.join("/") as string, baseUrl);
      const { trackedFetch, getAuthToken } = await import("@/lib/query-client");
      const token = await getAuthToken();
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      let res;
      try {
        res = await trackedFetch(url.toString(), { headers, credentials: "include" });
      } catch (error) {
        const { isNetworkError } = await import("@/lib/network-status");
        // Server unreachable at startup (e.g. no connectivity): boot as
        // logged-out instead of crashing; the OfflineBanner informs the user.
        if (isNetworkError(error)) return null;
        throw error;
      }
      if (res.status === 401) return null;
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      const data = await res.json();
      if (data.token) {
        await setAuthToken(data.token);
      }
      return data;
    },
    staleTime: Infinity,
    retry: false,
  });

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const res = await apiRequest("POST", "/api/auth/login", { email, password });
      return await res.json();
    },
    onSuccess: async (data: any) => {
      if (data.token) {
        await setAuthToken(data.token);
      }
      if (data.refreshToken) {
        await setRefreshToken(data.refreshToken);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      syncLocalToServer();
    },
  });

  const registerMutation = useMutation({
    mutationFn: async ({ email, password, name }: { email: string; password: string; name: string }) => {
      const res = await apiRequest("POST", "/api/auth/register", { email, password, name });
      return await res.json();
    },
    onSuccess: async (data: any) => {
      if (data.token) {
        await setAuthToken(data.token);
      }
      if (data.refreshToken) {
        await setRefreshToken(data.refreshToken);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        await apiRequest("POST", "/api/auth/logout");
      } catch {}
    },
    onSettled: async () => {
      await setAuthToken(null);
      await setRefreshToken(null);
      queryClient.setQueryData(["/api/auth/me"], null);
      queryClient.clear();
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: Partial<AuthUser>) => {
      const res = await apiRequest("PUT", "/api/user/profile", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    },
  });

  const login = async (email: string, password: string) => {
    await loginMutation.mutateAsync({ email, password });
  };

  const register = async (email: string, password: string, name: string) => {
    await registerMutation.mutateAsync({ email, password, name });
  };

  const logout = async () => {
    await logoutMutation.mutateAsync();
  };

  const updateProfile = async (data: Partial<AuthUser>) => {
    await updateProfileMutation.mutateAsync(data);
  };

  const socialLogin = async (provider: "kakao" | "naver" | "google") => {
    const baseUrl = getApiUrl();
    const authUrl = `${baseUrl}api/auth/${provider}`;
    await Linking.openURL(authUrl);
    queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
  };

  const value = useMemo(
    () => ({
      user: user ?? null,
      isLoading,
      login,
      register,
      logout,
      updateProfile,
      socialLogin,
    }),
    [user, isLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
