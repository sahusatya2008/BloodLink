from rest_framework import viewsets

from common.viewsets import EnvelopeModelViewSet
from rest_framework.permissions import AllowAny, IsAuthenticated

from .models import CommunityContent
from .serializers import CommunityContentSerializer


class CommunityViewSet(EnvelopeModelViewSet):
    serializer_class = CommunityContentSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_permissions(self):
        return [AllowAny()] if self.action in ("list", "retrieve") else [IsAuthenticated()]

    def get_queryset(self):
        qs = CommunityContent.objects.all()
        if self.action in ("list", "retrieve"):
            qs = qs.filter(is_published=True)
        kind = self.request.query_params.get("kind")
        if kind:
            qs = qs.filter(kind=kind)
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user, is_published=False)
