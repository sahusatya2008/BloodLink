"""Notification creation, deduplication, delivery dispatch and real-time push."""
import logging
from datetime import timedelta

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction
from django.utils import timezone

from .models import CHANNELS, Notification, NotificationDelivery

logger = logging.getLogger(__name__)

COOLDOWN_MINUTES = {
    "nearby_request": 30,
    "availability_reminder": 60 * 24,
}


class NotificationService:
    @transaction.atomic
    def notify(self, user, event_type, title, body, payload=None, dedupe_key="", channels=None):
        if dedupe_key and Notification.objects.filter(
            recipient=user, dedupe_key=dedupe_key
        ).exists():
            return None

        cooldown = COOLDOWN_MINUTES.get(event_type)
        if cooldown:
            recent = Notification.objects.filter(
                recipient=user,
                event_type=event_type,
                created_at__gte=timezone.now() - timedelta(minutes=cooldown),
            ).exists()
            if recent:
                logger.info("Notification cooldown active for user=%s event=%s", user.id, event_type)
                return None

        notification = Notification.objects.create(
            recipient=user,
            event_type=event_type,
            title=title[:200],
            body=body,
            payload=payload or {},
            dedupe_key=dedupe_key[:160],
        )
        for channel in channels or ["in_app"]:
            NotificationDelivery.objects.create(notification=notification, channel=channel)

        self._push_realtime(user, notification)
        from .tasks import dispatch_notification

        transaction.on_commit(lambda: dispatch_notification.delay(str(notification.id)))
        return notification

    @staticmethod
    def _push_realtime(user, notification):
        try:
            channel_layer = get_channel_layer()
            async_to_sync(channel_layer.group_send)(
                f"notifications_{user.id}",
                {
                    "type": "notification.event",
                    "notification": {
                        "id": str(notification.id),
                        "event_type": notification.event_type,
                        "title": notification.title,
                        "body": notification.body,
                        "created_at": notification.created_at.isoformat(),
                    },
                },
            )
        except Exception:  # noqa: BLE001 - realtime is best-effort
            logger.warning("Realtime notification push failed", exc_info=True)

    @staticmethod
    def mark_read(notification, user):
        if notification.recipient_id != user.pk:
            return False
        notification.is_read = True
        notification.read_at = timezone.now()
        notification.save(update_fields=["is_read", "read_at"])
        return True
