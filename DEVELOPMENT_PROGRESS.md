# BLOODLINK — Development Progress

Status is recorded against the source in this checkout on 2026-12-18.
"Tested" means covered by the 27 backend pytest tests that passed;
"implemented" means code exists but has no dedicated automated test. Nothing
below should be read as a clinical or regulatory approval.

## Implemented features

| Feature | Where | Status | Evidence / notes |
| --- | --- | --- | --- |
| Custom UUID user model, roles, suspension, baseline role on signup | `apps/accounts` | Implemented + tested | `test_admin_rbac_and_audit`, `test_suspended_user_cannot_login`; `seed_roles` seeds all 8 roles |
| Registration, login, logout, JWT refresh rotation, blacklist | `apps/authentication` | Implemented + tested | `test_registration_login_refresh_and_logout` |
| Email verification codes, password reset/change, phone OTP provider abstraction | `apps/authentication` | Implemented + partially tested | `test_email_verification_flow` asserts wrong code rejected and hash not plaintext; no positive-verify/phone OTP test |
| Refresh sessions / device listing and revocation | `apps/authentication`, `RefreshSession` | Implemented, untested | `/auth/sessions/` wired in the settings page; session counting covered indirectly |
| 30-day account deletion request + cancellation | `AccountDeletionView` | Implemented, untested | No automated deletion job exists |
| Donor profiles, availability updates + availability log | `apps/donors` | Implemented + tested | `test_availability_update_changes_discoverability`, `test_patching_availability_records_history` |
| Donor verification request / admin verification decision + `VerificationRecord` | `apps/donors`, `apps/moderation`, `apps/privacy` | Implemented + tested (admin decision) | `test_admin_rbac_and_audit` writes an `AuditLog` |
| Geographic + blood-group donor search, two repository strategies | `apps/donor_discovery` | Implemented + tested (relational path); PostGIS validated manually | `test_geographic_and_blood_group_filtering`; live search on PostGIS returned `"repository": "postgis"` |
| Consent-gated discovery, 500 m coordinate obfuscation, privacy projection | `apps/donor_discovery`, `apps/geolocation` | Implemented + tested | `test_public_search_result_has_no_private_fields`, `test_consent_revocation_immediately_excludes_donor`, `test_haversine_and_obfuscation` |
| Explainable ranking score and exposed ranking factors | `DonorDiscoveryService._rank` | Implemented, untested | Formula documented in `docs/DONOR_DISCOVERY.md` |
| Educational ABO/Rh compatibility reference + seed commands | `apps/blood_groups`, `apps/compatibility` | Implemented, untested | `seed_blood_groups`, `seed_compatibility` are idempotent; mandatory warning attached |
| Emergency request draft → submit → publish/moderate → fulfil/cancel/reject/expire | `apps/emergency_requests` | Implemented + tested | `test_request_lifecycle_and_matching`, `test_cannot_edit_published_request` |
| Duplicate detection (6-hour window) and status history | `EmergencyRequestService` | Implemented + tested | `test_duplicate_request_is_flagged` |
| Auto-created `DonorMatch` records and donor response endpoint | `apps/emergency_requests` | Implemented + tested | `test_request_lifecycle_and_matching`, `test_donor_response_does_not_expose_private_data`; request owners are excluded from matches |
| Consent-gated contact requests, conversations, blocks, reports | `apps/messaging` | Implemented + tested | `test_contact_request_requires_donor_acceptance`, `test_conversation_authorization` |
| Notifications: dedupe, cooldowns, delivery rows, email/SMS/in-app channels | `apps/notifications` | Implemented, untested | `NotificationService`, `dispatch_notification`; no notification test in the suite |
| WebSocket groups for chat and notifications | `apps/messaging/consumers.py`, `apps/notifications/consumers.py` | Implemented, untested | No WebSocket test; frontend polls REST instead |
| Celery worker, beat schedule for failed-delivery retries | `config/celery.py`, `apps/notifications/tasks.py` | Implemented, untested | Beat entry: `retry_failed_deliveries` every 300 s |
| Privacy preferences, consent ledger, data export, mass revocation | `apps/privacy` | Implemented + partially tested | Consent revocation tested; export and preference endpoints wired in the UI but not tested |
| Admin user list/suspend/restore, reports, audit logs, platform config | `apps/accounts`, `apps/moderation`, `apps/audit_logs` | Implemented + tested (RBAC + one audit write) | `test_admin_rbac_and_audit` |
| Aggregated admin dashboard | `apps/analytics` | Implemented + tested | `test_admin_rbac_and_audit` checks 403/200 |
| Hospitals, blood banks, availability notices, donations, campaigns, community content | respective apps | Implemented, untested | CRUD/viewsets exist; no dedicated tests |
| Uniform response envelope across APIViews and viewsets | `common/responses.py`, `common/viewsets.py` | Implemented + tested | `test_viewset_and_api_responses_share_envelope` |
| OpenAPI/Swagger/ReDoc, health and readiness probes | `config/urls.py` | Implemented, untested | Schema generates with drf-spectacular warnings for plain APIViews |
| Next.js client with 29 routes (public, auth, dashboard, admin) | `frontend/` | Implemented, typechecked + build verified | `npm run typecheck` and `npm run build` pass; no component/E2E tests |
| Docker Compose, backend + frontend Dockerfiles, nginx config, backup/restore scripts | repo root, `backend/Dockerfile`, `frontend/Dockerfile`, `scripts/` | Implemented, untested | nginx is HTTP-only |

