"use client";

import { DonorSearch } from "@/components/donor/DonorSearch";
import { EmergencyDisclaimer, PageHeader } from "@/components/ui/Primitives";

export default function DashboardFindDonorsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Discovery" title="Find donors" description="Privacy-safe search across consented donors. No contact details are shown until a donor accepts your request." />
      <EmergencyDisclaimer compact />
      <DonorSearch heading="" />
    </div>
  );
}
