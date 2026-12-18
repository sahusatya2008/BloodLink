"""Hospital institutional accounts."""
from django.db import models

from common.models import BaseModel


class Hospital(BaseModel):
    name = models.CharField(max_length=250, db_index=True)
    registration_number = models.CharField(max_length=100, blank=True, db_index=True)
    address = models.TextField(blank=True)
    city = models.CharField(max_length=100, db_index=True)
    district = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    pincode = models.CharField(max_length=10, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    phone = models.CharField(max_length=15, blank=True)
    email = models.EmailField(blank=True)
    emergency_contact = models.CharField(max_length=200, blank=True)
    is_verified = models.BooleanField(default=False, db_index=True)
    verification_note = models.TextField(blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    inventory_synced = models.BooleanField(
        default=False, help_text="True only when connected to an authorized inventory source."
    )
    inventory_source = models.CharField(max_length=200, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["name", "city"], name="uniq_hospital_name_city"
            )
        ]


class InstitutionStaff(BaseModel):
    hospital = models.ForeignKey(Hospital, on_delete=models.CASCADE, related_name="staff")
    user = models.OneToOneField(
        "accounts.User", on_delete=models.CASCADE, related_name="hospital_staff"
    )
    designation = models.CharField(max_length=120, blank=True)
    is_authorized = models.BooleanField(default=False)
    authorized_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.SET_NULL,
        related_name="staff_authorized"
    )
