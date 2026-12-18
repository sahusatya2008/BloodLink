from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import LocationViewSet, MyProfileView

router = DefaultRouter()
router.register("locations", LocationViewSet, basename="location")

urlpatterns = [
    path("me/", MyProfileView.as_view(), name="my-profile"),
    path("", include(router.urls)),
]
