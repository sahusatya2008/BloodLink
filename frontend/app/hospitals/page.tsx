"use client";

import { Building2, Landmark } from "lucide-react";
import { useState } from "react";
import { BloodBankNotices } from "@/components/directory/BloodBankNotices";
import { Container, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { FieldInput } from "@/components/ui/Fields";
import { useBloodBanks, useHospitals } from "@/lib/hooks";

export default function HospitalsPage() {
  const [city, setCity] = useState("");
  const hospitals = useHospitals({ city });
  const banks = useBloodBanks({ city });
  const [tab, setTab] = useState<"hospitals" | "banks">("hospitals");
  const query = tab === "hospitals" ? hospitals : banks;

  return (
    <Container className="py-12 sm:py-16">
      <PageHeader
        eyebrow="Care network"
        title="Hospitals & blood banks"
        description="Verified institutions only. Always call ahead to confirm what blood is available and what is needed."
      />
      <div className="mb-6 max-w-md">
        <FieldInput label="Filter by city" placeholder="e.g. Pune" value={city} onChange={(e) => setCity(e.target.value)} />
      </div>

      <div className="mb-5 inline-flex rounded-lg bg-gray-100 p-1" role="tablist" aria-label="Institution type">
        {(["hospitals", "banks"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`rounded-md px-4 py-2 text-sm font-semibold ${tab === value ? "bg-white text-blood-800 shadow-sm" : "text-gray-600"}`}
          >
            {value === "hospitals" ? <><Building2 className="mr-1.5 inline h-4 w-4" />Hospitals</> : <><Landmark className="mr-1.5 inline h-4 w-4" />Blood banks</>}
          </button>
        ))}
      </div>

      {query.isPending && <LoadingState label="Loading institutions…" />}
      {query.isError && <ErrorState error={query.error} retry={() => query.refetch()} />}
      {query.isSuccess && !query.data?.items.length && (
        <EmptyState title="No institutions found" description="Try another city. Only verified institutions appear in this directory." />
      )}
      {query.isSuccess && Boolean(query.data?.items.length) && (
        <div className="grid gap-4 md:grid-cols-2">
          {query.data?.items.map((institution) => (
            <article key={institution.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-bold text-charcoal-900">{institution.name}</h2>
                <StatusBadge value={institution.is_verified ? "verified" : "unverified"} />
              </div>
              <p className="mt-2 text-sm text-gray-600">{institution.address}, {institution.city}</p>
              <p className="mt-2 text-sm text-gray-700">{institution.phone || "Phone not shared"}</p>
              {institution.email && <p className="text-sm text-gray-600">{institution.email}</p>}
              {institution.emergency_contact && <p className="mt-1 text-xs font-semibold text-blood-800">Emergency: {institution.emergency_contact}</p>}
            </article>
          ))}
        </div>
      )}

      <section className="mt-12">
        <h2 className="mb-4 text-xl font-bold text-charcoal-900">Blood availability notices</h2>
        <p className="mb-4 text-sm text-gray-600">Notices are shared by blood banks and are not a substitute for clinical confirmation.</p>
        <BloodBankNotices />
      </section>
    </Container>
  );
}
