import { QueryClient, QueryFunction } from "@tanstack/react-query";
import Constants from "expo-constants";

/**
 * Gets the base URL for the Express API server (e.g., "https://domain:5000")
 * For native builds, EXPO_PUBLIC_* vars may not inline correctly from shell.
 * We use expo-constants as a reliable fallback.
 * @returns {string} The API base URL
 */
export function getApiUrl(): string {
  // Primary: Try EXPO_PUBLIC_DOMAIN (works on web, may work on native)
  let host = process.env.EXPO_PUBLIC_DOMAIN;

  // Fallback for native: Use expo-constants extra config
  if (!host) {
    const extra = Constants.expoConfig?.extra;
    host = extra?.apiDomain;
  }

  // Debug logging - helpful for diagnosing native connectivity issues
  if (__DEV__) {
    console.log("[getApiUrl] EXPO_PUBLIC_DOMAIN:", process.env.EXPO_PUBLIC_DOMAIN);
    console.log("[getApiUrl] Constants.extra.apiDomain:", Constants.expoConfig?.extra?.apiDomain);
    console.log("[getApiUrl] Resolved host:", host);
  }

  if (!host) {
    const errorMsg = "API domain not configured. EXPO_PUBLIC_DOMAIN and Constants.extra.apiDomain are both undefined.";
    console.error("[getApiUrl]", errorMsg);
    throw new Error(errorMsg);
  }

  // Both web and native need explicit :5000 port to reach Express server
  // Replit routes port 80 to Metro (8081), port 5000 to Express
  const url = new URL(`https://${host}`);

  return url.href;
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

  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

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

    const res = await fetch(url, {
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
