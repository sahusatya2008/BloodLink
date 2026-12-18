/**
 * Typed API client for the BLOODLINK Django REST API.
 *
 * Conventions mirrored from ../backend/common/responses.py:
 *   success -> { success: true, data?, message?, pagination? }
 *   error   -> { success: false, error: { code, message, details } }
 *
 * JWT access tokens are kept in localStorage (short-lived); the refresh token
 * is used once (with a shared in-flight promise) to retry a 401 transparently.
 */
import type { Pagination, Tokens } from "./types";

const DEFAULT_BASE = "http://localhost:8000/api/v1";
export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || DEFAULT_BASE).replace(/\/$/, "");

const ACCESS_KEY = "bloodlink.access_token";
const REFRESH_KEY = "bloodlink.refresh_token";
const AUTH_EXPIRED_EVENT = "bloodlink:auth-expired";

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(message: string, status = 0, code = "network_error", details: unknown = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** Extracts flat field errors from the backend's `error.details` object. */
export function fieldErrors(error: unknown): FieldErrors {
  if (!(error instanceof ApiError) || !error.details || typeof error.details !== "object") return {};
  const out: FieldErrors = {};
  for (const [key, value] of Object.entries(error.details as Record<string, unknown>)) {
    if (Array.isArray(value)) out[key] = value.map(String).join(" ");
    else if (value && typeof value === "object") {
      const nested = value as Record<string, unknown>;
      const first = Object.values(nested)[0];
      out[key] = Array.isArray(first) ? first.join(" ") : String(first ?? "Invalid value");
    } else if (value != null) out[key] = String(value);
  }
  return out;
}

export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function getTokens(): Tokens | null {
  if (typeof window === "undefined") return null;
  const access = window.localStorage.getItem(ACCESS_KEY);
  const refresh = window.localStorage.getItem(REFRESH_KEY);
  return access && refresh ? { access, refresh } : null;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACCESS_KEY);
}

export function setTokens(tokens: Tokens) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACCESS_KEY, tokens.access);
  window.localStorage.setItem(REFRESH_KEY, tokens.refresh);
}

export function clearTokens(broadcast = false) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  window.localStorage.removeItem("bloodlink.user");
  if (broadcast) window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
}

export const AUTH_EXPIRED = AUTH_EXPIRED_EVENT;

type Envelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
  pagination?: Pagination;
  error?: { code?: string; message?: string; details?: unknown };
};

export type RequestOpts = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  params?: Record<string, string | number | boolean | null | undefined | string[]>;
  signal?: AbortSignal;
  /** Never attach/send credentials (public endpoints). */
  anonymous?: boolean;
  /** Skip automatic single token refresh (used by the refresh call itself). */
  skipRefresh?: boolean;
};

export type Paged<T> = { items: T[]; pagination: Pagination | null };

function buildUrl(path: string, params?: RequestOpts["params"]) {
  const url = new URL(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value)) value.forEach((v) => url.searchParams.append(key, String(v)));
    else url.searchParams.set(key, String(value));
  });
  return url;
}

function parsePayload(text: string): Envelope<unknown> | null {
  if (!text) return null;
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" ? (value as Envelope<unknown>) : null;
  } catch {
    return null;
  }
}

function normalize(payload: Envelope<unknown> | null, status: number): ApiError {
  const err = payload?.error;
  const details = err?.details ?? {};
  let message = err?.message;
  if (!message && details && typeof details === "object") {
    const first = Object.values(details as Record<string, unknown>)[0];
    message = Array.isArray(first) ? String(first[0]) : first ? String(first) : undefined;
  }
  return new ApiError(
    message || `Request failed (${status || "network"}).`,
    status,
    err?.code || (status === 403 ? "permission_denied" : status === 404 ? "not_found" : "api_error"),
    details,
  );
}

let refreshInFlight: Promise<Tokens | null> | null = null;

async function performRefresh(): Promise<Tokens | null> {
  const tokens = getTokens();
  if (!tokens?.refresh) return null;
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(buildUrl("/auth/refresh/"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh: tokens.refresh }),
        });
        const payload = parsePayload(await res.text());
        if (!res.ok || payload?.success === false) return null;
        const data = payload?.data as Tokens | undefined;
        if (!data?.access) return null;
        const next = { access: data.access, refresh: data.refresh || tokens.refresh };
        setTokens(next);
        return next;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

async function rawRequest<T>(url: URL, opts: RequestOpts, token: string | null): Promise<Envelope<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (token && !opts.anonymous) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: opts.method || "GET",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
      cache: "no-store",
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError("Unable to reach BLOODLINK. Check your connection and try again.", 0, "network_error");
  }

  const payload = parsePayload(await response.text()) as Envelope<T> | null;
  if (!response.ok || payload?.success === false) throw normalize(payload, response.status);

  // Non-envelope responses (e.g. the root health probe) are wrapped for uniformity.
  if (!payload || payload.success === undefined) return { success: true, data: payload as unknown as T };
  return payload;
}

