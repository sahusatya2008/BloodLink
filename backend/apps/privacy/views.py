from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.responses import success
from .models import CONSENT_PURPOSES, CONSENT_VERSION, ConsentRecord, PrivacyPreference
from .services import ConsentService, DataExportService


class PrivacyPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrivacyPreference
        fields = [
            "show_approximate_distance",
            "allow_contact_requests",
            "allow_nearby_request_notifications",
            "email_notifications",
            "sms_notifications",
            "browser_push",
            "data_processing_consent",
            "consent_version",
        ]
        read_only_fields = ["consent_version"]


class PrivacyView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        preference, _ = PrivacyPreference.objects.get_or_create(user=request.user)
        consents = request.user.consents.filter(version=CONSENT_VERSION).values(
            "purpose", "granted", "granted_at", "revoked_at"
        )
        return success({"preferences": PrivacyPreferenceSerializer(preference).data, "consents": list(consents)})

    def patch(self, request):
        preference, _ = PrivacyPreference.objects.get_or_create(user=request.user)
        serializer = PrivacyPreferenceSerializer(preference, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return success(serializer.data, message="Privacy preferences saved.")


class ConsentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        purpose = request.data.get("purpose")
        granted = request.data.get("granted")
        if purpose not in {c[0] for c in CONSENT_PURPOSES}:
            from rest_framework.serializers import ValidationError

            raise ValidationError({"purpose": "Invalid consent purpose."})
        if not isinstance(granted, bool):
            from rest_framework.serializers import ValidationError

            raise ValidationError({"granted": "Must be true or false."})
        record = ConsentService.set_consent(request.user, purpose, granted)
        return success(
            {"purpose": record.purpose, "granted": record.granted},
            message="Consent updated and applied immediately.",
        )

    def delete(self, request):
        ConsentService.revoke_all(request.user)
        return success(message="All consent withdrawn. You are excluded from discovery and notifications.")


class DataExportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return success(DataExportService.export(request.user))
