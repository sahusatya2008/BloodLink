# Troubleshooting

## Database & PostGIS

**`django.db.utils.OperationalError: connection failed`**
The database is not running or `DATABASE_URL` is wrong. With Docker: `docker compose up -d db` and wait for the healthcheck. Local: `pg_isready`.

**`function postgis_version() does not exist`**
The PostGIS extension is not installed in that database (or the image is still initializing). Run `psql "$DATABASE_URL" -c "CREATE EXTENSION IF NOT EXISTS postgis;"`. Migration `0002` also tries this on PostgreSQL.

**Search returns `"repository": "relational"` despite PostGIS being installed**
A negative detection result was cached (10 s TTL) or `USE_POSTGIS=false`. Check `USE_POSTGIS`, wait a few seconds, retry. The relational fallback is fully functional; PostGIS only affects performance.

**`django.db.utils.ProgrammingError` on migration 0002**
The migration is a no-op outside PostgreSQL. On PostgreSQL it requires superuser or a database owner able to create the extension. Create the extension once as an administrator, then re-run migrate.

**Migrations out of sync**
`python manage.py makemigrations --check --dry-run` should print "No changes detected".

## Redis / Celery / WebSockets

**`redis.exceptions.ConnectionError`**
Start Redis (`docker compose up -d redis` or `redis-server`) or point `REDIS_URL` at the right instance.

**Notifications stay `pending`**
No Celery worker is running (or eager mode is off). Start `celery -A config worker -l info`. The API itself keeps working.

**WebSocket connects then closes**
`daphne`/`uvicorn` (ASGI) is required; plain `runserver` supports it in Django 5 too, but ensure `CHANNEL_LAYERS` points to a reachable Redis. Check the JWT query token.

## API

**CORS errors in the browser**
Add the frontend origin to `CORS_ALLOWED_ORIGINS` (and `CSRF_TRUSTED_ORIGINS` in production). Development allows all origins.

**401 after login**
Tokens expire in 15 minutes; the client refreshes once automatically. Clear `localStorage` keys `bloodlink.*` if a stale token is stuck.

**429 Too Many Requests**
Throttle scopes (`auth`, `search`, `emergency`) are active in production. Retry later.

**403 from an admin endpoint**
Roles are checked server-side. Ensure `seed_roles` has run and the account has the role (`UserRole`).

**OpenAPI warnings: "unable to guess serializer"**
Plain `APIView`s have no serializer class. Warnings are non-fatal; annotate with `@extend_schema` or add `serializer_class` to improve the schema.

## Frontend

**`fetch failed` / network errors in the UI**
Check `NEXT_PUBLIC_API_URL` (must include `/api/v1`, e.g. `http://localhost:8000/api/v1`) and that the backend is running. `NEXT_PUBLIC_*` values are baked in at build time, so rebuild the frontend after changing them.

**Build fails after pulling**
`rm -rf node_modules .next && npm install && npm run build`. Node 20+ is required.

**Donor search returns nothing**
The donor must have consented to discovery, be `available`, and fall inside the radius. Try a larger radius or a city with known donors.

## Tooling

**`No module named ...` in Python**
Activate the venv: `source backend/.venv/bin/activate` or call `backend/.venv/bin/python` directly.

**Docker on Apple Silicon warns about `linux/amd64`**
The PostGIS image is amd64; Docker Desktop emulates it. It works, but expect slower startup.

**Disk space errors during installs**
Homebrew/pip caches can fill a small disk: `brew cleanup --prune=all`, `rm -rf ~/Library/Caches/pip`.
