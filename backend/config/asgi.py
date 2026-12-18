"""ASGI entrypoint: HTTP + WebSocket (Channels) + Prometheus."""
import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")

django_asgi_app = get_asgi_application()

# Imported after django.setup() so models/consumers are safe to import.
from channels.auth import AuthMiddlewareStack  # noqa: E402
from channels.routing import ProtocolTypeRouter, URLRouter  # noqa: E402
from django_prometheus import exports  # noqa: E402

from apps.messaging.routing import websocket_urlpatterns  # noqa: E402
from apps.notifications.routing import websocket_urlpatterns as notification_ws  # noqa: E402

application = ProtocolTypeRouter(
    {
        "http": django_asgi_app,
        "websocket": AuthMiddlewareStack(
            URLRouter(websocket_urlpatterns + notification_ws)
        ),
        "prometheus": exports.ExportToDjangoView,
    }
)
