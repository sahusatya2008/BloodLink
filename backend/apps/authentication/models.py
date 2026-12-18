"""Transient verification/session records.

Security rules:
- OTPs and tokens are stored only as salted hashes.
- Values are never logged; only identifiers and outcomes are.
"""
import secrets
import uuid
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.utils import timezone

from common.models import UUIDModel
from django.db import models


class OneTimeCode(UUIDModel):
    """Email verification, phone OTP and password reset codes."""

    PURPOSE_EMAIL_VERIFICATION = "email_verification"
    PURPOSE_PHONE_VERIFICATION = "phone_verification"
    PURPOSE_PASSWORD_RESET = "password_reset"

    PURPOSE_CHOICES = [
        ("email_verification", "Email verification"),
        ("phone_verification", "Phone verification"),
        ("password_reset", "Password reset"),
    ]

    purpose = models.CharField(max_length=30, choices=PURPOSE_CHOICES, db_index=True)
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="otp_codes")
    destination = models.CharField(max_length=200, db_index=True)
    code_hash = models.CharField(max_length=255)
    expires_at = models.DateTimeField(db_index=True)
    consumed_at = models.DateTimeField(null=True, blank=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["purpose", "destination", "created_at"])]

    @classmethod
    def issue(cls, user, purpose, destination, ttl_minutes=10, length=6):
        code = f"{secrets.randbelow(10 ** length):0{length}d}"
        return cls.objects.create(
            user=user,
            purpose=purpose,
            destination=destination,
            code_hash=make_password(code),
            expires_at=timezone.now() + timedelta(minutes=ttl_minutes),
        ), code

    def verify(self, code) -> bool:
        if self.consumed_at or self.expires_at <= timezone.now() or self.attempts >= 5:
            return False
        self.attempts += 1
        self.save(update_fields=["attempts"])
        return check_password(code, self.code_hash)

    def consume(self):
        self.consumed_at = timezone.now()
        self.save(update_fields=["consumed_at"])


class RefreshSession(UUIDModel):
    """Tracks refresh-token rotation for device/session management."""

    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="sessions")
    jti = models.CharField(max_length=64, unique=True, db_index=True)
    device_label = models.CharField(max_length=200, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    revoked = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-last_used_at"]


class AccountDeletionRequest(UUIDModel):
    user = models.OneToOneField("accounts.User", on_delete=models.CASCADE, related_name="deletion_request")
    reason = models.TextField(blank=True)
    requested_at = models.DateTimeField(auto_now_add=True)
    scheduled_for = models.DateTimeField(db_index=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
