"""Emergency request API (ownership enforced server-side)."""
from django.db import transaction
from django.utils import timezone
from rest_framework import viewsets

from common.viewsets import EnvelopeModelViewSet
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.serializers import ValidationError
from rest_framework.views import APIView

from common.responses import success
from apps.geolocation.services import haversine_km
from .models import DonorMatch, EmergencyRequest
from .serializers import (
    DonorMatchSerializer,
    EmergencyRequestCreateSerializer,
    EmergencyRequestSerializer,
    MatchResponseSerializer,
    PublicRequestSerializer,
    StatusHistorySerializer,
)
from .services import EmergencyRequestService

service = EmergencyRequestService()


class EmergencyRequestViewSet(EnvelopeModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = EmergencyRequestSerializer

    def get_queryset(self):
        return EmergencyRequest.objects.filter(owner=self.request.user).select_related(
            "blood_group"
        )

    def get_serializer_class(self):
        if self.action == "create":
            return EmergencyRequestCreateSerializer
        return EmergencyRequestSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        obj = service.create(request.user, serializer.validated_data)
        return success(EmergencyRequestSerializer(obj).data, message="Request saved as draft.", status=201)

    def partial_update(self, request, *args, **kwargs):
        obj = self.get_object()
        if obj.status != "draft":
            raise PermissionDenied("Only draft requests can be edited.")
        serializer = EmergencyRequestCreateSerializer(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return success(EmergencyRequestSerializer(obj).data, message="Request updated.")

    @action(detail=True, methods=["post"], url_path="submit")
    def submit(self, request, pk=None):
        obj = self.get_object()
        obj = service.submit(obj, actor=request.user)
        return success(EmergencyRequestSerializer(obj).data, message="Request submitted.")

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        obj = self.get_object()
        obj = service.cancel(obj, actor=request.user, reason=request.data.get("reason", ""))
        return success(message="Request cancelled.")

    @action(detail=True, methods=["post"], url_path="fulfill")
    def fulfil(self, request, pk=None):
        obj = self.get_object()
        obj = service.fulfil(obj, actor=request.user)
        return success(message="Request marked as fulfilled.")

    @action(detail=True, methods=["get"], url_path="history")
    def history(self, request, pk=None):
        obj = self.get_object()
        return success(StatusHistorySerializer(obj.status_history.all(), many=True).data)

    @action(detail=True, methods=["get"], url_path="matches")
    def matches(self, request, pk=None):
        obj = self.get_object()
        matches = obj.matches.select_related("donor__user", "donor__blood_group")
        return success(DonorMatchSerializer(matches, many=True).data)


class NearbyRequestsView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "search"

    def get(self, request):
        profile = getattr(request.user, "donor_profile", None)
        lat = request.query_params.get("latitude") or getattr(request.user, "latitude", None)
        lon = request.query_params.get("longitude") or getattr(request.user, "longitude", None)
        if not lat or not lon:
            raise ValidationError({"location": "Location is required to find nearby requests."})

        lat, lon = float(lat), float(lon)
        radius = min(float(request.query_params.get("radius_km", 25)), 100)
        lat_delta, lon_delta = radius / 110.574, radius / (111.320 * max(0.05, __import__("math").cos(__import__("math").radians(lat))))
        qs = EmergencyRequest.objects.filter(
            status__in=["published", "notifications_initiated", "responses_received"],
            moderation_state="approved",
            latitude__isnull=False,
            longitude__isnull=False,
            latitude__gte=lat - lat_delta,
            latitude__lte=lat + lat_delta,
            longitude__gte=lon - lon_delta,
            longitude__lte=lon + lon_delta,
        ).exclude(owner=request.user).select_related("blood_group")

        results = []
        for req in qs:
            distance = haversine_km(lat, lon, req.latitude, req.longitude)
            if distance <= radius:
                item = PublicRequestSerializer(req).data
                item["approx_distance_km"] = round(distance, 1)
                results.append(item)
        results.sort(key=lambda x: x["approx_distance_km"])
        return success({"count": len(results), "results": results})


class MatchResponseView(APIView):
    """A donor responds to a request without exposing private data."""

    permission_classes = [IsAuthenticated]

    def post(self, request, match_id):
        serializer = MatchResponseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = getattr(request.user, "donor_profile", None)
        if profile is None:
            raise PermissionDenied("Only donors can respond to requests.")
        match = DonorMatch.objects.filter(id=match_id, donor=profile).first()
        if match is None:
            raise PermissionDenied("This match does not belong to you.")
        match = service.respond(match, serializer.validated_data["response"])
        return success(DonorMatchSerializer(match).data, message="Response recorded.")
