"""Aggregated version-1 API router.

Each domain app owns its URLs; this module composes them under /api/v1/.
"""
from django.urls import include, path

urlpatterns = [
    path("auth/", include("apps.authentication.urls")),
    path("users/", include("apps.accounts.urls")),
    path("profiles/", include("apps.profiles.urls")),
    path("donors/", include("apps.donor_discovery.urls")),
    path("donors/", include("apps.donors.urls")),
    path("blood-groups/", include("apps.blood_groups.urls")),
    path("compatibility/", include("apps.compatibility.urls")),
    path("emergency-requests/", include("apps.emergency_requests.urls")),
    path("geolocation/", include("apps.geolocation.urls")),
    path("notifications/", include("apps.notifications.urls")),
    path("messages/", include("apps.messaging.urls")),
    path("donations/", include("apps.donations.urls")),
    path("hospitals/", include("apps.hospitals.urls")),
    path("blood-banks/", include("apps.blood_banks.urls")),
    path("campaigns/", include("apps.campaigns.urls")),
    path("community/", include("apps.community.urls")),
    path("admin/", include("apps.moderation.urls")),
    path("analytics/", include("apps.analytics.urls")),
    path("recipients/", include("apps.recipients.urls")),
    path("integrations/", include("apps.integrations.urls")),
    path("privacy/", include("apps.privacy.urls")),
]
