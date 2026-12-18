"""Consent ledger and privacy preferences (data minimisation by design)."""
from django.db import models

from common.models import BaseModel

CONSENT_PURPOSES = [
    ("donor_discovery", "Appear in donor discovery"),
    ("emergency_notifications", "Receive nearby emergency notifications"),
    ("contact_requests", "Receive contact requests"),
    ("email_notifications", "Email notifications"),
    ("sms_notifications", "SMS notifications"),
    ("analytics", "Aggregated platform analytics"),
]

CONSENT_VERSION = "v1.0"


class PrivacyPreference(BaseModel):
    user = models.OneToOneField(
        "accounts.User", on_delete=models.CASCADE, related_name="privacy_preference"
    )
    show_approximate_distance = models.BooleanField(default=True)
    allow_contact_requests = models.BooleanField(default=True)
    allow_nearby_request_notifications = models.BooleanField(default=True)
    email_notifications = models.BooleanField(default=True)
    sms_notifications = models.BooleanField(default=False)
    browser_push = models.BooleanField(default=False)
    data_processing_consent = models.BooleanField(default=False)
    consent_version = models.CharField(max_length=20, default=CONSENT_VERSION)


class ConsentRecord(BaseModel):
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="consents")
    purpose = models.CharField(max_length=40, choices=CONSENT_PURPOSES, db_index=True)
    version = models.CharField(max_length=20, default=CONSENT_VERSION)
    granted = models.BooleanField(default=False, db_index=True)
    granted_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)
    source = models.CharField(max_length=100, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "purpose", "version"], name="uniq_consent_version"
            )
        ]
        indexes = [models.Index(fields=["user", "purpose", "granted"])]


class VerificationRecord(BaseModel):
    """Audit trail for donor and institutional verification decisions."""

    SUBJECT_TYPES = [
        ("donor", "Donor profile"),
        ("hospital", "Hospital"),
        ("blood_bank", "Blood bank"),
    ]
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("verified", "Verified"),
        ("rejected", "Rejected"),
    ]

    subject_type = models.CharField(max_length=20, choices=SUBJECT_TYPES, db_index=True)
    subject_id = models.UUIDField(db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending", db_index=True)
    verified_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.SET_NULL,
        related_name="verifications_performed"
    )
    notes = models.TextField(blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)
