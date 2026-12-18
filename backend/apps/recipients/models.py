"""Recipient-side preferences and saved search criteria.

Recipients are regular users; this app stores only the data specific to
seeking blood, keeping accounts free of role-specific fields.
"""
from django.db import models

from common.models import BaseModel


class RecipientPreference(BaseModel):
    user = models.OneToOneField(
        "accounts.User", on_delete=models.CASCADE, related_name="recipient_preference"
    )
    default_city = models.CharField(max_length=100, blank=True)
    default_district = models.CharField(max_length=100, blank=True)
    default_state = models.CharField(max_length=100, blank=True)
    default_radius_km = models.PositiveSmallIntegerField(default=25)
    notify_on_status_change = models.BooleanField(default=True)
