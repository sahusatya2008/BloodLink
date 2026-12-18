# Testing

## Backend (pytest)

From `backend/`:

```bash
DJANGO_SETTINGS_MODULE=config.settings.testing .venv/bin/python -m pytest
```

`pytest.ini` points at `config.settings.testing`, so the environment variable is optional but explicit is safer.

Current result: **27 passed** (SQLite in-memory, portable discovery repository).

### Test settings behaviour

- SQLite `:memory:` database; no PostgreSQL/Redis required.
- MD5 password hashing (`conftest.py` also enforces a fast hasher).
- Celery runs eagerly (`CELERY_TASK_ALWAYS_EAGER`), Channels uses `InMemoryChannelLayer`, cache is process-local.
- `USE_POSTGIS = False`, so the relational discovery repository is exercised.
- Throttle rates are raised so tests do not hit rate limits.
- `django-ratelimit` cache warnings are silenced via `SILENCED_SYSTEM_CHECKS`.

### Suite inventory

| Module | Tests | Covers |
| --- | --- | --- |
| `tests/test_auth.py` | 4 | Register/login/refresh/logout, email code flow, duplicate email, suspended login |
| `tests/test_discovery.py` | 9 | Geo + blood-group filters, privacy-safe result fields, consent revocation, haversine/obfuscation, availability update, city-only search (incl. donors without coordinates), actionable validation message |
| `tests/test_emergency.py` | 4 | Request lifecycle + matches, duplicate flagging, draft-only edits, consent required |
| `tests/test_messaging_privacy.py` | 7 | Contact request acceptance (user or donor-profile ID), self-request rejection, read receipts, conversation authorization, donor response privacy, admin RBAC + audit |
| `tests/test_api_contract.py` | 3 | Uniform response envelope, single envelope for paginated lists, availability history via PATCH |

### Acceptance scenarios

| ID | Scenario | Where covered |
| --- | --- | --- |
| A | Register, sign in, manage donor profile | `test_auth.py`, `test_discovery.py` |
| B | Search donors by area/group, privacy-safe output | `test_discovery.py`, `test_public_search_result_has_no_private_fields` |
| C | Create and submit an emergency request | `test_emergency.py` |
| D | Duplicate request is flagged, not silently published | `test_duplicate_request_is_flagged` |
| E | Donor matching and donor response | `test_emergency.py`, `test_donor_response_does_not_expose_private_data` |
| F | Contact request must be accepted before messaging | `test_contact_request_requires_donor_acceptance` |
| G | Consent withdrawal and authorization boundaries | `test_consent_revocation_immediately_excludes_donor`, `test_conversation_authorization` |

### Not automated

- PostGIS repository integration tests. The PostGIS path was validated manually: migrations, seeding and a live search against `postgis/postgis:16-3.4` returned `"repository": "postgis"`. Add a marker-gated test with `BLOODLINK_TEST_POSTGIS=1` to automate it.
- WebSocket/Channels tests.
- Celery worker integration tests.
- Notification dedupe/cooldown/retry tests.
- Coverage report (`pytest --cov`) has not been run.

## Frontend

```bash
cd frontend
npm run typecheck     # tsc --noEmit
npm run build         # next build, 29 routes
```

Both pass in this checkout. No component tests or Playwright end-to-end tests are implemented yet.

## Load testing

Not run. No k6/locust scenarios are included, so no throughput numbers are claimed.
