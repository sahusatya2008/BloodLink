"""Donor profiles and availability.

A donor profile never means medical eligibility. The platform only records a
person's willingness and self-declared availability; screening and compatibility
remain with qualified medical professionals and authorized blood banks.
"""
from django.db import models

from common.models import BaseModel

AVAILABILITY_CHOICES = [
    ("available", "Available"),
    ("temporarily_unavailable", "Temporarily unavailable"),
    ("taking_a_break", "Taking a break"),
    ("unavailable", "Unavailable"),
    ("no_notifications", "Not accepting notifications"),
]

VERIFICATION_CHOICES = [
    ("unverified", "Unverified"),
    ("submitted", "Verification submitted"),
    ("verified", "Verified"),
    ("rejected", "Rejected"),
]

CONTACT_METHODS = [
    ("in_app", "In-app messaging"),
    ("phone", "Phone call"),
    ("sms", "SMS"),
    ("email", "Email"),
]


class DonorProfile(BaseModel):
    user = models.OneToOneField(
        "accounts.User", on_delete=models.CASCADE, related_name="donor_profile"
    )
    donor_identifier = models.CharField(max_length=20, unique=True, db_index=True)
    blood_group = models.ForeignKey(
        "blood_groups.BloodGroup", on_delete=models.PROTECT, related_name="donors"
    )

    availability = models.CharField(
        max_length=30, choices=AVAILABILITY_CHOICES, default="unavailable", db_index=True
    )
    availability_confirmed_at = models.DateTimeField(null=True, blank=True)
    availability_note = models.CharField(max_length=240, blank=True)

    city = models.CharField(max_length=100, blank=True, db_index=True)
    district = models.CharField(max_length=100, blank=True, db_index=True)
    state = models.CharField(max_length=100, blank=True, db_index=True)
    locality = models.CharField(max_length=150, blank=True)
    pincode = models.CharField(max_length=10, blank=True, db_index=True)

    # Approximate coordinates supplied by the donor. Never exposed precisely.
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    preferred_contact_method = models.CharField(
        max_length=10, choices=CONTACT_METHODS, default="in_app"
    )
    consent_to_discovery = models.BooleanField(default=False, db_index=True)
    consent_to_notifications = models.BooleanField(default=False, db_index=True)
    verification_status = models.CharField(
        max_length=20, choices=VERIFICATION_CHOICES, default="unverified", db_index=True
    )
    verification_note = models.TextField(blank=True)
    last_donation_date = models.DateField(null=True, blank=True)
    is_deactivated = models.BooleanField(default=False, db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=["blood_group", "availability", "consent_to_discovery"]),
            models.Index(fields=["latitude", "longitude"]),
            models.Index(fields=["city", "district", "state"]),
        ]

    def __str__(self):
        return self.donor_identifier

    @property
    def is_discoverable(self) -> bool:
        return (
            self.consent_to_discovery
            and self.availability == "available"
            and not self.is_deactivated
            and self.user.is_active
            and not self.user.is_suspended
        )

    def save(self, *args, **kwargs):
        if not self.donor_identifier:
            import uuid

            self.donor_identifier = "BLD-" + uuid.uuid4().hex[:10].upper()
        super().save(*args, **kwargs)


class AvailabilityLog(BaseModel):
    donor = models.ForeignKey(DonorProfile, on_delete=models.CASCADE, related_name="availability_log")
    previous = models.CharField(max_length=30, choices=AVAILABILITY_CHOICES)
    current = models.CharField(max_length=30, choices=AVAILABILITY_CHOICES)
    changed_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="availability_changes"
    )
    reason = models.CharField(max_length=240, blank=True)
