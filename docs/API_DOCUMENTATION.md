# API Documentation

All business endpoints live under `/api/v1/`. `backend/config/api_v1.py` is the authoritative prefix list; each domain app owns its URLs. Generated OpenAPI docs are available at:

- Schema: `GET /api/schema/`
- Swagger UI: `GET /api/docs/`
- ReDoc: `GET /api/redoc/`

Operational probes (plain JSON, outside the standard envelope):

- `GET /health/` -> `{"status":"ok","service":"bloodlink"}`
- `GET /ready/` -> `{"status":"ready","database":"ok"}` or HTTP 503 with `{"status":"unavailable","database":"..."}`

## 1. Response conventions

### Success envelope
Produced by `common.responses.success`:

```json
{"success": true, "data": {}, "message": "Optional human-readable message"}
```

`data` and `message` are omitted when not supplied.

### Error envelope
Produced by `common.exceptions.api_exception_handler` for DRF errors and unexpected 5xx:

```json
{"success": false, "error": {"code": "validation_error", "message": "Invalid input.", "details": {"field": ["Error text."]}}}
```

Common codes include `validation_error`, `permission_denied`, `not_found`, `throttled`, `conflict`, `domain_error`, and `internal_error`.

### Pagination
`StandardPagination` defines `page_size=20`, `page_size_query_param=page_size`, `max_page_size=100`, and this envelope:

```json
{
  "success": true,
  "data": [],
  "pagination": {"count": 0, "next": null, "previous": null, "page_size": 20}
}
```

**Current implementation caveat:** viewsets using `common.viewsets.EnvelopeViewSetMixin` wrap DRF's paginated dict under `data`, so the actual shape is `{"success": true, "data": {"count": ..., "next": ..., "previous": ..., "results": [...]}}`. Plain DRF viewsets (`EmergencyRequestViewSet`, `ReportViewSet`, `AuditLogViewSet`, and `PlatformConfigViewSet`) may return DRF's bare paginated shape for default list actions. Custom `APIView` list endpoints generally return unpaginated arrays in `data`. Clients should prefer the generated schema and verify against a running instance before relying on a list shape.

### Authentication
Most endpoints require JWT: `Authorization: Bearer <access>`. Session auth is also enabled in DRF defaults but the frontend uses Bearer tokens. Public endpoints explicitly use `AllowAny` and are marked below.

## 2. Endpoint inventory

Legend: **A** = anonymous (`AllowAny`), **U** = authenticated, **R** = role-gated. Router-generated detail routes use the app's lookup pattern (normally a UUID).

### 2.1 Authentication (`/api/v1/auth/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register/` | A | Create account, email verification code, tokens, refresh session. Returns `user`, `tokens`, and `dev_verification_code` only when `DEBUG=True`. |
| POST | `/auth/login/` | A | Email/password login; checks suspended/inactive state. |
| POST | `/auth/refresh/` | A | SimpleJWT refresh with rotation; old session marked revoked, new `RefreshSession` created. |
| POST | `/auth/logout/` | U | Blacklists supplied refresh token or revokes all user sessions. |
| POST | `/auth/codes/request/` | A | Request email verification/reset code. Always returns the same message to prevent account enumeration. |
| POST | `/auth/codes/verify/` | A | Verify email or password-reset code. |
| POST | `/auth/password/reset/` | A | Reset password using emailed code; revokes all sessions. |
| POST | `/auth/password/change/` | U | Change password with current password. |
| POST | `/auth/phone/request-otp/` | U | Send 6-digit phone OTP (validates Indian mobile). |
| POST | `/auth/phone/verify/` | U | Verify phone OTP and set `phone`/`phone_verified_at`. |
| GET | `/auth/sessions/` | U | List non-revoked refresh sessions. |
| DELETE | `/auth/sessions/<session_id>/` | U | Revoke one session. |
| POST | `/auth/account-deletion/` | U | Schedule deletion in 30 days. |
| DELETE | `/auth/account-deletion/` | U | Cancel deletion request. |

OTP behavior: 6 digits, 10-minute expiry, five attempts, hashed at rest. Email verification does **not** gate protected endpoints.

