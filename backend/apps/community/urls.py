from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CommunityViewSet

router = DefaultRouter()
router.register("", CommunityViewSet, basename="community-content")

urlpatterns = [path("", include(router.urls))]
