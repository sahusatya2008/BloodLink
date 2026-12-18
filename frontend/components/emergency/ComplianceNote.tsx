import { AlertTriangle } from "lucide-react";
import { Alert, CompatibilityWarning, EmergencyDisclaimer } from "@/components/ui/Primitives";

/** Combined compliance notice used on every emergency-facing screen. */
export function ComplianceNote() {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-xl border-2 border-blood-300 bg-blood-50 p-5 text-sm font-semibold text-blood-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <EmergencyDisclaimer compact />
      </div>
      <CompatibilityWarning />
      <Alert variant="info" title="Donor safety">
        Never pay a donor for blood, and never share your medical records on this platform. Donors must be screened by an authorized institution before donation.
      </Alert>
    </div>
  );
}
