"""Contract tests: uniform envelopes and donor self-service regression guards."""
import pytest
from rest_framework.test import APIClient

from apps.blood_groups.models import BloodGroup
from apps.donors.models import DonorProfile, AvailabilityLog


@pytest.mark.django_db
def test_viewset_and_api_responses_share_envelope(blood_groups):
    client = APIClient()
    list_response = client.get("/api/v1/blood-groups/")
    assert list_response.status_code == 200
    assert list_response.data["success"] is True
    assert list_response.data["data"][0]["code"] == "A+"

    detail_response = client.get(f"/api/v1/blood-groups/{BloodGroup.objects.first().id}/")
    assert detail_response.data["success"] is True
    assert detail_response.data["data"]["code"]

    unauthorized = client.get("/api/v1/users/")
    assert unauthorized.status_code in (401, 403)
    assert unauthorized.data["success"] is False
    assert unauthorized.data["error"]["code"]


@pytest.mark.django_db
def test_paginated_endpoint_has_single_envelope(user_factory):
    """StandardPagination already envelops; the viewset must not nest it twice."""
    from apps.notifications.models import Notification

    user = user_factory(email="paged@example.com")
    Notification.objects.create(recipient=user, event_type="system", title="Hello", body="World")
    client = APIClient()
    client.force_authenticate(user=user)
    response = client.get("/api/v1/notifications/")
    assert response.status_code == 200
    body = response.data
    assert body["success"] is True
    assert isinstance(body["data"], list)
    assert body["data"][0]["title"] == "Hello"
    assert body["pagination"]["count"] == 1


@pytest.mark.django_db
def test_patching_availability_records_history(user_factory, blood_groups):
    user = user_factory(email="patch@example.com")
    DonorProfile.objects.create(
        user=user,
        blood_group=blood_groups["O+"],
        city="Pune",
        availability="available",
        consent_to_discovery=True,
    )
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.patch(
        "/api/v1/donors/me/",
        {"availability": "taking_a_break"},
        format="json",
    )
    assert response.status_code == 200, response.data
    assert response.data["data"]["availability"] == "taking_a_break"
    assert AvailabilityLog.objects.filter(donor__user=user).count() == 1
