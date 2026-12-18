"""Donor self-service endpoints."""
from rest_framework.permissions import IsAuthenticated
from rest_framework.serializers import ValidationError
from rest_framework.views import APIView

from common.responses import success
from .models import AvailabilityLog, DonorProfile
from .serializers import AvailabilityUpdateSerializer, DonorProfileSerializer


class MyDonorProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = getattr(request.user, "donor_profile", None)
        if profile is None:
            return success(data=None, message="No donor profile yet.")
        return success(DonorProfileSerializer(profile).data)

    def post(self, request):
        if hasattr(request.user, "donor_profile"):
            raise ValidationError({"detail": "You already have a donor profile."})
        serializer = DonorProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = serializer.save(user=request.user)
        return success(DonorProfileSerializer(profile).data, message="Donor profile created.", status=201)

    def patch(self, request):
        profile = getattr(request.user, "donor_profile", None)
        if profile is None:
            return success(message="No donor profile yet.", status=404)
        serializer = DonorProfileSerializer(
            profile, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return success(serializer.data, message="Donor profile updated.")


class AvailabilityView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        profile = getattr(request.user, "donor_profile", None)
        if profile is None:
            return success(message="No donor profile yet.", status=404)
        serializer = AvailabilityUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        previous = profile.availability
        current = serializer.validated_data["availability"]
        if previous != current:
            AvailabilityLog.objects.create(
                donor=profile,
                previous=previous,
                current=current,
                changed_by=request.user,
                reason=serializer.validated_data.get("note", ""),
            )
        profile.availability = current
        profile.availability_note = serializer.validated_data.get("note", "")
        profile.availability_confirmed_at = __import__("django").utils.timezone.now()
        profile.save(update_fields=["availability", "availability_note", "availability_confirmed_at", "updated_at"])
        return success(
            DonorProfileSerializer(profile).data,
            message=(
                "You are excluded from discovery until you set availability to Available and consent to discovery."
                if current != "available"
                else "Availability updated."
            ),
        )


class AvailabilityHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = getattr(request.user, "donor_profile", None)
        if profile is None:
            return success([])
        data = [
            {
                "previous": log.previous,
                "current": log.current,
                "reason": log.reason,
                "created_at": log.created_at,
            }
            for log in profile.availability_log.all()[:50]
        ]
        return success(data)


class DonorVerificationRequestView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        profile = getattr(request.user, "donor_profile", None)
        if profile is None:
            return success(message="No donor profile yet.", status=404)
        if profile.verification_status in ("submitted", "verified"):
            return success(message="Verification already requested.", status=409)
        profile.verification_status = "submitted"
        profile.verification_note = request.data.get("note", "")[:500]
        profile.save(update_fields=["verification_status", "verification_note", "updated_at"])
        return success(message="Verification submitted for review.")
