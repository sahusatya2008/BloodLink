from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.responses import success
from .models import RecipientPreference


class RecipientPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = RecipientPreference
        fields = [
            "default_city", "default_district", "default_state",
            "default_radius_km", "notify_on_status_change",
        ]

    def validate_default_radius_km(self, value):
        if value not in (5, 10, 25, 50, 100):
            raise serializers.ValidationError("Choose 5, 10, 25, 50 or 100 km.")
        return value


class RecipientPreferenceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        pref, _ = RecipientPreference.objects.get_or_create(user=request.user)
        return success(RecipientPreferenceSerializer(pref).data)

    def patch(self, request):
        pref, _ = RecipientPreference.objects.get_or_create(user=request.user)
        serializer = RecipientPreferenceSerializer(pref, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return success(serializer.data, message="Preferences saved.")
