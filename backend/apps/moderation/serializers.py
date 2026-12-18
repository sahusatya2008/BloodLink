from rest_framework import serializers

from .models import PlatformConfiguration, UserReport


class UserReportSerializer(serializers.ModelSerializer):
    reporter_email = serializers.CharField(source="reporter.email", read_only=True)

    class Meta:
        model = UserReport
        fields = [
            "id", "reporter", "reporter_email", "subject_type", "subject_id",
            "reason", "details", "status", "reviewed_by", "resolution_note", "created_at",
        ]
        read_only_fields = fields


class ReportResolveSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["resolved", "dismissed", "reviewing"])
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000)


class VerificationDecisionSerializer(serializers.Serializer):
    approved = serializers.BooleanField()
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class RequestReviewSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["publish", "reject"])
    reason = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class ConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformConfiguration
        fields = ["id", "key", "value", "description", "updated_at"]
        read_only_fields = ["id", "updated_at"]
