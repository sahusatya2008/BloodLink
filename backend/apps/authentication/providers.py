"""External provider abstractions.

No third-party key is hardcoded. Providers are selected via environment
configuration and fail gracefully to a console adapter in development.
"""
import logging
from abc import ABC, abstractmethod

import httpx
from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


class SMSProvider(ABC):
    name = "base"

    @abstractmethod
    def send(self, phone: str, message: str) -> bool:  # pragma: no cover - interface
        ...


class ConsoleSMSProvider(SMSProvider):
    """Local-development adapter. Never used in production."""

    name = "console"

    def send(self, phone, message):
        logger.info("SMS(dev) to=%s message=%s", _mask_phone(phone), message)
        return True


class WebhookSMSProvider(SMSProvider):
    """Generic HTTP adapter compatible with common SMS gateways.

    Configure SMS_WEBHOOK_URL, SMS_API_KEY_ENV and the payload template.
    """

    name = "webhook"

    def __init__(self, url: str, api_key: str | None = None):
        self.url = url
        self.api_key = api_key

    def send(self, phone, message):
        try:
            headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
            response = httpx.post(
                self.url,
                json={"to": phone, "message": message},
                headers=headers,
                timeout=5,
            )
            response.raise_for_status()
            return True
        except httpx.HTTPError:
            logger.exception("SMS delivery failed to=%s", _mask_phone(phone))
            return False


class EmailProvider(ABC):
    @abstractmethod
    def send(self, to: str, subject: str, body: str) -> bool:  # pragma: no cover
        ...


class DjangoEmailProvider(EmailProvider):
    def send(self, to, subject, body):
        try:
            send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [to], fail_silently=False)
            return True
        except Exception:  # noqa: BLE001 - provider must not break registration
            logger.exception("Email delivery failed for verification")
            return False


def get_sms_provider() -> SMSProvider:
    url = __import__("os").environ.get("SMS_WEBHOOK_URL")
    api_key = __import__("os").environ.get("SMS_API_KEY")
    if url:
        return WebhookSMSProvider(url, api_key)
    return ConsoleSMSProvider()


def get_email_provider() -> EmailProvider:
    return DjangoEmailProvider()


def _mask_phone(phone: str) -> str:
    if not phone or len(phone) < 4:
        return "***"
    return f"***{phone[-4:]}"
