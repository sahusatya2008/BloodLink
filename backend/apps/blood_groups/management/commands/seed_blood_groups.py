"""Seed the eight canonical ABO/Rh groups. Idempotent."""
from django.core.management.base import BaseCommand

from apps.blood_groups.models import BloodGroup

GROUPS = [
    ("A+", "A", "+", "A positive"),
    ("A-", "A", "-", "A negative"),
    ("B+", "B", "+", "B positive"),
    ("B-", "B", "-", "B negative"),
    ("AB+", "AB", "+", "AB positive"),
    ("AB-", "AB", "-", "AB negative"),
    ("O+", "O", "+", "O positive"),
    ("O-", "O", "-", "O negative"),
]


class Command(BaseCommand):
    help = "Seed ABO/Rh blood group reference records."

    def handle(self, *args, **options):
        for code, abo, rh, display in GROUPS:
            BloodGroup.objects.update_or_create(
                code=code,
                defaults={"abo": abo, "rh_factor": rh, "display_name": display},
            )
        self.stdout.write(self.style.SUCCESS("Seeded 8 blood groups."))
