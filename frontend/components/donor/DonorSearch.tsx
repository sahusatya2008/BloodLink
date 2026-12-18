"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Crosshair, MapPinned, Search, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Alert, CompatibilityWarning, EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/Primitives";
import { FieldCheckbox, FieldInput, FieldSelect } from "@/components/ui/Fields";
import { api, errorMessage, keys } from "@/lib/api";
import { BLOOD_GROUPS, RADII_KM } from "@/lib/constants";
import { useBloodGroups, useCompatibility, useDonorSearch } from "@/lib/hooks";
import { contactRequestSchema, type ContactRequestValues } from "@/lib/schemas";
import type { DonorSearchResult } from "@/lib/types";
import { useAuth } from "@/providers/AppProviders";

const searchSchema = z.object({
  city: z.string().trim().optional(),
  blood_group: z.string().optional(),
  radius_km: z.number().refine((v) => (RADII_KM as readonly number[]).includes(v), "Choose a supported radius"),
  use_compatible_groups: z.boolean(),
});
type SearchValues = z.infer<typeof searchSchema>;

type Coordinates = { latitude: number; longitude: number };

/**
 * Placeholder retained for a future map integration. The list view is the
 * supported experience: no map provider is configured in this deployment.
 */
export function MapPlaceholder({ active = false }: { active?: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center">
      <MapPinned className="h-6 w-6 text-gray-400" aria-hidden="true" />
      <p className="mt-2 text-sm font-semibold text-charcoal-800">List view is active</p>
      <p className="mt-1 max-w-md text-xs text-gray-500">
        A map provider is not configured, so results are shown as a privacy-safe list only.
        {active ? " Map rendering is unavailable in this environment." : ""}
      </p>
    </div>
  );
}

function DonorCard({ donor, onContact }: { donor: DonorSearchResult; onContact: (id: string) => void }) {
  return (
    <li className="card flex flex-col gap-4 p-5 transition-shadow hover:shadow-lift sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blood-50 text-sm font-bold text-blood-800" aria-hidden="true">
          {donor.blood_group}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-charcoal-900">{donor.display}</p>
            <StatusBadge value={donor.availability} />
            {donor.verification_indicator === "verified" && (
              <span className="badge-green"><ShieldCheck className="h-3 w-3" aria-hidden="true" /> Verified</span>
            )}
          </div>
          <p className="mt-1 text-sm text-gray-600">
            {donor.blood_group} · {donor.locality || donor.city}
            {donor.city && donor.locality !== donor.city ? `, ${donor.city}` : ""}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {donor.approx_distance_km != null ? `Approx. ${donor.approx_distance_km} km away` : "Distance unavailable"} · {donor.donor_identifier}
          </p>
          {donor.note && <p className="mt-2 text-xs italic text-gray-500">{donor.note}</p>}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {donor.contact_request_available ? (
          <button type="button" onClick={() => onContact(donor.donor_id)} className="btn-primary sm:px-3">
            Request contact
          </button>
        ) : (
          <span className="text-xs text-gray-500">Contact requests disabled</span>
        )}
      </div>
    </li>
  );
}

