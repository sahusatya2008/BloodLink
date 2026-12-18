"""Seed educational ABO/Rh compatibility reference rules (idempotent).

Reference tables are standard transfusion-medicine teaching tables. They are
NOT a clinical decision tool and the API attaches a mandatory warning.
"""
from django.core.management.base import BaseCommand

from apps.blood_groups.models import BloodGroup
from apps.compatibility.models import CompatibilityRule

GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]

# Recipient -> compatible red-cell donors
RBC = {
    "O+": ["O-", "O+"],
    "O-": ["O-"],
    "A+": ["O-", "O+", "A-", "A+"],
    "A-": ["O-", "A-"],
    "B+": ["O-", "O+", "B-", "B+"],
    "B-": ["O-", "B-"],
    "AB+": GROUPS,
    "AB-": ["O-", "A-", "B-", "AB-"],
}

# Recipient -> compatible plasma donors (AB universal donor, O universal recipient)
PLASMA = {
    "O+": GROUPS,
    "O-": GROUPS,
    "A+": ["A+", "A-", "AB+", "AB-"],
    "A-": ["A+", "A-", "AB+", "AB-"],
    "B+": ["B+", "B-", "AB+", "AB-"],
    "B-": ["B+", "B-", "AB+", "AB-"],
    "AB+": ["AB+", "AB-"],
    "AB-": ["AB+", "AB-"],
}

# Conservative whole-blood guidance: ABO-identical, Rh-negative may donate to Rh-positive.
WHOLE_BLOOD = {
    "O+": ["O-", "O+"],
    "O-": ["O-"],
    "A+": ["A-", "A+"],
    "A-": ["A-"],
    "B+": ["B-", "B+"],
    "B-": ["B-"],
    "AB+": ["AB-", "AB+"],
    "AB-": ["AB-"],
}

# Platelets: ABO-identical preferred; Rh compatibility is less critical.
PLATELETS = {
    "O+": ["O+", "O-"],
    "O-": ["O+", "O-"],
    "A+": ["A+", "A-"],
    "A-": ["A+", "A-"],
    "B+": ["B+", "B-"],
    "B-": ["B+", "B-"],
    "AB+": ["AB+", "AB-"],
    "AB-": ["AB+", "AB-"],
}

TABLES = {
    "red_blood_cells": RBC,
    "plasma": PLASMA,
    "whole_blood": WHOLE_BLOOD,
    "platelets": PLATELETS,
}


class Command(BaseCommand):
    help = "Seed educational compatibility reference rules."

    def handle(self, *args, **options):
        groups = {g.code: g for g in BloodGroup.objects.all()}
        missing = set(GROUPS) - set(groups)
        if missing:
            self.stderr.write(f"Run seed_blood_groups first. Missing: {sorted(missing)}")
            return
        count = 0
        for component, table in TABLES.items():
            for recipient, donors in table.items():
                for donor in donors:
                    _, created = CompatibilityRule.objects.update_or_create(
                        component_type=component,
                        recipient_group=groups[recipient],
                        donor_group=groups[donor],
                        defaults={"is_compatible": True},
                    )
                    count += int(created)
        self.stdout.write(self.style.SUCCESS(f"Seeded compatibility rules ({count} new)."))
