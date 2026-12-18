from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AuditLogViewSet,
    DonorVerificationView,
    InstitutionVerificationView,
    PlatformConfigViewSet,
    ReportResolveView,
    ReportViewSet,
    RequestReviewView,
)

router = DefaultRouter()
router.register("reports", ReportViewSet, basename="report")
router.register("audit-logs", AuditLogViewSet, basename="audit-log")
router.register("config", PlatformConfigViewSet, basename="platform-config")

urlpatterns = [
    path("reports/<uuid:pk>/resolve/", ReportResolveView.as_view(), name="report-resolve"),
    path("donors/<uuid:pk>/verify/", DonorVerificationView.as_view(), name="donor-verify"),
    path(
        "institutions/<str:institution_type>/<uuid:pk>/verify/",
        InstitutionVerificationView.as_view(),
        name="institution-verify",
    ),
    path("requests/<uuid:pk>/review/", RequestReviewView.as_view(), name="request-review"),
    path("", include(router.urls)),
]
