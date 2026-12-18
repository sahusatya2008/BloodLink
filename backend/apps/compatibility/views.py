from rest_framework.permissions import AllowAny
from rest_framework.serializers import ValidationError
from rest_framework.views import APIView

from common.responses import success
from .services import CompatibilityService

service = CompatibilityService()


class CompatibilityView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        component = request.query_params.get("component_type")
        recipient = request.query_params.get("recipient_group")
        if not component or not recipient:
            return success(service.component_reference())
        try:
            return success(service.compatible_donor_groups(component, recipient))
        except ValueError as exc:
            raise ValidationError({"component_type": str(exc)})
