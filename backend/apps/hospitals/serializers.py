from rest_framework import serializers

from .models import Hospital, InstitutionStaff


class HospitalSerializer(serializers.ModelSerializer):
    class Meta:
        model = Hospital
        fields = [
            "id", "name", "registration_number", "address", "city", "district", "state",
            "pincode", "latitude", "longitude", "phone", "email", "emergency_contact",
            "is_verified", "inventory_synced", "inventory_source", "updated_at",
        ]
        read_only_fields = ["id", "is_verified", "inventory_synced", "inventory_source", "updated_at"]


class StaffSerializer(serializers.ModelSerializer):
    email = serializers.CharField(source="user.email", read_only=True)

    class Meta:
        model = InstitutionStaff
        fields = ["id", "user", "email", "designation", "is_authorized"]
        read_only_fields = ["id", "is_authorized"]
