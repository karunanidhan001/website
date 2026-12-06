"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ApiError, apiRequest } from "@warraunty/core/api";

type Status = "loading" | "authenticated" | "unauthenticated";

export interface SessionUser {
  email: string;
  name: string;
}

interface SessionValue {
  status: Status;
  user: SessionUser | null;
  /** Calls the WarAunty API with the in-memory access token; one silent refresh + retry on 401. */
  authFetch: <T>(path: string, options?: Parameters<typeof apiRequest>[1]) => Promise<T>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

// Refresh this long before the access token's declared expiry (Cognito: 60 min).
const REFRESH_SKEW_MS = 60_000;

/** Reads `exp` only, to schedule a refresh. Nothing in the browser verifies tokens; the API does. */
function expiryMs(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<SessionUser | null>(null);
  const tokenRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef<Promise<string | null> | null>(null);
  const refreshRef = useRef<() => Promise<string | null>>(async () => null);

  const refresh = useCallback(async (): Promise<string | null> => {
    // Concurrent 401s share one refresh instead of racing Cognito.
    if (inFlightRef.current) return inFlightRef.current;
    const attempt = (async () => {
      try {
        // This app's own route handler (same origin, so the httpOnly cookie is
        // sent) — not apiRequest, which would prefix the backend URL.
        const response = await fetch("/api/auth/refresh", { method: "POST" });
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as { accessToken: string; user: SessionUser };
        tokenRef.current = data.accessToken;
        setUser(data.user);
        setStatus("authenticated");
        if (timerRef.current) clearTimeout(timerRef.current);
        const exp = expiryMs(data.accessToken);
        if (exp) {
          timerRef.current = setTimeout(() => void refreshRef.current(), Math.max(exp - Date.now() - REFRESH_SKEW_MS, 5_000));
        }
        return data.accessToken;
      } catch {
        tokenRef.current = null;
        setUser(null);
        setStatus("unauthenticated");
        return null;
      } finally {
        inFlightRef.current = null;
      }
    })();
    inFlightRef.current = attempt;
    return attempt;
  }, []);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    void refresh();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [refresh]);

  const signOut = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    tokenRef.current = null;
    setUser(null);
    setStatus("unauthenticated");
    let target = "/login";
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const data = (await response.json()) as { logoutUrl?: string };
      if (data.logoutUrl) target = data.logoutUrl;
    } finally {
      // A full navigation: the Hosted UI logout endpoint ends Cognito's own
      // session, then sends the browser back to /login.
      window.location.assign(target);
    }
  }, []);

  const authFetch = useCallback(
    async <T,>(path: string, options?: Parameters<typeof apiRequest>[1]): Promise<T> => {
      const run = (token: string | null) => apiRequest<T>(path, { ...options, accessToken: token ?? undefined });
      try {
        return await run(tokenRef.current);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          const fresh = await refresh();
          if (fresh) return run(fresh);
        }
        throw error;
      }
    },
    [refresh],
  );

  return (
    <SessionContext.Provider value={{ status, user, authFetch, signOut }}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
