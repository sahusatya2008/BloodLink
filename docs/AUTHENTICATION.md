# Authentication

BLOODLINK uses Django's custom user model, JWT access/refresh tokens, rotating refresh sessions, hashed one-time codes, and role-based authorization. This document describes the behavior in `backend/apps/accounts`, `backend/apps/authentication`, and `backend/config/settings/base.py`.

## 1. Identity model

- `AUTH_USER_MODEL = "accounts.User"`; login field is `email` (`USERNAME_FIELD`).
- Required at registration: email, full name, password, password confirmation. Optional: phone, date of birth, state/district/city/locality/pincode, preferred language.
- Passwords: minimum 10 characters, validated against user similarity, common passwords, and numeric-only patterns.
- Phone numbers are validated as Indian mobile numbers and must be unique.
- Minimum age constant is 16 years (`MINIMUM_AGE_YEARS`); enforced on `date_of_birth` when supplied.
- A `post_save` signal assigns the `registered_user` role to every new account.
- Suspended users cannot log in (`LoginSerializer` raises `AuthenticationFailed`).
- Roles include `registered_user`, `donor`, `blood_seeker`, `hospital_rep`, `blood_bank_rep`, `moderator`, `admin`, `super_admin`. Role assignment beyond signup is via `UserRole` records or admin action; there is no self-service role escalation endpoint.

## 2. JWT token configuration

From `SIMPLE_JWT`:

| Setting | Value |
| --- | --- |
| Access token lifetime | 15 minutes |
| Refresh token lifetime | 7 days |
| `ROTATE_REFRESH_TOKENS` | `True` |
| `BLACKLIST_AFTER_ROTATION` | `True` |
| Auth header | `Authorization: Bearer <access>` |
| `UPDATE_LAST_LOGIN` | `True` |

DRF default authentication classes are JWT first, then Django `SessionAuthentication`. The checked-in frontend uses Bearer tokens.

### Token issuance flow

`_issue_tokens()` creates `RefreshToken.for_user(user)` and a `RefreshSession` row with:

- `jti` from the refresh token;
- `device_label` from request body;
- `ip_address` from `X-Forwarded-For` (first value) or `REMOTE_ADDR`;
- truncated `user_agent`.

Both register and login return:

```json
{
  "success": true,
  "data": {
    "user": {"id": "...", "email": "...", "roles": []},
    "tokens": {"access": "...", "refresh": "..."}
  }
}
```

### Refresh and rotation

`POST /api/v1/auth/refresh/` accepts `{"refresh": "..."}`. SimpleJWT validates and rotates the refresh token; the old `jti` session is marked `revoked`, and a new `RefreshSession` is created with the same device label and current IP/user-agent. Because `BLACKLIST_AFTER_ROTATION=True`, replaying the old token fails.

### Logout

`POST /api/v1/auth/logout/` requires authentication:
- if `refresh` is supplied, that token's session is revoked and the token is blacklisted;
- if omitted, **all** of the user's sessions are marked revoked.

This does not delete tokens already held by a client, but blacklisting prevents refresh-token reuse. Access tokens remain valid until expiry.

### Session listing and revocation

- `GET /api/v1/auth/sessions/` lists non-revoked sessions (`id`, `device_label`, `ip_address`, `last_used_at`, `created_at`).
- `DELETE /api/v1/auth/sessions/<session_id>/` revokes one session.

These endpoints have no dedicated automated tests.

## 3. One-time codes

`OneTimeCode` supports three purposes: `email_verification`, `phone_verification`, `password_reset`.

- 6-digit numeric code generated with `secrets.randbelow`.
- Stored only as a salted Django password hash (`make_password`); plaintext never persists.
- 10-minute expiry (`ttl_minutes=10`).
- Maximum 5 verification attempts; each failed or successful verification increments `attempts`.
- `consume()` marks `consumed_at`.
- Codes are returned in API responses **only when `DEBUG=True`** (`dev_verification_code` on register, `dev_code` on code/OTP requests).

Verification selects the newest unconsumed, unexpired code by `purpose` + lowercase `destination`, then calls `record.verify(code)`.

### Email verification

1. `POST /api/v1/auth/codes/request/` with `purpose=email_verification` and `email`.
2. `POST /api/v1/auth/codes/verify/` with purpose, email, code.
3. On success, `User.email_verified_at` is set.

`POST /api/v1/auth/register/` issues an email verification code automatically. **Important:** email verification does not gate any protected endpoint; `email_verified_at` is informational and displayed in `verification_status`.

### Password reset

