import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Phone } from "lucide-react";
import { InfoPage } from "@/components/ui/InfoPage";
import { ComplianceNote } from "@/components/emergency/ComplianceNote";

export const metadata: Metadata = { title: "Emergency guidance" };

export default function EmergencyPage() {
  return (
    <InfoPage
      eyebrow="Urgent help"
      title="Need blood urgently?"
      lead="Read this first. BLOODLINK can help coordinate willing donors, but it is never a substitute for emergency care."
      disclaimer
      sections={[
        {
          heading: "Do this now",
          body: (
            <ul className="list-disc space-y-2 pl-5">
              <li>Call your hospital or an authorized blood bank immediately.</li>
              <li>If life is at risk, call emergency services (<strong>112 in India</strong>).</li>
              <li>Ask the clinical team which blood group and component they need — do not rely on a platform listing.</li>
              <li>If time allows, create a request in BLOODLINK so nearby consented donors can be notified.</li>
            </ul>
          ),
        },
        {
          heading: "What a BLOODLINK request can do",
          body: <p>A request records the need, location and deadline. After moderation, it can notify consented donors nearby. Donors respond without exposing their phone number or email; contact is only shared after acceptance.</p>,
        },
        {
          heading: "Clinical safety",
          body: <p>Blood group information alone does not establish transfusion compatibility. Final compatibility testing and transfusion decisions must be performed by qualified medical professionals.</p>,
        },
      ]}
    >
      <ComplianceNote />
      <div className="flex flex-wrap gap-3">
        <a href="tel:112" className="btn-danger"><Phone className="h-4 w-4" /> Call 112</a>
        <Link href="/dashboard/requests/new" className="btn-primary">Create a blood request</Link>
        <Link href="/find-donors" className="btn-secondary">Search donors</Link>
      </div>
    </InfoPage>
  );
}
