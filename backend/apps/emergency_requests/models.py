"""Emergency blood requests, their history, and potential donor matches."""
from django.db import models

from common.models import BaseModel

STATUS_CHOICES = [
    ("draft", "Draft"),
    ("submitted", "Submitted"),
    ("under_review", "Under review"),
    ("published", "Published"),
    ("notifications_initiated", "Donor notifications initiated"),
    ("responses_received", "Potential donor responses received"),
    ("fulfilled", "Fulfilled"),
    ("cancelled", "Cancelled"),
    ("expired", "Expired"),
    ("rejected", "Rejected"),
]

COMPONENT_CHOICES = [
    ("red_blood_cells", "Red blood cells"),
    ("plasma", "Plasma"),
    ("whole_blood", "Whole blood"),
    ("platelets", "Platelets"),
]

PRIORITY_CHOICES = [
    ("routine", "Routine"),
    ("urgent", "Urgent"),
    ("critical", "Critical"),
]

RESPONSE_CHOICES = [
    ("pending", "Pending"),
    ("interested", "Interested"),
    ("cannot_donate", "Cannot donate currently"),
    ("need_info", "Need more information"),
    ("already_contacted", "Already contacted"),
    ("not_available", "Not available"),
    ("declined", "Declined"),
]


class EmergencyRequest(BaseModel):
    owner = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="emergency_requests"
    )
    reference = models.CharField(max_length=24, unique=True, db_index=True)
    blood_group = models.ForeignKey(
        "blood_groups.BloodGroup", on_delete=models.PROTECT, related_name="requests"
    )
    component_type = models.CharField(max_length=30, choices=COMPONENT_CHOICES, default="red_blood_cells", db_index=True)
    required_units = models.PositiveSmallIntegerField(null=True, blank=True)

    hospital_name = models.CharField(max_length=200)
    hospital_address = models.TextField(blank=True)
    city = models.CharField(max_length=100, db_index=True)
    district = models.CharField(max_length=100, blank=True, db_index=True)
    state = models.CharField(max_length=100, blank=True, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    required_by = models.DateTimeField(db_index=True)
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default="urgent", db_index=True)
    contact_person = models.CharField(max_length=200)
    contact_phone = models.CharField(max_length=15)
    additional_information = models.TextField(blank=True)
    consent_confirmed = models.BooleanField(default=False)

    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default="draft", db_index=True)
    moderation_state = models.CharField(
        max_length=20,
        choices=[("pending", "Pending"), ("approved", "Approved"), ("flagged", "Flagged")],
        default="pending",
        db_index=True,
    )
    duplicate_of = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="duplicates"
    )
    published_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True, db_index=True)
    fulfilled_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["status", "priority", "created_at"]),
            models.Index(fields=["blood_group", "city", "status"]),
        ]
        ordering = ["-created_at"]

    def __str__(self):
        return self.reference

    def save(self, *args, **kwargs):
        if not self.reference:
            import uuid

            self.reference = "REQ-" + uuid.uuid4().hex[:10].upper()
        super().save(*args, **kwargs)

    @property
    def is_active(self):
        return self.status in ("published", "notifications_initiated", "responses_received")


class RequestStatusHistory(BaseModel):
    request = models.ForeignKey(
        EmergencyRequest, on_delete=models.CASCADE, related_name="status_history"
    )
    from_status = models.CharField(max_length=30, choices=STATUS_CHOICES, null=True, blank=True)
    to_status = models.CharField(max_length=30, choices=STATUS_CHOICES)
    changed_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.SET_NULL,
        related_name="request_status_changes"
    )
    note = models.TextField(blank=True)

    class Meta:
        ordering = ["created_at"]


class DonorMatch(BaseModel):
    """A potential donor surfaced for a published request.

    A match is a notification/response record, never an eligibility decision.
    """

    request = models.ForeignKey(EmergencyRequest, on_delete=models.CASCADE, related_name="matches")
    donor = models.ForeignKey(
        "donors.DonorProfile", on_delete=models.CASCADE, related_name="matches"
    )
    distance_km = models.FloatField(null=True, blank=True)
    rank_score = models.FloatField(default=0)
    notified_at = models.DateTimeField(null=True, blank=True)
    response = models.CharField(max_length=30, choices=RESPONSE_CHOICES, default="pending", db_index=True)
    responded_at = models.DateTimeField(null=True, blank=True)
    notification_count = models.PositiveSmallIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["request", "donor"], name="uniq_request_donor_match")
        ]
        indexes = [models.Index(fields=["request", "response"])]
