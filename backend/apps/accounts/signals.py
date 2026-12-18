"""Assign the baseline role to every new account."""
from django.db.models.signals import m2m_changed, post_save
from django.dispatch import receiver

from .models import Role, User, UserRole


@receiver(post_save, sender=User)
def ensure_baseline_role(sender, instance, created, **kwargs):
    if not created:
        return
    role, _ = Role.objects.get_or_create(
        code="registered_user",
        defaults={"name": "Registered User"},
    )
    UserRole.objects.get_or_create(user=instance, role=role)
