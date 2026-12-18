"""Donor discovery, privacy projection and consent tests (scenarios A, B, G)."""
import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.blood_groups.models import BloodGroup
from apps.donors.models import DonorProfile
from apps.donor_discovery.services import DonorDiscoveryService
from apps.geolocation.services import haversine_km, obfuscate_coordinates
from apps.privacy.services import ConsentService


def make_donor(user_factory, groups, email, blood_group, lat, lon, city="Pune",
               availability="available", discovery=True, notifications=True,
               verification="unverified"):
    user = user_factory(email=email, city=city, full_name="Test Donor")
    profile = DonorProfile.objects.create(
        user=user,
        blood_group=groups[blood_group],
        latitude=lat,
        longitude=lon,
        city=city,
        district="Pune",
        state="Maharashtra",
        locality="Baner",
        availability=availability,
        availability_confirmed_at=timezone.now(),
        consent_to_discovery=discovery,
        consent_to_notifications=notifications,
        verification_status=verification,
    )
    return user, profile


@pytest.mark.django_db
def test_geographic_and_blood_group_filtering(user_factory, blood_groups):
    make_donor(user_factory, blood_groups, "near@example.com", "O+", 18.5204, 73.8567)
    make_donor(user_factory, blood_groups, "far@example.com", "O+", 19.0760, 72.8777)
    make_donor(user_factory, blood_groups, "wrong@example.com", "A+", 18.5210, 73.8570)
    make_donor(user_factory, blood_groups, "optout@example.com", "O+", 18.5220, 73.8580,
               discovery=False)

    service = DonorDiscoveryService()
    result = service.search(latitude=18.5204, longitude=73.8567, radius_km=10, blood_group="O+")
    assert result["count"] == 1
    assert result["results"][0]["blood_group"] == "O+"
    assert result["results"][0]["approx_distance_km"] < 1

    all_groups = service.search(latitude=18.5204, longitude=73.8567, radius_km=10)
    assert all_groups["count"] == 2  # opt-out and incompatible excluded


@pytest.mark.django_db
def test_public_search_result_has_no_private_fields(user_factory, blood_groups):
    user, profile = make_donor(user_factory, blood_groups, "private@example.com", "B+", 18.52, 73.85)
    client = APIClient()
    response = client.get(
        "/api/v1/donors/search/",
        {"latitude": 18.52, "longitude": 73.85, "radius_km": 5, "blood_group": "B+"},
    )
    assert response.status_code == 200, response.data
    item = response.data["data"]["results"][0]
    assert "email" not in item and "phone" not in item
    assert item["donor_identifier"].startswith("BLD-")
    assert item["contact_request_available"] is True
    assert set(item["approximate_coordinates"].keys()) == {"latitude", "longitude"}
    assert item["approximate_coordinates"]["latitude"] != float(profile.latitude)


@pytest.mark.django_db
def test_consent_revocation_immediately_excludes_donor(user_factory, blood_groups):
    user, profile = make_donor(user_factory, blood_groups, "consent@example.com", "A+", 18.52, 73.85)
    service = DonorDiscoveryService()
    assert service.search(latitude=18.52, longitude=73.85, radius_km=5)["count"] == 1
    ConsentService.set_consent(user, "donor_discovery", False)
    profile.refresh_from_db()
    assert profile.consent_to_discovery is False
    assert service.search(latitude=18.52, longitude=73.85, radius_km=5)["count"] == 0


@pytest.mark.django_db
def test_city_search_without_donors_returns_empty_results(blood_groups):
    response = APIClient().get(
        "/api/v1/donors/search/", {"city": "Nowhereville", "radius_km": 25}
    )
    assert response.status_code == 200, response.data
    assert response.data["data"]["count"] == 0
    assert response.data["data"]["results"] == []
    assert response.data["data"]["distance_available"] is False


@pytest.mark.django_db
def test_city_search_finds_donors(user_factory, blood_groups):
    make_donor(user_factory, blood_groups, "city@example.com", "O+", 18.5204, 73.8567, city="Pune")
    response = APIClient().get(
        "/api/v1/donors/search/", {"city": "Pune", "radius_km": 25}
    )
    assert response.status_code == 200, response.data
    assert response.data["data"]["count"] == 1


@pytest.mark.django_db
def test_city_search_finds_donor_who_did_not_share_coordinates(user_factory, blood_groups):
    user = user_factory(email="nocoords@example.com", full_name="No Coords")
    DonorProfile.objects.create(
        user=user,
        blood_group=blood_groups["B+"],
        city="Baripada",
        district="Mayurbhanj",
        state="Odisha",
        availability="available",
        consent_to_discovery=True,
    )
    response = APIClient().get(
        "/api/v1/donors/search/", {"city": "Baripada", "blood_group": "B+"}
    )
    assert response.status_code == 200, response.data
    data = response.data["data"]
    assert data["count"] == 1
    assert data["distance_available"] is False
    assert data["results"][0]["approx_distance_km"] is None
    assert data["results"][0]["approximate_coordinates"] is None


@pytest.mark.django_db
def test_search_without_location_reports_actionable_message(blood_groups):
    response = APIClient().get("/api/v1/donors/search/", {"radius_km": 25})
    assert response.status_code == 400
    error = response.data["error"]
    assert error["code"] == "validation_error"
    assert "latitude" in error["message"].lower()


@pytest.mark.django_db
def test_haversine_and_obfuscation():
    assert haversine_km(18.5204, 73.8567, 18.5204, 73.8567) == pytest.approx(0, abs=0.01)
    assert haversine_km(18.5204, 73.8567, 19.0760, 72.8777) > 100
    lat, lon = obfuscate_coordinates(18.523456, 73.859876)
    assert lat != 18.523456 and lon != 73.859876


@pytest.mark.django_db
def test_availability_update_changes_discoverability(user_factory, blood_groups):
    user, profile = make_donor(user_factory, blood_groups, "avail@example.com", "AB+", 18.52, 73.85)
    client = APIClient()
    client.force_authenticate(user=user)
    response = client.post(
        "/api/v1/donors/me/availability/",
        {"availability": "temporarily_unavailable", "note": "Recovering"},
        format="json",
    )
    assert response.status_code == 200, response.data
    profile.refresh_from_db()
    assert not profile.is_discoverable
    assert profile.availability_log.count() == 1