### 2.2 Accounts (`/api/v1/users/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET, PATCH | `/users/me/` | U | Read/update own user fields. |
| GET | `/users/me/roles/` | U | List own role codes/names. |
| GET | `/users/users/` | R: admin/super_admin | Admin user list; `?search=` filters name/email. |
| GET | `/users/users/<id>/` | R: admin/super_admin | User detail. |
| POST | `/users/users/<id>/suspend/` | R: admin/super_admin | Suspend user (not a superuser). |
| POST | `/users/users/<id>/restore/` | R: admin/super_admin | Clear suspension. |

The doubled `/users/users/` path is real: the app is mounted at `users/` and its router registers `users`.

### 2.3 Profiles and locations (`/api/v1/profiles/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET, PATCH | `/profiles/me/` | U | Supplementary profile (`bio`, preferred contact method, emergency-update flag). |
| GET, POST | `/profiles/locations/` | U | List/create saved locations. Setting `is_primary` clears other primaries. |
| GET, PUT/PATCH, DELETE | `/profiles/locations/<id>/` | U | Manage own saved location. |

### 2.4 Donor self-service (`/api/v1/donors/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET, POST, PATCH | `/donors/me/` | U | Read/create/update own donor profile. Exact coordinates are visible here to the owner. |
| POST | `/donors/me/availability/` | U | Set availability (`available`, `temporarily_unavailable`, `taking_a_break`, `unavailable`, `no_notifications`) and note; writes `AvailabilityLog`. |
| GET | `/donors/me/availability/history/` | U | Last 50 availability changes. |
| POST | `/donors/me/verification/request/` | U | Request verification review (`submitted`). |

### 2.5 Donor discovery (`/api/v1/donors/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/donors/search/` | A | Search consented donors. Only `DonorSearchView` enables `ScopedRateThrottle` (`search`: 60/minute). |
| GET | `/donors/metadata/` | A | Cached aggregated counts by blood group. |

Query parameters for `/donors/search/`:

| Parameter | Notes |
| --- | --- |
| `latitude`, `longitude` | Optional if authenticated (falls back to user coordinates) or if a city centroid is derivable; otherwise required. |
| `city`, `district`, `state` | Optional locality filters. |
| `radius_km` | Default 25. Serving radii are 5/10/25/50/100 km; validation only rejects values above 100 km. |
| `blood_group` | Exact group code, e.g. `O+`. |
| `use_compatible_groups` | `1`/`true`/`True` expands using educational compatibility reference. |
| `component_type` | Used with compatible groups; default `red_blood_cells`. |
| `availability` | Default `available`. |
| `verification_status`, `verified_only` | Optional verification filters. |
| `notification_consent` | Optional consent filter. |
| `preferred_contact_method` | Optional contact-method filter. |
| `limit` | Default 100 in the view (service default 200; repository caps at 500/1000 depending on path). |

Response `data` fields: `count`, `radius_km`, `repository` (`postgis` or `relational`), `results`, `disclaimer`. Each result contains only `donor_id`, `donor_identifier`, display name, blood group, approximate distance/locality/coordinates, availability, verification indicator, `contact_request_available`, ranking factors, and a privacy note. No email, phone, or exact coordinates are returned.

