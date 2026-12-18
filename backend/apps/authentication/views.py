"""Authentication endpoints."""
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.serializers import ValidationError
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from common.responses import success
from apps.accounts.serializers import UserMeSerializer
from .models import AccountDeletionRequest, OneTimeCode, RefreshSession
from .providers import get_email_provider, get_sms_provider
from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    RegisterSerializer,
    RequestCodeSerializer,
    RequestPhoneOTPSerializer,
    ResetPasswordSerializer,
    VerifyCodeSerializer,
    VerifyPhoneSerializer,
)

User = get_user_model()


def _client_meta(request):
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    ip = xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR")
    return ip, request.META.get("HTTP_USER_AGENT", "")[:500]


def _issue_tokens(user, request):
    refresh = RefreshToken.for_user(user)
    ip, ua = _client_meta(request)
    RefreshSession.objects.create(
        user=user,
        jti=str(refresh["jti"]),
        device_label=request.data.get("device_label", "")[:200],
        ip_address=ip,
        user_agent=ua,
    )
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "auth"
    serializer_class = RegisterSerializer  # OpenAPI request schema

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        record, code = OneTimeCode.issue(
            user,
            OneTimeCode.PURPOSE_EMAIL_VERIFICATION,
            user.email.lower(),
        )
        get_email_provider().send(
            user.email,
            "Verify your BLOODLINK account",
            f"Your verification code is {code}. It expires in 10 minutes.",
        )
        # In development, surface the code so the flow is testable without SMTP.
        payload = {
            "user": UserMeSerializer(user).data,
            "tokens": _issue_tokens(user, request),
            "message": "Account created. Verify your email to unlock all features.",
        }
        if settings.DEBUG:
            payload["dev_verification_code"] = code
        return success(payload, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        return success(
            {"user": UserMeSerializer(user).data, "tokens": _issue_tokens(user, request)},
            message="Signed in.",
        )


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                RefreshSession.objects.filter(user=request.user, jti=str(token["jti"])).update(
                    revoked=True
                )
                token.blacklist()
            except TokenError:
                pass
        else:
            RefreshSession.objects.filter(user=request.user).update(revoked=True)
        return success(message="Signed out.")


class RefreshView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = TokenRefreshSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        old_jti = None
        try:
            old_jti = str(RefreshToken(request.data["refresh"])["jti"])
        except (KeyError, TokenError):
            pass
        if old_jti:
            session = RefreshSession.objects.filter(jti=old_jti).first()
            if session:
                session.revoked = True
                session.save(update_fields=["revoked"])
                new_token = RefreshToken(serializer.validated_data["refresh"])
                ip, ua = _client_meta(request)
                RefreshSession.objects.create(
                    user=session.user,
                    jti=str(new_token["jti"]),
                    device_label=session.device_label,
                    ip_address=ip,
                    user_agent=ua,
                )
        return success(serializer.validated_data)


class RequestCodeView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = RequestCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].lower()
        purpose = serializer.validated_data["purpose"]
        user = User.objects.filter(email__iexact=email).first()
        if user:
            record, code = OneTimeCode.issue(user, purpose, email)
            get_email_provider().send(
                email,
                "BLOODLINK verification code",
                f"Your code is {code}. It expires in 10 minutes.",
            )
        # Always return the same response to avoid account enumeration.
        payload = {"message": "If the account exists, a code has been sent."}
        if settings.DEBUG and user:
            payload["dev_code"] = code
        return success(payload)


class VerifyCodeView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = VerifyCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = serializer.validated_data["record"]
        record.consume()
        user = record.user
        if record.purpose == OneTimeCode.PURPOSE_EMAIL_VERIFICATION:
            user.email_verified_at = timezone.now()
            user.save(update_fields=["email_verified_at", "updated_at"])
            message = "Email verified."
        else:
            message = "Code accepted. You may now reset your password."
        return success(message=message)


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = (
            OneTimeCode.objects.filter(
                purpose=OneTimeCode.PURPOSE_PASSWORD_RESET,
                destination=serializer.validated_data["email"].lower(),
                consumed_at__isnull=True,
                expires_at__gt=timezone.now(),
            )
            .order_by("-created_at")
            .first()
        )
        if record is None or not record.verify(serializer.validated_data["code"]):
            raise ValidationError({"code": "Invalid or expired code."})
        record.consume()
        user = record.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        RefreshSession.objects.filter(user=user).update(revoked=True)
        return success(message="Password reset. Please sign in again.")


class RequestPhoneOTPView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "auth"

    def post(self, request):
        serializer = RequestPhoneOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone = serializer.validated_data["phone"]
        if User.objects.filter(phone=phone).exclude(pk=request.user.pk).exists():
            raise ValidationError({"phone": "This phone number is already in use."})
        _, code = OneTimeCode.issue(
            request.user, OneTimeCode.PURPOSE_PHONE_VERIFICATION, phone
        )
        get_sms_provider().send(phone, f"Your BLOODLINK OTP is {code}. It expires in 10 minutes.")
        payload = {"message": "OTP sent."}
        if settings.DEBUG:
            payload["dev_code"] = code
        return success(payload)


class VerifyPhoneView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "auth"

    def post(self, request):
        serializer = VerifyPhoneSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = serializer.validated_data["record"]
        record.consume()
        user = request.user
        user.phone = serializer.validated_data["phone"]
        user.phone_verified_at = timezone.now()
        user.save(update_fields=["phone", "phone_verified_at", "updated_at"])
        return success(message="Phone number verified.")


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data["old_password"]):
            raise ValidationError({"old_password": "Incorrect password."})
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password", "updated_at"])
        return success(message="Password changed.")


class SessionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sessions = request.user.sessions.filter(revoked=False)
        data = [
            {
                "id": str(s.id),
                "device_label": s.device_label,
                "ip_address": str(s.ip_address) if s.ip_address else None,
                "last_used_at": s.last_used_at,
                "created_at": s.created_at,
            }
            for s in sessions
        ]
        return success(data)

    def delete(self, request, session_id):
        updated = request.user.sessions.filter(id=session_id).update(revoked=True)
        if not updated:
            return success(message="Session not found.", status=status.HTTP_404_NOT_FOUND)
        return success(message="Session revoked.")


class AccountDeletionView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        request_data = request.data
        AccountDeletionRequest.objects.update_or_create(
            user=request.user,
            defaults={
                "reason": request_data.get("reason", "")[:1000],
                "scheduled_for": timezone.now() + timedelta(days=30),
                "completed_at": None,
                "cancelled_at": None,
            },
        )
        return success(
            message="Deletion requested. Your account will be removed after a 30-day grace period.",
            status=status.HTTP_202_ACCEPTED,
        )

    def delete(self, request):
        deleted = AccountDeletionRequest.objects.filter(user=request.user).update(
            cancelled_at=timezone.now()
        )
        if not deleted:
            return success(message="No deletion request found.", status=404)
        return success(message="Deletion request cancelled.")
