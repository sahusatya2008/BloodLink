from rest_framework import serializers

from common.validators import validate_latitude, validate_longitude
from .models import UserLocation, UserProfile


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ["bio", "preferred_contact_method", "available_for_emergency_updates"]


class UserLocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserLocation
        fields = [
            "id",
            "label",
            "city",
            "district",
            "state",
            "pincode",
            "latitude",
            "longitude",
            "is_primary",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_latitude(self, value):
        return validate_latitude(value)

    def validate_longitude(self, value):
        return validate_longitude(value)
