"""Donor serializers - strict separation between owner and public views."""
from django.utils import timezone
from rest_framework import serializers

from apps.accounts.serializers import UserPublicSerializer
from common.validators import validate_latitude, validate_longitude
from .models import AVAILABILITY_CHOICES, CONTACT_METHODS, AvailabilityLog, DonorProfile


class DonorProfileSerializer(serializers.ModelSerializer):
    blood_group_code = serializers.CharField(source="blood_group.code", read_only=True)
    verification_status = serializers.CharField(read_only=True)
    is_discoverable = serializers.BooleanField(read_only=True)

    class Meta:
        model = DonorProfile
        fields = [
            "id",
            "donor_identifier",
            "blood_group",
            "blood_group_code",
            "availability",
            "availability_confirmed_at",
            "availability_note",
            "city",
            "district",
            "state",
            "locality",
            "pincode",
            "latitude",
            "longitude",
            "preferred_contact_method",
            "consent_to_discovery",
            "consent_to_notifications",
            "verification_status",
            "verification_note",
            "last_donation_date",
            "is_deactivated",
            "is_discoverable",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "donor_identifier",
            "verification_status",
            "verification_note",
            "created_at",
            "updated_at",
        ]

    def validate_latitude(self, value):
        return validate_latitude(value) if value is not None else value

    def validate_longitude(self, value):
        return validate_longitude(value) if value is not None else value

    def validate_availability(self, value):
        if value not in {c[0] for c in AVAILABILITY_CHOICES}:
            raise serializers.ValidationError("Invalid availability state.")
        return value

    def validate_preferred_contact_method(self, value):
        if value not in {c[0] for c in CONTACT_METHODS}:
            raise serializers.ValidationError("Invalid contact method.")
        return value

    def update(self, instance, validated_data):
        old = instance.availability
        new = validated_data.get("availability", old)
        if old != new:
            AvailabilityLog.objects.create(
                donor=instance,
                previous=old,
                current=new,
                changed_by=self.context["request"].user,
                reason=validated_data.get("availability_note", ""),
            )
            if validated_data.get("availability_confirmed_at") is None:
                validated_data["availability_confirmed_at"] = timezone.now()
        return super().update(instance, validated_data)


class AvailabilityUpdateSerializer(serializers.Serializer):
    availability = serializers.ChoiceField(choices=AVAILABILITY_CHOICES)
    note = serializers.CharField(max_length=240, required=False, allow_blank=True)


class DonorSearchResultSerializer(serializers.Serializer):
    """Deliberately privacy-preserving: no email, phone, or exact coordinates."""

    donor_id = serializers.UUIDField()
    donor_identifier = serializers.CharField()
    display = UserPublicSerializer(source="user")
    blood_group = serializers.CharField()
    approx_distance_km = serializers.FloatField()
    locality = serializers.CharField()
    city = serializers.CharField()
    availability = serializers.CharField()
    verification_indicator = serializers.CharField()
    contact_request_available = serializers.BooleanField()
    approximate_coordinates = serializers.DictField()
