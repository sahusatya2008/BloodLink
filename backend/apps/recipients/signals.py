from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.accounts.models import User
from .models import RecipientPreference


@receiver(post_save, sender=User)
def create_recipient_preference(sender, instance, created, **kwargs):
    if created:
        RecipientPreference.objects.create(user=instance)
