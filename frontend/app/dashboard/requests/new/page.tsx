"use client";

import { ComplianceNote } from "@/components/emergency/ComplianceNote";
import { EmergencyRequestForm } from "@/components/emergency/EmergencyRequestForm";
import { PageHeader } from "@/components/ui/Primitives";

export default function NewRequestPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Requests" title="New blood request" description="Save a draft first, then submit it for moderation. Please verify all details with the hospital." />
      <EmergencyRequestForm />
      <ComplianceNote />
    </div>
  );
}
