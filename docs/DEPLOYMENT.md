# Deployment

Deployment guidance is based on the checked-in `docker-compose.yml`, Dockerfiles, nginx config, settings modules, and scripts. The stack is production-shaped but **not production-ready as checked in**: nginx is HTTP-only, and several security/ops controls still need review.

## 1. Components

| Service | Image/build | Command / role | Ports |
| --- | --- | --- | --- |
| `db` | `postgis/postgis:16-3.4` | PostgreSQL + PostGIS; initializes extension via `scripts/init-postgis.sql`; health check `pg_isready`. | `5432:5432` |
| `redis` | `redis:7-alpine` | Cache, Channels layer, Celery broker/result; AOF enabled; health check `redis-cli ping`. | `6379:6379` |
| `backend` | `./backend/Dockerfile` | Migrations, seed commands, `collectstatic`, then `uvicorn config.asgi:application --host 0.0.0.0 --port 8000`. | `8000:8000` |
| `celery_worker` | `./backend/Dockerfile` | `celery -A config worker -l info --concurrency=2`. | internal |
| `celery_beat` | `./backend/Dockerfile` | `celery -A config beat -l info`; beat schedule from `apps/notifications/tasks.py`. | internal |
| `frontend` | `./frontend` | Next.js 15 client, multi-stage Dockerfile using standalone output. `NEXT_PUBLIC_API_URL` is a build arg inlined at build time. | `3000:3000` |
| `nginx` | `nginx:alpine` | Reverse proxy for `/api/`, `/admin/`, `/health/`, `/ready/`, `/static/`, `/media/`; `/` proxies to frontend. | `80:80` |

Volumes: `pgdata`, `redisdata`, `staticfiles`; `backend/media` is bind-mounted into backend/celery.

`config.asgi.py` is required (not WSGI) for WebSockets. `gunicorn` is installed but the compose command uses uvicorn.

## 2. Environment files

Two distinct `.env` locations matter:

- **Repo-root `.env`**: used by `docker-compose.yml` via `env_file: .env` for `backend`, Celery, and frontend services.
- **`backend/.env`**: read by `config/settings/base.py` via `BASE_DIR / ".env"` when running Python/Django directly from `backend/`.

When running locally outside compose, copy the template into both places if needed, or export variables in your shell. Never commit either file.

Start from `.env.example`:

```bash
cd /Users/rolexsns/Documents/blood-donner
cp .env.example .env
# For direct local Django commands:
cp .env.example backend/.env
```

### Variable inventory

| Variable | Used by | Notes |
| --- | --- | --- |
| `DJANGO_SETTINGS_MODULE` | compose / `manage.py` / ASGI / Celery | Compose default `config.settings.development`; set to `config.settings.production` for real deployments. |
| `DJANGO_SECRET_KEY` | settings | Placeholder in example. Production fails fast if unset/empty. |
| `DEBUG` | base/development | `false` in production by code. |
| `ALLOWED_HOSTS` | settings | Comma-separated; required in production. |
| `SECURE_COOKIES` | settings | Cookie/CSRF secure flags; base default false, production forces true. |
| `DATABASE_URL` | settings | `postgresql://user:pass@host:5432/db`. |
| `USE_POSTGIS` | settings/discovery | Default true; runtime detection still required. Testing forces false. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | compose db / backup scripts | Default `bloodlink`/`bloodlink`; change before any real use. |
| `REDIS_URL` | settings | Cache + Channels layer; default `redis://localhost:6379/0`. |
| `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | settings/Celery | Example uses DB 1 and 2. |
| `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` | settings | Comma-separated; required in production. |
| `EMAIL_BACKEND` | `.env.example` only | **Not consumed by Django settings.** Development hardcodes console; production uses Django SMTP default unless code is changed. |
| `DEFAULT_FROM_EMAIL` | settings | Default `noreply@bloodlink.local`. |
| `SMS_WEBHOOK_URL`, `SMS_API_KEY` | SMS provider | Read from `os.environ` by `apps/authentication/providers.py`. |
| `GEOCODER_URL`, `GEOCODER_USER_AGENT` | geolocation provider | Optional; empty URL uses offline provider. |
| `MAP_PROVIDER` | integrations status | Reported only; no map rendering implemented. |
| `NEXT_PUBLIC_API_URL` | frontend | Include `/api/v1`, e.g. `http://localhost:8000/api/v1`. Inlined at build time. |
| `SENTRY_DSN` | production settings | Optional; initializes Sentry with 10% traces if package available. |

## 3. Local backend stack (verified service set)

```bash
cd /Users/rolexsns/Documents/blood-donner
cp .env.example .env
# Edit .env: change DJANGO_SECRET_KEY, DB credentials, origins.
docker compose up --build db redis backend celery_worker celery_beat
```

Then verify:

```bash
curl http://localhost:8000/health/
curl http://localhost:8000/ready/
curl http://localhost:8000/api/schema/ -o /tmp/bloodlink-schema.yaml
```

`backend` runs on startup:

```bash
python manage.py migrate --noinput
python manage.py seed_roles
python manage.py seed_blood_groups
python manage.py seed_compatibility
python manage.py collectstatic --noinput
uvicorn config.asgi:application --host 0.0.0.0 --port 8000
```

