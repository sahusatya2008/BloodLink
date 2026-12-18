from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import EmergencyRequestViewSet, MatchResponseView, NearbyRequestsView

router = DefaultRouter()
router.register("", EmergencyRequestViewSet, basename="emergency-request")

urlpatterns = [
    path("nearby/", NearbyRequestsView.as_view(), name="nearby-requests"),
    path("matches/<uuid:match_id>/respond/", MatchResponseView.as_view(), name="match-response"),
    path("", include(router.urls)),
]
