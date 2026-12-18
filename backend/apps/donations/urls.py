from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import DonationSummaryView, DonationViewSet

router = DefaultRouter()
router.register("", DonationViewSet, basename="donation")

urlpatterns = [
    path("summary/", DonationSummaryView.as_view(), name="donation-summary"),
    path("", include(router.urls)),
]
