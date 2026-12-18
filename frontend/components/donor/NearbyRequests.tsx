"use client";

import { Crosshair, MapPin } from "lucide-react";
import { useState } from "react";
import { Alert, CompatibilityWarning, EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/Primitives";
import { FieldSelect } from "@/components/ui/Fields";
import { useMyDonorProfile, useNearbyRequests } from "@/lib/hooks";
import { formatDateTime, humanize } from "@/lib/utils";

/** Nearby requests intentionally omit contact details (public projection). */
export function NearbyRequests() {
  const [radius, setRadius] = useState("25");
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoError, setGeoError] = useState("");
  const profileQuery = useMyDonorProfile();
  const profile = profileQuery.data;

  const location = coords || (profile?.latitude != null && profile.longitude != null
    ? { latitude: Number(profile.latitude), longitude: Number(profile.longitude) }
    : null);

  const query = useNearbyRequests(
    location ? { latitude: location.latitude, longitude: location.longitude, radius_km: radius } : {},
    Boolean(location),
  );

  function locate() {
    if (!("geolocation" in navigator)) {
      setGeoError("This browser does not support location sharing.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => { setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }); setGeoError(""); },
      () => setGeoError("Location permission was declined. Add coordinates to your donor profile instead."),
      { timeout: 10_000, maximumAge: 300_000 },
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <FieldSelect
          label="Search radius"
          className="w-40"
          options={[5, 10, 25, 50, 100].map((r) => ({ value: String(r), label: `${r} km` }))}
          value={radius}
          onChange={(event) => setRadius(event.target.value)}
        />
        <button type="button" onClick={locate} className="btn-secondary">
          <Crosshair className="h-4 w-4" aria-hidden="true" /> Use my location
        </button>
      </div>
      {geoError && <Alert variant="warning">{geoError}</Alert>}

      {!location && (
        <EmptyState
          title="No location available"
          description="Add approximate coordinates to your donor profile or share your browser location to see nearby requests. Sharing is always optional."
          action={{ href: "/dashboard/donor", label: "Update donor profile" }}
        />
      )}

      {profileQuery.isPending && <LoadingState label="Loading your profile…" />}
      {location && query.isPending && <LoadingState label="Loading nearby requests…" />}
      {location && query.isError && <ErrorState error={query.error} retry={() => query.refetch()} />}
      {location && query.isSuccess && (query.data?.results.length ?? 0) === 0 && (
        <EmptyState title="No nearby requests right now" description="Check back later. You can change your notification preferences at any time." />
      )}
      {location && (query.data?.results.length ?? 0) > 0 && (
        <ul className="space-y-3">
          {query.data?.results.map((request) => (
            <li key={request.id} className="card p-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge value={request.priority} />
                <span className="text-xs text-gray-500">{request.reference}</span>
              </div>
              <h3 className="mt-2 font-bold text-charcoal-900">{request.blood_group_code} · {humanize(request.component_type)} · {request.required_units} unit(s)</h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-600"><MapPin className="h-4 w-4" /> {request.hospital_name}, {request.city} · approx. {request.approx_distance_km} km</p>
              <p className="mt-1 text-xs text-gray-500">Needed by {formatDateTime(request.required_by)}</p>
            </li>
          ))}
        </ul>
      )}
      <CompatibilityWarning compact />
    </div>
  );
}
