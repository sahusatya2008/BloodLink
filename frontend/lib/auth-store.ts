"use client";

import { create } from "zustand";
import { clearTokens, getTokens, setTokens } from "./api";
import type { Tokens, User } from "./types";

const USER_KEY = "bloodlink.user";

type Status = "loading" | "authenticated" | "unauthenticated";

type AuthState = {
  user: User | null;
  status: Status;
  hydrate: () => void;
  setSession: (user: User, tokens: Tokens) => void;
  setUser: (user: User) => void;
  signOut: () => void;
};

function readCachedUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

/** Small zustand store: token is authoritative, user object is a cache. */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: "loading",
  hydrate: () => {
    const tokens = getTokens();
    if (!tokens) {
      set({ user: null, status: "unauthenticated" });
      return;
    }
    set({ user: readCachedUser(), status: "authenticated" });
  },
  setSession: (user, tokens) => {
    setTokens(tokens);
    if (typeof window !== "undefined") window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    set({ user, status: "authenticated" });
  },
  setUser: (user) => {
    if (typeof window !== "undefined") window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    set({ user, status: "authenticated" });
  },
  signOut: () => {
    clearTokens();
    set({ user: null, status: "unauthenticated" });
  },
}));
