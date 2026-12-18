/** react-hook-form + zod schemas. Validation mirrors backend serializer rules. */
import { z } from "zod";

const mobile = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number");

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Enter your full name"),
    email: z.string().trim().email("Enter a valid email"),
    phone: z.union([z.literal(""), mobile]).optional(),
    password: z.string().min(10, "Use at least 10 characters"),
    password_confirm: z.string().min(1, "Confirm your password"),
    city: z.string().trim().min(1, "City is required"),
    state: z.string().trim().min(1, "State is required"),
    district: z.string().trim().optional(),
    pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit PIN code").optional().or(z.literal("")),
    date_of_birth: z.string().optional(),
  })
  .refine((data) => data.password === data.password_confirm, {
    path: ["password_confirm"],
    message: "Passwords do not match",
  });
export type RegisterValues = z.infer<typeof registerSchema>;

const requiredBy = z.string().min(1, "Choose the date and time blood is needed");

export const emergencyRequestSchema = z
  .object({
    blood_group: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]),
    component_type: z.enum(["red_blood_cells", "plasma", "whole_blood", "platelets"]),
    required_units: z.number({ error: "Enter the number of units" }).int().min(1, "At least 1 unit").max(50, "Contact a blood bank for large requests"),
    hospital_name: z.string().trim().min(2, "Hospital name is required"),
    hospital_address: z.string().trim().min(5, "Hospital address is required"),
    city: z.string().trim().min(1, "City is required"),
    district: z.string().trim().optional(),
    state: z.string().trim().min(1, "State is required"),
    // Kept as strings here: number inputs report strings, and empty means "not shared".
    latitude: z.string().optional(),
    longitude: z.string().optional(),
    required_by: requiredBy,
    priority: z.enum(["routine", "urgent", "critical"]),
    contact_person: z.string().trim().min(2, "Contact person is required"),
    contact_phone: mobile,
    additional_information: z.string().max(1000).optional(),
    consent_confirmed: z.literal(true, {
      error: "You must confirm the privacy declaration",
    }),
  })
  .refine((data) => new Date(data.required_by).getTime() > Date.now(), {
    path: ["required_by"],
    message: "Choose a future date and time",
  });
export type EmergencyRequestValues = z.infer<typeof emergencyRequestSchema>;

export const availabilitySchema = z.object({
  availability: z.enum([
    "available",
    "temporarily_unavailable",
    "taking_a_break",
    "unavailable",
    "no_notifications",
  ]),
  note: z.string().max(240).optional(),
});
export type AvailabilityValues = z.infer<typeof availabilitySchema>;

export const donorProfileSchema = z.object({
  blood_group: z.string().min(1, "Select a blood group"),
  city: z.string().trim().min(1, "City is required"),
  district: z.string().trim().optional(),
  state: z.string().trim().min(1, "State is required"),
  locality: z.string().trim().optional(),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit PIN code").optional().or(z.literal("")),
  latitude: z.string().optional(),
  longitude: z.string().optional(),
  preferred_contact_method: z.enum(["in_app", "phone", "sms", "email"]),
  consent_to_discovery: z.boolean(),
  consent_to_notifications: z.boolean(),
});
export type DonorProfileValues = z.infer<typeof donorProfileSchema>;

export const contactRequestSchema = z.object({
  donor_id: z.string().uuid("Select a donor from search results"),
  emergency_request_id: z.string().uuid().optional().or(z.literal("")),
  message: z.string().max(1000).optional(),
});
export type ContactRequestValues = z.infer<typeof contactRequestSchema>;

export const messageSchema = z.object({
  body: z.string().trim().min(1, "Write a message").max(4000, "Message is too long"),
});
export type MessageValues = z.infer<typeof messageSchema>;

export const passwordChangeSchema = z
  .object({
    old_password: z.string().min(1, "Current password is required"),
    new_password: z.string().min(10, "Use at least 10 characters"),
    new_password_confirm: z.string().min(1, "Confirm the new password"),
  })
  .refine((data) => data.new_password === data.new_password_confirm, {
    path: ["new_password_confirm"],
    message: "Passwords do not match",
  });
export type PasswordChangeValues = z.infer<typeof passwordChangeSchema>;

export const prioritySchema = z.object({ response: z.string().min(1) });
