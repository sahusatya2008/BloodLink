# System Architecture

This document describes BLOODLINK as implemented in this checkout. The backend is the source of truth for business rules; the Next.js frontend in `frontend/` is a typed client that treats the API as authoritative.

## 1. High-level design

BLOODLINK is a **Django 5.1 modular monolith**. The deployable unit is one Django project (`backend/config`) that hosts 22 domain apps under `backend/apps/`. There are no internal network service boundaries: apps call Python services/repositories directly, and domain state is stored in one PostgreSQL database.

The architecture is organized around a safety/privacy rule: the system coordinates *interest and consented contact*, not medical eligibility or live blood inventory.

```text
Browser / Mobile client (Next.js 15 app)
        |
        | HTTPS (intended in production) / HTTP in local compose
        v
  nginx (optional compose service, port 80)
        |  /api/ /admin/ /health/ /ready/ -> backend
        |  / -> frontend (Next.js standalone container)
        v
  Django ASGI app (uvicorn, config.asgi:application)
    |- HTTP/DRF API (/api/v1/...)
    |- OpenAPI (/api/schema/, /api/docs/, /api/redoc/)
    |- WebSockets (/ws/notifications/, /ws/conversations/<id>/)
        |
        +--> PostgreSQL + PostGIS (primary data + spatial search)
        +--> Redis (cache, Channels layer, Celery broker/result)
        +--> Celery worker (notification delivery)
        +--> Celery beat (failed-delivery retry schedule)
        +--> Email/SMS providers (console/webhook abstractions)
```

## 2. Code layout

| Path | Responsibility |
| --- | --- |
| `backend/config/` | Settings (`base/development/testing/production`), root URLs, ASGI/WSGI/Celery, API v1 composition. |
| `backend/config/api_v1.py` | Single place that mounts every domain app under `/api/v1/`. |
| `backend/common/` | Shared response envelope, exception handler, pagination, permissions, validators, base models, envelope viewsets. |
| `backend/apps/<domain>/` | Domain apps: models, serializers, views, urls; some add services, repositories, tasks, consumers, routing, signals, providers. |
| `backend/tests/` | Pytest suite (5 modules, 27 tests). |
| `frontend/` | Next.js 15 App Router client (TypeScript, Tailwind, React Query, Zustand): public, auth, dashboard and admin routes; typed API client in `lib/api.ts`; Dockerfile using standalone output. |
| `docker-compose.yml`, `backend/Dockerfile`, `nginx/nginx.conf`, `scripts/` | Local/container runtime and DB backup/restore helpers. |

## 3. Domain boundaries

| App | Purpose | Notable boundary |
| --- | --- | --- |
| `accounts` | Custom UUID user, roles, admin user management, `/users/me/`. | Baseline `registered_user` role is assigned by `post_save` signal. |
| `authentication` | Registration/login/refresh/logout, email/phone verification codes, password reset/change, sessions, account deletion request. | OTPs are hashed (`make_password`); plaintext code is never stored. |
| `profiles` | Supplementary profile and saved approximate locations. | User-owned CRUD. |
| `donors` | Donor profile, availability state/log, verification submission. | Availability changes are logged in `AvailabilityLog`. |
| `donor_discovery` | Public donor search and metadata. | Uses repository + service; applies consent filters, ranking, and coordinate obfuscation. |
| `recipients` | Recipient search preferences. | Small preference store only. |
| `blood_groups` | ABO/Rh reference data and seed command. | Read-only public API. |
| `compatibility` | Component compatibility reference and educational warning. | Informational only; no medical eligibility decision. |
| `emergency_requests` | Request lifecycle, duplicate detection, donor matches, donor response. | Service owns state transitions and match creation. |
| `geolocation` | Haversine/obfuscation primitives, geocoding provider abstraction, geocode endpoint. | Offline provider is default when `GEOCODER_URL` is unset. |
| `notifications` | Notification rows, per-channel delivery rows, dedupe/cooldown, WebSocket push, Celery dispatch. | Delivery is best-effort and preference-aware. |
| `messaging` | Contact requests, conversations, messages, blocks, reports, chat WebSocket. | Contact requires donor acceptance; conversation access is participant-checked. |
| `donations` | Self-reported/institution-confirmed donation history. | Strict `verification_status` split. |
| `hospitals` / `blood_banks` | Institution records, staff (hospital), availability notices (blood bank). | Public reads show verified institutions; notices are not live inventory. |
| `campaigns` / `community` | Awareness content with moderation/publish flags. | Public sees published content only. |
| `moderation` | Reports, donor/institution verification decisions, request review, platform config, audit-log read API. | Admin/super-admin/moderator role checks. |
| `analytics` | Admin dashboard aggregates. | Read-only DB aggregates. |
| `audit_logs` | Append-only audit model, request-id middleware context, audit writer service. | Sensitive admin actions call `AuditService.record`. |
| `privacy` | Privacy preferences, consent ledger, export, mass revocation. | Consent changes are applied to donor profile flags immediately. |
| `integrations` | Non-secret integration status endpoint. | Reports configured providers, not credentials. |

## 4. Layering and request flow

The codebase follows a lightweight layered convention:

1. **URL routing**: app `urls.py` -> `config/api_v1.py` -> `config/urls.py`.
2. **View/API layer**: DRF `APIView`, `ViewSet`, or `Envelope*ViewSet` handles auth/permissions/throttling/input parsing and returns `common.responses.success(...)`.
3. **Serializer layer**: validates request payloads and shapes model data.
4. **Service layer** (where present): business rules and workflows (`EmergencyRequestService`, `DonorDiscoveryService`, `ContactService`, `MessagingService`, `NotificationService`, `ConsentService`, `AuditService`).
5. **Repository layer** (donor discovery only): `PostGISDonorDiscoveryRepository` / `RelationalDonorDiscoveryRepository` selected by `get_repository()`.
6. **Model layer**: Django ORM models, constraints, indexes.

