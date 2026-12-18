from rest_framework import viewsets

from common.viewsets import EnvelopeModelViewSet
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.responses import success
from .models import UserLocation, UserProfile
from .serializers import UserLocationSerializer, UserProfileSerializer


class MyProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        return success(UserProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        serializer = UserProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return success(serializer.data, message="Profile updated.")


class LocationViewSet(EnvelopeModelViewSet):
    serializer_class = UserLocationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return UserLocation.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        is_primary = serializer.validated_data.get("is_primary", False)
        if is_primary:
            UserLocation.objects.filter(user=self.request.user, is_primary=True).update(
                is_primary=False
            )
        serializer.save(user=self.request.user)

    def perform_update(self, serializer):
        is_primary = serializer.validated_data.get("is_primary", False)
        if is_primary:
            UserLocation.objects.filter(user=self.request.user, is_primary=True).exclude(
                pk=serializer.instance.pk
            ).update(is_primary=False)
        serializer.save()
