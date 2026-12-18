"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, CompatibilityWarning, EmergencyDisclaimer } from "@/components/ui/Primitives";
import { FieldCheckbox, FieldInput, FieldSelect, FieldTextarea } from "@/components/ui/Fields";
import { api, fieldErrors, keys } from "@/lib/api";
import { BLOOD_GROUPS, COMPONENT_TYPES, REQUEST_PRIORITIES } from "@/lib/constants";
import { useBloodGroups } from "@/lib/hooks";
import { emergencyRequestSchema, type EmergencyRequestValues } from "@/lib/schemas";
import type { EmergencyRequest } from "@/lib/types";
import { fromLocalInputValue, toLocalInputValue } from "@/lib/utils";

/** A draft is saved first; publishing/moderation happens on submit. */
export function EmergencyRequestForm() {
  const queryClient = useQueryClient();
  const [created, setCreated] = useState<EmergencyRequest | null>(null);
  // blood_group is a UUID foreign key in the API; the form uses codes like "O+".
  const { data: groups } = useBloodGroups();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<EmergencyRequestValues>({
    resolver: zodResolver(emergencyRequestSchema),
    defaultValues: {
      blood_group: "O+",
      component_type: "red_blood_cells",
      required_units: 1,
      required_by: toLocalInputValue(),
      priority: "urgent",
      consent_confirmed: false as unknown as true,
    },
  });

  const mutation = useMutation({
    mutationFn: (values: EmergencyRequestValues) => {
      const bloodGroupId = groups?.items.find((group) => group.code === values.blood_group)?.id;
      if (!bloodGroupId) throw new Error("Blood group list is not available yet. Please retry in a moment.");
      return api.post<EmergencyRequest>("/emergency-requests/", {
        ...values,
        blood_group: bloodGroupId,
        required_by: fromLocalInputValue(values.required_by),
        latitude: values.latitude ? Number(values.latitude) : undefined,
        longitude: values.longitude ? Number(values.longitude) : undefined,
        additional_information: values.additional_information || "",
      });
    },
    onSuccess: (data) => {
      setCreated(data);
      queryClient.invalidateQueries({ queryKey: keys.requests });
    },
    onError: (error) => {
      const fields = fieldErrors(error);
      Object.entries(fields).forEach(([name, message]) => setError(name as keyof EmergencyRequestValues, { message }));
    },
  });

  if (created) {
    return (
      <div className="space-y-5">
        <Alert variant="success" title="Draft request saved">
          Reference <strong>{created.reference}</strong>. Review the details below, then submit it for moderation.
        </Alert>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/requests?request=${created.id}`} className="btn-primary">View request</Link>
          <Link href="/dashboard/requests" className="btn-secondary">All requests</Link>
        </div>
        <EmergencyDisclaimer />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <EmergencyDisclaimer />

      <form className="card divide-y divide-gray-100" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
        <div className="p-5 sm:p-6">
          <h2 className="text-lg font-bold text-charcoal-900">What is needed</h2>
          <p className="mt-1 text-sm text-gray-600">Details about the blood requirement and timing.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <FieldSelect label="Blood group" required options={BLOOD_GROUPS.map((g) => ({ value: g, label: g }))} {...register("blood_group")} error={errors.blood_group?.message} />
            <FieldSelect label="Component" required options={COMPONENT_TYPES} {...register("component_type")} error={errors.component_type?.message} />
            <FieldInput label="Units required" type="number" min={1} max={50} required {...register("required_units", { valueAsNumber: true })} error={errors.required_units?.message} />
            <FieldInput label="Needed by" type="datetime-local" required {...register("required_by")} error={errors.required_by?.message} hint="Use the hospital's requested time." />
            <FieldSelect label="Priority" options={REQUEST_PRIORITIES} {...register("priority")} error={errors.priority?.message} />
          </div>
          <div className="mt-5"><CompatibilityWarning compact /></div>
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="text-lg font-bold text-charcoal-900">Where to deliver</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <FieldInput label="Hospital name" required className="sm:col-span-2" {...register("hospital_name")} error={errors.hospital_name?.message} />
            <FieldTextarea label="Hospital address" required className="sm:col-span-2" {...register("hospital_address")} error={errors.hospital_address?.message} />
            <FieldInput label="City" required {...register("city")} error={errors.city?.message} />
            <FieldInput label="District" {...register("district")} error={errors.district?.message} />
            <FieldInput label="State" required {...register("state")} error={errors.state?.message} />
            <FieldInput label="Latitude (optional)" type="number" step="any" {...register("latitude")} error={errors.latitude?.message} />
            <FieldInput label="Longitude (optional)" type="number" step="any" {...register("longitude")} error={errors.longitude?.message} />
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="text-lg font-bold text-charcoal-900">Who to contact</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <FieldInput label="Contact person" required {...register("contact_person")} error={errors.contact_person?.message} />
            <FieldInput label="Contact phone" type="tel" inputMode="numeric" required placeholder="10-digit mobile number" {...register("contact_phone")} error={errors.contact_phone?.message} />
            <FieldTextarea label="Additional information" className="sm:col-span-2" maxLength={1000} {...register("additional_information")} error={errors.additional_information?.message} />
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <FieldCheckbox
            required
            {...register("consent_confirmed")}
            error={errors.consent_confirmed?.message}
            label={
              <span>
                I confirm that the information is accurate, I am authorized to post this request, and I understand BLOODLINK is not an emergency
                service. Contact details will only be shared after a donor accepts a contact request.
              </span>
            }
          />
          {mutation.isError && (
            <Alert variant="error" className="mt-4">
              {mutation.error instanceof Error ? mutation.error.message : "Could not save the request."}
            </Alert>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" className="btn-primary" disabled={isSubmitting || mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save draft request"}
            </button>
            <span className="flex items-center gap-1.5 text-xs text-gray-500">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" /> You can submit it after reviewing.
            </span>
          </div>
        </div>
      </form>
    </div>
  );
}
