import React, { createContext, useContext, useMemo, ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getQueryFn, apiRequest, queryClient, setTrainerToken } from "@/lib/query-client";

interface TrainerUser {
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

interface TrainerAuthContextValue {
  trainer: TrainerUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, phone?: string) => Promise<string>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<TrainerUser>) => Promise<void>;
}

const TrainerAuthContext = createContext<TrainerAuthContextValue | null>(null);

export function TrainerAuthProvider({ children }: { children: ReactNode }) {
  const { data: trainer, isLoading } = useQuery<TrainerUser | null>({
    queryKey: ["/api/trainer/me"],
    queryFn: async ({ queryKey }) => {
      const { getApiUrl, getTrainerToken, trackedFetch } = await import("@/lib/query-client");
      const baseUrl = getApiUrl();
      const url = new URL(queryKey.join("/") as string, baseUrl);
      const token = await getTrainerToken();
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      let res;
      try {
        res = await trackedFetch(url.toString(), { headers, credentials: "include" });
      } catch (error) {
        const { isNetworkError } = await import("@/lib/network-status");
        // Server unreachable at startup: boot as logged-out instead of
        // crashing; the OfflineBanner informs the user.
        if (isNetworkError(error)) return null;
        throw error;
      }
      if (res.status === 401) return null;
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      const data = await res.json();
      if (data.token) {
        await setTrainerToken(data.token);
      }
      return data;
    },
    staleTime: Infinity,
    retry: false,
  });

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const res = await apiRequest("POST", "/api/trainer/login", { email, password });
      return await res.json();
    },
    onSuccess: async (data: any) => {
      if (data.token) {
        await setTrainerToken(data.token);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/me"] });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async ({ email, password, name, phone }: { email: string; password: string; name: string; phone?: string }) => {
      const res = await apiRequest("POST", "/api/trainer/register", { email, password, name, phone });
      return await res.json();
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        await apiRequest("POST", "/api/trainer/logout");
      } catch {}
    },
    onSettled: async () => {
      await setTrainerToken(null);
      queryClient.setQueryData(["/api/trainer/me"], null);
      queryClient.clear();
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: Partial<TrainerUser>) => {
      const res = await apiRequest("PUT", "/api/trainer/profile", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainer/me"] });
    },
  });

  const login = async (email: string, password: string) => {
    await loginMutation.mutateAsync({ email, password });
  };

  const register = async (email: string, password: string, name: string, phone?: string): Promise<string> => {
    const result = await registerMutation.mutateAsync({ email, password, name, phone });
    return result.message;
  };

  const logout = async () => {
    await logoutMutation.mutateAsync();
  };

  const updateProfile = async (data: Partial<TrainerUser>) => {
    await updateProfileMutation.mutateAsync(data);
  };

  const value = useMemo(
    () => ({
      trainer: trainer ?? null,
      isLoading,
      login,
      register,
      logout,
      updateProfile,
    }),
    [trainer, isLoading],
  );

  return <TrainerAuthContext.Provider value={value}>{children}</TrainerAuthContext.Provider>;
}

export function useTrainerAuth() {
  const context = useContext(TrainerAuthContext);
  if (!context) {
    throw new Error("useTrainerAuth must be used within a TrainerAuthProvider");
  }
  return context;
}
