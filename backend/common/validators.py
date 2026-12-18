"""Domain validation helpers shared across serializers and services."""
import re
from datetime import date

from django.core.exceptions import ValidationError
from django.utils import timezone

INDIAN_MOBILE_RE = re.compile(r"^[6-9]\d{9}$")
PINCODE_RE = re.compile(r"^[1-9]\d{5}$")


def validate_indian_mobile(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")
    if not INDIAN_MOBILE_RE.fullmatch(digits):
        raise ValidationError("Enter a valid 10-digit Indian mobile number.")
    return digits


def validate_pincode(value: str) -> str:
    if not PINCODE_RE.fullmatch(value or ""):
        raise ValidationError("Enter a valid 6-digit PIN code.")
    return value


def validate_future_datetime(value):
    if value <= timezone.now():
        raise ValidationError("The date and time must be in the future.")
    return value


def validate_minimum_age(value: date, minimum_years: int) -> date:
    today = timezone.localdate()
    age = today.year - value.year - ((today.month, today.day) < (value.month, value.day))
    if age < minimum_years:
        raise ValidationError(f"You must be at least {minimum_years} years old.")
    return value


def validate_latitude(value):
    if value is None or not -90 <= float(value) <= 90:
        raise ValidationError("Latitude must be between -90 and 90.")
    return value


def validate_longitude(value):
    if value is None or not -180 <= float(value) <= 180:
        raise ValidationError("Longitude must be between -180 and 180.")
    return value
