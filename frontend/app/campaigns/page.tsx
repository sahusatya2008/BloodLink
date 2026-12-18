"use client";

import { CalendarDays } from "lucide-react";
import { Container, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { useCampaigns } from "@/lib/hooks";
import { formatDate } from "@/lib/utils";

export default function CampaignsPage() {
  const query = useCampaigns();
  return (
    <Container className="py-12 sm:py-16">
      <PageHeader
        eyebrow="Community"
        title="Donation campaigns"
        description="Upcoming published drives and awareness campaigns from the community. Confirm details with the organizer before attending."
      />
      {query.isPending && <LoadingState label="Loading campaigns…" />}
      {query.isError && <ErrorState error={query.error} retry={() => query.refetch()} />}
      {query.isSuccess && !query.data?.items.length && (
        <EmptyState title="No campaigns announced" description="Published drives will appear here as soon as they are announced." />
      )}
      {query.isSuccess && Boolean(query.data?.items.length) && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {query.data?.items.map((campaign) => (
            <article key={campaign.id} className="card flex flex-col p-6">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge value={campaign.status} />
                <span className="inline-flex items-center gap-1 text-xs text-gray-500"><CalendarDays className="h-4 w-4" /> {formatDate(campaign.starts_at)}</span>
              </div>
              <h2 className="mt-4 text-lg font-bold text-charcoal-900">{campaign.title}</h2>
              <p className="mt-2 text-sm text-gray-600">{campaign.summary}</p>
              <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-gray-600">{campaign.description}</p>
              <p className="mt-auto pt-5 text-xs text-gray-500">Ends {formatDate(campaign.ends_at)}</p>
            </article>
          ))}
        </div>
      )}
    </Container>
  );
}
