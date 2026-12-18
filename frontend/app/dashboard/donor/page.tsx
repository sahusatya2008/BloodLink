"use client";

import { DonorDashboard } from "@/components/donor/DonorDashboard";
import { NearbyRequests } from "@/components/donor/NearbyRequests";
import { PageHeader } from "@/components/ui/Primitives";

export default function DonorPage() {
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Donor" title="Donor profile" description="Manage what you share, your availability, and the nearby requests you can help with." />
      <DonorDashboard />
      <section className="card p-5 sm:p-6">
        <h2 className="mb-5 text-lg font-bold text-charcoal-900">Nearby emergency requests</h2>
        <NearbyRequests />
      </section>
    </div>
  );
}
