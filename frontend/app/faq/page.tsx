import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "FAQ" };

const faqs = [
  {
    q: "Is BLOODLINK an emergency service?",
    a: "No. BLOODLINK is not an emergency service. Contact your hospital, an authorized blood bank, or emergency services (112 in India) immediately when appropriate.",
  },
  {
    q: "Does a profile mean someone is medically eligible to donate?",
    a: "No. A donor profile records willingness and self-declared availability only. Authorized institutions perform screening and determine eligibility.",
  },
  {
    q: "Who sees my phone number or email?",
    a: "Nobody via donor search. Contact details are shared only after you accept a contact request from a signed-in user.",
  },
  {
    q: "Do I need to share my precise location?",
    a: "No. City search works without browser geolocation. If you add coordinates to your profile, discovery results show only obfuscated approximate coordinates and distance.",
  },
  {
    q: "Can I stop receiving notifications?",
    a: "Yes. Turn off availability or notification consent at any time in your donor profile and privacy settings. Withdrawing all consent removes you from discovery and notifications.",
  },
  {
    q: "How is compatibility handled?",
    a: "Any compatibility list shown is informational. Blood group information alone does not establish transfusion compatibility. Final compatibility testing and transfusion decisions must be performed by qualified medical professionals.",
  },
  {
    q: "Can I request blood for someone else?",
    a: "Yes, with their consent and accurate hospital details. All requests are moderated before donors are notified, and misuse can lead to account suspension.",
  },
];

export default function FaqPage() {
  return (
    <InfoPage eyebrow="Help" title="Frequently asked questions" lead="Quick answers about safety, privacy and how the platform works.">
      <div className="space-y-3">
        {faqs.map((faq) => (
          <details key={faq.q} className="card group p-5 open:bg-blood-50/40">
            <summary className="cursor-pointer list-none font-semibold text-charcoal-900 marker:hidden">
              <span className="flex items-center justify-between gap-4">{faq.q}<span className="text-blood-700 group-open:rotate-45">+</span></span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-gray-700">{faq.a}</p>
          </details>
        ))}
      </div>
      <p className="text-sm text-gray-600">Still need help? <Link href="/contact" className="link">Contact us</Link>.</p>
    </InfoPage>
  );
}
