# Security

This document records the security controls that exist in the backend source, plus the gaps that must be addressed before public deployment. It is an engineering review, not a penetration test or compliance certification.

## 1. Security posture summary

Implemented:

- JWT access tokens (15 minutes), rotating refresh tokens (7 days), blacklist after rotation.
- Hashed one-time codes with expiry and attempt limits.
- Role-based permissions on admin/moderation endpoints; ownership checks on user resources.
- Axes lockout after 5 failed logins for 30 minutes.
- CORS allowlist and CSRF trusted origins configuration.
- Security middleware, security headers, HSTS, secure cookies in production settings.
- Centralized error envelope that hides unexpected 5xx details.
- Consent-gated discovery, coordinate obfuscation, privacy projection.
- Audit logs for selected admin actions with request correlation IDs.
- WebSockets that reject unauthenticated/unauthorized connections.

Not yet verified or incomplete:

- No TLS termination in the checked-in nginx config; it listens on port 80.
- Production settings expect `X-Forwarded-Proto: https` but nginx does not forward it.
- Frontend stores tokens in `localStorage` (XSS-sensitive).
- Throttling scopes are mostly declared but not enabled.
- Several write endpoints lack institution-staff authorization.
- No file type/size validation beyond nginx's 8 MB body cap.
- No automated security/penetration tests, WebSocket tests, or load tests.

## 2. Transport and proxy security

### Development
`config.settings.development` sets `DEBUG=True`, `ALLOWED_HOSTS=["*"]`, `CORS_ALLOW_ALL_ORIGINS=True`, and console email. This is local-only.

### Production
`config.settings.production`:

```python
DEBUG = False
SECURE_COOKIES = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SESSION_COOKIE_SAMESITE = "Lax"
```

Required environment variables are checked at startup; missing values raise `RuntimeError`:

- `DJANGO_SECRET_KEY`
- `ALLOWED_HOSTS`
- `CORS_ALLOWED_ORIGINS`
- `CSRF_TRUSTED_ORIGINS`

**Deployment gap:** `nginx/nginx.conf` has no `listen 443 ssl`, no certificate paths, and no `proxy_set_header X-Forwarded-Proto https`. Until a trusted TLS terminator forwards that header, `SECURE_SSL_REDIRECT` can misbehave behind the current proxy. Add TLS/forwarded-proto before production use.

## 3. Authentication security

See `docs/AUTHENTICATION.md` for the full flow. Key controls:

- Access tokens expire in 15 minutes; refresh rotation and blacklisting limit replay.
- `RefreshSession` rows allow device listing and revocation; logout revokes one or all sessions.
- OTPs/verification codes are salted hashes, expire in 10 minutes, allow 5 attempts, and are only returned in responses when `DEBUG=True`.
- Failed logins are throttled by django-axes by IP + username.
- Suspended or inactive users cannot authenticate.
- Email verification does not gate endpoints; do not treat `email_verified_at` as an authorization signal.

Residual risks:

- Frontend tokens in `localStorage` are accessible to JavaScript; an XSS flaw can exfiltrate them.
- Password change does not revoke other refresh sessions; password reset does.
- Account deletion is only a 30-day request record; no purge job.
- No MFA and no device approval beyond session tracking.

## 4. Authorization model

`common.permissions.HasRole` uses `required_roles`; `User.is_superuser` bypasses role checks. Public endpoints use `AllowAny`; everything else defaults to `IsAuthenticated`.

Known authorization gaps:

- `POST /api/v1/blood-banks/notices/<bank_id>/` is `AllowAny` and assigns `posted_by=request.user`; anonymous calls can error, and any authenticated user can post notices. No verified-bank staff check exists.
- Hospital/blood-bank create/update and staff-adding flows rely on authentication or `InstitutionStaff.is_authorized`, not on a consistently enforced role for all writes.
- `CommunityViewSet` allows any authenticated user to create content, forced to `is_published=False`, but no dedicated publish endpoint exists for community content.
- `DonorProfile.verification_status` is read-only in the owner serializer; admin verification is the intended path.
- `donor_id` in contact requests is an account UUID supplied by the client. The service checks the target's donor profile + consent, but the identifier is not derived from a search result token; verify product expectations.

## 5. Input validation and data exposure

Implemented validation:

- Serializers enforce email format, password length/confirmation, Indian mobile numbers, future `required_by`, allowed availability/component/priority/response choices, coordinate ranges, and radius choices for recipient preferences.
- Discovery results are explicitly projected: no email, phone, exact coordinates; display name is first name + last initial; coordinates are snapped to ~500 m.
- Nearby emergency requests omit contact person/phone and exact latitude/longitude.
- Match and donation-response serializers omit private donor data.
- Integration status reports provider names/config flags, not credentials.

Gaps:

