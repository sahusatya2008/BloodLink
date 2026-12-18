from rest_framework.permissions import AllowAny
from rest_framework.serializers import ValidationError
from rest_framework.views import APIView

from common.responses import success
from .services import get_geocoding_provider


class GeocodeView(APIView):
    """Optional address lookup. Always degrades gracefully."""

    permission_classes = [AllowAny]
    throttle_scope = "search"

    def get(self, request):
        query = request.query_params.get("q", "").strip()
        if len(query) < 3:
            raise ValidationError({"q": "Enter at least 3 characters."})
        results = get_geocoding_provider().geocode(query)
        return success(
            {
                "provider": get_geocoding_provider().name,
                "available": bool(results),
                "results": results,
            }
        )
