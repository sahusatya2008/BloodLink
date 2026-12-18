from rest_framework import serializers

from .models import CommunityContent


class CommunityContentSerializer(serializers.ModelSerializer):
    class Meta:
        model = CommunityContent
        fields = [
            "id", "kind", "title", "slug", "body", "summary", "city",
            "event_date", "is_published", "created_at",
        ]
        read_only_fields = ["id", "is_published", "created_at"]
