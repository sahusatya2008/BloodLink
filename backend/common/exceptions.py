"""Uniform API error envelope.

Every error - validation, permission, throttling or unexpected - is rendered as:

    { "success": false, "error": { "code": "...", "message": "...", "details": {...} } }
"""
import logging

from django.core.exceptions import PermissionDenied
from django.http import Http404
from rest_framework import status
from rest_framework.exceptions import APIException, Throttled
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


class DomainError(APIException):
    """Base class for expected business-rule violations."""

    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "The request could not be completed."
    default_code = "domain_error"

    def __init__(self, detail=None, code=None, details=None):
        super().__init__(detail=detail, code=code)
        self.details = details or {}


class ConflictError(DomainError):
    status_code = status.HTTP_409_CONFLICT
    default_code = "conflict"


class GoneError(DomainError):
    status_code = status.HTTP_410_GONE
    default_code = "gone"


def api_exception_handler(exc, context):
    """Wrap DRF errors in the standard envelope and log unexpected 5xx safely."""
    response = exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled API error", extra={"path": context.get("request").path if context.get("request") else None})
        return Response(
            {
                "success": False,
                "error": {
                    "code": "internal_error",
                    "message": "An unexpected error occurred.",
                    "details": {},
                },
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    code = getattr(exc, "code", None) or "error"
    if isinstance(exc, Throttled):
        code = "throttled"
    elif isinstance(exc, PermissionDenied):
        code = "permission_denied"
    elif isinstance(exc, Http404):
        code = "not_found"
    elif hasattr(exc, "get_codes"):
        codes = exc.get_codes()
        code = codes if isinstance(codes, str) else "validation_error"

    details = getattr(exc, "details", {}) if isinstance(exc, DomainError) else {}
    data = response.data
    message = None

    if isinstance(data, dict):
        if "detail" in data:
            message = str(data["detail"])
        else:
            # Field-level validation errors are preserved in `details`.
            if not details:
                details = dict(data)
    elif isinstance(data, (list, tuple)) and data:
        message = str(data[0])
    elif data:
        message = str(data)

    # Prefer a concrete field error over the generic fallback so clients can
    # display something actionable (e.g. "Provide latitude and longitude...").
    if not message:
        first = next(iter(details.values()), None) if isinstance(details, dict) and details else None
        if isinstance(first, (list, tuple)) and first:
            message = str(first[0])
        elif first is not None:
            message = str(first)
        else:
            message = "The request could not be completed."

    response.data = {
        "success": False,
        "error": {"code": code, "message": message, "details": details},
    }
    return response
