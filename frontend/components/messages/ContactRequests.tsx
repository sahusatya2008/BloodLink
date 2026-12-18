"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Inbox, Send, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Alert, EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/Primitives";
import { api, errorMessage, keys } from "@/lib/api";
import { useContactRequests } from "@/lib/hooks";
import { formatDateTime, humanize } from "@/lib/utils";

export function ContactRequests() {
  const [box, setBox] = useState<"received" | "sent">("received");
  const [notice, setNotice] = useState("");
  const queryClient = useQueryClient();
  const query = useContactRequests(box);

  const respond = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      api.post(`/messages/contact-requests/${id}/respond/`, { accept }),
    onSuccess: (_data, vars) => {
      setNotice(vars.accept ? "Request accepted. A conversation is now available." : "Request declined.");
      queryClient.invalidateQueries({ queryKey: keys.contactRequests(box) });
      queryClient.invalidateQueries({ queryKey: keys.conversations });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-gray-100 p-1" role="tablist" aria-label="Contact request box">
          {(["received", "sent"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={box === value}
              onClick={() => setBox(value)}
              className={`rounded-md px-4 py-2 text-sm font-semibold capitalize transition-colors ${box === value ? "bg-white text-blood-800 shadow-sm" : "text-gray-600 hover:text-charcoal-900"}`}
            >
              {value === "received" ? <Inbox className="mr-1.5 inline h-4 w-4" aria-hidden="true" /> : <Send className="mr-1.5 inline h-4 w-4" aria-hidden="true" />}
              {value}
            </button>
          ))}
        </div>
        <Link href="/dashboard/messages" className="btn-secondary py-2">Open messages</Link>
      </div>

      {notice && <Alert variant="info">{notice}</Alert>}
      {query.isPending && <LoadingState label="Loading contact requests…" />}
      {query.isError && <ErrorState error={query.error} retry={() => query.refetch()} />}
      {query.isSuccess && (query.data?.length ?? 0) === 0 && (
        <EmptyState
          title={box === "received" ? "No incoming contact requests" : "No sent contact requests"}
          description="Donor contact details are shared only after the donor accepts a request."
          action={{ href: "/dashboard/find-donors", label: "Find donors" }}
        />
      )}
      {query.isSuccess && Boolean(query.data?.length) && (
        <ul className="space-y-3">
          {query.data?.map((item) => (
            <li key={item.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-charcoal-900">
                    {box === "received" ? `From ${item.requester_name}` : `To ${item.donor_name}`}
                  </p>
                  <StatusBadge value={item.status} />
                </div>
                {item.message && <p className="mt-2 text-sm text-gray-700">“{item.message}”</p>}
                <p className="mt-2 text-xs text-gray-500">Sent {formatDateTime(item.created_at)}{item.decided_at ? ` · Decided ${formatDateTime(item.decided_at)}` : ""}</p>
                {item.emergency_request && <p className="mt-1 text-xs text-gray-500">Related request: {humanize(item.emergency_request)}</p>}
              </div>
              {box === "received" && item.status === "pending" && (
                <div className="flex shrink-0 gap-2">
                  <button type="button" className="btn-primary" disabled={respond.isPending} onClick={() => respond.mutate({ id: item.id, accept: true })}>
                    <Check className="h-4 w-4" /> Accept
                  </button>
                  <button type="button" className="btn-secondary" disabled={respond.isPending} onClick={() => respond.mutate({ id: item.id, accept: false })}>
                    <X className="h-4 w-4" /> Decline
                  </button>
                </div>
              )}
              {item.status === "accepted" && <Link href="/dashboard/messages" className="btn-secondary">Message</Link>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
