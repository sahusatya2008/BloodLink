"""Administrative analytics backed by real database aggregates."""
from datetime import timedelta

from django.db.models import Count
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.permissions import HasRole
from common.responses import success
from apps.accounts.models import User
from apps.blood_banks.models import BloodBank
from apps.donors.models import DonorProfile
from apps.emergency_requests.models import EmergencyRequest
from apps.hospitals.models import Hospital
from apps.messaging.models import MessageReport
from apps.moderation.models import UserReport
from apps.notifications.models import NotificationDelivery
from apps.privacy.models import VerificationRecord


class AdminDashboardView(APIView):
    permission_classes = [IsAuthenticated, HasRole]
    required_roles = ["admin", "super_admin", "moderator"]

    def get(self, request):
        now = timezone.now()
        week_ago = now - timedelta(days=7)
        delivery = NotificationDelivery.objects.values("state").annotate(total=Count("id"))
        delivery_stats = {row["state"]: row["total"] for row in delivery}
        blood_demand = list(
            EmergencyRequest.objects.values("blood_group__code")
            .annotate(total=Count("id"))
            .order_by("-total")[:10]
        )
        status_breakdown = list(
            EmergencyRequest.objects.values("status").annotate(total=Count("id"))
        )
        return success(
            {
                "users": {
                    "total": User.objects.count(),
                    "registered_donors": DonorProfile.objects.count(),
                    "discoverable_donors": DonorProfile.objects.filter(
                        consent_to_discovery=True, availability="available", is_deactivated=False
                    ).count(),
                    "signups_last_7_days": User.objects.filter(created_at__gte=week_ago).count(),
                },
                "requests": {
                    "total": EmergencyRequest.objects.count(),
                    "active": EmergencyRequest.objects.filter(
                        status__in=["published", "notifications_initiated", "responses_received"]
                    ).count(),
                    "by_status": status_breakdown,
                    "by_blood_group": blood_demand,
                },
                "institutions": {
                    "hospitals": Hospital.objects.count(),
                    "pending_hospital_verification": Hospital.objects.filter(is_verified=False).count(),
                    "blood_banks": BloodBank.objects.count(),
                    "pending_blood_bank_verification": BloodBank.objects.filter(is_verified=False).count(),
                },
                "moderation": {
                    "open_reports": UserReport.objects.filter(status="open").count(),
                    "message_reports": MessageReport.objects.filter(resolved=False).count(),
                    "pending_verifications": VerificationRecord.objects.filter(status="pending").count(),
                },
                "notifications": {
                    "by_state": delivery_stats,
                    "total": sum(delivery_stats.values()),
                },
            }
        )
