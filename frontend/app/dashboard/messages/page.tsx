"use client";

import { Messages } from "@/components/messages/Messages";
import { PageHeader } from "@/components/ui/Primitives";

export default function MessagesPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Messages" title="Conversations" description="Talk with donors and requesters after a contact request has been accepted." />
      <Messages />
    </div>
  );
}
