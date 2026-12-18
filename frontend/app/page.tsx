"use client";

import { ArrowRight, Droplets, HeartHandshake, MapPinned, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Container, EmergencyDisclaimer, StatusBadge } from "@/components/ui/Primitives";
import { useHealth } from "@/lib/hooks";

const steps = [
  { icon: Search, title: "Search locally", text: "Find consented donors by city, blood group and radius — no account needed to search." },
  { icon: HeartHandshake, title: "Request contact", text: "Send a privacy-safe request. Contact details are revealed only after the donor accepts." },
  { icon: ShieldCheck, title: "Coordinate safely", text: "Hospitals and blood banks remain responsible for screening and transfusion decisions." },
];

export default function HomePage() {
  const health = useHealth();
  return (
    <>
      <section className="relative overflow-hidden border-b border-blood-100 bg-gradient-to-b from-blood-50/80 via-white to-white">
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <div className="animate-fade-up">
            <p className="eyebrow">Community blood donation network</p>
            <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.1] text-charcoal-900 sm:text-5xl lg:text-6xl">
              Every drop is a <span className="text-blood-800">lifeline.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-600">
              BLOODLINK connects people willing to donate with those who need blood — with opt-in discovery,
              privacy safeguards, and clinical guidance built into every step.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/find-donors" className="btn-primary px-6 py-3 text-base">Find a donor <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/register" className="btn-secondary px-6 py-3 text-base">Become a donor</Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4 text-sm text-gray-600">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-emerald-600" /> Opt-in, privacy-first</span>
              <span className="inline-flex items-center gap-2"><MapPinned className="h-5 w-5 text-blood-700" /> City-based search</span>
              {health.data && (
                <StatusBadge value={health.data.ok ? "verified" : "unavailable"} label={health.data.ok ? "Service online" : "Service offline"} />
              )}
            </div>
          </div>
          <div className="relative">
            <div className="card mx-auto max-w-md rotate-1 p-6 shadow-lift">
              <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blood-800 text-white"><Droplets className="h-6 w-6" /></span>
                <div><p className="font-bold text-charcoal-900">BLOODLINK</p><p className="text-xs text-gray-500">Donor discovery</p></div>
              </div>
              <ul className="mt-4 space-y-3 text-sm">
                <li className="flex justify-between rounded-lg bg-gray-50 p-3"><span className="text-gray-600">Location</span><span className="font-semibold">Pune, Maharashtra</span></li>
                <li className="flex justify-between rounded-lg bg-gray-50 p-3"><span className="text-gray-600">Radius</span><span className="font-semibold">25 km</span></li>
                <li className="flex justify-between rounded-lg bg-gray-50 p-3"><span className="text-gray-600">Privacy</span><span className="font-semibold text-emerald-700">No contact details shown</span></li>
              </ul>
              <p className="mt-4 text-xs text-gray-400">Illustrative interface — results always come from the live API.</p>
            </div>
            <div className="absolute -bottom-6 -left-4 hidden rounded-xl bg-charcoal-900 px-4 py-3 text-sm font-semibold text-white shadow-lg sm:block">
              Blood saves lives.
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-14">
        <EmergencyDisclaimer />
      </Container>

      <Container className="pb-16">
        <p className="eyebrow text-center">How it works</p>
        <h2 className="section-title mt-2 text-center">A simple, responsible path from intent to action</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <div key={title} className="card p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blood-50 text-blood-800"><Icon className="h-5 w-5" /></div>
              <p className="mt-5 text-xs font-bold text-blood-700">STEP {index + 1}</p>
              <h3 className="mt-1 text-lg font-bold text-charcoal-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">{text}</p>
            </div>
          ))}
        </div>
        <div className="mt-12 rounded-2xl bg-charcoal-900 px-8 py-10 text-center text-white">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to help someone near you?</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-gray-300">Join as a donor, set your availability, and choose exactly how you want to be contacted.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="btn-primary">Join as a donor</Link>
            <Link href="/how-it-works" className="btn-accent">Learn more</Link>
          </div>
        </div>
      </Container>
    </>
  );
}
