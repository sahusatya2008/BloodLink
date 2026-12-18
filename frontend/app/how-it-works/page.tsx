import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "How it works" };

export default function HowItWorksPage() {
  return (
    <InfoPage
      eyebrow="Guide"
      title="How BLOODLINK works"
      lead="Four clear steps, with clinical responsibility remaining where it belongs — with hospitals, blood banks and medical professionals."
      disclaimer
      sections={[
        {
          heading: "1. Create an account and a donor profile",
          body: <p>Register with your email and phone, then optionally create a donor profile with your blood group, approximate location and contact preference. Discovery is off until you explicitly turn it on.</p>,
        },
        {
          heading: "2. Set your availability",
          body: <p>Choose Available, Temporarily unavailable, Taking a break, Unavailable, or Not accepting notifications. Changing this state is immediate and logged in your availability history.</p>,
        },
        {
          heading: "3. Search or request help",
          body: (
            <>
              <p>Searchers filter by city, blood group and radius (5–100 km). Browser geolocation is optional; city-only search works without it. If a need is urgent, create an emergency request — it is saved as a draft and reviewed before donors are notified.</p>
              <p>Compatibility information is informational only and is always accompanied by a clinical warning.</p>
            </>
          ),
        },
        {
          heading: "4. Connect with consent",
          body: <p>A searcher sends a contact request. The donor accepts or declines. Only after acceptance can both parties message each other inside BLOODLINK. Messages can later be shared with the hospital for coordination.</p>,
        },
      ]}
    >
      <div className="flex flex-wrap gap-3">
        <Link href="/find-donors" className="btn-primary">Try donor search</Link>
        <Link href="/faq" className="btn-secondary">Read the FAQ</Link>
      </div>
    </InfoPage>
  );
}
