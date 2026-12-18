"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, AUTH_EXPIRED, getTokens } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import type { AuthResponse, User } from "@/lib/types";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

type RegisterPayload = Record<string, unknown>;

type AuthContextValue = {
  user: User | null;
  status: "loading" | "authenticated" | "unauthenticated";
  isAuthenticated: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AppProviders>");
  return ctx;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  const { user, status, hydrate, setSession, setUser, signOut } = useAuthStore();

  useEffect(() => {
    const sync = () => {
      hydrate();
      if (getTokens()) {
        // The cached user renders immediately; this call verifies the session.
        api
          .get<User>("/users/me/")
          .then(setUser)
          .catch(() => {
            // A 401 inside api triggers refresh; only clear when tokens are gone.
            if (!getTokens()) useAuthStore.getState().signOut();
          });
      }
    };
    sync();
    const onExpired = () => signOut();
    window.addEventListener(AUTH_EXPIRED, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED, onExpired);
  }, [hydrate, setUser, signOut]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.auth<AuthResponse>("/auth/login/", { email, password });
      setSession(res.user, res.tokens);
      return res.user;
    },
    [setSession],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const res = await api.auth<AuthResponse>("/auth/register/", payload);
      setSession(res.user, res.tokens);
      return res.user;
    },
    [setSession],
  );

  const logout = useCallback(async () => {
    const refresh = getTokens()?.refresh;
    try {
      await api.post("/auth/logout/", refresh ? { refresh } : {});
    } catch {
      // Signing out locally must never depend on network availability.
    } finally {
      signOut();
      queryClient.clear();
    }
  }, [queryClient, signOut]);

  const refreshUser = useCallback(async () => {
    if (!getTokens()) return;
    setUser(await api.get<User>("/users/me/"));
  }, [setUser]);

  const value = useMemo<AuthContextValue>(() => {
    const codes = (user?.roles || []).map((role) => role.code);
    return {
      user,
      status,
      isAuthenticated: status === "authenticated",
      isAdmin: codes.includes("admin") || codes.includes("super_admin"),
      isModerator: codes.includes("moderator") || codes.includes("admin") || codes.includes("super_admin"),
      login,
      register,
      logout,
      refreshUser,
    };
  }, [user, status, login, register, logout, refreshUser]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    </QueryClientProvider>
  );
}
