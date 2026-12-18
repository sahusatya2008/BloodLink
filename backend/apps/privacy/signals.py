from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.accounts.models import User
from .models import PrivacyPreference


@receiver(post_save, sender=User)
def create_privacy_preference(sender, instance, created, **kwargs):
    if created:
        PrivacyPreference.objects.create(user=instance)
