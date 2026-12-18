from rest_framework import viewsets

from common.viewsets import EnvelopeModelViewSet
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.serializers import ValidationError
from rest_framework.views import APIView

from common.permissions import HasRole
from common.responses import success
from .models import Campaign
from .serializers import CampaignSerializer


class CampaignViewSet(EnvelopeModelViewSet):
    serializer_class = CampaignSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_queryset(self):
        if self.action in ("list", "retrieve"):
            return Campaign.objects.filter(status="published")
        return Campaign.objects.all()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user, status="draft")


class CampaignApprovalView(APIView):
    permission_classes = [IsAuthenticated, HasRole]
    required_roles = ["admin", "super_admin", "moderator"]

    def post(self, request, pk):
        campaign = Campaign.objects.filter(id=pk).first()
        if campaign is None:
            return success(message="Campaign not found.", status=404)
        action = request.data.get("action")
        if action not in ("publish", "archive", "reject"):
            raise ValidationError({"action": "Invalid action."})
        campaign.status = "published" if action == "publish" else "archived"
        campaign.approved_by = request.user
        campaign.save(update_fields=["status", "approved_by", "updated_at"])
        return success(message=f"Campaign {campaign.status}.")
