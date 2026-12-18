"use client";

/**
 * Admin console. Role gating here is convenience only: the Django API
 * re-checks roles for every /admin/, /analytics/ and audit endpoint.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, FileWarning, ScrollText, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { FieldInput, FieldSelect } from "@/components/ui/Fields";
import { Alert, BarChart, Container, EmptyState, ErrorState, LoadingState, PageHeader, StatCard, StatusBadge } from "@/components/ui/Primitives";
import { api, errorMessage, keys } from "@/lib/api";
import { useAdminReports, useAnalytics, useAuditLogs } from "@/lib/hooks";
import { formatDateTime, humanize } from "@/lib/utils";

function AdminConsole() {
  const queryClient = useQueryClient();
  const analytics = useAnalytics();
  const reports = useAdminReports();
  const auditLogs = useAuditLogs();
  const [notice, setNotice] = useState("");
  const [donorId, setDonorId] = useState("");
  const [decision, setDecision] = useState("approved");
  const [note, setNote] = useState("");

  const resolveReport = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.post(`/admin/reports/${id}/resolve/`, { status, note: "" }),
    onSuccess: () => {
      setNotice("Report updated.");
      queryClient.invalidateQueries({ queryKey: keys.reports });
      queryClient.invalidateQueries({ queryKey: keys.analytics });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const verifyDonor = useMutation({
    mutationFn: () =>
      api.post(`/admin/donors/${donorId.trim()}/verify/`, {
        approved: decision === "approved",
        note,
      }),
    onSuccess: () => {
      setNotice("Verification decision recorded.");
      setDonorId("");
      setNote("");
      queryClient.invalidateQueries({ queryKey: keys.analytics });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const data = analytics.data;

  return (
    <Container className="py-8 lg:py-10">
      <PageHeader
        eyebrow="Admin console"
        title="Moderation & analytics"
        description="Live aggregates from the database. Actions are recorded in the audit log."
      />

      {notice && <Alert variant="info" className="mb-6">{notice}</Alert>}

      {analytics.isPending && <LoadingState label="Loading analytics…" />}
      {analytics.isError && <ErrorState error={analytics.error} retry={() => analytics.refetch()} />}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Users" value={data.users.total} hint={`${data.users.signups_last_7_days} joined in the last 7 days`} />
            <StatCard label="Discoverable donors" value={data.users.discoverable_donors} hint={`${data.users.registered_donors} donor profiles total`} />
            <StatCard label="Active requests" value={data.requests.active} hint={`${data.requests.total} requests all-time`} />
            <StatCard label="Open reports" value={data.moderation.open_reports} hint={`${data.moderation.pending_verifications} verifications pending`} />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <BarChart
              label="Requests by blood group"
              data={data.requests.by_blood_group.map((row) => ({ label: row.blood_group__code || "Unknown", value: row.total }))}
            />
            <BarChart
              label="Requests by status"
              data={data.requests.by_status.map((row) => ({ label: humanize(row.status), value: row.total }))}
            />
            <BarChart
              label="Notification deliveries"
              data={Object.entries(data.notifications.by_state).map(([state, total]) => ({ label: humanize(state), value: total }))}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal-900">
                <ShieldCheck className="h-5 w-5 text-blood-700" aria-hidden="true" /> Verify a donor
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                Verification is a trust indicator only; it is not medical eligibility. Paste the donor profile ID from a verification request.
              </p>
              <form
                className="mt-4 space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (donorId.trim()) verifyDonor.mutate();
                }}
              >
                <FieldInput label="Donor profile ID" required value={donorId} onChange={(event) => setDonorId(event.target.value)} placeholder="UUID" />
                <FieldSelect
                  label="Decision"
                  options={[
                    { value: "approved", label: "Approve (verified)" },
                    { value: "rejected", label: "Reject" },
                  ]}
                  value={decision}
                  onChange={(event) => setDecision(event.target.value)}
                />
                <FieldInput label="Note" value={note} onChange={(event) => setNote(event.target.value)} />
                <button type="submit" className="btn-primary" disabled={verifyDonor.isPending || !donorId.trim()}>
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" /> Record decision
                </button>
              </form>
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal-900">
                <FileWarning className="h-5 w-5 text-blood-700" aria-hidden="true" /> User reports
              </h2>
              {reports.isPending && <LoadingState label="Loading reports…" />}
              {reports.isError && <ErrorState error={reports.error} retry={() => reports.refetch()} />}
              {reports.isSuccess && !reports.data?.items.length && <EmptyState title="No reports" description="Nothing has been reported." />}
              {reports.isSuccess && Boolean(reports.data?.items.length) && (
                <ul className="mt-4 divide-y divide-gray-100">
                  {reports.data?.items.slice(0, 8).map((report) => (
                    <li key={report.id} className="py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge value={report.status} />
                        <span className="text-xs text-gray-500">{humanize(report.subject_type)} · {formatDateTime(report.created_at)}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-charcoal-900">{report.reason}</p>
                      {report.details && <p className="mt-0.5 line-clamp-2 text-xs text-gray-600">{report.details}</p>}
                      {report.status === "open" && (
                        <div className="mt-2 flex gap-2">
                          <button type="button" className="btn-secondary py-1.5 text-xs" onClick={() => resolveReport.mutate({ id: report.id, status: "resolved" })} disabled={resolveReport.isPending}>
                            Resolve
                          </button>
                          <button type="button" className="btn-ghost py-1.5 text-xs" onClick={() => resolveReport.mutate({ id: report.id, status: "dismissed" })} disabled={resolveReport.isPending}>
                            Dismiss
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="card mt-6 p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal-900">
              <ScrollText className="h-5 w-5 text-blood-700" aria-hidden="true" /> Recent audit entries
            </h2>
            {auditLogs.isPending && <LoadingState label="Loading audit log…" />}
            {auditLogs.isError && <ErrorState error={auditLogs.error} retry={() => auditLogs.refetch()} />}
            {auditLogs.isSuccess && !auditLogs.data?.items.length && <EmptyState title="No audit entries yet" />}
            {auditLogs.isSuccess && Boolean(auditLogs.data?.items.length) && (
              <ul className="mt-4 divide-y divide-gray-100">
                {auditLogs.data?.items.slice(0, 10).map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <span className="font-semibold text-charcoal-900">{entry.action}</span>
                    <span className="text-xs text-gray-500">
                      {entry.actor_email || entry.actor || "system"} · {entry.entity_type || "—"} · {formatDateTime(entry.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </Container>
  );
}

export default function AdminPage() {
  return (
    <ProtectedRoute adminOnly>
      <AdminConsole />
    </ProtectedRoute>
  );
}