- Discovery `radius_km` validation only rejects values above 100 km; arbitrary values <=100 km are accepted even if not in `SEARCH_RADII_KM`.
- Uploaded profile photos, certificates, and campaign cover images have no explicit serializer-level MIME/size validation; only nginx caps body size at 8 MB.
- drf-spectacular emits schema warnings because many `APIView`s lack serializer annotations; clients may misread request/response contracts.
- Error details include field-level validation data by design; ensure no sensitive values are ever placed in validator messages.

## 6. Rate limiting and abuse controls

DRF rates: `anon 60/hour`, `user 600/hour`, `search 60/minute`, `auth 10/minute`, `emergency 10/hour`. Django-axes adds 5-strike login lockout. Messaging uses a Redis counter of 20 messages/minute per sender.

**Important:** default DRF throttle classes are `AnonRateThrottle` and `UserRateThrottle`, not `ScopedRateThrottle`. Only `DonorSearchView` explicitly sets `ScopedRateThrottle`. `throttle_scope = "auth"`, `"search"`, etc. on other views is currently ineffective. Wire `ScopedRateThrottle` globally or per view before relying on those limits.

Additional abuse notes:

- Notification dedupe uses a conditional unique key plus per-event cooldowns (`nearby_request`: 30 minutes, `availability_reminder`: 24 hours).
- Duplicate emergency requests are flagged within a 6-hour window.
- No email/SMS cost controls or provider quota enforcement beyond notification preferences and retries.
- WebSocket chat persists through `MessagingService`, so the 20/minute cap applies to WS sends too.

## 7. Realtime security

`config.asgi.py` wraps WebSockets with `AuthMiddlewareStack`.

- `NotificationConsumer` closes with code 4401 for anonymous users and joins only `notifications_<own user id>`.
- `ChatConsumer` closes 4401 for anonymous users, 4403 for non-participants or inactive conversations. It validates message body length/type before persisting.
- Channel layer messages are sent to per-user/per-conversation groups.

Gaps: no WebSocket authorization tests, no origin allowlist configured explicitly for Channels, and the frontend has no WebSocket client.

## 8. Messaging and privacy safeguards

- Contact requests require the target donor to have a donor profile with `consent_to_discovery`; privacy preference `allow_contact_requests` can block them; blocks prevent requests and sends.
- No conversation or message body is exposed until the donor accepts; conversations are participant-only.
- Message reports create `MessageReport` rows for moderation.
- Notification preferences gate email/SMS/push at Celery dispatch time; `in_app` is always enabled.
- `push` channel has no browser-push transport implementation.

## 9. Audit and observability

- `RequestContextMiddleware` sets a request id used by `AuditService.record`.
- Audit rows are written for report resolution, donor/institution verification, request review, and config creation.
- Audit logs are read-only through the API and role-gated.
- Production logs use JSON formatter and optional Sentry (`SENTRY_DSN`).
- Prometheus middleware + ASGI protocol route expose metrics; protect those endpoints at the proxy in production.

## 10. Secrets and environment hygiene

- Never commit `.env`. Django reads `backend/.env`; docker-compose reads repo-root `.env` via `env_file`.
- Replace default `bloodlink`/`bloodlink` DB credentials and the placeholder secret.
- `EMAIL_BACKEND` in `.env.example` is **not** read by Django settings: development hardcodes console email; production relies on Django's SMTP default unless configured in code.
- `SMS_WEBHOOK_URL`/`SMS_API_KEY` and `GEOCODER_URL` are read directly from `os.environ` by providers; ensure they are injected into both backend and Celery containers.
- Backup/restore scripts expect `POSTGRES_DB`, `POSTGRES_USER`, and optional `PGHOST`/`PGPORT` in the environment. Restore is destructive.

## 11. Pre-deployment security checklist

1. Terminate TLS in front of nginx or replace it with a TLS-aware proxy; forward `X-Forwarded-Proto: https` from a trusted proxy only.
2. Set strong `DJANGO_SECRET_KEY`, real hosts/origins, and `SECURE_COOKIES=true` with `config.settings.production`.
3. Replace default Postgres credentials and restrict DB/Redis network exposure.
4. Wire `ScopedRateThrottle` for the declared scopes; add egress/abuse monitoring for SMS/email.
5. Add role/staff authorization to institution writes and availability notices; close the `AllowAny` notice POST issue.
6. Move frontend tokens out of `localStorage` or harden CSP/XSS controls; add CSP headers.
7. Validate file uploads (type, size, scanning) and enforce limits at the application layer.
8. Add a role bootstrap command; verify admin/superadmin creation runbook.
9. Protect Prometheus and OpenAPI docs from unauthenticated internet access if they expose too much for your deployment.
10. Run dependency scanning, `check --deploy` with real values, WebSocket/authorization tests, and a load test before launch.
