"""Geolocation primitives and provider abstraction.

Location data handling rules:
- Exact coordinates are never returned to another user.
- Coordinates are snapped to a coarse grid before any response leaves the app.
- Geocoding is optional; the list-based experience works without it.
"""
import logging
import math
import os
from abc import ABC, abstractmethod
from decimal import Decimal

import httpx
from django.conf import settings

logger = logging.getLogger(__name__)

EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1, lon1, lat2, lon2) -> float:
    """Great-circle distance in kilometres. Used by the fallback repository."""
    p1, p2 = math.radians(float(lat1)), math.radians(float(lat2))
    dphi = math.radians(float(lat2) - float(lat1))
    dlambda = math.radians(float(lon2) - float(lon1))
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlambda / 2) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))


def obfuscate_coordinates(latitude, longitude, radius_m=None):
    """Snap coordinates to a locality-level grid for outward-facing responses."""
    radius_m = radius_m or getattr(settings, "LOCATION_OBFUSCATION_METRES", 500)
    lat = float(latitude)
    lon = float(longitude)
    lat_step = radius_m / 111_000.0
    lon_step = radius_m / (111_000.0 * max(0.05, math.cos(math.radians(lat))))
    snapped_lat = round(lat / lat_step) * lat_step
    snapped_lon = round(lon / lon_step) * lon_step
    return (
        round(Decimal(str(snapped_lat)), 4),
        round(Decimal(str(snapped_lon)), 4),
    )


class GeocodingProvider(ABC):
    name = "base"

    @abstractmethod
    def geocode(self, query: str) -> list[dict]:  # pragma: no cover - interface
        ...


class OfflineGeocodingProvider(GeocodingProvider):
    """No network dependency. International city search still works by name."""

    name = "offline"

    def geocode(self, query):
        return []


class NominatimGeocodingProvider(GeocodingProvider):
    """Optional OSM Nominatim adapter. Requires GEOCODER_URL and a valid UA."""

    name = "nominatim"

    def __init__(self, url: str, user_agent: str):
        self.url = url.rstrip("/")
        self.user_agent = user_agent

    def geocode(self, query):
        try:
            response = httpx.get(
                f"{self.url}/search",
                params={"q": query, "format": "jsonv2", "limit": 5, "countrycodes": "in"},
                headers={"User-Agent": self.user_agent},
                timeout=4,
            )
            response.raise_for_status()
            return [
                {
                    "label": item.get("display_name"),
                    "latitude": item.get("lat"),
                    "longitude": item.get("lon"),
                    "city": item.get("address", {}).get("city")
                    or item.get("address", {}).get("town"),
                    "state": item.get("address", {}).get("state"),
                }
                for item in response.json()
            ]
        except (httpx.HTTPError, ValueError):
            logger.exception("Geocoding request failed")
            return []


def get_geocoding_provider() -> GeocodingProvider:
    url = os.environ.get("GEOCODER_URL")
    if url:
        return NominatimGeocodingProvider(
            url, os.environ.get("GEOCODER_USER_AGENT", "BLOODLINK/1.0")
        )
    return OfflineGeocodingProvider()
