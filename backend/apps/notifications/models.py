"""Notifications, delivery attempts and idempotency guards."""
from django.db import models

from common.models import BaseModel

EVENT_TYPES = [
    ("nearby_request", "New nearby blood request"),
    ("contact_request", "Contact request received"),
    ("contact_accepted", "Contact request accepted"),
    ("request_status", "Emergency request status changed"),
    ("availability_reminder", "Donor availability reminder"),
    ("donation_record", "Donation record update"),
    ("campaign", "Campaign announcement"),
    ("administrative", "Administrative notification"),
]

CHANNELS = [("in_app", "In-app"), ("email", "Email"), ("sms", "SMS"), ("push", "Browser push")]
DELIVERY_STATES = [("pending", "Pending"), ("sent", "Sent"), ("failed", "Failed"), ("skipped", "Skipped")]


class Notification(BaseModel):
    recipient = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="notifications"
    )
    event_type = models.CharField(max_length=40, choices=EVENT_TYPES, db_index=True)
    title = models.CharField(max_length=200)
    body = models.TextField()
    payload = models.JSONField(default=dict, blank=True)
    # Idempotency key prevents duplicate notifications across retries.
    dedupe_key = models.CharField(max_length=160, blank=True, db_index=True)
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["recipient", "dedupe_key"],
                name="uniq_notification_dedupe",
                condition=~models.Q(dedupe_key=""),
            )
        ]
        indexes = [models.Index(fields=["recipient", "is_read", "created_at"])]


class NotificationDelivery(BaseModel):
    notification = models.ForeignKey(
        Notification, on_delete=models.CASCADE, related_name="deliveries"
    )
    channel = models.CharField(max_length=10, choices=CHANNELS, db_index=True)
    state = models.CharField(max_length=10, choices=DELIVERY_STATES, default="pending", db_index=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    last_error = models.TextField(blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["notification", "channel"], name="uniq_notification_channel"
            )
        ]