export async function request<T>(path: string, opts: RequestOpts = {}): Promise<Envelope<T>> {
  const url = buildUrl(path, opts.params);
  const token = opts.anonymous ? null : getAccessToken();
  try {
    return await rawRequest<T>(url, opts, token);
  } catch (error) {
    const canRefresh =
      error instanceof ApiError &&
      error.status === 401 &&
      token &&
      !opts.anonymous &&
      !opts.skipRefresh &&
      !path.includes("/auth/refresh/");
    if (!canRefresh) throw error;
    const refreshed = await performRefresh();
    if (!refreshed) {
      clearTokens(true);
      throw error;
    }
    return rawRequest<T>(url, opts, refreshed.access);
  }
}

export const api = {
  request: <T>(path: string, opts?: RequestOpts) => request<T>(path, opts),
  get: <T>(path: string, params?: RequestOpts["params"], opts?: RequestOpts) =>
    request<T>(path, { ...opts, method: "GET", params }).then((r) => r.data as T),
  post: <T>(path: string, body?: unknown, opts?: RequestOpts) =>
    request<T>(path, { ...opts, method: "POST", body }).then((r) => r.data as T),
  patch: <T>(path: string, body?: unknown, opts?: RequestOpts) =>
    request<T>(path, { ...opts, method: "PATCH", body }).then((r) => r.data as T),
  delete: <T>(path: string, body?: unknown, opts?: RequestOpts) =>
    request<T>(path, { ...opts, method: "DELETE", body }).then((r) => r.data as T),
  message: <T>(path: string, opts?: RequestOpts) => request<T>(path, opts),

  /** Paginated list endpoints return `data: []` plus a top-level `pagination`. */
  getPage: async <T>(path: string, params?: RequestOpts["params"]): Promise<Paged<T>> => {
    const res = await request<T[]>(path, { method: "GET", params });
    return { items: Array.isArray(res.data) ? res.data : [], pagination: res.pagination || null };
  },

  /** Registration/login envelope carries both `user` and `tokens`. */
  auth: async <T>(path: string, body: unknown) =>
    (await request<T>(path, { method: "POST", body, anonymous: true })).data as T,

  /** Liveness probe lives at the Django root, not under /api/v1. */
  health: async (): Promise<{ ok: boolean; payload: unknown }> => {
    const root = API_BASE.replace(/\/api\/v1\/?$/, "");
    for (const path of ["/health/", "/health"]) {
      try {
        const res = await fetch(`${root}${path}`, { cache: "no-store" });
        if (!res.ok) continue;
        return { ok: true, payload: await res.json() };
      } catch {
        // try the alternate spelling
      }
    }
    return { ok: false, payload: { status: "unavailable" } };
  },

  /**
   * Backend action is spelled `/fulfil/` (single 'l'); the public contract
   * documents `/fulfill/`. Try the documented URL first, then the real one.
   */
  fulfillRequest: async <T>(id: string) => {
    try {
      return await api.post<T>(`/emergency-requests/${id}/fulfill/`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return api.post<T>(`/emergency-requests/${id}/fulfil/`);
      }
      throw error;
    }
  },
};

/** Query key factory keeps cache invalidation consistent across pages. */
export const keys = {
  me: ["me"] as const,
  profile: ["profile", "me"] as const,
  donorProfile: ["donor-profile", "me"] as const,
  bloodGroups: ["blood-groups"] as const,
  compatibility: (component: string, group: string) => ["compatibility", component, group] as const,
  donorSearch: (params: Record<string, unknown>) => ["donor-search", params] as const,
  requests: ["emergency-requests"] as const,
  request: (id: string) => ["emergency-request", id] as const,
  nearbyRequests: (params: Record<string, unknown>) => ["nearby-requests", params] as const,
  notifications: ["notifications"] as const,
  unreadCount: ["notifications", "unread-count"] as const,
  contactRequests: (box: string) => ["contact-requests", box] as const,
  conversations: ["conversations"] as const,
  conversation: (id: string) => ["conversation", id] as const,
  donations: ["donations"] as const,
  donationSummary: ["donations", "summary"] as const,
  hospitals: (params: Record<string, unknown>) => ["hospitals", params] as const,
  bloodBanks: (params: Record<string, unknown>) => ["blood-banks", params] as const,
  notices: ["blood-bank-notices"] as const,
  campaigns: ["campaigns"] as const,
  community: ["community"] as const,
  privacy: ["privacy"] as const,
  analytics: ["analytics", "dashboard"] as const,
  reports: ["admin", "reports"] as const,
  auditLogs: ["admin", "audit-logs"] as const,
  locations: ["locations"] as const,
  availabilityHistory: ["availability-history"] as const,
};
