from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import MeView, MyRolesView, UserViewSet

router = DefaultRouter()
router.register("users", UserViewSet, basename="user")

urlpatterns = [
    path("me/", MeView.as_view(), name="me"),
    path("me/roles/", MyRolesView.as_view(), name="my-roles"),
    path("", include(router.urls)),
]
