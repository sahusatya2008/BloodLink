import { Droplets, HeartPulse, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { PoweredBySNSX } from "@/components/branding/PoweredBySNSX";
import { EMERGENCY_DISCLAIMER } from "@/lib/constants";

const groups = [
  {
    title: "BLOODLINK",
    links: [
      { href: "/about", label: "About us" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/faq", label: "FAQ" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Find help",
    links: [
      { href: "/find-donors", label: "Find donors" },
      { href: "/emergency", label: "Emergency guidance" },
      { href: "/hospitals", label: "Hospitals" },
      { href: "/campaigns", label: "Donation drives" },
    ],
  },
  {
    title: "Trust & safety",
    links: [
      { href: "/privacy-policy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of use" },
      { href: "/awareness", label: "Awareness" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t border-charcoal-900 bg-charcoal-950 text-gray-300">
      <div className="page-container py-12">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2.5 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blood-700">
                <Droplets className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-lg font-extrabold tracking-tight">BLOOD<span className="text-blood-300">LINK</span></span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-gray-400">
              A community platform connecting people who want to donate with people who need blood — with privacy and clinical safety built in.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs text-emerald-300">
              <ShieldCheck className="h-4 w-4" /> Privacy-first donor discovery
            </div>
          </div>
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-3 text-sm font-semibold text-white">{group.title}</p>
              <ul className="space-y-2 text-sm">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-gray-400 transition-colors hover:text-white">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-xl border border-blood-800/50 bg-blood-950/40 p-4 text-sm leading-relaxed text-blood-100">
          <p className="flex items-start gap-2 font-semibold">
            <HeartPulse className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Emergency notice
          </p>
          <p className="mt-1">{EMERGENCY_DISCLAIMER}</p>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Satya Narayan Sahu · BLOODLINK. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-3">
            <p>Blood group information alone does not establish transfusion compatibility.</p>
            <PoweredBySNSX />
          </div>
        </div>
      </div>
    </footer>
  );
}
