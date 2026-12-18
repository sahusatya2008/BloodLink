"""Deterministic, explainable compatibility lookup service.

No medical decision is made here. Results are informational and are always
accompanied by the regulatory warning in the API response.
"""
from django.conf import settings

from .models import COMPONENT_CHOICES, CompatibilityRule


class CompatibilityService:
    def compatible_donor_groups(self, component_type: str, recipient_code: str) -> dict:
        valid_components = {code for code, _ in COMPONENT_CHOICES}
        if component_type not in valid_components:
            raise ValueError(f"Unknown component type: {component_type}")

        rules = CompatibilityRule.objects.filter(
            component_type=component_type,
            recipient_group__code__iexact=recipient_code,
            is_compatible=True,
        ).select_related("donor_group")

        return {
            "component_type": component_type,
            "recipient_group": recipient_code.upper(),
            "compatible_donor_groups": [rule.donor_group.code for rule in rules],
            "informational_only": True,
            "warning": settings.COMPATIBILITY_WARNING,
            "clinical_decision_required": True,
        }

    def component_reference(self) -> dict:
        return {
            "components": [
                {"code": code, "label": label} for code, label in COMPONENT_CHOICES
            ],
            "warning": settings.COMPATIBILITY_WARNING,
            "informational_only": True,
        }
