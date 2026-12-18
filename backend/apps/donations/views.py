from rest_framework import viewsets

from common.viewsets import EnvelopeModelViewSet
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.responses import success
from .models import DonationRecord
from .serializers import DonationRecordSerializer


class DonationViewSet(EnvelopeModelViewSet):
    serializer_class = DonationRecordSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return DonationRecord.objects.filter(donor=self.request.user).select_related(
            "hospital", "blood_bank"
        )

    def perform_create(self, serializer):
        serializer.save(donor=self.request.user)


class DonationSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = request.user.donations.all()
        return success(
            {
                "total": qs.count(),
                "self_reported": qs.filter(verification_status="self_reported").count(),
                "institution_confirmed": qs.filter(
                    verification_status="institution_confirmed"
                ).count(),
                "last_donation_date": (
                    qs.order_by("-donation_date").first().donation_date if qs.exists() else None
                ),
                "note": "Self-reported records are not verified medical eligibility.",
            }
        )