## Test status

Backend, exact command:

```bash
cd /Users/rolexsns/Documents/blood-donner/backend
DJANGO_SETTINGS_MODULE=config.settings.testing .venv/bin/python -m pytest
```

Result: **27 passed** using `config.settings.testing` (SQLite in-memory, MD5
password hashing, eager Celery, locmem cache, raised throttle limits).

| Test module | Count | Focus |
| --- | --- | --- |
| `tests/test_auth.py` | 4 | registration/token flow, wrong verification code, duplicate email, suspended login |
| `tests/test_discovery.py` | 9 | geo/blood-group filters, no private fields, consent revocation, haversine/obfuscation, availability, city-only search (with and without shared coordinates), actionable validation message |
| `tests/test_emergency.py` | 4 | lifecycle/matches, duplicate flagging, draft-only edits, consent requirement |
| `tests/test_messaging_privacy.py` | 7 | contact acceptance (via user or donor-profile ID), self-request rejection, read receipts, conversation authorization, donor response privacy, RBAC/audit |
| `tests/test_api_contract.py` | 3 | envelope consistency, single (non-nested) envelope for paginated lists, availability history on PATCH |

`python manage.py makemigrations --check --dry-run` reports **No changes detected**.

Frontend:

```bash
cd frontend && npm run typecheck && npm run build
```

Both pass; the build outputs 29 routes.

Manual PostgreSQL/PostGIS validation (not part of the automated suite): a
`postgis/postgis:16-3.4` container was migrated from scratch, `seed_roles`,
`seed_blood_groups` and `seed_compatibility` ran successfully, migration `0002`
created `location_geom geometry(Point,4326)` with a GiST index, and a live
donor search returned `"repository": "postgis"`.

Not run: coverage report, Playwright, load tests, WebSocket tests,
Celery-worker integration tests.

## Outstanding work

1. **PostGIS integration test.** The suite forces `USE_POSTGIS=False`; add a
   marker-gated test against a real PostGIS database to automate what was
   validated manually.
2. **Operational hardening.** Add TLS termination, forward
   `X-Forwarded-Proto: https`, set a strong secret, and verify production
   `check --deploy`. Current nginx config listens on 80 only.
