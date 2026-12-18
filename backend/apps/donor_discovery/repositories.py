"""Donor candidate retrieval.

Two interchangeable strategies implement the same interface:

* PostGISDonorDiscoveryRepository - uses ST_DWithin/ST_Distance against a
  GiST-indexed generated geometry column (primary production path).
* RelationalDonorDiscoveryRepository - uses an indexed bounding-box prefilter
  followed by an exact haversine calculation (portable fallback).

Selection is automatic; callers never branch on the backend.
"""
import logging
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional

from django.conf import settings
from django.core.cache import cache
from django.db import connection

from apps.geolocation.services import haversine_km

logger = logging.getLogger(__name__)


@dataclass
class DonorCandidate:
    id: str
    donor_identifier: str
    user_id: str
    full_name: str
    blood_group: str
    availability: str
    verification_status: str
    consent_to_notifications: bool
    availability_confirmed_at: Optional[datetime]
    locality: str
    city: str
    district: str
    state: str
    # Coordinates and distance are optional: city-only search can match donors
    # who deliberately did not share a location.
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    distance_km: Optional[float] = None
    factors: dict = field(default_factory=dict)


def postgis_available() -> bool:
    """Return True only when PostGIS is installed and enabled on this DB."""
    if connection.vendor != "postgresql":
        return False
    cached = cache.get("bloodlink:postgis-available")
    if cached is True:
        return True
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1 FROM pg_extension WHERE extname = 'postgis'")
            available = cursor.fetchone() is not None
    except Exception:  # noqa: BLE001 - any DB problem means "not available"
        available = False
        logger.warning("PostGIS detection failed; using fallback repository", exc_info=True)
    # Cache positive detections for five minutes. Negative results get a short
    # TTL so a transient connection problem cannot disable PostGIS for long.
    cache.set("bloodlink:postgis-available", available, 300 if available else 10)
    return available


class DonorDiscoveryRepository(ABC):
    @abstractmethod
    def search(self, *, latitude, longitude, radius_km, blood_group=None,
               city=None, district=None, state=None, availability="available",
               verification_status=None, notification_consent=None,
               contact_method=None, verified_only=None, limit=500) -> list[DonorCandidate]:
        """Return eligible candidates with distance populated."""


def _base_filters(blood_group, city, district, state, availability, verification_status,
                  notification_consent, contact_method, verified_only):
    """SQL fragments shared by both strategies.

    Discovery is opt-in: consent_to_discovery must be true, the account must be
    active and the profile must not be deactivated.
    """
    clauses = [
        "d.consent_to_discovery = TRUE",
        "d.is_deactivated = FALSE",
        "u.is_active = TRUE",
        "u.is_suspended = FALSE",
        "d.latitude IS NOT NULL",
        "d.longitude IS NOT NULL",
    ]
    params = []
    if blood_group:
        groups = [blood_group] if isinstance(blood_group, str) else list(blood_group)
        groups = [str(g).upper() for g in groups]
        placeholders = ", ".join(["%s"] * len(groups))
        clauses.append(f"bg.code IN ({placeholders})")
        params.extend(groups)
    if city:
        clauses.append("d.city ILIKE %s")
        params.append(city)
    if district:
        clauses.append("d.district ILIKE %s")
        params.append(district)
    if state:
        clauses.append("d.state ILIKE %s")
        params.append(state)
    if availability:
        clauses.append("d.availability = %s")
        params.append(availability)
    if verification_status:
        clauses.append("d.verification_status = %s")
        params.append(verification_status)
    if notification_consent is not None:
        clauses.append("d.consent_to_notifications = %s")
        params.append(notification_consent)
    if contact_method:
        clauses.append("d.preferred_contact_method = %s")
        params.append(contact_method)
    if verified_only:
        clauses.append("d.verification_status = 'verified'")
    return " AND ".join(clauses), params


