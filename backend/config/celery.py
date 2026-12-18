"""Celery application. Loaded via CELERY_APP in the project __init__."""
import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")

app = Celery("bloodlink")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()
