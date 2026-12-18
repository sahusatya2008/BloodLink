"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/Primitives";
import { RequestsList } from "@/components/emergency/RequestsList";

export default function RequestsPage() {
  const [highlight, setHighlight] = useState<string | null>(null);
  useEffect(() => {
    setHighlight(new URLSearchParams(window.location.search).get("request"));
  }, []);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Requests" title="My blood requests" description="Create, submit, cancel and fulfil your requests. Every request is reviewed before donors are notified." />
      <RequestsList highlightId={highlight} />
    </div>
  );
}
