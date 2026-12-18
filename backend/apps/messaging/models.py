"""Consent-gated contact requests, conversations and messages."""
from django.db import models

from common.models import BaseModel

CONTACT_STATUSES = [
    ("pending", "Pending"),
    ("accepted", "Accepted"),
    ("declined", "Declined"),
    ("expired", "Expired"),
]


class ContactRequest(BaseModel):
    requester = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="contact_requests_sent"
    )
    donor = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="contact_requests_received"
    )
    emergency_request = models.ForeignKey(
        "emergency_requests.EmergencyRequest",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="contact_requests",
    )
    message = models.TextField(blank=True, max_length=1000)
    status = models.CharField(max_length=20, choices=CONTACT_STATUSES, default="pending", db_index=True)
    decided_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["requester", "donor", "emergency_request"],
                name="uniq_contact_request",
            )
        ]
        indexes = [models.Index(fields=["donor", "status"])]


class Conversation(BaseModel):
    participant_a = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="conversations_as_a"
    )
    participant_b = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="conversations_as_b"
    )
    contact_request = models.OneToOneField(
        ContactRequest, null=True, blank=True, on_delete=models.SET_NULL,
        related_name="conversation"
    )
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["participant_a", "participant_b"], name="uniq_conversation_pair"
            )
        ]

    def other(self, user):
        return self.participant_b if user.pk == self.participant_a_id else self.participant_a


class Message(BaseModel):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="messages")
    body = models.TextField(max_length=4000)
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["conversation", "created_at"])]


class UserBlock(BaseModel):
    blocker = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="blocks")
    blocked = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="blocked_by")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["blocker", "blocked"], name="uniq_user_block")
        ]


class MessageReport(BaseModel):
    reporter = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="message_reports")
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name="reports")
    reason = models.TextField(max_length=1000)
    resolved = models.BooleanField(default=False)
