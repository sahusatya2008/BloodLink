import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Terms of use"
      lead="Please read these terms before creating an account or posting a blood request."
      disclaimer
      sections={[
        {
          heading: "Acceptable use",
          body: <p>Use BLOODLINK only for lawful, accurate, good-faith coordination of voluntary blood donation. Do not post false requests, harvest donor details, spam, harass users, or impersonate institutions.</p>,
        },
        {
          heading: "No medical or emergency service",
          body: <p>BLOODLINK does not provide medical advice, diagnosis, screening, blood storage or emergency response. BLOODLINK is not an emergency service. Contact your hospital, an authorized blood bank, or emergency services (112 in India) immediately when appropriate.</p>,
        },
        {
          heading: "User content and moderation",
          body: <p>Requests, messages and reports may be reviewed by authorized moderators. We may suspend accounts or reject requests that violate these terms or put donors at risk.</p>,
        },
        {
          heading: "Informational compatibility data",
          body: <p>Blood group information alone does not establish transfusion compatibility. Final compatibility testing and transfusion decisions must be performed by qualified medical professionals.</p>,
        },
        {
          heading: "Accounts and security",
          body: <p>You are responsible for keeping your credentials private and for the accuracy of information you submit. Notify us promptly of suspected unauthorized access.</p>,
        },
      ]}
    />
  );
}
