from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import BloodGroupViewSet

router = DefaultRouter()
router.register("", BloodGroupViewSet, basename="blood-group")

urlpatterns = [path("", include(router.urls))]
