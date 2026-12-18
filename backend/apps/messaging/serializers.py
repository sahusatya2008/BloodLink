import uuid

from rest_framework import serializers

from .models import ContactRequest, Conversation, Message


class ContactRequestSerializer(serializers.ModelSerializer):
    requester_name = serializers.CharField(source="requester.full_name", read_only=True)
    donor_name = serializers.CharField(source="donor.full_name", read_only=True)

    class Meta:
        model = ContactRequest
        fields = [
            "id", "requester", "donor", "requester_name", "donor_name",
            "emergency_request", "message", "status", "created_at", "decided_at",
        ]
        read_only_fields = fields


class CreateContactRequestSerializer(serializers.Serializer):
    donor_id = serializers.UUIDField()
    emergency_request_id = serializers.UUIDField(required=False)
    message = serializers.CharField(max_length=1000, required=False, allow_blank=True)

    def validate_donor_id(self, value):
        return str(value)


class ConversationSerializer(serializers.ModelSerializer):
    other_user_id = serializers.SerializerMethodField()
    other_user_name = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ["id", "other_user_id", "other_user_name", "last_message", "created_at"]

    def get_other(self, obj):
        request = self.context.get("request")
        return obj.other(request.user) if request else obj.participant_b

    def get_other_user_id(self, obj):
        return str(self.get_other(obj).pk)

    def get_other_user_name(self, obj):
        return self.get_other(obj).full_name

    def get_last_message(self, obj):
        msg = obj.messages.order_by("-created_at").first()
        return {"body": msg.body, "created_at": msg.created_at} if msg else None


class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = ["id", "conversation", "sender", "body", "is_read", "created_at"]
        read_only_fields = fields


class SendMessageSerializer(serializers.Serializer):
    body = serializers.CharField(max_length=4000)


class RespondSerializer(serializers.Serializer):
    accept = serializers.BooleanField()


class ReportSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=1000)