### 2.6 Blood groups and compatibility

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/blood-groups/` | A | List blood groups (pagination disabled on this viewset). |
| GET | `/blood-groups/codes/` | A | Flat list of codes. |
| GET | `/blood-groups/<id>/` | A | Blood-group detail. |
| GET | `/compatibility/` | A | Component reference when no query params; otherwise compatibility lookup. |
| GET | `/compatibility/?component_type=...&recipient_group=...` | A | Returns `compatible_donor_groups`, `informational_only`, `warning`, `clinical_decision_required`. |

### 2.7 Emergency requests (`/api/v1/emergency-requests/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/emergency-requests/` | U | List own requests. |
| POST | `/emergency-requests/` | U | Create draft. Requires `consent_confirmed=true`, future `required_by`, valid Indian mobile. |
| GET | `/emergency-requests/<id>/` | U | Own request detail. |
| PATCH | `/emergency-requests/<id>/` | U | Edit only while `draft`. |
| DELETE | `/emergency-requests/<id>/` | U | Standard DRF destroy for owned request. |
| POST | `/emergency-requests/<id>/submit/` | U | Submit; duplicate detection or publish + donor matching. |
| POST | `/emergency-requests/<id>/cancel/` | U | Cancel active request. |
| POST | `/emergency-requests/<id>/fulfill/` | U | Mark active request fulfilled. Note the double-l URL spelling; the Python method is named `fulfil`. |
| GET | `/emergency-requests/<id>/history/` | U | Status history. |
| GET | `/emergency-requests/<id>/matches/` | U | Privacy-projected donor matches. |
| GET | `/emergency-requests/nearby/` | U | Approved active requests within radius; `?latitude=&longitude=&radius_km=`; omits contact details. |
| POST | `/emergency-requests/matches/<match_id>/respond/` | U | Donor responds (`interested`, `cannot_donate`, `need_info`, `already_contacted`, `not_available`, `declined`). |

Duplicate detection: same blood group, city, hospital name, active/submitted/under-review status, created within six hours. Rejects and moves to `under_review`/`flagged`.

### 2.8 Geolocation (`/api/v1/geolocation/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/geolocation/geocode/` | A | `?q=<3+ chars>`. Returns `{provider, available, results}`; offline provider returns empty results by default. |

### 2.9 Notifications (`/api/v1/notifications/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/notifications/` | U | Own notifications; `?unread=1/true/True` filters unread. |
| GET | `/notifications/<id>/` | U | Notification detail. |
| GET | `/notifications/unread-count/` | U | Unread count. |
| POST | `/notifications/<id>/read/` | U | Mark one read. |
| POST | `/notifications/read-all/` | U | Mark all read. |
| GET | `/notifications/<id>/deliveries/` | U | Per-channel delivery state. |
| GET | `/notifications/health/` | U | Own total/unread/delivered/failed counts. |

### 2.10 Messaging (`/api/v1/messages/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/messages/contact-requests/` | U | Inbox (`?box=received`, default) or sent (`?box=sent`). |
| POST | `/messages/contact-requests/` | U | Request contact with a donor; donor must accept. Body: `donor_id`, optional `emergency_request_id`, `message`. |
| POST | `/messages/contact-requests/<id>/respond/` | U | Donor accepts/declines (`{"accept": true}`). Acceptance creates a conversation. |
| GET | `/messages/conversations/` | U | Own conversations with other-party projection and last message. |
| GET | `/messages/conversations/<id>/` | U | Last 200 messages; participant only. |
| POST | `/messages/conversations/<id>/messages/` | U | Send message (max 4000 chars, 20/minute service-level cap). |
| POST | `/messages/conversations/<id>/read/` | U | Mark other party's messages read. |
| POST | `/messages/conversations/<id>/block/` | U | Block other participant and deactivate conversation. |
| POST | `/messages/messages/<message_id>/report/` | U | Report a message to moderation. Note the doubled `messages/messages/` path. |

### 2.11 Donations (`/api/v1/donations/`)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET, POST | `/donations/` | U | Own donation records; create forces `donor=request.user`. Methods limited to GET/POST/PATCH/DELETE. |
| GET, PATCH, DELETE | `/donations/<id>/` | U | Own donation record. |
| GET | `/donations/summary/` | U | Total, self-reported, institution-confirmed, last donation date, warning note. |

### 2.12 Hospitals and blood banks

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/hospitals/` | A | Verified hospitals, optional `?city=`. |
| POST | `/hospitals/` | U | Create hospital and primary institution staff row. |
| GET | `/hospitals/<id>/` | A | Verified hospital detail. |
| PATCH/DELETE | `/hospitals/<id>/` | U | Hospital record. |
| GET | `/hospitals/<id>/staff/` | U | Authorized staff or admin only. |
| POST | `/hospitals/<id>/staff/` | U | Authorized staff or admin adds staff by email. |
| GET | `/blood-banks/` | A | Verified banks, optional `?city=`. |
| POST/PATCH/DELETE | `/blood-banks/`, `/blood-banks/<id>/` | U | Bank records. |
| GET | `/blood-banks/notices/` | A | Verified-bank notices (max 100) plus "not live inventory" warning. |
| POST | `/blood-banks/notices/<bank_id>/` | A in code | **Known issue:** permission is `AllowAny` but `posted_by=request.user` is assigned; anonymous requests can error. |

