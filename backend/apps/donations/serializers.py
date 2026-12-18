from rest_framework import serializers

from .models import DonationRecord


class DonationRecordSerializer(serializers.ModelSerializer):
    hospital_name = serializers.CharField(source="hospital.name", read_only=True, allow_null=True)
    blood_bank_name = serializers.CharField(source="blood_bank.name", read_only=True, allow_null=True)

    class Meta:
        model = DonationRecord
        fields = [
            "id", "donor", "donation_date", "donation_type", "hospital", "hospital_name",
            "blood_bank", "blood_bank_name", "institution_name", "certificate",
            "verification_status", "note", "created_at",
        ]
        read_only_fields = ["id", "donor", "verification_status", "confirmed_by", "confirmed_at", "created_at"]
