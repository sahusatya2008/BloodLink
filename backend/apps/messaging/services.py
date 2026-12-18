"""Contact-request and messaging domain services."""
import logging
from datetime import timedelta

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from common.exceptions import ConflictError, DomainError
from .models import ContactRequest, Conversation, Message, UserBlock

logger = logging.getLogger(__name__)

MAX_MESSAGES_PER_MINUTE = 20


class ContactService:
    @transaction.atomic
    def create_request(self, requester, donor_user, emergency_request=None, message=""):
        if requester.pk == donor_user.pk:
            raise DomainError("You cannot contact yourself.")
        if UserBlock.objects.filter(blocker=donor_user, blocked=requester).exists():
            raise ConflictError("This donor has blocked contact from you.")
        profile = getattr(donor_user, "donor_profile", None)
        if profile is None or not profile.consent_to_discovery:
            raise DomainError("This donor is not accepting contact requests.")
        if getattr(donor_user, "privacy_preference", None) and not donor_user.privacy_preference.allow_contact_requests:
            raise DomainError("This donor has disabled contact requests.")

        contact, created = ContactRequest.objects.get_or_create(
            requester=requester,
            donor=donor_user,
            emergency_request=emergency_request,
            defaults={"message": message[:1000]},
        )
        if not created:
            return contact, False

        from apps.notifications.services import NotificationService

        NotificationService().notify(
            donor_user,
            "contact_request",
            "New contact request",
            "A blood seeker has requested permission to contact you. You can accept or decline.",
            payload={"contact_request_id": str(contact.id)},
            dedupe_key=f"contact-{contact.id}",
            channels=["in_app", "email"],
        )
        return contact, True

    @transaction.atomic
    def respond(self, contact: ContactRequest, accept: bool, actor) -> ContactRequest:
        if contact.donor_id != actor.pk:
            raise ConflictError("Only the contacted donor can respond.")
        if contact.status != "pending":
            raise ConflictError("This contact request was already answered.")
        contact.status = "accepted" if accept else "declined"
        contact.decided_at = timezone.now()
        contact.save(update_fields=["status", "decided_at", "updated_at"])

        conversation = None
        if accept:
            a, b = sorted([contact.requester_id, contact.donor_id], key=str)
            conversation, _ = Conversation.objects.get_or_create(
                participant_a_id=a, participant_b_id=b,
                defaults={"contact_request": contact},
            )

        from apps.notifications.services import NotificationService

        NotificationService().notify(
            contact.requester,
            "contact_accepted" if accept else "request_status",
            "Contact request accepted" if accept else "Contact request declined",
            "The donor has accepted your contact request. You can now message them."
            if accept
            else "The donor declined your contact request. Please respect their privacy.",
            payload={"contact_request_id": str(contact.id), "conversation_id": str(conversation.id) if conversation else None},
            dedupe_key=f"contact-response-{contact.id}",
            channels=["in_app"],
        )
        return contact


class MessagingService:
    @staticmethod
    def can_participate(conversation: Conversation, user) -> bool:
        return user.pk in (conversation.participant_a_id, conversation.participant_b_id)

    @transaction.atomic
    def send(self, conversation: Conversation, sender, body: str) -> Message:
        if not conversation.is_active or not self.can_participate(conversation, sender):
            raise ConflictError("You cannot send messages in this conversation.")
        other = conversation.other(sender)
        if UserBlock.objects.filter(blocker=other, blocked=sender).exists():
            raise ConflictError("You cannot message this user.")
        body = body.strip()
        if not body:
            raise DomainError("Message cannot be empty.")

        key = f"bloodlink:msg-rate:{sender.pk}"
        count = cache.get(key, 0)
        if count >= MAX_MESSAGES_PER_MINUTE:
            raise ConflictError("Message rate limit reached. Try again shortly.")
        cache.set(key, count + 1, 60)

        message = Message.objects.create(
            conversation=conversation, sender=sender, body=body
        )
        self._push(conversation, message)
        return message

    @staticmethod
    def _push(conversation, message):
        try:
            channel_layer = get_channel_layer()
            async_to_sync(channel_layer.group_send)(
                f"conversation_{conversation.id}",
                {
                    "type": "chat.message",
                    "message": {
                        "id": str(message.id),
                        "conversation_id": str(conversation.id),
                        "sender_id": str(message.sender_id),
                        "body": message.body,
                        "created_at": message.created_at.isoformat(),
                    },
                },
            )
        except Exception:  # noqa: BLE001
            logger.warning("Realtime message push failed", exc_info=True)
