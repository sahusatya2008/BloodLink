from django.urls import path

from .views import DiscoveryMetadataView, DonorSearchView

urlpatterns = [
    path("search/", DonorSearchView.as_view(), name="donor-search"),
    path("metadata/", DiscoveryMetadataView.as_view(), name="discovery-metadata"),
]