Representative request path (donor search):

```text
GET /api/v1/donors/search/
  -> donor_discovery.views.DonorSearchView
  -> DonorDiscoveryService.search()
  -> CompatibilityService (optional compatible-group expansion)
  -> get_repository() chooses PostGIS or relational strategy
  -> SQL/ORM candidate query with consent/active/suspended filters
  -> rank + obfuscate + project safe fields
  -> {"success": true, "data": {...}}
```

Representative request path (emergency request submit):

```text
POST /api/v1/emergency-requests/{id}/submit/
  -> EmergencyRequestViewSet.submit (owner queryset)
  -> EmergencyRequestService.submit()
     -> duplicate detection (6-hour window)
     -> status/history update
     -> create DonorMatch rows (if published + coordinates)
     -> transaction.on_commit/async task dispatch for notifications
  -> success envelope
```

## 5. Cross-cutting concerns

### Authentication and authorization
- JWT auth via SimpleJWT (`rest_framework_simplejwt.authentication.JWTAuthentication`) plus Django session auth is enabled globally in DRF.
- Default DRF permission is `IsAuthenticated`; public endpoints explicitly set `AllowAny`.
- Role checks use `common.permissions.HasRole` with `required_roles` on the view.
- Object ownership is enforced in querysets/object lookups (e.g. emergency requests filtered by `owner`, messaging conversation participant checks).

### Standard response envelope
- Success: `{"success": true, "data": ..., "message": ...}` (`common/responses.py`).
- Errors: `{"success": false, "error": {"code": ..., "message": ..., "details": ...}}` (`common/exceptions.py`).
- Paginated lists: `{"success": true, "data": [...], "pagination": {"count", "next", "previous", "page_size"}}`.
- Health/readiness are plain JSON and are the deliberate exception.

### Throttling
DRF throttle rates are configured globally: `anon 60/hour`, `user 600/hour`, `search 60/minute`, `auth 10/minute`, `emergency 10/hour`. Testing settings raise these to 10000. Important implementation detail: only `DonorSearchView` sets `throttle_classes = [ScopedRateThrottle]`; other views declare `throttle_scope` but DRF will not apply scoped throttling unless `ScopedRateThrottle` is included.

### Audit and observability
- `RequestContextMiddleware` assigns a request correlation id.
- `AuditService.record()` writes append-only `AuditLog` rows for selected admin/moderation actions.
- Django logs to console; production switches formatter to JSON and can initialize Sentry when `SENTRY_DSN` is installed/configured.
- Prometheus middleware is installed and ASGI exposes a `prometheus` protocol route.

## 6. Async and realtime

- **Celery**: configured in `config/celery.py`, autodiscovers tasks. Broker/result default to Redis.
- **Notification dispatch**: `NotificationService.notify()` creates a notification + delivery rows, pushes realtime best-effort, then schedules `dispatch_notification` on transaction commit.
- **Retry**: `retry_failed_deliveries` enqueues redelivery for failed rows with attempts < 3; beat runs it every 300 seconds (`retry-failed-notifications`).
- **Channels/WebSockets**:
  - `ws/notifications/` -> `NotificationConsumer` (authenticated user group `notifications_{user_id}`).
  - `ws/conversations/<conversation_id>/` -> `ChatConsumer` (participant + active-conversation check before accept; messages persisted via `MessagingService`).

WebSocket authentication uses `AuthMiddlewareStack`. The frontend currently polls the REST API for messages and notifications and does not include a WebSocket client.

## 7. Data and spatial design

- Primary DB: PostgreSQL (`DATABASE_URL`), PostGIS image in compose.
- PostGIS use is controlled by `USE_POSTGIS` and runtime detection (`pg_extension` lookup cached for 300s).
- Discovery repository:
  - **PostGIS**: `ST_DWithin`/`ST_Distance` over generated geography point.
  - **Relational fallback**: bounding-box prefilter + Python haversine distance.
- Coordinates leaving discovery responses are obfuscated by grid snapping (`LOCATION_OBFUSCATION_METRES`, default 500m).

## 8. Frontend

The `frontend/` directory contains a Next.js 15 App Router application:
- typed API client (`lib/api.ts`) expecting the backend envelope and `/api/v1` base URL, with single-flight refresh on 401;
- localStorage token storage (`lib/auth-store.ts` via Zustand) and a protected-route wrapper;
- React Query providers (`providers/AppProviders.tsx`) and read hooks (`lib/hooks.ts`);
- 29 routes: public information pages, donor search, emergency request creation, sign-in/registration, a full dashboard (donor profile, requests, contact requests, messages, donations, notifications, privacy, settings) and an admin console;
- `frontend/Dockerfile` using the standalone Next.js output.

Verified: `npm run typecheck` and `npm run build` both pass. Not present: component tests, Playwright end-to-end tests, and a WebSocket client (REST polling is used instead).

## 9. Known architectural gaps

- `CommunityViewSet` uses the envelope mixin and limits methods to GET/POST/PATCH/DELETE, but created content is forced to `is_published=False` with no dedicated publish endpoint for community content.
- Viewset list/retrieve/create responses are envelope-wrapped by `common/viewsets.py`. Plain `APIView`s still lack drf-spectacular serializer annotations, so the generated schema is incomplete for them.
- `BloodAvailabilityNotice` POST route allows `AllowAny` and then saves `posted_by=request.user`, which is unsafe for anonymous calls.
- Account deletion is recorded (`AccountDeletionRequest`) but no Celery task/process performs deletion.
- Role seeding now exists (`seed_roles`), but institution writes/notices still lack verified-staff authorization.
