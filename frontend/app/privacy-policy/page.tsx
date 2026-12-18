import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPolicyPage() {
  return (
    <InfoPage
      eyebrow="Trust & safety"
      title="Privacy policy"
      lead="We collect the minimum data needed to coordinate voluntary blood donations. You control discovery, notifications and consent."
      sections={[
        {
          heading: "What we store",
          body: <p>Account details (name, email, phone, city), optional donor profile details (blood group, locality, approximate coordinates, availability), requests you create, messages, notifications and consent records. We do not require precise location, and search results never expose exact coordinates.</p>,
        },
        {
          heading: "How donor discovery works",
          body: <p>Donors appear in search only when they consent and set availability to Available. Results include a display name, blood group, approximate locality and distance, availability, verification indicator, and whether contact requests are allowed. Phone numbers and email addresses are never returned.</p>,
        },
        {
          heading: "Contact requests and messages",
          body: <p>A contact request reveals nothing until the donor accepts. Messages are visible only to conversation participants and authorized moderators investigating reports. You can block a user and report a message.</p>,
        },
        {
          heading: "Your controls",
          body: <p>In the privacy dashboard you can update notification preferences, grant or withdraw specific consents, request a data export, and request account deletion (with a 30-day grace period). Withdrawing all consent immediately removes you from discovery and notifications.</p>,
        },
        {
          heading: "Retention and security",
          body: <p>We use role-based access control, audit logging, short-lived JWT access tokens, refresh-token rotation and rate limiting. Data is retained only while needed for the service or as required by law.</p>,
        },
        {
          heading: "Clinical disclaimer",
          body: <p>Blood group information alone does not establish transfusion compatibility. Final compatibility testing and transfusion decisions must be performed by qualified medical professionals.</p>,
        },
      ]}
    />
  );
}
