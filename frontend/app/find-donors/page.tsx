"use client";

import { DonorSearch } from "@/components/donor/DonorSearch";
import { Container, EmergencyDisclaimer, PageHeader } from "@/components/ui/Primitives";

export default function FindDonorsPage() {
  return (
    <Container className="py-12 sm:py-16">
      <PageHeader
        eyebrow="Donor discovery"
        title="Find a donor near you"
        description="Search people who have opted in to be contacted. City search works without sharing your location; browser geolocation is entirely optional."
      />
      <div className="mb-8 max-w-4xl"><EmergencyDisclaimer compact /></div>
      <DonorSearch heading="" />
    </Container>
  );
}
