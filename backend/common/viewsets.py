"""DRF viewsets that keep every response inside the standard envelope.

Plain DRF viewsets return bare lists/objects. API consumers should only need to
handle one shape, so these subclasses wrap the default actions in the same
``{success, data, message}`` envelope used by the APIViews. Subclasses that
override an action (for example to emit a custom message) keep their override.
"""
from rest_framework import viewsets

from common.responses import success


class EnvelopeViewSetMixin:
    """Wrap default viewset actions without changing their status codes."""

    @staticmethod
    def _wrap(response):
        # StandardPagination already returns the full envelope
        # ({success, data, pagination}); never nest it twice.
        data = response.data
        if isinstance(data, dict) and "success" in data:
            return response
        return success(data, status=response.status_code)

    def list(self, request, *args, **kwargs):
        return self._wrap(super().list(request, *args, **kwargs))

    def retrieve(self, request, *args, **kwargs):
        return self._wrap(super().retrieve(request, *args, **kwargs))

    def create(self, request, *args, **kwargs):
        return self._wrap(super().create(request, *args, **kwargs))

    def update(self, request, *args, **kwargs):
        return self._wrap(super().update(request, *args, **kwargs))

    def partial_update(self, request, *args, **kwargs):
        return self._wrap(super().partial_update(request, *args, **kwargs))

    def destroy(self, request, *args, **kwargs):
        super().destroy(request, *args, **kwargs)
        # 204 responses have no body, so use 200 to preserve the envelope.
        return success(message="Deleted.")


class EnvelopeReadOnlyModelViewSet(EnvelopeViewSetMixin, viewsets.ReadOnlyModelViewSet):
    """ReadOnlyModelViewSet with enveloped list/retrieve actions."""


class EnvelopeModelViewSet(EnvelopeViewSetMixin, viewsets.ModelViewSet):
    """ModelViewSet with enveloped CRUD actions."""
