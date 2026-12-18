"""Root URL configuration."""
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

from config.api_v1 import urlpatterns as api_v1_urls


def health(request):
    """Liveness probe. Deliberately dependency-free."""
    return JsonResponse({"status": "ok", "service": "bloodlink"})


def readiness(request):
    """Readiness probe: verifies the database can answer a query."""
    from django.db import connection

    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return JsonResponse({"status": "ready", "database": "ok"})
    except Exception as exc:  # noqa: BLE001 - readiness must report, not raise
        return JsonResponse({"status": "unavailable", "database": str(exc)}, status=503)


urlpatterns = [
    path("admin/", admin.site.urls),
    path("health/", health, name="health"),
    path("ready/", readiness, name="readiness"),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    path("api/v1/", include(api_v1_urls)),
]
