from rest_framework import serializers

from common.validators import validate_future_datetime, validate_indian_mobile
from .models import (
    COMPONENT_CHOICES,
    PRIORITY_CHOICES,
    RESPONSE_CHOICES,
    DonorMatch,
    EmergencyRequest,
    RequestStatusHistory,
)


class EmergencyRequestCreateSerializer(serializers.ModelSerializer):
    required_by = serializers.DateTimeField()
    contact_phone = serializers.CharField(max_length=15)
    consent_confirmed = serializers.BooleanField()

    class Meta:
        model = EmergencyRequest
        fields = [
            "blood_group",
            "component_type",
            "required_units",
            "hospital_name",
            "hospital_address",
            "city",
            "district",
            "state",
            "latitude",
            "longitude",
            "required_by",
            "priority",
            "contact_person",
            "contact_phone",
            "additional_information",
            "consent_confirmed",
        ]

    def validate_required_by(self, value):
        return validate_future_datetime(value)

    def validate_contact_phone(self, value):
        return validate_indian_mobile(value)

    def validate_component_type(self, value):
        if value not in {c[0] for c in COMPONENT_CHOICES}:
            raise serializers.ValidationError("Invalid component type.")
        return value

    def validate_priority(self, value):
        if value not in {c[0] for c in PRIORITY_CHOICES}:
            raise serializers.ValidationError("Invalid priority.")
        return value

    def validate(self, attrs):
        if not attrs.get("consent_confirmed"):
            raise serializers.ValidationError(
                {"consent_confirmed": "You must confirm the privacy declaration."}
            )
        return attrs


class EmergencyRequestSerializer(serializers.ModelSerializer):
    blood_group_code = serializers.CharField(source="blood_group.code", read_only=True)

    class Meta:
        model = EmergencyRequest
        fields = [
            "id",
            "reference",
            "blood_group",
            "blood_group_code",
            "component_type",
            "required_units",
            "hospital_name",
            "hospital_address",
            "city",
            "district",
            "state",
            "latitude",
            "longitude",
            "required_by",
            "priority",
            "contact_person",
            "contact_phone",
            "additional_information",
            "status",
            "moderation_state",
            "duplicate_of",
            "published_at",
            "expires_at",
            "fulfilled_at",
            "cancelled_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id", "reference", "status", "moderation_state", "duplicate_of",
            "published_at", "expires_at", "fulfilled_at", "cancelled_at",
            "created_at", "updated_at",
        ]


class PublicRequestSerializer(serializers.ModelSerializer):
    """Nearby-request view. Contact details are deliberately omitted."""

    blood_group_code = serializers.CharField(source="blood_group.code", read_only=True)

    class Meta:
        model = EmergencyRequest
        fields = [
            "id",
            "reference",
            "blood_group_code",
            "component_type",
            "required_units",
            "hospital_name",
            "city",
            "district",
            "state",
            "required_by",
            "priority",
            "published_at",
        ]


class StatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = RequestStatusHistory
        fields = ["id", "from_status", "to_status", "note", "created_at"]


class DonorMatchSerializer(serializers.ModelSerializer):
    """Seeker-facing match: no contact details are exposed."""

    donor_identifier = serializers.CharField(source="donor.donor_identifier", read_only=True)
    display = serializers.SerializerMethodField()
    blood_group = serializers.CharField(source="donor.blood_group.code", read_only=True)
    contact_request_available = serializers.BooleanField(read_only=True)

    class Meta:
        model = DonorMatch
        fields = [
            "id",
            "donor_identifier",
            "display",
            "blood_group",
            "distance_km",
            "rank_score",
            "response",
            "responded_at",
            "contact_request_available",
        ]

    def get_display(self, obj):
        name = (obj.donor.user.full_name or "").split()
        if not name:
            return "Donor"
        return f"{name[0]} {name[-1][0]}." if len(name) > 1 else name[0]


class MatchResponseSerializer(serializers.Serializer):
    response = serializers.ChoiceField(choices=RESPONSE_CHOICES)
