"""WebSocket chat consumer with conversation-level authorization."""
import json

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.db.models import Q

from apps.accounts.models import User
from .models import Conversation, Message


class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.user = self.scope.get("user")
        if self.user is None or not self.user.is_authenticated:
            await self.close(code=4401)
            return
        self.conversation_id = self.scope["url_route"]["kwargs"]["conversation_id"]
        if not await self.authorized(self.user.id, self.conversation_id):
            await self.close(code=4403)
            return
        self.group_name = f"conversation_{self.conversation_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        if not text_data:
            return
        try:
            payload = json.loads(text_data)
            body = payload.get("body", "")
        except (ValueError, TypeError):
            await self.send(text_data=json.dumps({"type": "error", "detail": "Invalid payload."}))
            return
        if not isinstance(body, str) or not body.strip() or len(body) > 4000:
            await self.send(text_data=json.dumps({"type": "error", "detail": "Invalid message."}))
            return
        message = await self.persist(self.user.id, self.conversation_id, body.strip())
        if message is None:
            await self.send(text_data=json.dumps({"type": "error", "detail": "Cannot send message."}))
            return
        await self.channel_layer.group_send(
            self.group_name, {"type": "chat.message", "message": message}
        )

    async def chat_message(self, event):
        await self.send(text_data=json.dumps({"type": "chat", **event}))

    @database_sync_to_async
    def authorized(self, user_id, conversation_id):
        return Conversation.objects.filter(id=conversation_id, is_active=True).filter(
            Q(participant_a_id=user_id) | Q(participant_b_id=user_id)
        ).exists()

    @database_sync_to_async
    def persist(self, user_id, conversation_id, body):
        from .services import MessagingService

        conversation = Conversation.objects.filter(id=conversation_id, is_active=True).first()
        if conversation is None:
            return None
        try:
            message = MessagingService().send(conversation, User.objects.get(pk=user_id), body)
        except Exception:  # noqa: BLE001
            return None
        return {
            "id": str(message.id),
            "conversation_id": str(conversation.id),
            "sender_id": str(message.sender_id),
            "body": message.body,
            "created_at": message.created_at.isoformat(),
        }
