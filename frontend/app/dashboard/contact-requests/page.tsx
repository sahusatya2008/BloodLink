"use client";

import { ContactRequests } from "@/components/messages/ContactRequests";
import { PageHeader } from "@/components/ui/Primitives";

export default function ContactRequestsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Inbox" title="Contact requests" description="Accept or decline requests to share contact details. Nothing is revealed until you accept." />
      <ContactRequests />
    </div>
  );
}
