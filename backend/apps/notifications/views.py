from rest_framework import viewsets

from common.viewsets import EnvelopeReadOnlyModelViewSet
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.responses import success
from .models import Notification
from .serializers import DeliverySerializer, NotificationSerializer
from .services import NotificationService


class NotificationViewSet(EnvelopeReadOnlyModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = self.request.user.notifications.all()
        unread = self.request.query_params.get("unread")
        if unread in ("1", "true", "True"):
            qs = qs.filter(is_read=False)
        return qs

    @action(detail=False, methods=["get"], url_path="unread-count")
    def unread_count(self, request):
        return success({"count": self.request.user.notifications.filter(is_read=False).count()})

    @action(detail=True, methods=["post"], url_path="read")
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        NotificationService.mark_read(notification, request.user)
        return success(message="Marked as read.")

    @action(detail=False, methods=["post"], url_path="read-all")
    def mark_all_read(self, request):
        request.user.notifications.filter(is_read=False).update(
            is_read=True, read_at=__import__("django").utils.timezone.now()
        )
        return success(message="All notifications marked as read.")

    @action(detail=True, methods=["get"], url_path="deliveries")
    def deliveries(self, request, pk=None):
        notification = self.get_object()
        return success(DeliverySerializer(notification.deliveries.all(), many=True).data)


class NotificationHealthView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = request.user.notifications.all()
        return success(
            {
                "total": qs.count(),
                "unread": qs.filter(is_read=False).count(),
                "delivered": __import__("apps.notifications.models", fromlist=["NotificationDelivery"]).NotificationDelivery.objects.filter(
                    notification__recipient=request.user, state="sent"
                ).count(),
                "failed": __import__("apps.notifications.models", fromlist=["NotificationDelivery"]).NotificationDelivery.objects.filter(
                    notification__recipient=request.user, state="failed"
                ).count(),
            }
        )
