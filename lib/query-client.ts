import { fetch } from "expo/fetch";
import { QueryClient, QueryFunction } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { reportNetworkError, reportNetworkSuccess, isNetworkError } from "@/lib/network-status";

/**
 * fetch wrapper that reports connectivity status. A rejected fetch (request
 * never reached the server) flips the app-wide offline flag so the
 * OfflineBanner appears; any response flips it back.
 */
export async function trackedFetch(
  url: string,
  init?: Parameters<typeof fetch>[1],
): Promise<Response> {
  try {
    const res = await fetch(url, init);
    reportNetworkSuccess();
    return res;
  } catch (error) {
    if (isNetworkError(error)) {
      reportNetworkError();
    }
    throw error;
  }
}

const TOKEN_KEY = "auth_token";
const TRAINER_TOKEN_KEY = "trainer_auth_token";
const REFRESH_TOKEN_KEY = "refresh_token";
const TRAINER_REFRESH_TOKEN_KEY = "trainer_refresh_token";

export function getApiUrl(): string {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (apiUrl) return new URL(apiUrl).href;

  const host = process.env.EXPO_PUBLIC_DOMAIN;

  if (!host) {
    throw new Error("EXPO_PUBLIC_DOMAIN is not set");
  }

  let url = new URL(`https://${host}`);

  return url.href;
}

export async function getAuthToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setAuthToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await AsyncStorage.setItem(TOKEN_KEY, token);
    } else {
      await AsyncStorage.removeItem(TOKEN_KEY);
    }
  } catch {}
}

export async function getTrainerToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TRAINER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setTrainerToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await AsyncStorage.setItem(TRAINER_TOKEN_KEY, token);
    } else {
      await AsyncStorage.removeItem(TRAINER_TOKEN_KEY);
    }
  } catch {}
}

export async function getRefreshToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setRefreshToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await AsyncStorage.setItem(REFRESH_TOKEN_KEY, token);
    } else {
      await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  } catch {}
}

export async function getTrainerRefreshToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TRAINER_REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setTrainerRefreshToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await AsyncStorage.setItem(TRAINER_REFRESH_TOKEN_KEY, token);
    } else {
      await AsyncStorage.removeItem(TRAINER_REFRESH_TOKEN_KEY);
    }
  } catch {}
}

let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshToken(): Promise<boolean> {
  if (isRefreshing && refreshPromise) return refreshPromise;
  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const refreshToken = await getRefreshToken();
      const trainerRefreshToken = await getTrainerRefreshToken();
      const tokenToUse = refreshToken || trainerRefreshToken;
      if (!tokenToUse) return false;

      const baseUrl = getApiUrl();
      const url = new URL("/api/auth/refresh", baseUrl);
      const res = await trackedFetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: tokenToUse }),
      });

      if (!res.ok) return false;
      const data = await res.json();
      if (data.token) {
        if (refreshToken) {
          await setAuthToken(data.token);
          if (data.refreshToken) await setRefreshToken(data.refreshToken);
        } else {
          await setTrainerToken(data.token);
          if (data.refreshToken) await setTrainerRefreshToken(data.refreshToken);
        }
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

async function getAuthHeaders(extraHeaders?: Record<string, string>): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extraHeaders };
  const token = await getAuthToken();
  const trainerToken = await getTrainerToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  } else if (trainerToken) {
    headers["Authorization"] = `Bearer ${trainerToken}`;
  }
  return headers;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  route: string,
  data?: unknown | undefined,
): Promise<Response> {
  const baseUrl = getApiUrl();
  const url = new URL(route, baseUrl);

  const contentHeaders: Record<string, string> = data ? { "Content-Type": "application/json" } : {};
  const headers = await getAuthHeaders(contentHeaders);

  let res = await trackedFetch(url.toString(), {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  if (res.status === 401 && !route.includes("/api/auth/refresh")) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      const retryHeaders = await getAuthHeaders(contentHeaders);
      res = await trackedFetch(url.toString(), {
        method,
        headers: retryHeaders,
        body: data ? JSON.stringify(data) : undefined,
        credentials: "include",
      });
    }
  }

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const baseUrl = getApiUrl();
    const url = new URL(queryKey.join("/") as string, baseUrl);

    const headers = await getAuthHeaders();

    const res = await trackedFetch(url.toString(), {
      headers,
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
