/** Regulatory copy and shared option lists. Never hard-code donor data here. */

export const COMPATIBILITY_WARNING =
  "Blood group information alone does not establish transfusion compatibility. Final compatibility testing and transfusion decisions must be performed by qualified medical professionals.";

export const EMERGENCY_DISCLAIMER =
  "BLOODLINK is not an emergency service. Contact your hospital, an authorized blood bank, or emergency services (112 in India) immediately when appropriate.";

export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export const RADII_KM = [5, 10, 25, 50, 100] as const;

export const COMPONENT_TYPES = [
  { value: "red_blood_cells", label: "Red blood cells" },
  { value: "plasma", label: "Plasma" },
  { value: "whole_blood", label: "Whole blood" },
  { value: "platelets", label: "Platelets" },
];

export const AVAILABILITY_OPTIONS = [
  { value: "available", label: "Available", tone: "green" },
  { value: "temporarily_unavailable", label: "Temporarily unavailable", tone: "amber" },
  { value: "taking_a_break", label: "Taking a break", tone: "amber" },
  { value: "unavailable", label: "Unavailable", tone: "neutral" },
  { value: "no_notifications", label: "Not accepting notifications", tone: "neutral" },
] as const;

export const CONTACT_METHODS = [
  { value: "in_app", label: "In-app messaging" },
  { value: "phone", label: "Phone call" },
  { value: "sms", label: "SMS" },
  { value: "email", label: "Email" },
];

export const REQUEST_PRIORITIES = [
  { value: "routine", label: "Routine" },
  { value: "urgent", label: "Urgent" },
  { value: "critical", label: "Critical" },
];

export const REQUEST_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "published",
  "notifications_initiated",
  "responses_received",
  "fulfilled",
  "cancelled",
  "expired",
  "rejected",
];

export const CONSENT_PURPOSES = [
  { value: "donor_discovery", label: "Appear in donor discovery" },
  { value: "emergency_notifications", label: "Receive nearby emergency notifications" },
  { value: "contact_requests", label: "Receive contact requests" },
  { value: "email_notifications", label: "Email notifications" },
  { value: "sms_notifications", label: "SMS notifications" },
  { value: "analytics", label: "Aggregated platform analytics" },
];

/** WebSocket signalling endpoint; messaging currently uses REST polling. */
export const MESSAGING_WS_URL = process.env.NEXT_PUBLIC_WS_URL || "";

export const ADMIN_ROLES = ["admin", "super_admin", "moderator"];
