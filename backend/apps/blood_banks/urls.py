from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import BloodBankViewSet, NoticeView

router = DefaultRouter()
router.register("", BloodBankViewSet, basename="blood-bank")

urlpatterns = [
    path("notices/", NoticeView.as_view(), name="availability-notices"),
    path("notices/<uuid:bank_id>/", NoticeView.as_view(), name="post-availability-notice"),
    path("", include(router.urls)),
]
