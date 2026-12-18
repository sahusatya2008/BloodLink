"""Account serializers. Public representations never include private fields."""
from rest_framework import serializers

from .models import Role, User


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ["id", "code", "name", "description"]


class UserPublicSerializer(serializers.ModelSerializer):
    """Privacy-safe representation suitable for donor search results."""

    display_label = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "display_label", "city", "district", "state"]

    def get_display_label(self, obj):
        name = (obj.full_name or "").strip()
        if not name:
            return "Donor"
        parts = name.split()
        if len(parts) == 1:
            return parts[0]
        return f"{parts[0]} {parts[-1][0]}."


class UserMeSerializer(serializers.ModelSerializer):
    roles = RoleSerializer(many=True, read_only=True)
    verification_status = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "phone",
            "full_name",
            "date_of_birth",
            "profile_photo",
            "state",
            "district",
            "city",
            "locality",
            "pincode",
            "preferred_language",
            "email_verified_at",
            "phone_verified_at",
            "verification_status",
            "roles",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "email",
            "email_verified_at",
            "phone_verified_at",
            "verification_status",
            "roles",
            "created_at",
        ]


class UserAdminSerializer(serializers.ModelSerializer):
    roles = RoleSerializer(many=True, read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "phone",
            "full_name",
            "is_active",
            "is_suspended",
            "suspension_reason",
            "email_verified_at",
            "phone_verified_at",
            "roles",
            "created_at",
        ]
