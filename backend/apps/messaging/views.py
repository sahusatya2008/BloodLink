"""Messaging API with strict conversation-level authorization."""
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.serializers import ValidationError
from rest_framework.views import APIView

from common.responses import success
from apps.accounts.models import User
from apps.donors.models import DonorProfile
from apps.emergency_requests.models import EmergencyRequest
from .models import ContactRequest, Conversation, Message, MessageReport, UserBlock
from .serializers import (
    ContactRequestSerializer,
    ConversationSerializer,
    CreateContactRequestSerializer,
    MessageSerializer,
    ReportSerializer,
    RespondSerializer,
    SendMessageSerializer,
)
from .services import ContactService, MessagingService

contact_service = ContactService()
messaging_service = MessagingService()


class ContactRequestView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        box = request.query_params.get("box", "received")
        qs = (
            ContactRequest.objects.filter(donor=request.user)
            if box == "received"
            else ContactRequest.objects.filter(requester=request.user)
        )
        qs = qs.select_related("requester", "donor")
        return success(ContactRequestSerializer(qs, many=True).data)

    def post(self, request):
        serializer = CreateContactRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Donor search results expose the DonorProfile ID, while other clients
        # may address the donor's user account directly. Accept either UUID so
        # "Request contact" works straight from a search result.
        donor_ref = serializer.validated_data["donor_id"]
        donor = User.objects.filter(id=donor_ref).first()
        if donor is None:
            profile = (
                DonorProfile.objects.select_related("user").filter(id=donor_ref).first()
            )
            donor = profile.user if profile else None
        if donor is None:
            raise ValidationError({"donor_id": "Donor not found."})
        if donor.pk == request.user.pk:
            raise ValidationError({"donor_id": "You cannot send a contact request to yourself."})
        emergency = None
        if serializer.validated_data.get("emergency_request_id"):
            emergency = EmergencyRequest.objects.filter(
                id=serializer.validated_data["emergency_request_id"], owner=request.user
            ).first()
        contact, created = contact_service.create_request(
            request.user, donor, emergency, serializer.validated_data.get("message", "")
        )
        return success(
            ContactRequestSerializer(contact).data,
            message="Contact request sent; the donor must accept before any contact details are shared."
            if created
            else "Contact request already pending.",
            status=201 if created else 200,
        )


class ContactRespondView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        serializer = RespondSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        contact = ContactRequest.objects.filter(id=pk).first()
        if contact is None:
            raise ValidationError({"detail": "Contact request not found."})
        contact = contact_service.respond(contact, serializer.validated_data["accept"], request.user)
        return success(ContactRequestSerializer(contact).data, message="Response recorded.")


class ConversationView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Conversation.objects.filter(
            participant_a=request.user
        ) | Conversation.objects.filter(participant_b=request.user)
        qs = qs.distinct().prefetch_related("messages")
        return success(ConversationSerializer(qs, many=True, context={"request": request}).data)


class ConversationDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def _conversation(self, user, pk):
        conversation = Conversation.objects.filter(id=pk).first()
        if conversation is None or not messaging_service.can_participate(conversation, user):
            raise PermissionDenied("Conversation not found or access denied.")
        return conversation

    def get(self, request, pk):
        conversation = self._conversation(request.user, pk)
        messages = conversation.messages.select_related("sender").order_by("created_at")[:200]
        return success(MessageSerializer(messages, many=True).data)


class MessageView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        conversation = Conversation.objects.filter(id=pk).first()
        if conversation is None or not messaging_service.can_participate(conversation, request.user):
            raise PermissionDenied("Conversation not found or access denied.")
        serializer = SendMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        message = messaging_service.send(conversation, request.user, serializer.validated_data["body"])
        return success(MessageSerializer(message).data, status=201)


class ReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        conversation = Conversation.objects.filter(id=pk).first()
        if conversation is None or not messaging_service.can_participate(conversation, request.user):
            raise PermissionDenied("Conversation not found or access denied.")
        from django.utils import timezone

        conversation.messages.exclude(sender=request.user).filter(is_read=False).update(
            is_read=True, read_at=timezone.now()
        )
        return success(message="Messages marked as read.")


class BlockView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        conversation = Conversation.objects.filter(id=pk).first()
        if conversation is None or not messaging_service.can_participate(conversation, request.user):
            raise PermissionDenied("Conversation not found or access denied.")
        other = conversation.other(request.user)
        _, created = UserBlock.objects.get_or_create(blocker=request.user, blocked=other)
        conversation.is_active = False
        conversation.save(update_fields=["is_active"])
        return success(message="User blocked." if created else "Already blocked.")


class ReportMessageView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, message_id):
        serializer = ReportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        message = Message.objects.filter(id=message_id).first()
        if message is None:
            raise ValidationError({"detail": "Message not found."})
        if request.user.pk not in (message.sender_id, message.conversation.participant_a_id, message.conversation.participant_b_id):
            raise PermissionDenied("You cannot report this message.")
        MessageReport.objects.create(
            reporter=request.user, message=message, reason=serializer.validated_data["reason"]
        )
        return success(message="Report submitted for moderation.", status=201)
