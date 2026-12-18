"""Donation history with a strict self-reported vs institution-confirmed split."""
from django.db import models

from common.models import BaseModel


class DonationRecord(BaseModel):
    donor = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="donations")
    donation_date = models.DateField(db_index=True)
    donation_type = models.CharField(
        max_length=30,
        choices=[
            ("whole_blood", "Whole blood"),
            ("red_blood_cells", "Red blood cells"),
            ("plasma", "Plasma"),
            ("platelets", "Platelets"),
        ],
    )
    hospital = models.ForeignKey(
        "hospitals.Hospital", null=True, blank=True, on_delete=models.SET_NULL, related_name="donations"
    )
    blood_bank = models.ForeignKey(
        "blood_banks.BloodBank", null=True, blank=True, on_delete=models.SET_NULL, related_name="donations"
    )
    institution_name = models.CharField(max_length=250, blank=True)
    certificate = models.FileField(upload_to="certificates/", null=True, blank=True)
    verification_status = models.CharField(
        max_length=30,
        choices=[("self_reported", "Self-reported"), ("institution_confirmed", "Institution-confirmed")],
        default="self_reported",
        db_index=True,
    )
    confirmed_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="confirmed_donations"
    )
    confirmed_at = models.DateTimeField(null=True, blank=True)
    note = models.TextField(blank=True)

    class Meta:
        ordering = ["-donation_date"]
