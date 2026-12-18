import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/ui/InfoPage";
import { CommunityFeed } from "@/components/community/CommunityFeed";

export const metadata: Metadata = { title: "Awareness" };

export default function AwarenessPage() {
  return (
    <InfoPage
      eyebrow="Awareness"
      title="Know the facts. Share them."
      lead="Blood donation is safe for eligible donors and vital for patients. Learn the basics, then read real updates from the community."
      sections={[
        {
          heading: "Who can usually donate?",
          body: <p>Eligibility depends on local rules, age, health, medications and travel history. Authorized blood banks screen every donor. A BLOODLINK profile is a statement of willingness — never proof of eligibility.</p>,
        },
        {
          heading: "What happens at a donation?",
          body: <p>A short health check, a sterile collection performed by trained staff, and refreshments afterwards. Whole blood donation typically takes around 10–15 minutes; the appointment is longer.</p>,
        },
        {
          heading: "Myths worth correcting",
          body: (
            <ul className="list-disc space-y-2 pl-5">
              <li>Healthy adults do not usually lose immunity by donating blood.</li>
              <li>Donation does not transmit disease to the donor when sterile equipment is used.</li>
              <li>Blood group compatibility is determined by clinical testing, not by a platform profile.</li>
            </ul>
          ),
        },
      ]}
    >
      <CommunityFeed />
      <div className="flex flex-wrap gap-3">
        <Link href="/campaigns" className="btn-primary">Find a donation drive</Link>
        <Link href="/hospitals" className="btn-secondary">Find a blood bank</Link>
      </div>
    </InfoPage>
  );
}
