"""Educational and community awareness content."""
from django.db import models

from common.models import BaseModel


class CommunityContent(BaseModel):
    KIND_CHOICES = [
        ("article", "Educational article"),
        ("event", "Donation event"),
        ("faq", "Frequently asked question"),
        ("announcement", "Announcement"),
        ("resource", "Shareable awareness resource"),
    ]

    kind = models.CharField(max_length=20, choices=KIND_CHOICES, db_index=True)
    title = models.CharField(max_length=250)
    slug = models.SlugField(max_length=250, unique=True)
    body = models.TextField()
    summary = models.CharField(max_length=400, blank=True)
    city = models.CharField(max_length=100, blank=True, db_index=True)
    event_date = models.DateTimeField(null=True, blank=True)
    is_published = models.BooleanField(default=False, db_index=True)
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="community_content",
    )

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["kind", "is_published"])]
