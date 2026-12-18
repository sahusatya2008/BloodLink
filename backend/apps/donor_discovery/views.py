"""Donor discovery API endpoints."""
from django.conf import settings
from rest_framework.permissions import AllowAny
from rest_framework.serializers import ValidationError
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from common.responses import success
from .services import DonorDiscoveryService


class DonorSearchView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "search"

    def get(self, request):
        q = request.query_params
        service = DonorDiscoveryService()

        latitude = q.get("latitude") or (getattr(request.user, "latitude", None) if request.user.is_authenticated else None)
        longitude = q.get("longitude") or (getattr(request.user, "longitude", None) if request.user.is_authenticated else None)

        radius = q.get("radius_km", 25)
        try:
            radius = float(radius)
        except (TypeError, ValueError):
            raise ValidationError({"radius_km": "Must be a number."})
        if radius not in settings.SEARCH_RADII_KM and radius > settings.MAX_SEARCH_RADIUS_KM:
            raise ValidationError(
                {"radius_km": f"Choose one of {settings.SEARCH_RADII_KM} km."}
            )

        if latitude and longitude:
            try:
                latitude = float(latitude)
                longitude = float(longitude)
            except (TypeError, ValueError):
                raise ValidationError({"location": "Invalid coordinates."})
        elif q.get("city"):
            # City-only search is a text match. It deliberately does not need
            # a centroid, so donors who have not shared coordinates are still
            # discoverable at city level (radius/distance do not apply).
            latitude = longitude = None
        else:
            raise ValidationError(
                {"location": "Provide latitude and longitude, or a city to search."}
            )

        payload = service.search(
            latitude=latitude,
            longitude=longitude,
            radius_km=radius,
            requested_by=request.user if request.user.is_authenticated else None,
            blood_group=q.get("blood_group"),
            use_compatible_groups=q.get("use_compatible_groups") in ("1", "true", "True"),
            component_type=q.get("component_type", "red_blood_cells"),
            city=q.get("city"),
            district=q.get("district"),
            state=q.get("state"),
            availability=q.get("availability", "available"),
            verification_status=q.get("verification_status"),
            notification_consent=q.get("notification_consent"),
            preferred_contact_method=q.get("preferred_contact_method"),
            verified_only=q.get("verified_only") in ("1", "true", "True"),
            limit=int(q.get("limit", 100)),
        )
        return success(payload)


class DiscoveryMetadataView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return success(DonorDiscoveryService().cached_metadata())
