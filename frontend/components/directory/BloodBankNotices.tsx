"use client";

import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/Primitives";
import { useBloodNotices } from "@/lib/hooks";
import { formatDateTime } from "@/lib/utils";

/** Availability notices are informational; institutions confirm actual stock. */
export function BloodBankNotices() {
  const query = useBloodNotices();
  if (query.isPending) return <LoadingState label="Loading blood availability notices…" />;
  if (query.isError) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  if (!query.data?.items.length) return <EmptyState title="No notices posted" description="Blood banks have not shared availability notices yet." />;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {query.data.items.map((notice) => (
        <div key={notice.id} className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-charcoal-900">{notice.blood_group_code}</span>
            <StatusBadge value={notice.status} />
          </div>
          <p className="mt-1 text-xs text-gray-500">Notice updated {formatDateTime(notice.updated_at)}</p>
          {notice.note && <p className="mt-2 text-sm text-gray-600">{notice.note}</p>}
          {notice.expires_at && <p className="mt-1 text-xs text-gray-500">Expires {formatDateTime(notice.expires_at)}</p>}
        </div>
      ))}
    </div>
  );
}
