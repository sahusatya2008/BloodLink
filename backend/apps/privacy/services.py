"""Consent enforcement and data-subject helpers."""
from django.utils import timezone

from .models import CONSENT_VERSION, ConsentRecord, PrivacyPreference


class ConsentService:
    @staticmethod
    def set_consent(user, purpose: str, granted: bool, source: str = "user"):
        record, _ = ConsentRecord.objects.update_or_create(
            user=user,
            purpose=purpose,
            version=CONSENT_VERSION,
            defaults={
                "granted": granted,
                "granted_at": timezone.now() if granted else None,
                "revoked_at": None if granted else timezone.now(),
                "source": source,
            },
        )
        # Consent changes take effect immediately in donor discovery.
        if purpose == "donor_discovery" and hasattr(user, "donor_profile"):
            profile = user.donor_profile
            profile.consent_to_discovery = granted
            profile.save(update_fields=["consent_to_discovery", "updated_at"])
        if purpose == "emergency_notifications" and hasattr(user, "donor_profile"):
            profile = user.donor_profile
            profile.consent_to_notifications = granted
            profile.save(update_fields=["consent_to_notifications", "updated_at"])
        return record

    @staticmethod
    def has_consent(user, purpose: str) -> bool:
        return ConsentRecord.objects.filter(
            user=user, purpose=purpose, version=CONSENT_VERSION, granted=True
        ).exists()

    @staticmethod
    def revoke_all(user):
        now = timezone.now()
        ConsentRecord.objects.filter(user=user, granted=True).update(granted=False, revoked_at=now)
        if hasattr(user, "donor_profile"):
            profile = user.donor_profile
            profile.consent_to_discovery = False
            profile.consent_to_notifications = False
            profile.save(update_fields=["consent_to_discovery", "consent_to_notifications", "updated_at"])


class DataExportService:
    """Return a machine-readable copy of the user's personal data."""

    @staticmethod
    def export(user) -> dict:
        from apps.donations.models import DonationRecord
        from apps.emergency_requests.models import EmergencyRequest
        from apps.notifications.models import Notification

        return {
            "account": {
                "id": str(user.id),
                "email": user.email,
                "phone": user.phone,
                "full_name": user.full_name,
                "city": user.city,
                "district": user.district,
                "state": user.state,
                "created_at": user.created_at,
            },
            "roles": list(user.roles.values_list("code", flat=True)),
            "donor_profile": (
                {
                    "blood_group": user.donor_profile.blood_group.code,
                    "availability": user.donor_profile.availability,
                    "consent_to_discovery": user.donor_profile.consent_to_discovery,
                }
                if hasattr(user, "donor_profile")
                else None
            ),
            "consents": list(
                user.consents.values("purpose", "granted", "granted_at", "revoked_at")
            ),
            "requests": list(
                EmergencyRequest.objects.filter(owner=user).values(
                    "id", "blood_group__code", "status", "created_at"
                )
            ),
            "donations": list(
                DonationRecord.objects.filter(donor=user).values(
                    "id", "donation_date", "donation_type", "verification_status"
                )
            ),
            "notifications": list(
                Notification.objects.filter(recipient=user).values("id", "event_type", "created_at")
            ),
        }