### 2.13 Campaigns and community

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/campaigns/` | A | Published campaigns. |
| POST | `/campaigns/` | U | Create draft (`created_by`, `status=draft`). |
| GET | `/campaigns/<id>/` | A | Published campaign detail. |
| PATCH/DELETE | `/campaigns/<id>/` | U | Campaign record. |
| POST | `/campaigns/<id>/moderate/` | R: admin/super_admin/moderator | `action` = `publish`, `archive`, or `reject`. |
| GET | `/community/` | A | Published content; `?kind=` filter. |
| POST | `/community/` | U | Create content with `is_published=False`. |
| GET/PATCH/DELETE | `/community/<id>/` | A for GET, U for writes | Community content. |

### 2.14 Recipients, privacy, and integrations

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET, PATCH | `/recipients/preferences/` | U | Default city/area/radius/status-notification preference. Radius validated to 5/10/25/50/100. |
| GET, PATCH | `/privacy/` | U | Privacy preferences and current-version consents. |
| POST | `/privacy/consents/` | U | Set one consent (`purpose`, boolean `granted`); immediately applied to donor flags. |
| DELETE | `/privacy/consents/` | U | Revoke all consents. |
| GET | `/privacy/data-export/` | U | Machine-readable account/donor/consent/request/donation/notification export. |
| GET | `/integrations/status/` | A | Provider names/configuration flags only — no credentials. |

### 2.15 Admin, moderation, and analytics

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/admin/reports/` | R: moderator/admin/super_admin | User reports; `?status=` filter. |
| GET | `/admin/reports/<id>/` | R: moderator/admin/super_admin | Report detail. |
| POST | `/admin/reports/<id>/resolve/` | R: admin/super_admin | Set status/note, write audit row. |
| POST | `/admin/donors/<id>/verify/` | R: admin/super_admin | Approve/reject donor; creates `VerificationRecord` + audit. |
| POST | `/admin/institutions/<type>/<id>/verify/` | R: admin/super_admin | `type` = `hospital` or `blood-bank`. |
| POST | `/admin/requests/<id>/review/` | R: admin/super_admin | Publish or reject request; audit row. |
| GET | `/admin/audit-logs/` | R: admin/super_admin | Audit log list; `?action=` filter. |
| GET | `/admin/audit-logs/<id>/` | R: admin/super_admin | Audit detail. |
| GET/POST | `/admin/config/` | R: super_admin | Platform configuration. |
| GET/PUT/PATCH/DELETE | `/admin/config/<id>/` | R: super_admin | Platform configuration detail. |
| GET | `/analytics/dashboard/` | R: moderator/admin/super_admin | Aggregated users/requests/institutions/moderation/notifications. |

## 3. WebSocket API

Defined in `config.asgi.py` with `AuthMiddlewareStack`:

| Route | Consumer | Authorization |
| --- | --- | --- |
| `ws/notifications/` | `NotificationConsumer` | Authenticated user; group `notifications_<user_id>`. |
| `ws/conversations/<conversation_id>/` | `ChatConsumer` | Authenticated conversation participant with active conversation; closes with 4401/4403 otherwise. |

Chat inbound payload: `{"body": "..."}`. Notification events are pushed as `{"type": "notification", ...}`. WebSocket flows have no automated tests and are not wired into the checked-in frontend.

## 4. Throttling and limits

Configured DRF rates: `anon 60/hour`, `user 600/hour`, `search 60/minute`, `auth 10/minute`, `emergency 10/hour`. Testing overrides all scopes to `10000`.

Only `DonorSearchView` actually enables `ScopedRateThrottle`; `throttle_scope` declarations on auth/geolocation/nearby views are currently ineffective with the default `AnonRateThrottle`/`UserRateThrottle` classes. `django-axes` separately locks failed logins after 5 attempts for 30 minutes, keyed by IP and username.

Other bounds: search radius <= 100 km, message body <= 4000 chars, contact message <= 1000 chars, nginx request body <= 8 MB, message sends <= 20/minute per sender (Redis cache counter).

## 5. Schema warnings

`GET /api/schema/` generates with drf-spectacular warnings: plain `APIView` classes lack request/response serializer annotations and some operation IDs collide. Production `check --deploy` with placeholder values reported 61 issues, mainly these schema warnings plus expected security settings checks. The schema is usable for exploration but should not be treated as a fully specified contract yet.
