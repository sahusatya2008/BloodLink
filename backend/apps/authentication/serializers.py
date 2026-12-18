"""Authentication serializers with strict input validation."""
from django.contrib.auth import authenticate
from django.utils import timezone
from rest_framework import serializers
from rest_framework_simplejwt.exceptions import AuthenticationFailed

from apps.accounts.models import User
from common.validators import (
    validate_indian_mobile,
    validate_minimum_age,
)
from django.conf import settings
from .models import OneTimeCode

PASSWORD_FIELD = {"style": {"input_type": "password"}, "write_only": True}


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(min_length=10, max_length=128, **PASSWORD_FIELD)
    password_confirm = serializers.CharField(min_length=10, max_length=128, **PASSWORD_FIELD)
    phone = serializers.CharField(max_length=15, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            "email",
            "phone",
            "full_name",
            "date_of_birth",
            "password",
            "password_confirm",
            "state",
            "district",
            "city",
            "locality",
            "pincode",
            "preferred_language",
        ]
        extra_kwargs = {
            "full_name": {"required": True},
            "state": {"required": False},
            "district": {"required": False},
            "city": {"required": False},
            "locality": {"required": False},
            "pincode": {"required": False},
        }

    def validate_phone(self, value):
        if not value:
            return None
        return validate_indian_mobile(value)

    def validate_date_of_birth(self, value):
        if value:
            validate_minimum_age(value, settings.MINIMUM_AGE_YEARS)
        return value

    def validate(self, attrs):
        if attrs.get("password") != attrs.pop("password_confirm", None):
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User.objects.create_user(password=password, **validated_data)
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(**PASSWORD_FIELD)

    def validate(self, attrs):
        user = authenticate(
            request=self.context.get("request"),
            email=attrs["email"].lower(),
            password=attrs["password"],
        )
        if user is None:
            raise AuthenticationFailed("Invalid email or password.")
        if not user.is_active:
            raise AuthenticationFailed("This account is inactive.")
        if user.is_suspended:
            raise AuthenticationFailed("This account is suspended. Contact support.")
        attrs["user"] = user
        return attrs


class RequestCodeSerializer(serializers.Serializer):
    """Request an email verification or password reset code."""

    purpose = serializers.ChoiceField(
        choices=[OneTimeCode.PURPOSE_EMAIL_VERIFICATION, OneTimeCode.PURPOSE_PASSWORD_RESET]
    )
    email = serializers.EmailField()


class VerifyCodeSerializer(serializers.Serializer):
    purpose = serializers.ChoiceField(
        choices=[OneTimeCode.PURPOSE_EMAIL_VERIFICATION, OneTimeCode.PURPOSE_PASSWORD_RESET]
    )
    email = serializers.EmailField()
    code = serializers.CharField(max_length=8)

    def validate(self, attrs):
        record = (
            OneTimeCode.objects.filter(
                purpose=attrs["purpose"],
                destination=attrs["email"].lower(),
                consumed_at__isnull=True,
                expires_at__gt=timezone.now(),
            )
            .order_by("-created_at")
            .first()
        )
        if record is None or not record.verify(attrs["code"]):
            raise serializers.ValidationError({"code": "Invalid or expired code."})
        attrs["record"] = record
        return attrs


class RequestPhoneOTPSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=15)

    def validate_phone(self, value):
        return validate_indian_mobile(value)


class VerifyPhoneSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=15)
    code = serializers.CharField(max_length=8)

    def validate_phone(self, value):
        return validate_indian_mobile(value)

    def validate(self, attrs):
        record = (
            OneTimeCode.objects.filter(
                purpose=OneTimeCode.PURPOSE_PHONE_VERIFICATION,
                destination=attrs["phone"],
                consumed_at__isnull=True,
                expires_at__gt=timezone.now(),
            )
            .order_by("-created_at")
            .first()
        )
        if record is None or not record.verify(attrs["code"]):
            raise serializers.ValidationError({"code": "Invalid or expired OTP."})
        attrs["record"] = record
        return attrs


class ResetPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.CharField(max_length=8)
    new_password = serializers.CharField(min_length=10, max_length=128, **PASSWORD_FIELD)


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(**PASSWORD_FIELD)
    new_password = serializers.CharField(min_length=10, max_length=128, **PASSWORD_FIELD)
