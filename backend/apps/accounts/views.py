"""Account endpoints."""
from rest_framework import viewsets

from common.viewsets import EnvelopeReadOnlyModelViewSet
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.permissions import HasRole
from common.responses import success
from .models import Role, User
from .serializers import RoleSerializer, UserAdminSerializer, UserMeSerializer


class MeView(APIView):
    """The authenticated user's own account."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return success(UserMeSerializer(request.user).data)

    def patch(self, request):
        serializer = UserMeSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return success(serializer.data, message="Profile updated.")


class MyRolesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return success(RoleSerializer(request.user.roles.all(), many=True).data)


class UserViewSet(EnvelopeReadOnlyModelViewSet):
    """Administrative user management."""

    queryset = User.objects.all().select_related().prefetch_related("roles")
    serializer_class = UserAdminSerializer
    permission_classes = [IsAuthenticated, HasRole]
    required_roles = ["admin", "super_admin"]

    def get_queryset(self):
        qs = super().get_queryset()
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(full_name__icontains=search) | qs.filter(email__icontains=search)
        return qs

    @action(detail=True, methods=["post"], url_path="suspend")
    def suspend(self, request, pk=None):
        user = self.get_object()
        if user.is_superuser:
            return success(message="Super administrator accounts cannot be suspended.", status=400)
        user.is_suspended = True
        user.suspension_reason = request.data.get("reason", "")
        user.save(update_fields=["is_suspended", "suspension_reason", "updated_at"])
        return success(message="Account suspended.")

    @action(detail=True, methods=["post"], url_path="restore")
    def restore(self, request, pk=None):
        user = self.get_object()
        user.is_suspended = False
        user.suspension_reason = ""
        user.save(update_fields=["is_suspended", "suspension_reason", "updated_at"])
        return success(message="Account restored.")
