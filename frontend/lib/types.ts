/** Shared API/DTO types. These mirror the Django serializers (see ../backend/apps). */

export type Role = { id: string; code: string; name: string; description?: string };

export type User = {
  id: string;
  email: string;
  phone?: string | null;
  full_name: string;
  date_of_birth?: string | null;
  profile_photo?: string | null;
  state?: string;
  district?: string;
  city?: string;
  locality?: string;
  pincode?: string;
  preferred_language?: string;
  email_verified_at?: string | null;
  phone_verified_at?: string | null;
  verification_status?: string;
  roles: Role[];
  created_at?: string;
};

export type Tokens = { access: string; refresh: string };
export type AuthResponse = { user: User; tokens: Tokens };

export type Pagination = {
  count: number;
  next: string | null;
  previous: string | null;
  page_size: number;
};

export type DonorSearchResult = {
  donor_id: string;
  donor_identifier: string;
  display: string;
  blood_group: string;
  approx_distance_km: number | null;
  locality: string;
  city: string;
  availability: string;
  verification_indicator: string;
  contact_request_available: boolean;
  approximate_coordinates?: { latitude: number; longitude: number } | null;
  ranking_factors?: Record<string, number | boolean>;
  note?: string;
};

export type DonorProfile = {
  id: string;
  donor_identifier: string;
  blood_group: string;
  blood_group_code?: string;
  availability: string;
  availability_confirmed_at?: string | null;
  availability_note?: string;
  city: string;
  district: string;
  state: string;
  locality: string;
  pincode: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  preferred_contact_method: string;
  consent_to_discovery: boolean;
  consent_to_notifications: boolean;
  verification_status: string;
  verification_note?: string;
  last_donation_date?: string | null;
  is_deactivated?: boolean;
  is_discoverable?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type AvailabilityLog = {
  previous: string;
  current: string;
  reason?: string;
  created_at: string;
};

export type BloodGroup = { id: string; code: string; name?: string; description?: string };

export type CompatibilityInfo = {
  component_type?: string;
  recipient_group?: string;
  compatible_donor_groups?: string[];
  components?: { code: string; label: string }[];
  warning?: string;
  informational_only?: boolean;
  clinical_decision_required?: boolean;
};

export type EmergencyRequest = {
  id: string;
  reference: string;
  blood_group: string;
  blood_group_code: string;
  component_type: string;
  required_units: number;
  hospital_name: string;
  hospital_address: string;
  city: string;
  district: string;
  state: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  required_by: string;
  priority: string;
  contact_person: string;
  contact_phone: string;
  additional_information?: string;
  status: string;
  moderation_state: string;
  duplicate_of?: string | null;
  published_at?: string | null;
  expires_at?: string | null;
  fulfilled_at?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type PublicRequest = {
  id: string;
  reference: string;
  blood_group_code: string;
  component_type: string;
  required_units: number;
  hospital_name: string;
  city: string;
  district?: string;
  state?: string;
  required_by: string;
  priority: string;
  published_at?: string | null;
  approx_distance_km?: number;
};

export type StatusHistoryItem = {
  id: string;
  from_status: string | null;
  to_status: string;
  note?: string;
  created_at: string;
};

export type DonorMatch = {
  id: string;
  donor_identifier: string;
  display: string;
  blood_group: string;
  distance_km: number;
  rank_score: number;
  response: string;
  responded_at?: string | null;
  contact_request_available: boolean;
};

export type AppNotification = {
  id: string;
  event_type: string;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
};

export type ContactRequest = {
  id: string;
  requester: string;
  donor: string;
  requester_name: string;
  donor_name: string;
  emergency_request?: string | null;
  message?: string;
  status: string;
  created_at: string;
  decided_at?: string | null;
};

export type Conversation = {
  id: string;
  other_user_id: string;
  other_user_name: string;
  last_message?: { body: string; created_at: string } | null;
  created_at: string;
};

export type Message = {
  id: string;
  conversation: string;
  sender: string;
  body: string;
  is_read: boolean;
  created_at: string;
};

export type DonationRecord = {
  id: string;
  donor: string;
  donation_date: string;
  donation_type: string;
  hospital?: string | null;
  hospital_name?: string | null;
  blood_bank?: string | null;
  blood_bank_name?: string | null;
  institution_name?: string;
  certificate?: string | null;
  verification_status: string;
  note?: string;
  created_at: string;
};

export type DonationSummary = {
  total: number;
  self_reported: number;
  institution_confirmed: number;
  last_donation_date: string | null;
  note?: string;
};

export type Hospital = {
  id: string;
  name: string;
  registration_number?: string;
  address: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  phone?: string;
  email?: string;
  emergency_contact?: string;
  is_verified: boolean;
  inventory_synced?: boolean;
  updated_at?: string;
};

export type BloodBank = Hospital & { license_number?: string };

export type BloodNotice = {
  id: string;
  blood_bank: string;
  blood_group: string;
  blood_group_code: string;
  component_type: string;
  status: string;
  note?: string;
  expires_at?: string;
  updated_at: string;
};

export type Campaign = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  cover_image?: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  created_at: string;
};

export type CommunityContent = {
  id: string;
  kind: string;
  title: string;
  slug: string;
  body: string;
  summary?: string;
  city?: string;
  event_date?: string | null;
  is_published: boolean;
  created_at: string;
};

export type PrivacyData = {
  preferences: {
    show_approximate_distance: boolean;
    allow_contact_requests: boolean;
    allow_nearby_request_notifications: boolean;
    email_notifications: boolean;
    sms_notifications: boolean;
    browser_push: boolean;
    data_processing_consent: boolean;
    consent_version?: string;
  };
  consents: Array<{
    purpose: string;
    granted: boolean;
    granted_at?: string | null;
    revoked_at?: string | null;
  }>;
};

export type UserLocation = {
  id: string;
  label: string;
  city: string;
  district?: string;
  state?: string;
  pincode?: string;
  latitude: number | string;
  longitude: number | string;
  is_primary: boolean;
  created_at: string;
};

export type Analytics = {
  users: {
    total: number;
    registered_donors: number;
    discoverable_donors: number;
    signups_last_7_days: number;
  };
  requests: {
    total: number;
    active: number;
    by_status: Array<{ status: string; total: number }>;
    by_blood_group: Array<{ blood_group__code: string; total: number }>;
  };
  institutions: {
    hospitals: number;
    pending_hospital_verification: number;
    blood_banks: number;
    pending_blood_bank_verification: number;
  };
  moderation: {
    open_reports: number;
    message_reports: number;
    pending_verifications: number;
  };
  notifications: { by_state: Record<string, number>; total: number };
};

export type AdminReport = {
  id: string;
  reporter_email: string;
  subject_type: string;
  subject_id: string;
  reason: string;
  details?: string;
  status: string;
  created_at: string;
};

export type AuditLog = {
  id: string;
  actor?: string;
  actor_email?: string;
  action: string;
  entity_type?: string;
  object_id?: string;
  details?: Record<string, unknown>;
  created_at: string;
};

export type HealthStatus = { status: string; service?: string; database?: string };
