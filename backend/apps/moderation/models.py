"""User/content reports and platform configuration."""
from django.db import models

from common.models import BaseModel

REPORT_REASONS = [
    ("fraud", "Fraudulent or misleading information"),
    ("duplicate", "Duplicate emergency request"),
    ("spam", "Spam or unsolicited contact"),
    ("abuse", "Abusive behaviour"),
    ("privacy", "Privacy violation"),
    ("other", "Other"),
]

REPORT_STATES = [("open", "Open"), ("reviewing", "Reviewing"), ("resolved", "Resolved"), ("dismissed", "Dismissed")]


class UserReport(BaseModel):
    reporter = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="reports_filed")
    subject_type = models.CharField(
        max_length=40,
        choices=[("user", "User"), ("request", "Emergency request"), ("message", "Message"), ("campaign", "Campaign")],
        db_index=True,
    )
    subject_id = models.UUIDField(db_index=True)
    reason = models.CharField(max_length=30, choices=REPORT_REASONS, db_index=True)
    details = models.TextField(blank=True, max_length=2000)
    status = models.CharField(max_length=20, choices=REPORT_STATES, default="open", db_index=True)
    reviewed_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="reports_reviewed"
    )
    resolution_note = models.TextField(blank=True)


class PlatformConfiguration(BaseModel):
    """System-level configuration manageable by super administrators only."""

    key = models.CharField(max_length=100, unique=True, db_index=True)
    value = models.JSONField(default=dict)
    description = models.TextField(blank=True)
