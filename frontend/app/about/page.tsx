import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <InfoPage
      eyebrow="About us"
      title="A community network built around trust"
      lead="BLOODLINK is a platform for coordination between willing donors, people who need blood, and verified institutions. We do not perform medical tests, store blood, or make transfusion decisions."
      sections={[
        {
          heading: "Why we exist",
          body: (
            <>
              <p>Finding a donor often depends on informal networks. BLOODLINK makes that search explicit, consent-based and respectful of privacy, while keeping clinical decisions with qualified professionals.</p>
              <p>Donors decide whether to appear in search, which contact method they prefer, and when to switch availability off. Nothing is shared without their opt-in.</p>
            </>
          ),
        },
        {
          heading: "What we do not do",
          body: (
            <>
              <p>We are not a blood bank, hospital, emergency service, or medical device. We do not determine eligibility, establish transfusion compatibility, or guarantee that a listed donor can donate.</p>
              <p>Screening, collection, testing, storage and transfusion are performed only by authorized institutions and qualified medical professionals.</p>
            </>
          ),
        },
        {
          heading: "Privacy by design",
          body: (
            <>
              <p>Search results expose only a display name, blood group, approximate locality, approximate distance and availability. Exact coordinates, phone numbers and email addresses are never returned by donor discovery.</p>
              <p>Contact requests are mediated: both sides stay anonymous until the donor accepts. Consent can be withdrawn at any time from the privacy dashboard.</p>
            </>
          ),
        },
      ]}
    />
  );
}