1. `POST /api/v1/auth/codes/request/` with `purpose=password_reset`.
2. `POST /api/v1/auth/password/reset/` with `email`, `code`, `new_password`.
3. On success, password changes and all `RefreshSession` rows are revoked.

`POST /api/v1/auth/password/change/` (authenticated) checks `old_password` and sets a new password. It does **not** revoke other sessions.

### Phone OTP

1. `POST /api/v1/auth/phone/request-otp/` (authenticated) with an Indian mobile number. The number must not be used by another account.
2. `POST /api/v1/auth/phone/verify/` with `phone` and `code`.
3. On success, `User.phone` and `phone_verified_at` are set.

SMS delivery uses `get_sms_provider()`; an unset webhook falls back to a console provider. There is no positive phone-OTP test in the suite.

## 4. Login throttling

`django-axes` is installed with:

- `AXES_FAILURE_LIMIT = 5`
- `AXES_COOLOFF_TIME = 30 minutes`
- `AXES_LOCKOUT_PARAMETERS = ["ip_address", "username"]`

DRF rates also define `auth: 10/minute`, but those scoped limits are not actually enabled on auth views (only `DonorSearchView` sets `ScopedRateThrottle`). Axes lockout is therefore the effective failed-login control.

## 5. Roles and authorization

`common.permissions.HasRole` checks the view's `required_roles` against `request.user.roles`. `User.is_superuser` bypasses role checks in `User.has_role()`.

| Capability | Required roles |
| --- | --- |
| Admin user list/suspend/restore | `admin`, `super_admin` |
| Reports list | `moderator`, `admin`, `super_admin` |
| Report resolution, donor/institution verification, request review | `admin`, `super_admin` |
| Audit log read | `admin`, `super_admin` |
| Platform configuration | `super_admin` |
| Analytics dashboard and campaign moderation | `moderator`, `admin`, `super_admin` |

Ownership is enforced separately by querysets/object checks (own requests, own notifications, own locations, conversation participants, etc.).

### Bootstrap caveat

`UserManager.create_superuser()` calls `Role.objects.get_or_create(code="super_admin", ...)`, so a superuser can be created even when the role is missing. However, no management command seeds all roles in advance; operational setup should ensure `registered_user`, `admin`, `super_admin`, and any other expected roles exist. See `docs/ADMIN_GUIDE.md`.

## 6. Account deletion

- `POST /api/v1/auth/account-deletion/` creates/updates `AccountDeletionRequest` with `scheduled_for = now + 30 days` and returns HTTP 202.
- `DELETE /api/v1/auth/account-deletion/` sets `cancelled_at`.
- **No automated job performs the actual deletion.** `completed_at` is never written by current code. Treat this as a request/grace-period record only.

## 7. Client-side token storage

The checked-in frontend (`frontend/lib/api.ts`, `frontend/lib/auth-store.ts`) stores access and refresh tokens in `localStorage` under `bloodlink.access_token` and `bloodlink.refresh_token`, with the user object under `bloodlink.user`. It retries a 401 once using a shared refresh promise.

Risks: `localStorage` is readable by any script on the origin, so XSS can steal tokens. A production client should prefer secure, `HttpOnly`, `SameSite` cookies with CSRF protection or a hardened token-in-memory flow. See `docs/SECURITY.md`.

## 8. Minimal curl examples

```bash
# Register
curl -sS -X POST http://localhost:8000/api/v1/auth/register/ \
  -H 'Content-Type: application/json' \
  -d '{"email":"donor@example.com","full_name":"Asha Donor","password":"StrongPass123!","password_confirm":"StrongPass123!","city":"Pune"}'

# Login
curl -sS -X POST http://localhost:8000/api/v1/auth/login/ \
  -H 'Content-Type: application/json' \
  -d '{"email":"donor@example.com","password":"StrongPass123!"}'

# Authenticated request
curl -sS http://localhost:8000/api/v1/users/me/ \
  -H 'Authorization: Bearer <ACCESS_TOKEN>'

# Refresh
curl -sS -X POST http://localhost:8000/api/v1/auth/refresh/ \
  -H 'Content-Type: application/json' \
  -d '{"refresh":"<REFRESH_TOKEN>"}'
```

## 9. Test coverage and gaps

Verified with `cd backend && .venv/bin/python -m pytest`: 17 tests pass. Authentication tests cover registration/token flow, hashed code storage, wrong verification code, duplicate email rejection, and suspended login. Not covered: successful email/phone verification, password reset/change, session endpoints, account deletion, JWT replay/blacklist behavior beyond the basic flow, and role escalation attempts.
