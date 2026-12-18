"""Emergency request workflow, matching and duplicate detection (scenarios B-F)."""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.blood_groups.models import BloodGroup
from apps.donors.models import DonorProfile
from apps.emergency_requests.models import DonorMatch, EmergencyRequest
from apps.emergency_requests.services import EmergencyRequestService

PAYLOAD = {
    "blood_group": None,
    "component_type": "red_blood_cells",
    "required_units": 2,
    "hospital_name": "Sassoon Hospital",
    "hospital_address": "Pune",
    "city": "Pune",
    "district": "Pune",
    "state": "Maharashtra",
    "latitude": 18.5204,
    "longitude": 73.8567,
    "contact_person": "Dr Rao",
    "contact_phone": "9876543210",
    "consent_confirmed": True,
}


@pytest.fixture
def request_payload(blood_groups):
    payload = dict(PAYLOAD)
    payload["blood_group"] = str(blood_groups["O+"].id)
    payload["required_by"] = (timezone.now() + timedelta(hours=6)).isoformat()
    return payload


@pytest.mark.django_db
def test_request_lifecycle_and_matching(user_factory, blood_groups, request_payload):
    donor_user = user_factory(email="donor@example.com", full_name="Donor One")
    DonorProfile.objects.create(
        user=donor_user,
        blood_group=blood_groups["O+"],
        latitude=18.5204,
        longitude=73.8567,
        city="Pune",
        availability="available",
        consent_to_discovery=True,
        consent_to_notifications=True,
    )
    seeker = user_factory(email="seeker@example.com", full_name="Seeker")
    client = APIClient()
    client.force_authenticate(user=seeker)

    created = client.post("/api/v1/emergency-requests/", request_payload, format="json")
    assert created.status_code == 201, created.data
    req_id = created.data["data"]["id"]

    submitted = client.post(f"/api/v1/emergency-requests/{req_id}/submit/", {}, format="json")
    assert submitted.status_code == 200, submitted.data
    assert submitted.data["data"]["status"] == "published"

    req = EmergencyRequest.objects.get(id=req_id)
    assert req.status_history.count() == 2
    assert DonorMatch.objects.filter(request=req).count() == 1

    matches = client.get(f"/api/v1/emergency-requests/{req_id}/matches/")
    assert matches.status_code == 200
    match = matches.data["data"][0]
    assert "email" not in match and "phone" not in match

    fulfilled = client.post(f"/api/v1/emergency-requests/{req_id}/fulfill/", {}, format="json")
    assert fulfilled.status_code == 200
    req.refresh_from_db()
    assert req.status == "fulfilled"


@pytest.mark.django_db
def test_duplicate_request_is_flagged(user_factory, request_payload):
    seeker = user_factory(email="seeker@example.com")
    client = APIClient()
    client.force_authenticate(user=seeker)
    first = client.post("/api/v1/emergency-requests/", request_payload, format="json")
    client.post(f"/api/v1/emergency-requests/{first.data['data']['id']}/submit/", {}, format="json")
    second = client.post("/api/v1/emergency-requests/", request_payload, format="json")
    submitted = client.post(
        f"/api/v1/emergency-requests/{second.data['data']['id']}/submit/", {}, format="json"
    )
    assert submitted.data["data"]["status"] == "under_review"
    assert submitted.data["data"]["moderation_state"] == "flagged"


@pytest.mark.django_db
def test_cannot_edit_published_request(user_factory, request_payload):
    seeker = user_factory(email="seeker@example.com")
    client = APIClient()
    client.force_authenticate(user=seeker)
    created = client.post("/api/v1/emergency-requests/", request_payload, format="json")
    req_id = created.data["data"]["id"]
    client.post(f"/api/v1/emergency-requests/{req_id}/submit/", {}, format="json")
    response = client.patch(f"/api/v1/emergency-requests/{req_id}/", {"required_units": 9}, format="json")
    assert response.status_code == 403


@pytest.mark.django_db
def test_consent_required_for_request(user_factory, request_payload):
    seeker = user_factory(email="seeker@example.com")
    request_payload["consent_confirmed"] = False
    client = APIClient()
    client.force_authenticate(user=seeker)
    response = client.post("/api/v1/emergency-requests/", request_payload, format="json")
    assert response.status_code == 400