class PostGISDonorDiscoveryRepository(DonorDiscoveryRepository):
    """Spatial query path. Requires the migration-created geometry column."""

    SQL = """
        SELECT d.id, d.donor_identifier, u.id AS user_id, u.full_name,
               bg.code AS blood_group, d.availability, d.verification_status,
               d.consent_to_notifications, d.availability_confirmed_at,
               d.locality, d.city, d.district, d.state,
               ST_Y(d.location_geom::geometry) AS latitude,
               ST_X(d.location_geom::geometry) AS longitude,
               ST_Distance(
                   d.location_geom::geography,
                   ST_MakePoint(%s, %s)::geography
               ) AS distance_m
        FROM donors_donorprofile d
        JOIN accounts_user u ON u.id = d.user_id
        JOIN blood_groups_bloodgroup bg ON bg.id = d.blood_group_id
        WHERE {where}
          AND ST_DWithin(
              d.location_geom::geography,
              ST_MakePoint(%s, %s)::geography,
              %s
          )
        ORDER BY distance_m ASC
        LIMIT %s
    """

    def search(self, **kwargs):
        where, params = _base_filters(
            kwargs.get("blood_group"), kwargs.get("city"), kwargs.get("district"),
            kwargs.get("state"), kwargs.get("availability", "available"),
            kwargs.get("verification_status"), kwargs.get("notification_consent"),
            kwargs.get("contact_method"), kwargs.get("verified_only"),
        )
        lat, lon = float(kwargs["latitude"]), float(kwargs["longitude"])
        radius_m = float(kwargs["radius_km"]) * 1000
        values = [lon, lat]
        values += params
        values += [lon, lat, radius_m, min(int(kwargs.get("limit", 500)), 1000)]
        with connection.cursor() as cursor:
            cursor.execute(self.SQL.format(where=where), values)
            columns = [c.name for c in cursor.description]
            rows = [dict(zip(columns, row)) for row in cursor.fetchall()]
        return [
            DonorCandidate(
                id=str(r["id"]), donor_identifier=r["donor_identifier"],
                user_id=str(r["user_id"]), full_name=r["full_name"],
                blood_group=r["blood_group"], availability=r["availability"],
                verification_status=r["verification_status"],
                consent_to_notifications=bool(r["consent_to_notifications"]),
                availability_confirmed_at=r["availability_confirmed_at"],
                locality=r["locality"] or "", city=r["city"] or "",
                district=r["district"] or "", state=r["state"] or "",
                latitude=float(r["latitude"]), longitude=float(r["longitude"]),
                distance_km=float(r["distance_m"]) / 1000.0,
            )
            for r in rows
        ]


class RelationalDonorDiscoveryRepository(DonorDiscoveryRepository):
    """Portable path: indexed bbox prefilter + exact haversine distance.

    Uses the ORM (rather than backend-specific SQL) so it runs on any supported
    relational database. The latitude/longitude composite index serves the
    bounding-box prefilter; haversine is applied only to that small candidate set.
    """

    def search(self, **kwargs):
        from apps.donors.models import DonorProfile

        has_location = kwargs.get("latitude") is not None and kwargs.get("longitude") is not None
        radius = float(kwargs.get("radius_km") or 25)

        qs = DonorProfile.objects.select_related("user", "blood_group").filter(
            consent_to_discovery=True,
            is_deactivated=False,
            user__is_active=True,
            user__is_suspended=False,
        )

        if has_location:
            latitude = float(kwargs["latitude"])
            longitude = float(kwargs["longitude"])
            lat_delta = radius / 110.574
            lon_delta = radius / (
                111.320 * max(0.05, __import__("math").cos(__import__("math").radians(latitude)))
            )
            qs = qs.filter(
                latitude__isnull=False,
                longitude__isnull=False,
                latitude__gte=latitude - lat_delta,
                latitude__lte=latitude + lat_delta,
                longitude__gte=longitude - lon_delta,
                longitude__lte=longitude + lon_delta,
            )

        blood_group = kwargs.get("blood_group")
        if blood_group:
            groups = [blood_group] if isinstance(blood_group, str) else list(blood_group)
            qs = qs.filter(blood_group__code__in=[str(g).upper() for g in groups])
        if kwargs.get("city"):
            qs = qs.filter(city__icontains=kwargs["city"])
        if kwargs.get("district"):
            qs = qs.filter(district__icontains=kwargs["district"])
        if kwargs.get("state"):
            qs = qs.filter(state__icontains=kwargs["state"])
        if kwargs.get("availability", "available"):
            qs = qs.filter(availability=kwargs.get("availability", "available"))
        if kwargs.get("verification_status"):
            qs = qs.filter(verification_status=kwargs["verification_status"])
        if kwargs.get("notification_consent") is not None:
            qs = qs.filter(consent_to_notifications=kwargs["notification_consent"])
        if kwargs.get("contact_method"):
            qs = qs.filter(preferred_contact_method=kwargs["contact_method"])
        if kwargs.get("verified_only"):
            qs = qs.filter(verification_status="verified")

        candidates = []
        for donor in qs[:5000]:
            if has_location:
                distance = haversine_km(
                    latitude, longitude, float(donor.latitude), float(donor.longitude)
                )
                if distance > radius:
                    continue
            else:
                distance = None
            candidates.append(
                DonorCandidate(
                    id=str(donor.id),
                    donor_identifier=donor.donor_identifier,
                    user_id=str(donor.user_id),
                    full_name=donor.user.full_name,
                    blood_group=donor.blood_group.code,
                    availability=donor.availability,
                    verification_status=donor.verification_status,
                    consent_to_notifications=donor.consent_to_notifications,
                    availability_confirmed_at=donor.availability_confirmed_at,
                    locality=donor.locality or "",
                    city=donor.city or "",
                    district=donor.district or "",
                    state=donor.state or "",
                    latitude=float(donor.latitude) if donor.latitude is not None else None,
                    longitude=float(donor.longitude) if donor.longitude is not None else None,
                    distance_km=distance,
                )
            )
        candidates.sort(key=lambda c: c.distance_km if c.distance_km is not None else float("inf"))
        return candidates[: int(kwargs.get("limit", 500))]


def get_repository() -> DonorDiscoveryRepository:
    if getattr(settings, "USE_POSTGIS", False) and postgis_available():
        return PostGISDonorDiscoveryRepository()
    return RelationalDonorDiscoveryRepository()
