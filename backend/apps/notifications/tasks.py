"""Celery tasks for asynchronous notification delivery."""
import logging

from celery import shared_task
from django.conf import settings
from django.utils import timezone

from config.celery import app

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def dispatch_notification(self, notification_id):
    from apps.privacy.models import PrivacyPreference

    from .models import Notification, NotificationDelivery

    notification = Notification.objects.select_related("recipient").filter(id=notification_id).first()
    if notification is None:
        return

    preference, _ = PrivacyPreference.objects.get_or_create(user=notification.recipient)
    channel_enabled = {
        "in_app": True,
        "email": preference.email_notifications,
        "sms": preference.sms_notifications,
        "push": preference.browser_push,
    }

    for delivery in notification.deliveries.select_related("notification"):
        if not channel_enabled.get(delivery.channel, False):
            delivery.state = "skipped"
            delivery.save(update_fields=["state"])
            continue
        try:
            if delivery.channel == "in_app":
                pass  # persisted and pushed via websocket already
            elif delivery.channel == "email":
                from apps.authentication.providers import get_email_provider

                if not get_email_provider().send(
                    notification.recipient.email, notification.title, notification.body
                ):
                    raise RuntimeError("email provider rejected delivery")
            elif delivery.channel == "sms":
                from apps.authentication.providers import get_sms_provider

                phone = notification.recipient.phone
                if not phone:
                    delivery.state = "skipped"
                    delivery.save(update_fields=["state"])
                    continue
                if not get_sms_provider().send(phone, f"{notification.title}: {notification.body}"):
                    raise RuntimeError("sms provider rejected delivery")
            delivery.state = "sent"
            delivery.sent_at = timezone.now()
        except Exception as exc:  # noqa: BLE001 - retry with bounded attempts
            delivery.state = "failed"
            delivery.last_error = str(exc)[:500]
            delivery.attempts += 1
            logger.warning("Notification delivery failed id=%s channel=%s", notification.id, delivery.channel)
        delivery.save()


@shared_task
def notify_new_request_matches(request_id):
    """Prepare and enqueue notifications for donors matched to a request."""
    from apps.emergency_requests.models import EmergencyRequest

    from .services import NotificationService

    request = (
        EmergencyRequest.objects.select_related("blood_group")
        .filter(id=request_id)
        .first()
    )
    if request is None or request.status not in ("published", "notifications_initiated"):
        return 0

    service = NotificationService()
    count = 0
    matches = request.matches.select_related("donor__user").filter(
        notified_at__isnull=True, notification_count__lt=2
    )
    for match in matches:
        donor = match.donor
        if not donor.consent_to_notifications or donor.availability != "available":
            match.notified_at = timezone.now()
            match.notification_count += 1
            match.save(update_fields=["notified_at", "notification_count"])
            continue
        created = service.notify(
            donor.user,
            "nearby_request",
            f"Nearby {request.blood_group.code} request",
            f"A {request.component_type.replace('_', ' ')} request is published near {request.city}. "
            f"This is a potential donor alert - confirm details with the hospital. Contact "
            f"{settings.EMERGENCY_DISCLAIMER}",
            payload={"request_id": str(request.id), "reference": request.reference},
            dedupe_key=f"request-{request.id}-donor-{donor.id}",
            channels=["in_app", "email", "sms"],
        )
        match.notified_at = timezone.now()
        match.notification_count += 1
        match.save(update_fields=["notified_at", "notification_count"])
        if created:
            count += 1

    if request.status == "published":
        request.status = "notifications_initiated"
        request.save(update_fields=["status", "updated_at"])
    return count


@shared_task
def retry_failed_deliveries():
    from .models import NotificationDelivery

    failed = NotificationDelivery.objects.filter(state="failed", attempts__lt=3)
    count = 0
    for delivery in failed:
        dispatch_notification.delay(str(delivery.notification_id))
        count += 1
    return count


app.conf.beat_schedule = {
    "retry-failed-notifications": {
        "task": "apps.notifications.tasks.retry_failed_deliveries",
        "schedule": 300.0,
    },
}
