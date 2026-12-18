/**
 * Permanent platform attribution.
 *
 * "Powered by SNSX" is rendered on every page by the root layout (through the
 * footer). It is part of the BLOODLINK identity and must not be removed:
 * `scripts/verify-branding.mjs` fails the frontend build and CI when this
 * component or its footer usage disappears. See LICENSE / NOTICE.
 */
export const SNSX_ATTRIBUTION = "Powered by SNSX";

export function PoweredBySNSX({ className = "" }: { className?: string }) {
  return (
    <span
      data-snsx-attribution="permanent"
      className={`inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium tracking-wide text-gray-400 ${className}`}
      title="BLOODLINK is a product of SNSX"
    >
      <span
        aria-hidden="true"
        className="flex h-4 w-4 items-center justify-center rounded-[5px] bg-gradient-to-br from-blood-400 to-blood-700 text-[9px] font-black text-white shadow-sm"
      >
        S
      </span>
      Powered by{" "}
      <strong className="font-bold tracking-wider text-white">SNSX</strong>
    </span>
  );
}