`docker compose up --build` now builds the frontend too, but the nginx config only listens on HTTP. Add TLS termination before exposing the stack publicly.

## 4. Direct Python deployment

Use Python 3.12 (requirements target 3.12+, minimum tested 3.11).

```bash
cd /Users/rolexsns/Documents/blood-donner/backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env
# Edit backend/.env with real DATABASE_URL, Redis URLs, origins, secret.

export DJANGO_SETTINGS_MODULE=config.settings.production
python manage.py migrate --noinput
python manage.py seed_roles
python manage.py seed_blood_groups
python manage.py seed_compatibility
python manage.py collectstatic --noinput
python manage.py check --deploy
uvicorn config.asgi:application --host 0.0.0.0 --port 8000

celery -A config worker -l info --concurrency=2
celery -A config beat -l info
```

If `DJANGO_SETTINGS_MODULE` is not exported in a direct command, `manage.py` defaults to `config.settings.development`; `config/celery.py` and `config/asgi.py` also default to development. Set the production module explicitly in every process manager unit.

## 5. Production settings and checks

`config/settings/production.py` imports base, sets `DEBUG=False`, forces secure cookies, and fails fast when required env vars are missing:

```text
DJANGO_SECRET_KEY
ALLOWED_HOSTS
CORS_ALLOWED_ORIGINS
CSRF_TRUSTED_ORIGINS
```

It also sets:

```text
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = same-origin
X_FRAME_OPTIONS = DENY
```

With placeholder values, `check --deploy` produced 61 issues at the time of writing, mainly drf-spectacular warnings and expected security-setting checks. Re-run with real values and review every warning before launch.

**TLS gap:** `nginx/nginx.conf` listens only on port 80 and does not set `X-Forwarded-Proto: https`. Add a TLS terminator and forward the header from a trusted proxy before enabling `SECURE_SSL_REDIRECT` in production.

## 6. Frontend

The Next.js 15 app builds successfully:

```bash
cd /Users/rolexsns/Documents/blood-donner/frontend
cp .env.example .env.local
npm install
npm run typecheck
npm run build
```

- Set `NEXT_PUBLIC_API_URL` to the API base including `/api/v1` (e.g. `https://api.example.org/api/v1`). It is inlined at build time, so rebuild after changing it.
- `frontend/Dockerfile` is a three-stage build (`deps`, `builder`, `runner`) on `node:22-alpine`; pass the API URL as `--build-arg NEXT_PUBLIC_API_URL=...`.
- The compose `frontend` service uses `env_file: .env`; the Docker build arg must be supplied separately if you need a non-default API URL.
- Browser globals (localStorage, geolocation) mean all data pages are client-rendered; the build output is static shells.

## 7. Admin bootstrap

Seed roles first (idempotent), then create the first superuser:

```bash
python manage.py seed_roles
python manage.py createsuperuser
```

Verify roles via `GET /api/v1/users/me/roles/`. Grant additional roles through `UserRole` rows if needed (with audit/approval). See `docs/ADMIN_GUIDE.md`.

## 8. Database maintenance and backups

Initialize/verify PostGIS (compose does this automatically on first init):

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
```

Migration `apps/donors/migrations/0002_postgis_spatial_index.py` adds generated `location_geom` and a GiST index on PostgreSQL; it is a no-op elsewhere.

Backups:

```bash
POSTGRES_DB=bloodlink POSTGRES_USER=bloodlink PGHOST=localhost \
  ./scripts/backup.sh
# Writes ./backups/bloodlink_<timestamp>.sql.gz
```

Restore (destructive; asks for `YES`):

```bash
POSTGRES_DB=bloodlink POSTGRES_USER=bloodlink PGHOST=localhost \
  ./scripts/restore.sh ./backups/bloodlink_<timestamp>.sql.gz
python manage.py migrate --noinput
```

Schedule backups off-host, test restores, and apply the same retention policy as the application (see `docs/PRIVACY_POLICY_REQUIREMENTS.md`).

## 9. Operational endpoints

| URL | Purpose | Notes |
| --- | --- | --- |
| `/health/` | Liveness | Plain JSON; dependency-free. |
| `/ready/` | Readiness | Executes `SELECT 1`; returns 503 on DB failure. |
| `/api/schema/` | OpenAPI YAML | drf-spectacular warnings exist. |
| `/api/docs/` | Swagger UI | Protect if not intended public. |
| `/api/redoc/` | ReDoc | Protect if not intended public. |
| `/admin/` | Django admin | Role-derived `is_staff`; protect at proxy/network level. |
| `/metrics` style Prometheus protocol | ASGI `prometheus` protocol | Protect at proxy level. |
| `ws/notifications/`, `ws/conversations/<id>/` | WebSockets | Require ASGI/uvicorn and Redis channel layer. |

## 10. Operational gaps to close

1. Add TLS termination, correct forwarded headers, and restrict DB/Redis ports.
2. Wire `ScopedRateThrottle` for declared scopes.
3. Add staff-authorization checks for institution writes/notices.
4. Implement the 30-day deletion pipeline, OTP/session retention cleanup, and backup retention.
5. Add application-level upload validation; nginx currently caps bodies at 8 MB.
6. Annotate `APIView`s for drf-spectacular and resolve operationId collisions.
7. Run WebSocket, Celery-worker, load tests, and add PostGIS integration tests to the suite before launch.
