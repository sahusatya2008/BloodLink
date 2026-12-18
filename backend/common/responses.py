"""Helpers for the standard success response envelope."""
from rest_framework.response import Response


def success(data=None, *, message=None, status=200, **extra):
    payload = {"success": True}
    if data is not None:
        payload["data"] = data
    if message:
        payload["message"] = message
    payload.update(extra)
    return Response(payload, status=status)