3. **Institution authorization.** Hospital/blood-bank writes and availability
   notices are not restricted to verified institution staff; add role checks.
4. **Deletion pipeline.** `AccountDeletionRequest` records a 30-day grace
   period but no job performs (or tests) the actual deletion.
5. **Notification coverage.** Add tests for dedupe/cooldown, delivery retries,
   preference gating, and WebSocket authorization.
6. **Throttling consistency.** Only `DonorSearchView` actually enables
   `ScopedRateThrottle`; other views declare `throttle_scope` without enabling
   the class.
7. **Schema documentation.** Annotate plain `APIView`s with drf-spectacular
   serializers and resolve operationId collisions.
8. **File upload validation.** Add explicit type/size validation for profile
   photos, campaign covers and certificates; nginx caps request size at 8 MB.
9. **Frontend testing.** Add component tests and Playwright end-to-end tests;
   wire WebSocket chat instead of REST polling.

## Known limitations

- `SoftDeleteModel` exists in `common/models.py` but no model inherits it;
  "soft delete" is therefore not a project-wide policy.
- Account deletion is a request/grace-period record, not an executed purge.
- OTPs expire after 10 minutes and allow 5 verification attempts; codes are
  returned in API responses only while `DEBUG` is true.
- Email verification does not gate protected endpoints.
- Discovery radius validation only rejects values above 100 km; arbitrary
  values ≤100 km are accepted even if not in `SEARCH_RADII_KM`.
- `use_compatible_groups` expands filters using educational reference rules;
  it makes no medical eligibility assertion.
- Notifications marked `push` have no browser-push transport implemented.
- `dispatch_notification` retries at the whole-task level; a failed email can
  cause already-sent SMS rows to be re-dispatched on retry.
- The frontend stores access and refresh tokens in `localStorage`, which is
  XSS-sensitive; messaging uses REST polling rather than WebSockets.
- The `notice` POST route (`/api/v1/blood-banks/notices/<bank_id>/`) permits
  `AllowAny` while assigning `request.user`; anonymous calls can error.
- Health/readiness endpoints return plain JSON, not the standard envelope.
- The OpenAPI schema has drf-spectacular warnings because plain APIViews have
  no serializer annotations.
- The reference build used Python 3.11 locally because the machine's system
  Python was 3.9; the Docker image targets Python 3.12.

## Architectural decisions

| Decision | Rationale |
| --- | --- |
| Modular monolith with per-app URLs composed in `config/api_v1.py` | Single deployable unit, clear domain ownership, no inter-service calls for core flows |
| UUID primary keys (`common.UUIDModel`) | Avoids enumerable sequential identifiers in public responses |
| Central response/error envelopes (`common/responses.py`, `common/exceptions.py`, `common/viewsets.py`) | Stable client contract; all DRF errors normalized, including 500s |
| Services own business rules; serializers own validation/projection | Keeps workflow transitions (e.g. request lifecycle) out of views |
| Two interchangeable discovery repositories behind one interface | PostGIS performance in production, portable SQLite/Postgres fallback for tests and smaller deployments |
| Generated geometry column + GiST index in migration `0002` | Prevents drift from canonical lat/long and keeps `ST_DWithin` indexed |
| Consent flags duplicated on `DonorProfile` and mirrored in `ConsentRecord` | Search filtering remains a fast local query while the ledger preserves purpose/version history |
| Coordinate obfuscation applied in the service projection | Raw donor coordinates never leave the server in search results |
| JWT access (15 m) + rotating refresh (7 d) with blacklist and session rows | Short-lived credentials, device list/revocation, replay detection via jti |
| Celery with `transaction.on_commit` dispatch | Notifications are not sent for transactions that roll back |
| Testing settings use SQLite and raise throttle limits | Portable, fast suite; spatial/throttle paths are acknowledged as uncovered |
| No secrets defaulted in production settings | `production.py` fails fast when required environment values are missing |
