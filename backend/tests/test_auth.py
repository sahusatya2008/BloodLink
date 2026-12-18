"""Authentication and account lifecycle tests."""
import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.authentication.models import OneTimeCode, RefreshSession

User = get_user_model()

REGISTER = {
    "email": "donor@example.com",
    "phone": "9876543210",
    "full_name": "Asha Donor",
    "password": "StrongPass123!",
    "password_confirm": "StrongPass123!",
    "city": "Pune",
    "date_of_birth": "1990-05-01",
}


@pytest.mark.django_db
def test_registration_login_refresh_and_logout():
    client = APIClient()
    response = client.post("/api/v1/auth/register/", REGISTER, format="json")
    assert response.status_code == 201, response.data
    code_record = OneTimeCode.objects.filter(
        purpose=OneTimeCode.PURPOSE_EMAIL_VERIFICATION
    ).first()
    assert code_record is not None
    # The plaintext OTP is never persisted; only a salted hash is stored.
    assert code_record.code_hash.startswith("pbkdf2_") or code_record.code_hash.startswith("md5")
    tokens = response.data["data"]["tokens"]
    assert tokens["access"] and tokens["refresh"]
    assert User.objects.filter(email=REGISTER["email"]).exists()

    login = client.post(
        "/api/v1/auth/login/",
        {"email": REGISTER["email"], "password": REGISTER["password"]},
        format="json",
    )
    assert login.status_code == 200, login.data
    assert RefreshSession.objects.filter(user__email=REGISTER["email"], revoked=False).count() == 2

    refresh = client.post(
        "/api/v1/auth/refresh/", {"refresh": tokens["refresh"]}, format="json"
    )
    assert refresh.status_code == 200, refresh.data

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['data']['tokens']['access']}")
    logout = client.post("/api/v1/auth/logout/", {"refresh": tokens["refresh"]}, format="json")
    assert logout.status_code == 200


@pytest.mark.django_db
def test_email_verification_flow():
    client = APIClient()
    client.post("/api/v1/auth/register/", REGISTER, format="json")
    code = OneTimeCode.objects.filter(purpose=OneTimeCode.PURPOSE_EMAIL_VERIFICATION).first()
    assert code is not None
    assert not code.code_hash.startswith("012345")

    verify = client.post(
        "/api/v1/auth/codes/verify/",
        {
            "purpose": "email_verification",
            "email": REGISTER["email"],
            "code": REGISTER["password"],  # deliberately wrong
        },
        format="json",
    )
    assert verify.status_code == 400


@pytest.mark.django_db
def test_duplicate_registration_rejected():
    client = APIClient()
    assert client.post("/api/v1/auth/register/", REGISTER, format="json").status_code == 201
    response = client.post("/api/v1/auth/register/", REGISTER, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_suspended_user_cannot_login(user_factory):
    user = user_factory(email="suspended@example.com")
    user.is_suspended = True
    user.save()
    client = APIClient()
    response = client.post(
        "/api/v1/auth/login/",
        {"email": user.email, "password": "StrongPass123!"},
        format="json",
    )
    assert response.status_code == 401
