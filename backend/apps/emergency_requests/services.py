"""Emergency request lifecycle.

Business rules live here, never in serializers or views. Automated screening is
limited to duplicate detection; it is not a medical or eligibility decision.
"""
import logging
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from common.exceptions import ConflictError, DomainError
from .models import DonorMatch, EmergencyRequest, RequestStatusHistory

logger = logging.getLogger(__name__)

ACTIVE_STATUSES = ["published", "notifications_initiated", "responses_received"]
DUPLICATE_WINDOW_HOURS = 6


class EmergencyRequestService:
    def __init__(self, discovery_service=None):
        # Keep discovery lazy: services are imported at module load time, which
        # can happen inside an ASGI event loop where DB access is forbidden.
        self._discovery = discovery_service

    @property
    def discovery(self):
        if self._discovery is None:
            from apps.donor_discovery.services import DonorDiscoveryService

            self._discovery = DonorDiscoveryService()
        return self._discovery

    @staticmethod
    def _history(request, from_status, to_status, actor=None, note=""):
        RequestStatusHistory.objects.create(
            request=request, from_status=from_status, to_status=to_status,
            changed_by=actor, note=note,
        )

    @transaction.atomic
    def create(self, owner, validated: dict) -> EmergencyRequest:
        if not validated.get("consent_confirmed"):
            raise DomainError("Privacy consent must be confirmed before submitting a request.")
        request = EmergencyRequest.objects.create(owner=owner, **validated)
        self._history(request, None, "draft", actor=owner, note="Request created.")
        return request

    @transaction.atomic
    def submit(self, request: EmergencyRequest, actor=None) -> EmergencyRequest:
        if request.status != "draft":
            raise ConflictError("Only draft requests can be submitted.")
        duplicate = self._find_duplicate(request)
        previous = request.status
        if duplicate:
            request.duplicate_of = duplicate
            request.moderation_state = "flagged"
            request.status = "under_review"
            self._history(request, previous, "under_review", actor, "Possible duplicate detected.")
        else:
            request.moderation_state = "approved"
            request.status = "published"
            request.published_at = timezone.now()
            request.expires_at = timezone.now() + timedelta(hours=24)
            self._history(request, previous, "published", actor, "Automated screening passed.")
        request.save()
        if request.status == "published":
            self._create_matches(request)
        return request

    @transaction.atomic
    def publish(self, request: EmergencyRequest, actor=None) -> EmergencyRequest:
        if request.status not in ("under_review", "submitted", "rejected"):
            raise ConflictError("Request cannot be published from its current state.")
        previous = request.status
        request.status = "published"
        request.moderation_state = "approved"
        request.published_at = timezone.now()
        request.expires_at = timezone.now() + timedelta(hours=24)
        request.save()
        self._history(request, previous, "published", actor)
        self._create_matches(request)
        return request

    @transaction.atomic
    def _create_matches(self, request: EmergencyRequest):
        if request.latitude is None or request.longitude is None:
            logger.info("Request %s has no coordinates; skipping donor matching", request.reference)
            return
        result = self.discovery.search(
            latitude=float(request.latitude),
            longitude=float(request.longitude),
            radius_km=25,
            blood_group=request.blood_group.code,
            component_type=request.component_type,
            requested_by=request.owner,
        )
        for item in result["results"]:
            donor = __import__("apps.donors.models", fromlist=["DonorProfile"]).DonorProfile.objects.filter(
                id=item["donor_id"]
            ).first()
            if donor is None or donor.user_id == request.owner_id:
                continue
            DonorMatch.objects.get_or_create(
                request=request,
                donor=donor,
                defaults={
                    "distance_km": item["approx_distance_km"] or 0,
                    "rank_score": sum(item.get("ranking_factors", {}).values()) / max(
                        1, len(item.get("ranking_factors", {}))
                    ),
                },
            )
        from apps.notifications.tasks import notify_new_request_matches

        notify_new_request_matches.delay(str(request.id))

    @staticmethod
    def _find_duplicate(request: EmergencyRequest):
        window = timezone.now() - timedelta(hours=DUPLICATE_WINDOW_HOURS)
        return (
            EmergencyRequest.objects.filter(
                blood_group=request.blood_group,
                city__iexact=request.city,
                hospital_name__iexact=request.hospital_name,
                created_at__gte=window,
                status__in=ACTIVE_STATUSES + ["submitted", "under_review"],
            )
            .exclude(pk=request.pk)
            .order_by("-created_at")
            .first()
        )

    @transaction.atomic
    def cancel(self, request: EmergencyRequest, actor=None, reason="") -> EmergencyRequest:
        if request.status in ("fulfilled", "cancelled", "expired", "rejected"):
            raise ConflictError("This request is already closed.")
        previous = request.status
        request.status = "cancelled"
        request.cancelled_at = timezone.now()
        request.rejection_reason = reason
        request.save()
        self._history(request, previous, "cancelled", actor, reason)
        return request

    @transaction.atomic
    def fulfil(self, request: EmergencyRequest, actor=None) -> EmergencyRequest:
        if not request.is_active:
            raise ConflictError("Only an active request can be fulfilled.")
        previous = request.status
        request.status = "fulfilled"
        request.fulfilled_at = timezone.now()
        request.save()
        self._history(request, previous, "fulfilled", actor)
        return request

    @transaction.atomic
    def reject(self, request: EmergencyRequest, actor=None, reason="") -> EmergencyRequest:
        previous = request.status
        request.status = "rejected"
        request.moderation_state = "flagged"
        request.rejection_reason = reason
        request.save()
        self._history(request, previous, "rejected", actor, reason)
        return request

    @transaction.atomic
    def respond(self, match: DonorMatch, response: str) -> DonorMatch:
        if match.request.status not in ACTIVE_STATUSES:
            raise ConflictError("This request is no longer active.")
        match.response = response
        match.responded_at = timezone.now()
        match.save(update_fields=["response", "responded_at", "updated_at"])
        if match.request.status == "published":
            previous = match.request.status
            match.request.status = "responses_received"
            match.request.save(update_fields=["status", "updated_at"])
            self._history(match.request, previous, "responses_received", None, "A donor responded.")
        return match

    @staticmethod
    def expire_stale():
        stale = EmergencyRequest.objects.filter(
            status__in=ACTIVE_STATUSES, expires_at__lt=timezone.now()
        )
        count = 0
        for request in stale:
            previous = request.status
            request.status = "expired"
            request.save(update_fields=["status", "updated_at"])
            EmergencyRequestService._history(request, previous, "expired", None)
            count += 1
        return count
