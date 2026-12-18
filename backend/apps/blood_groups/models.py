"""ABO/Rh reference data."""
from django.db import models

from common.models import UUIDModel


class BloodGroup(UUIDModel):
    code = models.CharField(max_length=3, unique=True, db_index=True)
    abo = models.CharField(max_length=2, db_index=True)
    rh_factor = models.CharField(max_length=1, db_index=True)
    display_name = models.CharField(max_length=20)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.code
