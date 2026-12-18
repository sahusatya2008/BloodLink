"""Supplementary user profile data and saved locations."""
from django.db import models

from common.models import BaseModel, UUIDModel

CONTACT_METHODS = [
    ("in_app", "In-app messaging"),
    ("phone", "Phone call"),
    ("sms", "SMS"),
    ("email", "Email"),
]


class UserProfile(BaseModel):
    user = models.OneToOneField(
        "accounts.User", on_delete=models.CASCADE, related_name="profile"
    )
    bio = models.TextField(blank=True, max_length=500)
    preferred_contact_method = models.CharField(
        max_length=10, choices=CONTACT_METHODS, default="in_app"
    )
    available_for_emergency_updates = models.BooleanField(default=True)

    def __str__(self):
        return f"Profile({self.user_id})"


class UserLocation(BaseModel):
    """A user's saved approximate location. Precise history is not retained."""

    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="locations")
    label = models.CharField(max_length=120)
    city = models.CharField(max_length=100, blank=True, db_index=True)
    district = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    pincode = models.CharField(max_length=10, blank=True, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    is_primary = models.BooleanField(default=False, db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "label"], name="uniq_location_label_per_user"
            )
        ]
        indexes = [models.Index(fields=["latitude", "longitude"])]
