"""Integration status without exposing any credentials."""
import os

from django.conf import settings
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from common.responses import success
from apps.authentication.providers import get_sms_provider
from apps.geolocation.services import get_geocoding_provider


class IntegrationStatusView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        sms = get_sms_provider()
        geo = get_geocoding_provider()
        return success(
            {
                "sms": {"provider": sms.name, "configured": bool(os.environ.get("SMS_WEBHOOK_URL"))},
                "email": {"provider": "django", "configured": settings.EMAIL_BACKEND},
                "geocoding": {"provider": geo.name, "configured": geo.name != "offline"},
                "map": {"provider": os.environ.get("MAP_PROVIDER", "none")},
                "analytics": {"provider": "local_database", "configured": True},
            }
        )
