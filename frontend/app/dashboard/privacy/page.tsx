"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Alert, ErrorState, LoadingState, PageHeader } from "@/components/ui/Primitives";
import { api, errorMessage, keys } from "@/lib/api";
import { CONSENT_PURPOSES } from "@/lib/constants";
import { usePrivacy } from "@/lib/hooks";
import { formatDateTime } from "@/lib/utils";

const PREFERENCE_LABELS: Record<string, { label: string; hint: string }> = {
  show_approximate_distance: { label: "Show approximate distance in search", hint: "Only a rounded distance is ever shown, never your exact location." },
  allow_contact_requests: { label: "Allow contact requests", hint: "Other users can ask to contact you; you still approve each request." },
  allow_nearby_request_notifications: { label: "Nearby request notifications", hint: "Tell me about emergency requests near my saved location." },
  email_notifications: { label: "Email notifications", hint: "Account and request updates by email." },
  sms_notifications: { label: "SMS notifications", hint: "Requires a verified phone number." },
  browser_push: { label: "Browser push", hint: "Requires browser permission." },
  data_processing_consent: { label: "Core data processing", hint: "Required for the service to operate. Withdrawing it disables your account features." },
};

export default function PrivacyPage() {
  const query = usePrivacy();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const savePreference = useMutation({
    mutationFn: (patch: Record<string, boolean>) => api.patch("/privacy/", patch),
    onSuccess: () => {
      setNotice("Privacy preference saved.");
      queryClient.invalidateQueries({ queryKey: keys.privacy });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const setConsent = useMutation({
    mutationFn: ({ purpose, granted }: { purpose: string; granted: boolean }) =>
      api.post("/privacy/consents/", { purpose, granted }),
    onSuccess: () => {
      setNotice("Consent updated and applied immediately.");
      queryClient.invalidateQueries({ queryKey: keys.privacy });
      queryClient.invalidateQueries({ queryKey: keys.donorProfile });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const revokeAll = useMutation({
    mutationFn: () => api.delete("/privacy/consents/"),
    onSuccess: () => {
      setNotice("All consent withdrawn. You are excluded from discovery and notifications.");
      queryClient.invalidateQueries({ queryKey: keys.privacy });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const exportData = useMutation({
    mutationFn: () => api.get<Record<string, unknown>>("/privacy/data-export/"),
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "bloodlink-data-export.json";
      link.click();
      URL.revokeObjectURL(url);
      setNotice("Your data export has been downloaded.");
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const preferences = (query.data?.preferences || {}) as unknown as Record<string, boolean>;
  const consents = new Map((query.data?.consents || []).map((item) => [item.purpose, item]));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Privacy"
        title="Privacy & consent"
        description="You decide what is shared. Changes apply immediately, and withdrawing discovery consent removes you from search results."
      />

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {query.isPending && <LoadingState label="Loading your privacy settings…" />}
      {query.isError && <ErrorState error={query.error} retry={() => query.refetch()} />}

      {query.isSuccess && (
        <>
          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal-900">
              <ShieldCheck className="h-5 w-5 text-blood-700" aria-hidden="true" /> Preferences
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Consent record version {preferences.consent_version || "v1.0"}.
            </p>
            <ul className="mt-5 divide-y divide-gray-100">
              {Object.entries(PREFERENCE_LABELS).map(([key, { label, hint }]) => (
                <li key={key} className="flex items-start justify-between gap-4 py-4">
                  <div>
                    <p className="text-sm font-semibold text-charcoal-900">{label}</p>
                    <p className="mt-0.5 text-xs text-gray-500">{hint}</p>
                  </div>
                  <label className="relative inline-flex cursor-pointer items-center">
                    <input
                      type="checkbox"
                      className="peer sr-only"
                      checked={Boolean(preferences[key])}
                      onChange={(event) => savePreference.mutate({ [key]: event.target.checked })}
                      aria-label={label}
                    />
                    <span className="h-6 w-11 rounded-full bg-gray-200 transition-colors peer-checked:bg-blood-700 peer-focus-visible:ring-2 peer-focus-visible:ring-blood-400" />
                    <span className="absolute left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="text-lg font-bold text-charcoal-900">Consent ledger</h2>
            <p className="mt-1 text-sm text-gray-600">
              Each purpose is recorded with a timestamp. Withdrawal takes effect immediately.
            </p>
            <ul className="mt-5 space-y-3">
              {CONSENT_PURPOSES.map(({ value, label }) => {
                const record = consents.get(value);
                const granted = Boolean(record?.granted);
                return (
                  <li key={value} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 p-4">
                    <div>
                      <p className="text-sm font-semibold text-charcoal-900">{label}</p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {record
                          ? granted
                            ? `Granted ${formatDateTime(record.granted_at)}`
                            : `Withdrawn ${formatDateTime(record.revoked_at)}`
                          : "Not recorded yet"}
                      </p>
                    </div>
                    <button
                      type="button"
                      className={granted ? "btn-secondary py-2 text-xs" : "btn-primary py-2 text-xs"}
                      onClick={() => setConsent.mutate({ purpose: value, granted: !granted })}
                      disabled={setConsent.isPending}
                    >
                      {granted ? "Withdraw" : "Grant"}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => revokeAll.mutate()} disabled={revokeAll.isPending}>
                Withdraw all consent
              </button>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="text-lg font-bold text-charcoal-900">Your data</h2>
            <p className="mt-1 text-sm text-gray-600">
              Export a machine-readable copy of the data BLOODLINK holds about you.
            </p>
            <button type="button" className="btn-primary mt-4" onClick={() => exportData.mutate()} disabled={exportData.isPending}>
              <Download className="h-4 w-4" aria-hidden="true" /> {exportData.isPending ? "Preparing…" : "Download data export"}
            </button>
          </section>
        </>
      )}
    </div>
  );
}
