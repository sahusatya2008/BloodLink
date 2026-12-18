from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CampaignApprovalView, CampaignViewSet

router = DefaultRouter()
router.register("", CampaignViewSet, basename="campaign")

urlpatterns = [
    path("<uuid:pk>/moderate/", CampaignApprovalView.as_view(), name="campaign-moderate"),
    path("", include(router.urls)),
]