function ContactDialog({
  donorId,
  onClose,
}: {
  donorId: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<ContactRequestValues>({
    resolver: zodResolver(contactRequestSchema),
    defaultValues: { donor_id: donorId, emergency_request_id: "", message: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: ContactRequestValues) =>
      api.post("/messages/contact-requests/", {
        donor_id: values.donor_id,
        ...(values.emergency_request_id ? { emergency_request_id: values.emergency_request_id } : {}),
        message: values.message || "",
      }),
    onSuccess: () => {
      setDone(true);
      queryClient.invalidateQueries({ queryKey: keys.contactRequests("sent") });
    },
    onError: (error) => setServerError(errorMessage(error)),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-950/60 p-4" role="presentation" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-dialog-title"
        className="card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="contact-dialog-title" className="text-lg font-bold">Request contact</h2>
            <p className="mt-1 text-sm text-gray-600">The donor must accept before any contact details are shared.</p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost p-2" aria-label="Close dialog"><X className="h-5 w-5" /></button>
        </div>
        {done ? (
          <Alert variant="success" title="Request sent">
            Your contact request is pending. You&apos;ll see the donor&apos;s response in Contact requests.
            <div className="mt-4"><button type="button" className="btn-primary" onClick={onClose}>Done</button></div>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4" noValidate>
            <FieldInput
              label="Donor ID"
              required
              {...register("donor_id")}
              error={errors.donor_id?.message}
              hint="Prefilled from the selected search result. The donor must accept before any contact details are shared."
            />
            <FieldInput
              label="Related request ID (optional)"
              {...register("emergency_request_id")}
              error={errors.emergency_request_id?.message}
            />
            <FieldInput label="Message" {...register("message")} error={errors.message?.message} placeholder="Briefly explain why you are reaching out" />
            {serverError && <Alert variant="error">{serverError}</Alert>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={mutation.isPending}>
                {mutation.isPending ? "Sending…" : "Send request"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function DonorSearch({ heading = "Find a donor" }: { heading?: string }) {
  const { isAuthenticated } = useAuth();
  const [submitted, setSubmitted] = useState<SearchValues | null>(null);
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [geoError, setGeoError] = useState("");
  const [locating, setLocating] = useState(false);
  const [contactDonor, setContactDonor] = useState<string | null>(null);
  const { data: groups } = useBloodGroups();
  const groupCodes = groups?.items?.length ? groups.items.map((g) => g.code) : BLOOD_GROUPS;

  const form = useForm<SearchValues>({
    resolver: zodResolver(searchSchema),
    defaultValues: { city: "", blood_group: "", radius_km: 25, use_compatible_groups: false },
  });
  const bloodGroup = form.watch("blood_group");
  const compatible = form.watch("use_compatible_groups");

  const params = useMemo(() => {
    if (!submitted) return null;
    return {
      radius_km: submitted.radius_km,
      ...(submitted.city ? { city: submitted.city } : {}),
      ...(submitted.blood_group ? { blood_group: submitted.blood_group } : {}),
      ...(submitted.use_compatible_groups ? { use_compatible_groups: true } : {}),
      ...(coords ? { latitude: coords.latitude, longitude: coords.longitude } : {}),
      limit: 50,
    };
  }, [submitted, coords]);

  const query = useDonorSearch(params || {}, Boolean(params));
  const compatibility = useCompatibility("red_blood_cells", compatible && bloodGroup ? bloodGroup : undefined);

  function requestLocation() {
    if (!("geolocation" in navigator)) {
      setGeoError("Location is not supported by this browser. Search by city instead.");
      return;
    }
    setGeoError("");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setLocating(false);
      },
      (error) => {
        setGeoError(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was declined. City search works without it."
            : "Could not determine your location. You can still search by city.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  const onSearch = useCallback((values: SearchValues) => {
    if (!values.city && !coords) {
      form.setError("city", { message: "Enter a city or enable location (optional)" });
      return;
    }
    setSubmitted(values);
  }, [coords, form]);

  return (
    <div className="space-y-6">
      <div>
        {heading && <h2 className="text-xl font-bold text-charcoal-900">{heading}</h2>}
        <p className="mt-1 text-sm text-gray-600">
          Search only shows donors who explicitly opted in. Exact contact details and coordinates are never displayed.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSearch)} className="card p-5 sm:p-6" noValidate>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FieldInput
            label="City"
            autoComplete="address-level2"
            placeholder="e.g. Pune"
            {...form.register("city")}
            error={form.formState.errors.city?.message}
          />
          <FieldSelect
            label="Blood group"
            options={groupCodes.map((code) => ({ value: code, label: code }))}
            {...form.register("blood_group")}
            error={form.formState.errors.blood_group?.message}
          />
          <FieldSelect
            label="Radius"
            options={RADII_KM.map((r) => ({ value: String(r), label: `${r} km` }))}
            {...form.register("radius_km", { valueAsNumber: true })}
            error={form.formState.errors.radius_km?.message}
          />
          <div className="flex items-end">
            <button type="submit" className="btn-primary w-full">
              <Search className="h-4 w-4" aria-hidden="true" /> Search donors
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4 border-t border-gray-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <FieldCheckbox
              label="Include compatible blood groups (informational only)"
              {...form.register("use_compatible_groups")}
              error={form.formState.errors.use_compatible_groups?.message}
            />
            <button
              type="button"
              onClick={requestLocation}
              disabled={locating}
              className="btn-secondary py-2 text-xs"
              aria-describedby="geo-hint"
            >
              <Crosshair className="h-4 w-4" aria-hidden="true" />
              {locating ? "Locating…" : coords ? "Refresh my location" : "Use my location (optional)"}
            </button>
            <p id="geo-hint" className="field-hint">
              {coords
                ? `Location shared: ${coords.latitude.toFixed(2)}, ${coords.longitude.toFixed(2)}. You can remove it by searching by city alone.`
                : "Permission is optional. City-only search works without sharing your location."}
            </p>
            {geoError && <p className="field-error" role="status">{geoError}</p>}
          </div>
          {compatible && bloodGroup && compatibility.data?.compatible_donor_groups && (
            <div className="rounded-lg bg-blood-50 px-4 py-3 text-sm text-blood-900">
              <p className="font-semibold">Possible donor groups for {bloodGroup}:</p>
              <p className="mt-1">{compatibility.data.compatible_donor_groups.join(", ") || "No groups listed"}</p>
            </div>
          )}
        </div>
        <div className="mt-4"><CompatibilityWarning compact /></div>
      </form>

      <MapPlaceholder active />

      {!params && (
        <EmptyState
          title="Start with a city or your location"
          description="Choose a city, optionally add a blood group and radius, then search. Location sharing is never required."
        />
      )}

      {params && query.isPending && <LoadingState label="Searching consented donors…" />}
      {params && query.isError && <ErrorState error={query.error} retry={() => query.refetch()} />}
      {params && query.isSuccess && Array.isArray(query.data?.results) && (
        <div className="space-y-4">
          {query.data.message && <Alert variant="info">{query.data.message}</Alert>}
          <div className="flex items-center justify-between text-sm text-gray-600">
            <p>
              <strong className="text-charcoal-900">{query.data.count}</strong> potential donor{query.data.count === 1 ? "" : "s"}{" "}
              {query.data.distance_available === false ? "in this city" : `within ${params.radius_km} km`}
            </p>
            <p className="hidden sm:block">Privacy-safe results</p>
          </div>
          {query.data.results.length === 0 ? (
            <EmptyState
              title="No donors found in this area"
              description="Try a larger radius, a different city, or include compatible blood groups."
            />
          ) : (
            <ul className="space-y-3">
              {query.data.results.map((donor) => (
                <DonorCard
                  key={donor.donor_id}
                  donor={donor}
                  onContact={(id) => (isAuthenticated ? setContactDonor(id) : undefined)}
                />
              ))}
            </ul>
          )}
          {!isAuthenticated && (
            <Alert variant="info">
              <Link href="/login" className="link">Sign in</Link> to request contact with a donor. Requests require the donor&apos;s approval.
            </Alert>
          )}
        </div>
      )}

      <Alert variant="info" title="About these results">
        Donors shown here have opted into discovery. A profile is not medical eligibility, and no phone number, email, or exact address is shown.
        {compatibility.data?.warning ? ` ${compatibility.data.warning}` : ""}
      </Alert>

      {contactDonor && <ContactDialog donorId={contactDonor} onClose={() => setContactDonor(null)} />}
    </div>
  );
}
