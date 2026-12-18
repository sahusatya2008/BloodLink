"use client";

import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/Primitives";
import { useCommunity } from "@/lib/hooks";
import { formatDate, humanize } from "@/lib/utils";

/** Published community content from GET /community/. */
export function CommunityFeed() {
  const query = useCommunity();
  if (query.isPending) return <LoadingState label="Loading community updates…" />;
  if (query.isError) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  if (!query.data?.items.length) return <EmptyState title="No community updates yet" description="Published awareness posts will appear here." />;
  return (
    <section aria-label="Community updates">
      <h2 className="mb-4 text-xl font-bold text-charcoal-900">From the community</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {query.data.items.map((item) => (
          <article key={item.id} className="card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={item.kind} />
              <time className="text-xs text-gray-500">{formatDate(item.event_date || item.created_at)}</time>
            </div>
            <h3 className="mt-2 font-bold text-charcoal-900">{item.title}</h3>
            <p className="mt-2 line-clamp-3 text-sm text-gray-600">{item.summary || item.body}</p>
            {item.city && <p className="mt-2 text-xs text-gray-500">{humanize(item.city)}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}
