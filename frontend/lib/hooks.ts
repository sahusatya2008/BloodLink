"use client";

/** TanStack Query read hooks. Mutations live next to the forms that use them. */
import { useQuery } from "@tanstack/react-query";
import { api, keys } from "./api";
import type {
  AdminReport,
  Analytics,
  AppNotification,
  AuditLog,
  AvailabilityLog,
  BloodBank,
  BloodGroup,
  BloodNotice,
  Campaign,
  CommunityContent,
  CompatibilityInfo,
  ContactRequest,
  Conversation,
  DonationRecord,
  DonationSummary,
  DonorMatch,
  DonorProfile,
  DonorSearchResult,
  EmergencyRequest,
  HealthStatus,
  Hospital,
  Message,
  PrivacyData,
  PublicRequest,
  StatusHistoryItem,
  UserLocation,
} from "./types";

type Params = Record<string, string | number | boolean | null | undefined>;

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: () => api.health(),
    staleTime: 60_000,
  });
}

export function useBloodGroups() {
  return useQuery({
    queryKey: keys.bloodGroups,
    queryFn: () => api.getPage<BloodGroup>("/blood-groups/"),
  });
}

/** Returns the compatibility reference when no recipient group is selected. */
export function useCompatibility(componentType = "red_blood_cells", recipientGroup?: string) {
  return useQuery({
    queryKey: keys.compatibility(componentType, recipientGroup || "reference"),
    queryFn: () =>
      api.get<CompatibilityInfo>("/compatibility/", {
        component_type: componentType,
        ...(recipientGroup ? { recipient_group: recipientGroup } : {}),
      }),
  });
}

export function useDonorSearch(params: Params, enabled = true) {
  return useQuery({
    queryKey: keys.donorSearch(params),
    enabled,
    queryFn: async () => {
      const res = await api.request<{ count: number; results: DonorSearchResult[]; disclaimer?: string; message?: string; distance_available?: boolean }>(
        "/donors/search/",
        { method: "GET", params },
      );
      return res.data || { count: 0, results: [] };
    },
  });
}

export function useMyDonorProfile(enabled = true) {
  return useQuery({
    queryKey: keys.donorProfile,
    enabled,
    // The backend omits `data` entirely when the user has no donor profile;
    // TanStack Query v5 forbids `undefined`, so normalize to an explicit null.
    queryFn: async () => (await api.get<DonorProfile | null>("/donors/me/")) ?? null,
  });
}

export function useAvailabilityHistory(enabled = true) {
  return useQuery({
    queryKey: keys.availabilityHistory,
    enabled,
    queryFn: () => api.get<AvailabilityLog[]>("/donors/me/availability/history/"),
  });
}

export function useRequests() {
  return useQuery({
    queryKey: keys.requests,
    queryFn: () => api.getPage<EmergencyRequest>("/emergency-requests/"),
  });
}

export function useRequest(id: string, enabled = true) {
  return useQuery({
    queryKey: keys.request(id),
    enabled: enabled && Boolean(id),
    queryFn: () => api.get<EmergencyRequest>(`/emergency-requests/${id}/`),
  });
}

export function useRequestHistory(id: string, enabled = true) {
  return useQuery({
    queryKey: ["request-history", id],
    enabled: enabled && Boolean(id),
    queryFn: () => api.get<StatusHistoryItem[]>(`/emergency-requests/${id}/history/`),
  });
}

export function useRequestMatches(id: string, enabled = true) {
  return useQuery({
    queryKey: ["request-matches", id],
    enabled: enabled && Boolean(id),
    queryFn: () => api.get<DonorMatch[]>(`/emergency-requests/${id}/matches/`),
  });
}

export function useNearbyRequests(params: Params, enabled = true) {
  return useQuery({
    queryKey: keys.nearbyRequests(params),
    enabled,
    queryFn: async () => {
      const res = await api.request<{ count: number; results: PublicRequest[] }>("/emergency-requests/nearby/", {
        method: "GET",
        params,
      });
      return res.data || { count: 0, results: [] };
    },
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: keys.notifications,
    queryFn: () => api.getPage<AppNotification>("/notifications/"),
  });
}

export function useUnreadCount(enabled = true) {
  return useQuery({
    queryKey: keys.unreadCount,
    enabled,
    queryFn: async () => {
      const res = await api.request<{ count: number }>("/notifications/unread-count/", { method: "GET" });
      return res.data?.count ?? 0;
    },
  });
}

export function useContactRequests(box: "received" | "sent") {
  return useQuery({
    queryKey: keys.contactRequests(box),
    queryFn: () => api.get<ContactRequest[]>("/messages/contact-requests/", { box }),
  });
}

export function useConversations() {
  return useQuery({
    queryKey: keys.conversations,
    queryFn: () => api.get<Conversation[]>("/messages/conversations/"),
    refetchInterval: 30_000, // REST polling; a WS endpoint can replace this later.
  });
}

export function useConversation(id: string, enabled = true) {
  return useQuery({
    queryKey: keys.conversation(id),
    enabled: enabled && Boolean(id),
    queryFn: () => api.get<Message[]>(`/messages/conversations/${id}/`),
    refetchInterval: enabled ? 10_000 : false,
  });
}

export function useDonations() {
  return useQuery({
    queryKey: keys.donations,
    queryFn: () => api.getPage<DonationRecord>("/donations/"),
  });
}

export function useDonationSummary() {
  return useQuery({
    queryKey: keys.donationSummary,
    queryFn: () => api.get<DonationSummary>("/donations/summary/"),
  });
}

export function useHospitals(params: Params = {}) {
  return useQuery({
    queryKey: keys.hospitals(params),
    queryFn: () => api.getPage<Hospital>("/hospitals/", params),
  });
}

export function useBloodBanks(params: Params = {}) {
  return useQuery({
    queryKey: keys.bloodBanks(params),
    queryFn: () => api.getPage<BloodBank>("/blood-banks/", params),
  });
}

export function useBloodNotices() {
  return useQuery({
    queryKey: keys.notices,
    queryFn: () => api.getPage<BloodNotice>("/blood-banks/notices/"),
  });
}

export function useCampaigns() {
  return useQuery({
    queryKey: keys.campaigns,
    queryFn: () => api.getPage<Campaign>("/campaigns/"),
  });
}

export function useCommunity() {
  return useQuery({
    queryKey: keys.community,
    queryFn: () => api.getPage<CommunityContent>("/community/"),
  });
}

export function usePrivacy() {
  return useQuery({
    queryKey: keys.privacy,
    queryFn: () => api.get<PrivacyData>("/privacy/"),
  });
}

export function useLocations() {
  return useQuery({
    queryKey: keys.locations,
    queryFn: () => api.getPage<UserLocation>("/profiles/locations/"),
  });
}

export function useAnalytics() {
  return useQuery({
    queryKey: keys.analytics,
    queryFn: () => api.get<Analytics>("/analytics/dashboard/"),
  });
}

export function useAdminReports() {
  return useQuery({
    queryKey: keys.reports,
    queryFn: () => api.getPage<AdminReport>("/admin/reports/"),
  });
}

export function useAuditLogs() {
  return useQuery({
    queryKey: keys.auditLogs,
    queryFn: () => api.getPage<AuditLog>("/admin/audit-logs/"),
  });
}
