"""Immutable audit-record writer."""
from .context import current_request_id
from .models import AuditLog


class AuditService:
    @staticmethod
    def record(actor, action, target_type, target_id="", metadata=None, ip_address=None):
        return AuditLog.objects.create(
            actor=actor,
            action=action,
            target_type=target_type,
            target_id=str(target_id),
            metadata=metadata or {},
            request_id=current_request_id()[:64],
            ip_address=ip_address,
        )
