"""Database-backed compatibility reference data.

These rows are educational reference only. They never authorize a match.
"""
from django.db import models

from common.models import UUIDModel

COMPONENT_CHOICES = [
    ("red_blood_cells", "Red blood cells"),
    ("plasma", "Plasma"),
    ("whole_blood", "Whole blood"),
    ("platelets", "Platelets"),
]


class CompatibilityRule(UUIDModel):
    component_type = models.CharField(max_length=30, choices=COMPONENT_CHOICES, db_index=True)
    recipient_group = models.ForeignKey(
        "blood_groups.BloodGroup", on_delete=models.CASCADE, related_name="recipient_rules"
    )
    donor_group = models.ForeignKey(
        "blood_groups.BloodGroup", on_delete=models.CASCADE, related_name="donor_rules"
    )
    is_compatible = models.BooleanField(db_index=True)
    note = models.TextField(blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["component_type", "recipient_group", "donor_group"],
                name="uniq_compatibility_rule",
            )
        ]
        indexes = [models.Index(fields=["component_type", "recipient_group", "is_compatible"])]
