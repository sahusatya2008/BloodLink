# Development Setup

Local development for BLOODLINK: Django backend, Next.js frontend, PostgreSQL + PostGIS and Redis.

## Fastest path: `./run.sh`

From the repository root:

```bash
./run.sh            # installs dependencies and starts everything
./run.sh status     # process/container overview
./run.sh logs       # follow logs
./run.sh stop       # stop apps and containers
```

Defaults (dedicated, collision-free): web `3010`, API `8010`, PostgreSQL `55432`, Redis `56379`. If a port is busy, the script automatically picks the next free one and prints the final addresses. Runtime state lives in `.run/` (gitignored). The manual steps below remain available if you prefer to control each service.

## Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Python | 3.11+ (3.12 recommended) | The reference build was verified on Python 3.11. |
| Node.js | 20+ | Verified with Node 22 in Docker and a newer local Node. |
| PostgreSQL | 16 | With the PostGIS extension (production path). |
| Redis | 7 | Cache, Celery broker, Channels layer. |
| Docker | Optional | Easiest route for the database and Redis. |

## 1. Environment file

Django reads `backend/.env` (not the repository root). Copy the template:

```bash
cd /Users/rolexsns/Documents/blood-donner
cp .env.example backend/.env
```

Set at least `DJANGO_SECRET_KEY`. For local development the defaults in `config/settings/development.py` (DEBUG on, permissive hosts) are used automatically.

```bash
# Start only the database and cache with Docker:
docker compose up -d db redis
# DATABASE_URL=postgresql://bloodlink:bloodlink@localhost:5432/bloodlink
# REDIS_URL=redis://localhost:6379/0
```

Alternatively use a local PostgreSQL/PostGIS install:

```bash
createdb bloodlink
psql bloodlink -c "CREATE EXTENSION IF NOT EXISTS postgis;"
```

## 2. Backend

```bash
cd backend
/opt/homebrew/bin/python3.11 -m venv .venv      # or python3.12
.venv/bin/pip install -r requirements.txt

export DJANGO_SETTINGS_MODULE=config.settings.development
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_roles
.venv/bin/python manage.py seed_blood_groups
.venv/bin/python manage.py seed_compatibility
.venv/bin/python manage.py createsuperuser      # after seed_roles
.venv/bin/python manage.py runserver 0.0.0.0:8000
```

For WebSocket support during development use the ASGI server instead:

```bash
.venv/bin/python -m uvicorn config.asgi:application --host 0.0.0.0 --port 8000 --reload
```

## 3. Celery (notifications)

```bash
cd backend
.venv/bin/celery -A config worker -l info
.venv/bin/celery -A config beat -l info     # in a second terminal
```

Without a worker, notification deliveries stay `pending`; the API still works.

## 4. Frontend

```bash
cd frontend
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
npm install
npm run dev                    # http://localhost:3000
```

Useful checks:

```bash
npm run typecheck
npm run build
```

## 5. Tests

```bash
cd backend
.venv/bin/python -m pytest
```

The suite uses SQLite in-memory and does not require PostgreSQL or Redis. See [TESTING.md](TESTING.md).

## Everyday commands

| Task | Command |
| --- | --- |
| New migration | `manage.py makemigrations` |
| Verify migrations | `manage.py makemigrations --check --dry-run` |
| Django checks | `manage.py check` |
| OpenAPI schema | `manage.py spectacular --file schema.yaml` |
| Shell | `manage.py shell` |

## Troubleshooting

See [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for PostGIS, Redis, migration and CORS issues.
