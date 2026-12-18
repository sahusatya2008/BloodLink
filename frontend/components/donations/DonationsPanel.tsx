"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Alert, EmptyState, ErrorState, LoadingState, Pagination, StatusBadge } from "@/components/ui/Primitives";
import { FieldInput, FieldSelect, FieldTextarea } from "@/components/ui/Fields";
import { api, errorMessage, fieldErrors, keys } from "@/lib/api";
import { useDonationSummary, useDonations } from "@/lib/hooks";
import type { DonationRecord } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

const donationSchema = z.object({
  donation_date: z.string().min(1, "Choose a donation date").refine((v) => new Date(v).getTime() <= Date.now(), "Date cannot be in the future"),
  donation_type: z.enum(["whole_blood", "red_blood_cells", "plasma", "platelets"]),
  institution_name: z.string().trim().min(2, "Hospital or blood bank name is required"),
  note: z.string().max(1000).optional(),
});
type DonationValues = z.infer<typeof donationSchema>;

function AddDonationForm() {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm<DonationValues>({
    resolver: zodResolver(donationSchema),
    defaultValues: { donation_date: new Date().toISOString().slice(0, 10), donation_type: "whole_blood", institution_name: "", note: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: DonationValues) => api.post<DonationRecord>("/donations/", values),
    onSuccess: () => {
      setNotice("Donation recorded as self-reported. An institution can confirm it later.");
      reset();
      queryClient.invalidateQueries({ queryKey: keys.donations });
      queryClient.invalidateQueries({ queryKey: keys.donationSummary });
    },
    onError: (error) => {
      setNotice(errorMessage(error));
      Object.entries(fieldErrors(error)).forEach(([name, message]) => setError(name as keyof DonationValues, { message }));
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4" noValidate>
      {notice && <Alert variant="info">{notice}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldInput label="Donation date" type="date" max={new Date().toISOString().slice(0, 10)} {...register("donation_date")} error={errors.donation_date?.message} />
        <FieldSelect label="Donation type" options={[
          { value: "whole_blood", label: "Whole blood" },
          { value: "red_blood_cells", label: "Red blood cells" },
          { value: "plasma", label: "Plasma" },
          { value: "platelets", label: "Platelets" },
        ]} {...register("donation_type")} error={errors.donation_type?.message} />
        <FieldInput label="Hospital / blood bank" className="sm:col-span-2" {...register("institution_name")} error={errors.institution_name?.message} />
        <FieldTextarea label="Note (optional)" className="sm:col-span-2" {...register("note")} error={errors.note?.message} />
      </div>
      <button type="submit" className="btn-primary" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Add donation record"}</button>
    </form>
  );
}

export function DonationsPanel() {
  const summary = useDonationSummary();
  const list = useDonations();
  const [page, setPage] = useState(1);
  const params = { page, page_size: 10 };

  const query = useDonationsPage(params);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="card p-4"><p className="text-xs text-gray-500">Total</p><p className="text-2xl font-bold">{summary.data?.total ?? 0}</p></div>
        <div className="card p-4"><p className="text-xs text-gray-500">Confirmed</p><p className="text-2xl font-bold">{summary.data?.institution_confirmed ?? 0}</p></div>
        <div className="card p-4"><p className="text-xs text-gray-500">Self-reported</p><p className="text-2xl font-bold">{summary.data?.self_reported ?? 0}</p></div>
        <div className="card p-4"><p className="text-xs text-gray-500">Last donation</p><p className="mt-1 text-sm font-semibold">{summary.data?.last_donation_date ? formatDate(summary.data.last_donation_date) : "—"}</p></div>
      </div>
      {summary.data?.note && <p className="text-xs text-gray-500">{summary.data.note}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-bold text-charcoal-900">Donation history</h2>
          {list.isError && <ErrorState error={list.error} retry={() => list.refetch()} />}
          {query.isPending && <LoadingState label="Loading donations…" />}
          {query.isError && <ErrorState error={query.error} retry={() => query.refetch()} />}
          {query.isSuccess && !query.data?.items.length && (
            <EmptyState title="No donation records" description="Add your first donation below. Self-reported records are not verified medical eligibility." />
          )}
          {query.isSuccess && Boolean(query.data?.items.length) && (
            <>
              <ul className="divide-y divide-gray-100">
                {query.data?.items.map((donation) => (
                  <li key={donation.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-charcoal-900">{donation.hospital_name || donation.institution_name || "Institution not named"}</p>
                      <p className="text-xs text-gray-500">{formatDate(donation.donation_date)} · {donation.donation_type.replace(/_/g, " ")}</p>
                    </div>
                    <StatusBadge value={donation.verification_status} />
                  </li>
                ))}
              </ul>
              <Pagination
                page={page}
                count={query.data?.pagination?.count ?? 0}
                pageSize={query.data?.pagination?.page_size ?? 10}
                onPage={setPage}
              />
            </>
          )}
        </section>

        <section className="card h-fit p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-bold text-charcoal-900">Record a donation</h2>
          <AddDonationForm />
        </section>
      </div>
    </div>
  );
}

/** Paginated variant kept local to this panel (avoids duplicating the base hook). */
function useDonationsPage(params: Record<string, string | number>) {
  return useQuery({
    queryKey: [...keys.donations, params],
    queryFn: async () => {
      const res = await api.request<DonationRecord[]>("/donations/", { method: "GET", params });
      return { items: res.data || [], pagination: res.pagination || null };
    },
  });
}
