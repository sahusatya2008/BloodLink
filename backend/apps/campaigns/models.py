"""Awareness campaigns with moderation workflow."""
from django.db import models

from common.models import BaseModel


class Campaign(BaseModel):
    title = models.CharField(max_length=250)
    slug = models.SlugField(max_length=250, unique=True)
    summary = models.CharField(max_length=400, blank=True)
    description = models.TextField()
    cover_image = models.ImageField(upload_to="campaigns/", null=True, blank=True)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=[("draft", "Draft"), ("published", "Published"), ("archived", "Archived")],
        default="draft",
        db_index=True,
    )
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="campaigns"
    )
    approved_by = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_campaigns"
    )

    class Meta:
        ordering = ["-created_at"]
