"""Create the canonical RBAC roles if they do not exist yet."""
from django.core.management.base import BaseCommand

from apps.accounts.models import ROLE_CHOICES, Role


class Command(BaseCommand):
    help = "Seed BLOODLINK RBAC roles (idempotent)."

    def handle(self, *args, **options):
        created = 0
        for code, name in ROLE_CHOICES:
            _, was_created = Role.objects.get_or_create(
                code=code,
                defaults={"name": name, "is_system": True},
            )
            created += int(was_created)
        self.stdout.write(
            self.style.SUCCESS(f"RBAC roles ready ({created} created, {len(ROLE_CHOICES)} total).")
        )
