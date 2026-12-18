"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { Alert, EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/Primitives";
import { api, errorMessage, keys } from "@/lib/api";
import { useNotifications, useUnreadCount } from "@/lib/hooks";
import { formatDateTime, humanize } from "@/lib/utils";
import { useState } from "react";

export default function NotificationsPage() {
  const query = useNotifications();
  const unread = useUnreadCount();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");

  const markRead = useMutation({
    mutationFn: (id: string) => api.post(`/notifications/${id}/read/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.notifications });
      queryClient.invalidateQueries({ queryKey: keys.unreadCount });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const markAll = useMutation({
    mutationFn: () => api.post("/notifications/read-all/"),
    onSuccess: () => {
      setNotice("All notifications marked as read.");
      queryClient.invalidateQueries({ queryKey: keys.notifications });
      queryClient.invalidateQueries({ queryKey: keys.unreadCount });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Notifications"
        title="Your notifications"
        description="Updates about requests, contact requests and account activity."
        actions={
          <button
            type="button"
            className="btn-secondary"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending || (unread.data ?? 0) === 0}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" /> Mark all read
          </button>
        }
      />

      {notice && <Alert variant="info">{notice}</Alert>}
      {query.isPending && <LoadingState label="Loading notifications…" />}
      {query.isError && <ErrorState error={query.error} retry={() => query.refetch()} />}
      {query.isSuccess && !query.data?.items.length && (
        <EmptyState title="No notifications yet" description="You will see updates here when donors respond or requests change status." />
      )}

      {query.isSuccess && Boolean(query.data?.items.length) && (
        <>
          <ul className="space-y-3">
            {query.data?.items.map((item) => (
              <li key={item.id} className={`card flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between ${item.is_read ? "" : "border-blood-200"}`}>
                <div className="flex items-start gap-3">
                  <span className={`mt-0.5 rounded-full p-2 ${item.is_read ? "bg-gray-100 text-gray-500" : "bg-blood-50 text-blood-700"}`}>
                    <Bell className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-semibold text-charcoal-900">
                      {item.title}
                      {!item.is_read && <span className="ml-2 rounded-full bg-blood-700 px-2 py-0.5 text-[10px] font-bold uppercase text-white">New</span>}
                    </p>
                    <p className="mt-1 text-sm text-gray-600">{item.body}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {humanize(item.event_type)} · {formatDateTime(item.created_at)}
                    </p>
                  </div>
                </div>
                {!item.is_read && (
                  <button
                    type="button"
                    className="btn-secondary shrink-0 py-2 text-xs"
                    onClick={() => markRead.mutate(item.id)}
                    disabled={markRead.isPending}
                  >
                    Mark read
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
