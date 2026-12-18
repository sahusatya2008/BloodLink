from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import NotificationHealthView, NotificationViewSet

router = DefaultRouter()
router.register("", NotificationViewSet, basename="notification")

urlpatterns = [
    path("health/", NotificationHealthView.as_view(), name="notification-health"),
    path("", include(router.urls)),
]
