"""Fast, hermetic test settings.

Tests run against SQLite by default so the suite is portable. PostGIS-specific
tests are skipped unless BLOODLINK_TEST_POSTGIS=1 with a real PostGIS database.
"""
from .base import *  # noqa: F401,F403

DEBUG = False
SECRET_KEY = "test-only-secret-key-not-for-production"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }
}

# Password hashing is disabled to keep the suite fast.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

CELERY_TASK_ALWAYS_EAGER = True
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "bloodlink-tests",
    }
}

# django-ratelimit requires a shared cache class; use a dummy in tests where
# we override throttle rates anyway.
SILENCED_SYSTEM_CHECKS = ["django_ratelimit.E003", "django_ratelimit.W001"]
CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

# Use the portable relational discovery repository in SQLite test runs.
USE_POSTGIS = False

DEFAULT_THROTTLE_RATES = {
    "anon": "10000/hour",
    "user": "10000/hour",
    "search": "10000/minute",
    "auth": "10000/minute",
    "emergency": "10000/hour",
}
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = DEFAULT_THROTTLE_RATES
