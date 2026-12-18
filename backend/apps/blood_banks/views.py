from rest_framework import viewsets

from common.viewsets import EnvelopeModelViewSet
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from common.responses import success
from .models import BloodAvailabilityNotice, BloodBank
from .serializers import BloodBankSerializer, NoticeSerializer


class BloodBankViewSet(EnvelopeModelViewSet):
    serializer_class = BloodBankSerializer

    def get_permissions(self):
        return [AllowAny()] if self.action in ("list", "retrieve") else [IsAuthenticated()]

    def get_queryset(self):
        qs = BloodBank.objects.all()
        if self.action in ("list", "retrieve"):
            qs = qs.filter(is_verified=True)
        city = self.request.query_params.get("city")
        if city:
            qs = qs.filter(city__icontains=city)
        return qs


class NoticeView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = BloodAvailabilityNotice.objects.select_related("blood_bank", "blood_group").filter(
            blood_bank__is_verified=True
        )
        bank = request.query_params.get("blood_bank")
        if bank:
            qs = qs.filter(blood_bank_id=bank)
        serializer = NoticeSerializer(qs[:100], many=True)
        return success(
            {
                "results": serializer.data,
                "warning": "Notices are manually posted and are not live inventory. "
                "Confirm availability with the blood bank before relying on it.",
            }
        )

    def post(self, request, bank_id):
        bank = BloodBank.objects.filter(id=bank_id).first()
        if bank is None:
            return success(message="Blood bank not found.", status=404)
        serializer = NoticeSerializer(data={**request.data, "blood_bank": str(bank_id)})
        serializer.is_valid(raise_exception=True)
        serializer.save(posted_by=request.user)
        return success(serializer.data, status=201)
