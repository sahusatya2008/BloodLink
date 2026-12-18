import pytest
from django.contrib.auth import get_user_model
from apps.blood_groups.models import BloodGroup

GROUPS = [("A+","A","+"),("A-","A","-"),("B+","B","+"),("B-","B","-"),("AB+","AB","+"),("AB-","AB","-"),("O+","O","+"),("O-","O","-")]

@pytest.fixture(autouse=True)
def _fast_password_hasher(settings):
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

@pytest.fixture
def blood_groups(db):
    objs = []
    for code, abo, rh in GROUPS:
        obj, _ = BloodGroup.objects.get_or_create(code=code, defaults={"abo": abo, "rh_factor": rh, "display_name": code})
        objs.append(obj)
    return {o.code: o for o in objs}

@pytest.fixture
def user_factory(db):
    User = get_user_model()
    def make(email="user@example.com", password="StrongPass123!", **kwargs):
        kwargs.setdefault("full_name", "Test User")
        return User.objects.create_user(email=email, password=password, **kwargs)
    return make
