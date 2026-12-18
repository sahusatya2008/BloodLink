from rest_framework import viewsets

from common.viewsets import EnvelopeReadOnlyModelViewSet
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny

from common.responses import success
from .models import BloodGroup
from .serializers import BloodGroupSerializer


class BloodGroupViewSet(EnvelopeReadOnlyModelViewSet):
    queryset = BloodGroup.objects.all()
    serializer_class = BloodGroupSerializer
    permission_classes = [AllowAny]
    pagination_class = None

    @action(detail=False, methods=["get"], url_path="codes")
    def codes(self, request):
        return success(list(self.get_queryset().values_list("code", flat=True)))
