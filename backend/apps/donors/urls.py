from django.urls import path

from .views import (
    AvailabilityHistoryView,
    AvailabilityView,
    DonorVerificationRequestView,
    MyDonorProfileView,
)

urlpatterns = [
    path("me/", MyDonorProfileView.as_view(), name="my-donor-profile"),
    path("me/availability/", AvailabilityView.as_view(), name="donor-availability"),
    path("me/availability/history/", AvailabilityHistoryView.as_view(), name="availability-history"),
    path("me/verification/request/", DonorVerificationRequestView.as_view(), name="donor-verification-request"),
]
