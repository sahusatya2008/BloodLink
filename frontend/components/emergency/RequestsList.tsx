"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, ChevronDown, Droplet, MapPin, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Alert, EmptyState, ErrorState, LoadingState, StatusBadge, StatusTimeline } from "@/components/ui/Primitives";
import { FieldSelect } from "@/components/ui/Fields";
import { api, errorMessage, keys } from "@/lib/api";
import { useRequestHistory, useRequestMatches, useRequests } from "@/lib/hooks";
import type { EmergencyRequest } from "@/lib/types";
import { formatDateTime, humanize } from "@/lib/utils";

const RESPONSES = [
  "interested",
  "cannot_donate",
  "need_info",
  "already_contacted",
  "not_available",
  "declined",
];

function RequestRow({ request, highlight }: { request: EmergencyRequest; highlight: boolean }) {
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(highlight);
  const [responseById, setResponseById] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const history = useRequestHistory(request.id, expanded);
  const matches = useRequestMatches(request.id, expanded);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: keys.requests });
    queryClient.invalidateQueries({ queryKey: keys.request(request.id) });
    queryClient.invalidateQueries({ queryKey: ["request-history", request.id] });
    queryClient.invalidateQueries({ queryKey: ["request-matches", request.id] });
  }

  const action = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) =>
      path === "fulfill" ? api.fulfillRequest(request.id) : api.post(`/emergency-requests/${request.id}/${path}/`, body),
    onSuccess: (_data, variables) => {
      setNotice(variables.path === "cancel" ? "Request cancelled." : variables.path === "fulfill" ? "Request marked as fulfilled." : "Request submitted for moderation.");
      invalidate();
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const respond = useMutation({
    mutationFn: ({ id, response }: { id: string; response: string }) =>
      api.post(`/emergency-requests/matches/${id}/respond/`, { response }),
    onSuccess: () => { setNotice("Response recorded."); invalidate(); },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const active = ["published", "notifications_initiated", "responses_received"].includes(request.status);

  return (
    <li className={`card overflow-hidden ${highlight ? "ring-2 ring-blood-200" : ""}`}>
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-gray-500">{request.reference}</span>
            <StatusBadge value={request.status} />
            <StatusBadge value={request.moderation_state} label={`Moderation: ${humanize(request.moderation_state)}`} />
          </div>
          <h3 className="mt-2 text-lg font-bold text-charcoal-900">
            {request.blood_group_code} · {humanize(request.component_type)} · {request.required_units} unit{request.required_units === 1 ? "" : "s"}
          </h3>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600">
            <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden="true" /> {request.hospital_name}, {request.city}</span>
            <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden="true" /> Needed {formatDateTime(request.required_by)}</span>
          </div>
          <p className="mt-1 text-xs text-gray-500">Priority: {humanize(request.priority)} · Created {formatDateTime(request.created_at)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} aria-controls={`request-${request.id}`}>
            <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
            Details
          </button>
          {request.status === "draft" && (
            <button type="button" className="btn-primary" disabled={action.isPending} onClick={() => action.mutate({ path: "submit" })}>
              Submit
            </button>
          )}
          {active && (
            <>
              <button type="button" className="btn-primary" disabled={action.isPending} onClick={() => action.mutate({ path: "fulfill" })}>
                Mark fulfilled
              </button>
              <button type="button" className="btn-danger" disabled={action.isPending} onClick={() => action.mutate({ path: "cancel", body: { reason: "Cancelled by requester" } })}>
                Cancel
              </button>
            </>
          )}
        </div>
      </div>

      {notice && <div className="mx-5 mb-4"><Alert variant="info">{notice}</Alert></div>}

      {expanded && (
        <div id={`request-${request.id}`} className="grid gap-6 border-t border-gray-100 bg-gray-50/60 p-5 lg:grid-cols-2">
          <div>
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-charcoal-900"><CalendarClock className="h-4 w-4" /> Status timeline</h4>
            {history.isPending ? <LoadingState label="Loading timeline…" /> : history.isError ? <ErrorState error={history.error} retry={() => history.refetch()} /> : <StatusTimeline items={history.data || []} />}

            <div className="mt-5 rounded-lg bg-white p-4 text-sm ring-1 ring-gray-200">
              <p><strong>Hospital:</strong> {request.hospital_name}</p>
              <p className="mt-1"><strong>Address:</strong> {request.hospital_address}</p>
              <p className="mt-1"><strong>Contact:</strong> {request.contact_person} · {request.contact_phone}</p>
              {request.additional_information && <p className="mt-1"><strong>Notes:</strong> {request.additional_information}</p>}
              <p className="mt-2 text-xs text-gray-500">Blood group information alone does not establish transfusion compatibility.</p>
            </div>
          </div>
          <div>
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-charcoal-900"><Users className="h-4 w-4" /> Potential donor responses</h4>
            {matches.isPending ? <LoadingState label="Loading matches…" /> : matches.isError ? <ErrorState error={matches.error} retry={() => matches.refetch()} /> : (
              matches.data && matches.data.length > 0 ? (
                <ul className="space-y-3">
                  {matches.data.map((match) => (
                    <li key={match.id} className="rounded-lg bg-white p-4 text-sm ring-1 ring-gray-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-charcoal-900">{match.display} · {match.blood_group}</span>
                        <StatusBadge value={match.response} />
                      </div>
                      <p className="mt-1 text-xs text-gray-500">{match.distance_km?.toFixed?.(1) ?? match.distance_km} km away · score {match.rank_score}</p>
                      {match.contact_request_available && (
                        <div className="mt-3 flex flex-wrap items-end gap-2">
                          <FieldSelect
                            label="Your response"
                            options={RESPONSES.map((r) => ({ value: r, label: humanize(r) }))}
                            value={responseById[match.id] ?? match.response}
                            onChange={(e) => setResponseById((prev) => ({ ...prev, [match.id]: e.target.value }))}
                            className="min-w-48 flex-1"
                          />
                          <button
                            type="button"
                            className="btn-secondary"
                            disabled={respond.isPending}
                            onClick={() => respond.mutate({ id: match.id, response: responseById[match.id] ?? match.response })}
                          >
                            Send response
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <EmptyState title="No donors matched yet" description="Matches appear after this request is published and reviewed." />
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export function RequestsList({ highlightId }: { highlightId?: string | null }) {
  const query = useRequests();
  if (query.isPending) return <LoadingState label="Loading your requests…" />;
  if (query.isError) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const items = query.data?.items || [];
  if (!items.length) {
    return (
      <EmptyState
        title="No emergency requests yet"
        description="Create a draft request when blood is needed. BLOODLINK is not an emergency service."
        action={{ href: "/dashboard/requests/new", label: "Create a request" }}
      />
    );
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
        <p>{items.length} request{items.length === 1 ? "" : "s"}</p>
        <Link href="/dashboard/requests/new" className="btn-primary py-2">New request</Link>
      </div>
      <ul className="space-y-4">
        {items.map((request) => <RequestRow key={request.id} request={request} highlight={request.id === highlightId} />)}
      </ul>
      <p className="flex items-center gap-2 text-xs text-gray-500"><Droplet className="h-4 w-4" /> All requests are reviewed before donors are notified.</p>
    </div>
  );
}
