from rest_framework import viewsets

from common.viewsets import EnvelopeModelViewSet
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.serializers import ValidationError
from rest_framework.views import APIView

from common.responses import success
from apps.accounts.models import User
from .models import Hospital, InstitutionStaff
from .serializers import HospitalSerializer, StaffSerializer


class HospitalViewSet(EnvelopeModelViewSet):
    serializer_class = HospitalSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = Hospital.objects.all()
        if self.action in ("list", "retrieve"):
            qs = qs.filter(is_verified=True)
        city = self.request.query_params.get("city")
        if city:
            qs = qs.filter(city__icontains=city)
        return qs

    def perform_create(self, serializer):
        hospital = serializer.save()
        InstitutionStaff.objects.create(hospital=hospital, user=self.request.user, designation="Primary contact")

    @action(detail=True, methods=["get"], url_path="staff")
    def staff(self, request, pk=None):
        hospital = self.get_object()
        if not hospital.staff.filter(user=request.user, is_authorized=True).exists() and not request.user.is_admin:
            return success(message="Not authorized.", status=403)
        return success(StaffSerializer(hospital.staff.all(), many=True).data)

    @action(detail=True, methods=["post"], url_path="staff")
    def add_staff(self, request, pk=None):
        hospital = self.get_object()
        if not hospital.staff.filter(user=request.user, is_authorized=True).exists() and not request.user.is_admin:
            return success(message="Not authorized.", status=403)
        email = request.data.get("email")
        user = User.objects.filter(email__iexact=email).first()
        if user is None:
            raise ValidationError({"email": "No account with this email."})
        staff, created = InstitutionStaff.objects.get_or_create(
            hospital=hospital, user=user,
            defaults={"designation": request.data.get("designation", "")},
        )
        return success(StaffSerializer(staff).data, status=201 if created else 200)
