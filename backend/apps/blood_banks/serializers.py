from rest_framework import serializers

from .models import BloodAvailabilityNotice, BloodBank


class BloodBankSerializer(serializers.ModelSerializer):
    class Meta:
        model = BloodBank
        fields = [
            "id", "name", "license_number", "address", "city", "district", "state",
            "pincode", "latitude", "longitude", "phone", "email", "is_verified",
            "inventory_synced", "inventory_source", "updated_at",
        ]
        read_only_fields = ["id", "is_verified", "inventory_synced", "inventory_source", "updated_at"]


class NoticeSerializer(serializers.ModelSerializer):
    blood_group_code = serializers.CharField(source="blood_group.code", read_only=True)

    class Meta:
        model = BloodAvailabilityNotice
        fields = [
            "id", "blood_bank", "blood_group", "blood_group_code", "component_type",
            "status", "note", "expires_at", "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]
