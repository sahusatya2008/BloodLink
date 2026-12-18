from django.urls import path

from .views import (
    AccountDeletionView,
    ChangePasswordView,
    LoginView,
    LogoutView,
    RefreshView,
    RegisterView,
    RequestCodeView,
    RequestPhoneOTPView,
    ResetPasswordView,
    SessionsView,
    VerifyCodeView,
    VerifyPhoneView,
)

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("refresh/", RefreshView.as_view(), name="token-refresh"),
    path("codes/request/", RequestCodeView.as_view(), name="request-code"),
    path("codes/verify/", VerifyCodeView.as_view(), name="verify-code"),
    path("password/reset/", ResetPasswordView.as_view(), name="reset-password"),
    path("password/change/", ChangePasswordView.as_view(), name="change-password"),
    path("phone/request-otp/", RequestPhoneOTPView.as_view(), name="request-otp"),
    path("phone/verify/", VerifyPhoneView.as_view(), name="verify-phone"),
    path("sessions/", SessionsView.as_view(), name="sessions"),
    path("sessions/<uuid:session_id>/", SessionsView.as_view(), name="session-detail"),
    path("account-deletion/", AccountDeletionView.as_view(), name="account-deletion"),
]
