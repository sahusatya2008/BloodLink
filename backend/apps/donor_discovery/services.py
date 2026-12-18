"""Donor discovery orchestration: filtering, ranking and privacy projection."""
import logging
from dataclasses import asdict
from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

from apps.compatibility.services import CompatibilityService
from apps.geolocation.services import obfuscate_coordinates
from .repositories import get_repository

logger = logging.getLogger(__name__)


class DonorDiscoveryService:
    """Application service. Controllers call this, not the repository directly."""

    def __init__(self, repository=None):
        self.repository = repository or get_repository()
        self.compatibility = CompatibilityService()

    def search(self, *, latitude, longitude, radius_km, requested_by=None, **filters):
        radius_km = min(float(radius_km), settings.MAX_SEARCH_RADIUS_KM)
        repository = self.repository
        if latitude is None or longitude is None:
            # City-only search: the PostGIS strategy needs a point, so use the
            # portable text-filter path for this query.
            from .repositories import RelationalDonorDiscoveryRepository

            repository = RelationalDonorDiscoveryRepository()
        repository_name = type(repository).__name__

        blood_group = filters.get("blood_group")
        if blood_group and filters.get("use_compatible_groups"):
            try:
                info = self.compatibility.compatible_donor_groups(
                    filters.get("component_type", "red_blood_cells"), blood_group
                )
                blood_group = info["compatible_donor_groups"]
            except ValueError:
                pass

        candidates = repository.search(
            latitude=latitude,
            longitude=longitude,
            radius_km=radius_km,
            blood_group=blood_group,
            city=filters.get("city"),
            district=filters.get("district"),
            state=filters.get("state"),
            availability=filters.get("availability", "available"),
            verification_status=filters.get("verification_status"),
            notification_consent=filters.get("notification_consent"),
            contact_method=filters.get("preferred_contact_method"),
            verified_only=filters.get("verified_only"),
            limit=filters.get("limit", 200),
        )

        ranked = sorted(candidates, key=lambda c: self._rank(c, radius_km), reverse=True)
        results = [self._project(c, radius_km) for c in ranked]
        return {
            "count": len(results),
            "radius_km": radius_km,
            "distance_available": latitude is not None and longitude is not None,
            "repository": "postgis" if "PostGIS" in repository_name else "relational",
            "results": results,
            "disclaimer": settings.COMPATIBILITY_WARNING,
        }

    @staticmethod
    def _rank(candidate, radius_km) -> float:
        """Explainable, deterministic score. No medical-eligibility signal used."""
        proximity = (
            0.0
            if candidate.distance_km is None
            else max(0.0, 1.0 - (candidate.distance_km / max(radius_km, 0.001)))
        )
        recency = 0.0
        if candidate.availability_confirmed_at:
            age = timezone.now() - candidate.availability_confirmed_at
            recency = 0.15 if age <= timedelta(days=7) else 0.05
        verification = 0.15 if candidate.verification_status == "verified" else 0.0
        consent = 0.10 if candidate.consent_to_notifications else 0.0
        score = 0.50 * proximity + recency + verification + consent
        candidate.factors = {
            "proximity": round(proximity, 3),
            "recent_availability": round(recency, 3),
            "verified": verification > 0,
            "notification_consent": consent > 0,
        }
        return score

    @staticmethod
    def _project(candidate, radius_km) -> dict:
        if candidate.latitude is not None and candidate.longitude is not None:
            lat, lon = obfuscate_coordinates(candidate.latitude, candidate.longitude)
            coordinates = {"latitude": float(lat), "longitude": float(lon)}
        else:
            # Never invent a location for donors who did not share one.
            coordinates = None
        parts = (candidate.full_name or "").split()
        display = parts[0] if parts else "Donor"
        if len(parts) > 1:
            display = f"{parts[0]} {parts[-1][0]}."
        return {
            "donor_id": candidate.id,
            "donor_identifier": candidate.donor_identifier,
            "display": display,
            "blood_group": candidate.blood_group,
            "approx_distance_km": (
                round(candidate.distance_km, 1) if candidate.distance_km is not None else None
            ),
            "locality": candidate.locality or candidate.city,
            "city": candidate.city,
            "availability": candidate.availability,
            "verification_indicator": candidate.verification_status,
            "contact_request_available": True,
            "approximate_coordinates": coordinates,
            "ranking_factors": candidate.factors,
            "note": "Potential donor only - medical eligibility is not established.",
        }

    def cached_metadata(self):
        """Non-sensitive search metadata (counts by group) is safe to cache."""
        key = "bloodlink:discovery:metadata"
        data = cache.get(key)
        if data is None:
            from apps.donors.models import DonorProfile

            data = list(
                DonorProfile.objects.filter(consent_to_discovery=True, is_deactivated=False)
                .values("blood_group__code")
                .annotate(total=__import__("django").db.models.Count("id"))
            )
            cache.set(key, data, 120)
        return data
