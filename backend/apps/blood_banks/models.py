"""Blood bank institutional accounts and clearly-labelled availability notices."""
from django.db import models

from common.models import BaseModel


class BloodBank(BaseModel):
    name = models.CharField(max_length=250, db_index=True)
    license_number = models.CharField(max_length=100, blank=True, db_index=True)
    address = models.TextField(blank=True)
    city = models.CharField(max_length=100, db_index=True)
    district = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    pincode = models.CharField(max_length=10, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    phone = models.CharField(max_length=15, blank=True)
    email = models.EmailField(blank=True)
    is_verified = models.BooleanField(default=False, db_index=True)
    verification_note = models.TextField(blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    inventory_synced = models.BooleanField(default=False)
    inventory_source = models.CharField(max_length=200, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["name", "city"], name="uniq_blood_bank_name_city")
        ]


class BloodAvailabilityNotice(BaseModel):
    """A manually posted notice - never represented as live inventory."""

    blood_bank = models.ForeignKey(BloodBank, on_delete=models.CASCADE, related_name="notices")
    blood_group = models.ForeignKey("blood_groups.BloodGroup", on_delete=models.PROTECT, related_name="notices")
    component_type = models.CharField(max_length=30, default="red_blood_cells")
    status = models.CharField(
        max_length=20,
        choices=[("available", "Available"), ("low", "Low"), ("none", "None")],
    )
    note = models.TextField(blank=True)
    posted_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
