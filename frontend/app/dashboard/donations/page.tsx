"use client";

import { DonationsPanel } from "@/components/donations/DonationsPanel";
import { PageHeader } from "@/components/ui/Primitives";

export default function DonationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Donations"
        title="Your donation history"
        description="Track donations you have made. Self-reported records are shown separately from institution-confirmed ones."
      />
      <DonationsPanel />
    </div>
  );
}
