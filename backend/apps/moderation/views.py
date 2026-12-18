"""Administration and moderation endpoints (server-side RBAC)."""
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.serializers import ValidationError
from rest_framework.views import APIView

from common.permissions import HasRole
from common.responses import success
from common.viewsets import EnvelopeModelViewSet, EnvelopeReadOnlyModelViewSet
from apps.accounts.models import User
from apps.audit_logs.models import AuditLog
from apps.audit_logs.serializers import AuditLogSerializer
from apps.audit_logs.services import AuditService
from apps.donors.models import DonorProfile
from apps.emergency_requests.models import EmergencyRequest
from apps.emergency_requests.services import EmergencyRequestService
from apps.hospitals.models import Hospital
from apps.blood_banks.models import BloodBank
from apps.privacy.models import VerificationRecord
from django.utils import timezone

from .models import PlatformConfiguration, UserReport
from .serializers import (
    ConfigSerializer,
    ReportResolveSerializer,
    RequestReviewSerializer,
    UserReportSerializer,
    VerificationDecisionSerializer,
)


class AdminBase(APIView):
    permission_classes = [IsAuthenticated, HasRole]
    required_roles = ["admin", "super_admin"]

    def client_ip(self, request):
        xff = request.META.get("HTTP_X_FORWARDED_FOR")
        return xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR")


class ReportViewSet(EnvelopeReadOnlyModelViewSet):
    serializer_class = UserReportSerializer
    permission_classes = [IsAuthenticated, HasRole]
    required_roles = ["moderator", "admin", "super_admin"]

    def get_queryset(self):
        qs = UserReport.objects.select_related("reporter")
        status = self.request.query_params.get("status")
        if status:
            qs = qs.filter(status=status)
        return qs


class ReportResolveView(AdminBase):
    def post(self, request, pk):
        serializer = ReportResolveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        report = UserReport.objects.filter(id=pk).first()
        if report is None:
            return success(message="Report not found.", status=404)
        report.status = serializer.validated_data["status"]
        report.resolution_note = serializer.validated_data.get("note", "")
        report.reviewed_by = request.user
        report.save()
        AuditService.record(
            request.user, "report.resolved", "UserReport", report.id,
            {"status": report.status}, self.client_ip(request),
        )
        return success(UserReportSerializer(report).data, message="Report updated.")


class DonorVerificationView(AdminBase):
    def post(self, request, pk):
        serializer = VerificationDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        donor = DonorProfile.objects.filter(id=pk).first()
        if donor is None:
            return success(message="Donor profile not found.", status=404)
        approved = serializer.validated_data["approved"]
        donor.verification_status = "verified" if approved else "rejected"
        donor.verification_note = serializer.validated_data.get("note", "")
        donor.save(update_fields=["verification_status", "verification_note", "updated_at"])
        VerificationRecord.objects.create(
            subject_type="donor",
            subject_id=donor.id,
            status="verified" if approved else "rejected",
            verified_by=request.user,
            notes=serializer.validated_data.get("note", ""),
            decided_at=timezone.now(),
        )
        AuditService.record(
            request.user, "donor.verification", "DonorProfile", donor.id,
            {"approved": approved}, self.client_ip(request),
        )
        return success(message="Verification decision recorded.")


class InstitutionVerificationView(AdminBase):
    def post(self, request, institution_type, pk):
        serializer = VerificationDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        model = {"hospital": Hospital, "blood-bank": BloodBank}.get(institution_type)
        if model is None:
            raise ValidationError({"institution_type": "Invalid institution type."})
        institution = model.objects.filter(id=pk).first()
        if institution is None:
            return success(message="Institution not found.", status=404)
        approved = serializer.validated_data["approved"]
        institution.is_verified = approved
        institution.verification_note = serializer.validated_data.get("note", "")
        institution.save(update_fields=["is_verified", "verification_note", "updated_at"])
        AuditService.record(
            request.user, "institution.verification", model.__name__, institution.id,
            {"approved": approved}, self.client_ip(request),
        )
        return success(message="Institution verification updated.")


class RequestReviewView(AdminBase):
    def post(self, request, pk):
        serializer = RequestReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        req = EmergencyRequest.objects.filter(id=pk).first()
        if req is None:
            return success(message="Request not found.", status=404)
        service = EmergencyRequestService()
        if serializer.validated_data["decision"] == "publish":
            req = service.publish(req, actor=request.user)
        else:
            req = service.reject(req, actor=request.user, reason=serializer.validated_data.get("reason", ""))
        AuditService.record(
            request.user, "request.review", "EmergencyRequest", req.id,
            {"decision": serializer.validated_data["decision"]}, self.client_ip(request),
        )
        return success(message="Review decision applied.")


class AuditLogViewSet(EnvelopeReadOnlyModelViewSet):
    serializer_class = AuditLogSerializer
    permission_classes = [IsAuthenticated, HasRole]
    required_roles = ["admin", "super_admin"]

    def get_queryset(self):
        qs = AuditLog.objects.select_related("actor")
        action = self.request.query_params.get("action")
        if action:
            qs = qs.filter(action__icontains=action)
        return qs


class PlatformConfigViewSet(EnvelopeModelViewSet):
    serializer_class = ConfigSerializer
    permission_classes = [IsAuthenticated, HasRole]
    required_roles = ["super_admin"]
    queryset = PlatformConfiguration.objects.all()

    def perform_create(self, serializer):
        serializer.save()
        AuditService.record(
            self.request.user, "config.created", "PlatformConfiguration",
            serializer.instance.id, {"key": serializer.instance.key}, None,
        )
