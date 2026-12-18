from django.urls import path

from .views import (
    BlockView,
    ContactRequestView,
    ContactRespondView,
    ConversationDetailView,
    ConversationView,
    MessageView,
    ReadView,
    ReportMessageView,
)

urlpatterns = [
    path("contact-requests/", ContactRequestView.as_view(), name="contact-requests"),
    path("contact-requests/<uuid:pk>/respond/", ContactRespondView.as_view(), name="contact-respond"),
    path("conversations/", ConversationView.as_view(), name="conversations"),
    path("conversations/<uuid:pk>/", ConversationDetailView.as_view(), name="conversation-detail"),
    path("conversations/<uuid:pk>/messages/", MessageView.as_view(), name="send-message"),
    path("conversations/<uuid:pk>/read/", ReadView.as_view(), name="read-conversation"),
    path("conversations/<uuid:pk>/block/", BlockView.as_view(), name="block-user"),
    path("messages/<uuid:message_id>/report/", ReportMessageView.as_view(), name="report-message"),
]
