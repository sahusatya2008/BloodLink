"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, HeartHandshake, History } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, CompatibilityWarning, EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/Primitives";
import { FieldCheckbox, FieldInput, FieldSelect } from "@/components/ui/Fields";
import { api, errorMessage, fieldErrors, keys } from "@/lib/api";
import { AVAILABILITY_OPTIONS, BLOOD_GROUPS, CONTACT_METHODS } from "@/lib/constants";
import { useAvailabilityHistory, useBloodGroups, useDonationSummary, useMyDonorProfile, usePrivacy } from "@/lib/hooks";
import { availabilitySchema, donorProfileSchema, type AvailabilityValues, type DonorProfileValues } from "@/lib/schemas";
import type { DonorProfile } from "@/lib/types";
import { approximateLocation, formatDateTime, humanize } from "@/lib/utils";

function AvailabilityControl({ profile }: { profile: DonorProfile }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const form = useForm<AvailabilityValues>({
    resolver: zodResolver(availabilitySchema),
    defaultValues: {
      availability: (AVAILABILITY_OPTIONS.some((o) => o.value === profile.availability) ? profile.availability : "unavailable") as AvailabilityValues["availability"],
      note: profile.availability_note || "",
    },
  });

  useEffect(() => {
    form.reset({ availability: profile.availability as AvailabilityValues["availability"], note: profile.availability_note || "" });
  }, [profile.availability, profile.availability_note, form]);

  const mutation = useMutation({
    mutationFn: (values: AvailabilityValues) =>
      api.message<DonorProfile>("/donors/me/availability/", { method: "POST", body: { availability: values.availability, note: values.note || "" } }),
    onSuccess: (envelope) => {
      setNotice(envelope.message || "Availability updated.");
      if (envelope.data) queryClient.setQueryData(keys.donorProfile, envelope.data);
      queryClient.invalidateQueries({ queryKey: keys.donorProfile });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge value={profile.availability} />
        {profile.is_discoverable !== undefined && <StatusBadge value={profile.is_discoverable ? "available" : "unavailable"} label={profile.is_discoverable ? "Discoverable" : "Not discoverable"} />}
        <span className="text-xs text-gray-500">Confirmed {formatDateTime(profile.availability_confirmed_at)}</span>
      </div>
      <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start" noValidate>
        <FieldSelect
          label="Current availability"
          options={AVAILABILITY_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          {...form.register("availability")}
          error={form.formState.errors.availability?.message}
        />
        <FieldInput label="Note (optional)" maxLength={240} {...form.register("note")} error={form.formState.errors.note?.message} />
        <button type="submit" className="btn-primary sm:mt-7" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Update"}</button>
      </form>
      {notice && <Alert variant={notice.includes("updated") ? "success" : "info"}>{notice}</Alert>}
      <p className="text-xs text-gray-500">
        {profile.consent_to_discovery ? "Discovery consent is on." : "Discovery consent is off — you will not appear in searches."}
        {profile.latitude != null && ` Location: ${approximateLocation(profile.latitude, profile.longitude)}`}
      </p>
    </div>
  );
}

function CreateDonorProfile() {
  const queryClient = useQueryClient();
  // The API stores blood_group as a foreign key (UUID); the UI works with
  // human-readable codes such as "B+", so resolve the ID at submit time.
  const { data: groups } = useBloodGroups();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<DonorProfileValues>({
    resolver: zodResolver(donorProfileSchema),
    defaultValues: {
      blood_group: "O+",
      city: "",
      state: "",
      district: "",
      locality: "",
      pincode: "",
      latitude: "",
      longitude: "",
      preferred_contact_method: "in_app",
      consent_to_discovery: false,
      consent_to_notifications: false,
    },
  });

  const mutation = useMutation({
    mutationFn: (values: DonorProfileValues) => {
      const bloodGroupId = groups?.items.find((group) => group.code === values.blood_group)?.id;
      if (!bloodGroupId) throw new Error("Blood group list is not available yet. Please retry in a moment.");
      return api.post<DonorProfile>("/donors/me/", {
        ...values,
        blood_group: bloodGroupId,
        latitude: values.latitude ? Number(values.latitude) : undefined,
        longitude: values.longitude ? Number(values.longitude) : undefined,
        pincode: values.pincode || undefined,
      });
    },
    onSuccess: (data) => {
      queryClient.setQueryData(keys.donorProfile, data);
      queryClient.invalidateQueries({ queryKey: keys.donorProfile });
    },
    onError: (error) => Object.entries(fieldErrors(error)).forEach(([name, message]) => setError(name as keyof DonorProfileValues, { message })),
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">Create a donor profile to set availability and opt into discovery. You stay in control of every consent.</p>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
        <FieldSelect label="Blood group" required options={BLOOD_GROUPS.map((g) => ({ value: g, label: g }))} {...register("blood_group")} error={errors.blood_group?.message} />
        <FieldSelect label="Preferred contact method" options={CONTACT_METHODS} {...register("preferred_contact_method")} error={errors.preferred_contact_method?.message} />
        <FieldInput label="City" required {...register("city")} error={errors.city?.message} />
        <FieldInput label="State" required {...register("state")} error={errors.state?.message} />
        <FieldInput label="District" {...register("district")} error={errors.district?.message} />
        <FieldInput label="Locality" {...register("locality")} error={errors.locality?.message} />
        <FieldInput label="PIN code" {...register("pincode")} error={errors.pincode?.message} />
        <div className="grid grid-cols-2 gap-3">
          <FieldInput label="Latitude (optional)" type="number" step="any" {...register("latitude")} error={errors.latitude?.message} />
          <FieldInput label="Longitude (optional)" type="number" step="any" {...register("longitude")} error={errors.longitude?.message} />
        </div>
        <FieldCheckbox label="Show me in donor discovery (optional, can be changed later)" {...register("consent_to_discovery")} error={errors.consent_to_discovery?.message} className="sm:col-span-2" />
        <FieldCheckbox label="Notify me about nearby emergency requests" {...register("consent_to_notifications")} error={errors.consent_to_notifications?.message} className="sm:col-span-2" />
        {mutation.isError && <div className="sm:col-span-2"><Alert variant="error">{errorMessage(mutation.error)}</Alert></div>}
        <div className="sm:col-span-2"><button type="submit" className="btn-primary" disabled={mutation.isPending}>{mutation.isPending ? "Creating…" : "Create donor profile"}</button></div>
      </form>
      <CompatibilityWarning compact />
    </div>
  );
}

function AvailabilityHistory() {
  const query = useAvailabilityHistory();
  if (query.isPending) return <LoadingState label="Loading availability history…" />;
  if (query.isError) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  if (!query.data?.length) return <p className="text-sm text-gray-500">No availability changes recorded.</p>;
  return (
    <ul className="divide-y divide-gray-100">
      {query.data.slice(0, 8).map((item, index) => (
        <li key={index} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
          <span><StatusBadge value={item.previous} /> <span className="mx-1 text-gray-400">→</span> <StatusBadge value={item.current} /></span>
          <span className="text-xs text-gray-500">{formatDateTime(item.created_at)}</span>
        </li>
      ))}
    </ul>
  );
}

function NotificationPreferences() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, refetch, error } = usePrivacy();
  const [notice, setNotice] = useState("");
  const keysToShow = [
    { key: "allow_nearby_request_notifications", label: "Nearby emergency requests" },
    { key: "email_notifications", label: "Email notifications" },
    { key: "sms_notifications", label: "SMS notifications" },
    { key: "browser_push", label: "Browser notifications" },
  ] as const;

  const mutation = useMutation({
    mutationFn: (payload: Record<string, boolean>) => api.patch("/privacy/", payload),
    onSuccess: () => {
      setNotice("Preferences saved.");
      queryClient.invalidateQueries({ queryKey: keys.privacy });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  if (isPending) return <LoadingState label="Loading notification preferences…" />;
  if (isError) return <ErrorState error={error} retry={() => refetch()} />;
  const prefs = data?.preferences;
  if (!prefs) return <p className="text-sm text-gray-500">Preferences unavailable.</p>;

  return (
    <div className="space-y-3">
      {keysToShow.map(({ key, label }) => (
        <label key={key} className="flex items-center justify-between gap-4 rounded-lg border border-gray-100 px-4 py-3 text-sm">
          <span className="text-charcoal-800">{label}</span>
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-gray-300 text-blood-800 focus:ring-blood-700"
            checked={Boolean(prefs[key])}
            onChange={(event) => mutation.mutate({ [key]: event.target.checked })}
            disabled={mutation.isPending}
          />
        </label>
      ))}
      {notice && <p role="status" className="text-xs text-gray-600">{notice}</p>}
    </div>
  );
}

function DonationSnapshot() {
  const { data, isPending, isError, error, refetch } = useDonationSummary();
  if (isPending) return <LoadingState label="Loading donation summary…" />;
  if (isError) return <ErrorState error={error} retry={() => refetch()} />;
  return (
    <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
      <div><p className="text-xs text-gray-500">Total</p><p className="text-xl font-bold">{data?.total ?? 0}</p></div>
      <div><p className="text-xs text-gray-500">Confirmed</p><p className="text-xl font-bold">{data?.institution_confirmed ?? 0}</p></div>
      <div><p className="text-xs text-gray-500">Self-reported</p><p className="text-xl font-bold">{data?.self_reported ?? 0}</p></div>
      <div><p className="text-xs text-gray-500">Last donation</p><p className="text-sm font-semibold">{data?.last_donation_date ? formatDateTime(data.last_donation_date) : "—"}</p></div>
      {data?.note && <p className="col-span-full text-xs text-gray-500">{data.note}</p>}
    </div>
  );
}

export function DonorDashboard() {
  const query = useMyDonorProfile();
  if (query.isPending) return <LoadingState label="Loading donor profile…" />;
  if (query.isError) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const profile = query.data;

  return (
    <div className="space-y-6">
      <section className="card p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <HeartHandshake className="h-5 w-5 text-blood-700" aria-hidden="true" />
          <h2 className="text-lg font-bold text-charcoal-900">Donor profile &amp; availability</h2>
        </div>
        {profile ? <AvailabilityControl profile={profile} /> : <CreateDonorProfile />}
        <p className="mt-4 text-xs text-gray-500">{profile ? `${profile.donor_identifier} · ${humanize(profile.verification_status)}` : "A profile is not proof of medical eligibility."}</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-charcoal-900"><History className="h-5 w-5 text-blood-700" /> Availability history</h2>
          <AvailabilityHistory />
        </section>
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-charcoal-900"><CheckCircle2 className="h-5 w-5 text-blood-700" /> Notification preferences</h2>
          <NotificationPreferences />
        </section>
      </div>

      <section className="card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-bold text-charcoal-900">Donation snapshot</h2>
        <DonationSnapshot />
        {!profile && <div className="mt-4"><EmptyState title="No donor profile yet" description="Create one above to become discoverable." /></div>}
      </section>
    </div>
  );
}
