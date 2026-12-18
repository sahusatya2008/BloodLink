"""Consent-gated contact requests, messaging authorization and admin RBAC."""
import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Role, UserRole
from apps.audit_logs.models import AuditLog
from apps.blood_groups.models import BloodGroup
from apps.donors.models import DonorProfile
from apps.emergency_requests.models import DonorMatch, EmergencyRequest
from apps.messaging.models import ContactRequest, Conversation, Message
from apps.privacy.services import ConsentService


def donor_and_seeker(user_factory, blood_groups):
    donor_user = user_factory(email="donor@example.com", full_name="Donor")
    donor = DonorProfile.objects.create(
        user=donor_user,
        blood_group=blood_groups["O+"],
        latitude=18.52,
        longitude=73.85,
        city="Pune",
        availability="available",
        consent_to_discovery=True,
        consent_to_notifications=True,
    )
    seeker = user_factory(email="seeker@example.com", full_name="Seeker")
    req = EmergencyRequest.objects.create(
        owner=seeker,
        blood_group=blood_groups["O+"],
        hospital_name="Hospital",
        city="Pune",
        required_by=timezone.now() + timedelta_hours(),
        contact_person="Dr",
        contact_phone="9876543210",
        consent_confirmed=True,
        status="published",
        moderation_state="approved",
        published_at=timezone.now(),
    )
    match = DonorMatch.objects.create(request=req, donor=donor)
    return donor_user, donor, seeker, req, match


def timedelta_hours():
    from datetime import timedelta

    return timedelta(hours=5)


@pytest.mark.django_db
def test_contact_request_requires_donor_acceptance(user_factory, blood_groups):
    donor_user, donor, seeker, req, match = donor_and_seeker(user_factory, blood_groups)
    client = APIClient()
    client.force_authenticate(user=seeker)
    response = client.post(
        "/api/v1/messages/contact-requests/",
        {"donor_id": str(donor_user.id), "emergency_request_id": str(req.id), "message": "Please help"},
        format="json",
    )
    assert response.status_code == 201, response.data
    contact_id = response.data["data"]["id"]
    assert not Conversation.objects.exists()

    donor_client = APIClient()
    donor_client.force_authenticate(user=donor_user)
    inbox = donor_client.get("/api/v1/messages/contact-requests/?box=received")
    assert inbox.status_code == 200
    assert len(inbox.data["data"]) == 1

    accepted = donor_client.post(
        f"/api/v1/messages/contact-requests/{contact_id}/respond/", {"accept": True}, format="json"
    )
    assert accepted.status_code == 200
    assert Conversation.objects.count() == 1

    forbidden = APIClient().post(
        "/api/v1/messages/contact-requests/",
        {"donor_id": str(donor_user.id)},
        format="json",
    )
    assert forbidden.status_code == 401


@pytest.mark.django_db
def test_contact_request_accepts_donor_profile_id(user_factory, blood_groups):
    """Search results expose the DonorProfile ID, so the endpoint must accept it."""
    donor_user, donor, seeker, req, match = donor_and_seeker(user_factory, blood_groups)
    client = APIClient()
    client.force_authenticate(user=seeker)
    response = client.post(
        "/api/v1/messages/contact-requests/",
        {"donor_id": str(donor.id), "emergency_request_id": str(req.id), "message": "From search"},
        format="json",
    )
    assert response.status_code == 201, response.data
    assert ContactRequest.objects.filter(donor=donor_user, requester=seeker).exists()


@pytest.mark.django_db
def test_contact_request_to_self_is_rejected(user_factory, blood_groups):
    donor_user, donor, _, _, _ = donor_and_seeker(user_factory, blood_groups)
    client = APIClient()
    client.force_authenticate(user=donor_user)
    response = client.post(
        "/api/v1/messages/contact-requests/",
        {"donor_id": str(donor_user.id)},
        format="json",
    )
    assert response.status_code == 400
    assert "yourself" in response.data["error"]["message"].lower()


@pytest.mark.django_db
def test_conversation_authorization(user_factory, blood_groups):
    donor_user, donor, seeker, req, match = donor_and_seeker(user_factory, blood_groups)
    contact = ContactRequest.objects.create(requester=seeker, donor=donor_user, emergency_request=req)
    conversation = Conversation.objects.create(
        participant_a=seeker, participant_b=donor_user, contact_request=contact
    )

    client = APIClient()
    client.force_authenticate(user=seeker)
    sent = client.post(
        f"/api/v1/messages/conversations/{conversation.id}/messages/",
        {"body": "Hello, are you available?"},
        format="json",
    )
    assert sent.status_code == 201, sent.data

    intruder = user_factory(email="intruder@example.com")
    client.force_authenticate(user=intruder)
    denied = client.get(f"/api/v1/messages/conversations/{conversation.id}/")
    assert denied.status_code == 403


@pytest.mark.django_db
def test_recipient_can_mark_conversation_read(user_factory, blood_groups):
    donor_user, donor, seeker, req, match = donor_and_seeker(user_factory, blood_groups)
    contact = ContactRequest.objects.create(requester=seeker, donor=donor_user, emergency_request=req)
    conversation = Conversation.objects.create(
        participant_a=seeker, participant_b=donor_user, contact_request=contact
    )
    message = Message.objects.create(conversation=conversation, sender=seeker, body="Hi")

    client = APIClient()
    client.force_authenticate(user=donor_user)
    response = client.post(f"/api/v1/messages/conversations/{conversation.id}/read/")
    assert response.status_code == 200, response.data
    message.refresh_from_db()
    assert message.is_read is True


@pytest.mark.django_db
def test_donor_response_does_not_expose_private_data(user_factory, blood_groups):
    donor_user, donor, seeker, req, match = donor_and_seeker(user_factory, blood_groups)
    client = APIClient()
    client.force_authenticate(user=donor_user)
    response = client.post(
        f"/api/v1/emergency-requests/matches/{match.id}/respond/",
        {"response": "interested"},
        format="json",
    )
    assert response.status_code == 200, response.data
    assert response.data["data"]["response"] == "interested"
    assert "email" not in str(response.data)
    assert donor_user.phone is None


@pytest.mark.django_db
def test_admin_rbac_and_audit(user_factory, blood_groups):
    normal = user_factory(email="normal@example.com")
    client = APIClient()
    client.force_authenticate(user=normal)
    assert client.get("/api/v1/analytics/dashboard/").status_code == 403

    admin = user_factory(email="admin@example.com")
    role, _ = Role.objects.get_or_create(code="admin", defaults={"name": "Administrator"})
    UserRole.objects.create(user=admin, role=role)
    client.force_authenticate(user=admin)
    assert client.get("/api/v1/analytics/dashboard/").status_code == 200

    donor_user = user_factory(email="d@example.com")
    donor = DonorProfile.objects.create(
        user=donor_user,
        blood_group=BloodGroup.objects.get(code="O+"),
        city="Pune",
        availability="available",
        consent_to_discovery=True,
    )
    response = client.post(
        f"/api/v1/admin/donors/{donor.id}/verify/", {"approved": True, "note": "Checked"}, format="json"
    )
    assert response.status_code == 200
    assert AuditLog.objects.filter(action="donor.verification").count() == 1
