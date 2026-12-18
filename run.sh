#!/usr/bin/env bash
# =============================================================================
# BLOODLINK - one-command local runner
#
#   ./run.sh            install dependencies, start everything, stay in foreground
#   ./run.sh stop       stop the app processes and the database/cache containers
#   ./run.sh status     show what is running and on which ports
#   ./run.sh logs       follow all application logs
#
# Everything listens on DEDICATED ports so other projects are never disturbed:
#
#   frontend       http://localhost:3010
#   backend API    http://localhost:8010/api/v1
#   API docs       http://localhost:8010/api/docs/
#   PostgreSQL     127.0.0.1:55432
#   Redis          127.0.0.1:56379
#
# Override any of them, e.g.:  BACKEND_PORT=9010 FRONTEND_PORT=4010 ./run.sh
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
RUN_DIR="$ROOT/.run"
LOG_DIR="$RUN_DIR/logs"
PID_DIR="$RUN_DIR/pids"
mkdir -p "$LOG_DIR" "$PID_DIR"

BACKEND_PORT="${BACKEND_PORT:-8010}"
FRONTEND_PORT="${FRONTEND_PORT:-3010}"
POSTGRES_PORT="${POSTGRES_PORT:-55432}"
REDIS_PORT="${REDIS_PORT:-56379}"
DB_NAME="${POSTGRES_DB:-bloodlink}"
DB_USER="${POSTGRES_USER:-bloodlink}"
DB_PASSWORD="${POSTGRES_PASSWORD:-bloodlink}"
PG_CONTAINER="${PG_CONTAINER:-bloodlink-postgres}"
REDIS_CONTAINER="${REDIS_CONTAINER:-bloodlink-redis}"
PG_VOLUME="${PG_VOLUME:-bloodlink_pgdata}"

DATABASE_URL="${DATABASE_URL:-postgresql://$DB_USER:$DB_PASSWORD@127.0.0.1:$POSTGRES_PORT/$DB_NAME}"
REDIS_URL="${REDIS_URL:-redis://127.0.0.1:$REDIS_PORT/0}"
CELERY_BROKER_URL="${CELERY_BROKER_URL:-redis://127.0.0.1:$REDIS_PORT/1}"
CELERY_RESULT_BACKEND="${CELERY_RESULT_BACKEND:-redis://127.0.0.1:$REDIS_PORT/2}"
API_URL="http://localhost:$BACKEND_PORT/api/v1"

# Application processes managed by this script.
APP_PROCS=(backend celery_worker celery_beat frontend)

info() { printf '\033[1;34m[bloodlink]\033[0m %s\n' "$*"; }
ok()   { printf '\033[1;32m[bloodlink]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[bloodlink]\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31m[bloodlink]\033[0m %s\n' "$*" >&2; exit 1; }

have() { command -v "$1" >/dev/null 2>&1; }

port_in_use() {
  local port="$1"
  if have lsof; then
    lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
  elif have ss; then
    ss -ltn 2>/dev/null | grep -q ":$port "
  else
    return 1
  fi
}

# Keep the requested port when free; otherwise walk upwards so we never
# disturb (or get blocked by) another project already listening there.
find_free_port() {
  local port="$1" label="$2" i
  for i in $(seq 0 50); do
    if ! port_in_use "$((port + i))"; then
      [ "$i" -gt 0 ] && warn "Port $port is busy; using $((port + i)) for $label instead."
      printf '%s' "$((port + i))"
      return 0
    fi
  done
  die "No free port found near $port for $label."
}

pid_alive() { local pid; pid="$(cat "$PID_DIR/$1.pid" 2>/dev/null || true)"; [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; }

docker_available() { have docker && docker info >/dev/null 2>&1; }

# ---------------------------------------------------------------------------
# Dependencies
# ---------------------------------------------------------------------------
pick_python() {
  local candidate
  for candidate in python3.12 python3.11 python3; do
    if have "$candidate" && "$candidate" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else 1)' 2>/dev/null; then
      printf '%s' "$candidate"
      return 0
    fi
  done
  return 1
}

hash_of() { if have shasum; then shasum -a 256 "$1" | cut -d' ' -f1; else sha256sum "$1" | cut -d' ' -f1; fi; }

ensure_backend_deps() {
  local python
  python="$(pick_python)" || die "Python 3.11+ is required (python3.12 / python3.11 / python3)."
  if [ ! -x "$BACKEND/.venv/bin/python" ]; then
    info "Creating backend virtualenv with $python"
    "$python" -m venv "$BACKEND/.venv"
  fi
  local marker="$RUN_DIR/requirements.sha" current
  current="$(hash_of "$BACKEND/requirements.txt")"
  if [ ! -f "$marker" ] || [ "$(cat "$marker")" != "$current" ]; then
    info "Installing backend dependencies (this can take a few minutes the first time)"
    "$BACKEND/.venv/bin/pip" install --quiet --upgrade pip
    "$BACKEND/.venv/bin/pip" install --quiet -r "$BACKEND/requirements.txt"
    printf '%s' "$current" > "$marker"
  else
    info "Backend dependencies up to date"
  fi
}

ensure_frontend_deps() {
  have npm || die "npm (Node.js 20+) is required for the frontend."
  local marker="$RUN_DIR/npm.sha" current
  current="$(hash_of "$FRONTEND/package-lock.json")"
  if [ ! -d "$FRONTEND/node_modules" ] || [ ! -f "$marker" ] || [ "$(cat "$marker")" != "$current" ]; then
    info "Installing frontend dependencies"
    (cd "$FRONTEND" && npm install --no-audit --no-fund)
    printf '%s' "$current" > "$marker"
  else
    info "Frontend dependencies up to date"
  fi
}

ensure_env_files() {
  if [ ! -f "$BACKEND/.env" ]; then
    info "Writing backend/.env for the dedicated local ports"
    local secret
    secret="$("$BACKEND/.venv/bin/python" -c 'import secrets; print(secrets.token_urlsafe(50))')"
    cat > "$BACKEND/.env" <<EOF
# Generated by run.sh - local development only. Never commit this file.
DJANGO_SETTINGS_MODULE=config.settings.development
DJANGO_SECRET_KEY=$secret
DEBUG=true
ALLOWED_HOSTS=localhost,127.0.0.1
DATABASE_URL=$DATABASE_URL
USE_POSTGIS=true
REDIS_URL=$REDIS_URL
CELERY_BROKER_URL=$CELERY_BROKER_URL
CELERY_RESULT_BACKEND=$CELERY_RESULT_BACKEND
EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
DEFAULT_FROM_EMAIL=noreply@bloodlink.local
EOF
  fi

  local expected="NEXT_PUBLIC_API_URL=$API_URL"
  if [ ! -f "$FRONTEND/.env.local" ] || ! grep -qx "$expected" "$FRONTEND/.env.local"; then
    # Keep the frontend pointed at this run's backend port (the file is local
    # and gitignored; other keys are preserved).
    local tmp
    tmp="$(mktemp)"
    { grep -v '^NEXT_PUBLIC_API_URL=' "$FRONTEND/.env.local" 2>/dev/null || true; echo "$expected"; } > "$tmp"
    mv "$tmp" "$FRONTEND/.env.local"
    info "Set $expected in frontend/.env.local"
  fi
}

# ---------------------------------------------------------------------------
# Database / cache
# ---------------------------------------------------------------------------
wait_for_postgres() {
  local i
  for i in $(seq 1 90); do
    if "$BACKEND/.venv/bin/python" - "$DATABASE_URL" <<'PY' 2>/dev/null
import sys
import psycopg
with psycopg.connect(sys.argv[1], connect_timeout=2) as conn:
    conn.execute("SELECT 1")
PY
    then return 0; fi
    sleep 1
  done
  die "Timed out waiting for PostgreSQL at $DATABASE_URL."
}

wait_for_redis() {
  local i
  for i in $(seq 1 60); do
    if "$BACKEND/.venv/bin/python" - "$REDIS_URL" <<'PY' 2>/dev/null
import sys
import redis
redis.from_url(sys.argv[1], socket_connect_timeout=1, socket_timeout=1).ping()
PY
    then return 0; fi
    sleep 1
  done
  die "Timed out waiting for Redis at $REDIS_URL."
}

start_services() {
  if [ "${USE_DOCKER:-auto}" != "0" ] && docker_available; then
    if ! docker inspect "$PG_CONTAINER" >/dev/null 2>&1; then
      info "Creating PostgreSQL/PostGIS container on port $POSTGRES_PORT"
      docker run -d --name "$PG_CONTAINER" \
        -e POSTGRES_DB="$DB_NAME" -e POSTGRES_USER="$DB_USER" -e POSTGRES_PASSWORD="$DB_PASSWORD" \
        -p "$POSTGRES_PORT:5432" -v "$PG_VOLUME:/var/lib/postgresql/data" \
        postgis/postgis:16-3.4 >/dev/null
    else
      docker start "$PG_CONTAINER" >/dev/null 2>&1 || true
    fi
    if ! docker inspect "$REDIS_CONTAINER" >/dev/null 2>&1; then
      info "Creating Redis container on port $REDIS_PORT"
      docker run -d --name "$REDIS_CONTAINER" -p "$REDIS_PORT:6379" redis:7-alpine >/dev/null
    else
      docker start "$REDIS_CONTAINER" >/dev/null 2>&1 || true
    fi
    wait_for_postgres
    wait_for_redis
  else
    warn "Docker unavailable: expecting PostgreSQL at 127.0.0.1:$POSTGRES_PORT and Redis at 127.0.0.1:$REDIS_PORT."
    wait_for_postgres
    wait_for_redis
  fi
  ok "PostgreSQL and Redis are reachable"
}

# ---------------------------------------------------------------------------
# Migrations and seed data
# ---------------------------------------------------------------------------
prepare_database() {
  export DJANGO_SETTINGS_MODULE=config.settings.development
  export DATABASE_URL REDIS_URL CELERY_BROKER_URL CELERY_RESULT_BACKEND
  export USE_POSTGIS=true DEBUG=true
  export ALLOWED_HOSTS=localhost,127.0.0.1

  local attempt
  : > "$LOG_DIR/migrate.log"
  for attempt in 1 2 3; do
    if (cd "$BACKEND" && .venv/bin/python manage.py migrate --noinput >>"$LOG_DIR/migrate.log" 2>&1); then
      break
    fi
    if [ "$attempt" = 3 ]; then
      tail -n 20 "$LOG_DIR/migrate.log" >&2 || true
      die "Database migrations failed (full log: .run/logs/migrate.log)."
    fi
    sleep 3
  done
  (cd "$BACKEND" && .venv/bin/python manage.py seed_roles >/dev/null)
  (cd "$BACKEND" && .venv/bin/python manage.py seed_blood_groups >/dev/null)
  (cd "$BACKEND" && .venv/bin/python manage.py seed_compatibility >/dev/null)
  ok "Database migrated and reference data seeded"
}

# ---------------------------------------------------------------------------
# App processes
# ---------------------------------------------------------------------------
start_proc() {
  local name="$1"; shift
  if pid_alive "$name"; then
    info "$name already running (pid $(cat "$PID_DIR/$name.pid"))"
    return 0
  fi
  ( "$@" ) >"$LOG_DIR/$name.log" 2>&1 &
  echo $! > "$PID_DIR/$name.pid"
  info "Started $name (pid $!) -> .run/logs/$name.log"
}

stop_proc() {
  local name="$1" pid i
  pid="$(cat "$PID_DIR/$name.pid" 2>/dev/null || true)"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null || true
    for i in $(seq 1 10); do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
    kill -9 "$pid" 2>/dev/null || true
    info "Stopped $name"
  fi
  rm -f "$PID_DIR/$name.pid"
}

export DJANGO_SETTINGS_MODULE=config.settings.development
export DATABASE_URL REDIS_URL CELERY_BROKER_URL CELERY_RESULT_BACKEND
export USE_POSTGIS=true DEBUG=true ALLOWED_HOSTS=localhost,127.0.0.1
export NEXT_PUBLIC_API_URL="$API_URL"

start_apps() {
  local name
  for name in backend frontend; do
    if [ "$name" = backend ]; then
      port_in_use "$BACKEND_PORT" && die "Port $BACKEND_PORT is already in use. Set BACKEND_PORT to a free port."
    else
      port_in_use "$FRONTEND_PORT" && die "Port $FRONTEND_PORT is already in use. Set FRONTEND_PORT to a free port."
    fi
  done

  start_proc backend bash -c "cd '$BACKEND' && exec .venv/bin/python -m uvicorn config.asgi:application --host 127.0.0.1 --port $BACKEND_PORT"
  start_proc celery_worker bash -c "cd '$BACKEND' && exec .venv/bin/celery -A config worker -l info --pool=solo --hostname bloodlink@%h"
  start_proc celery_beat bash -c "cd '$BACKEND' && exec .venv/bin/celery -A config beat -l info --schedule '$RUN_DIR/celerybeat-schedule'"
  start_proc frontend bash -c "cd '$FRONTEND' && exec npm run dev -- -p $FRONTEND_PORT"

  local i
  for i in $(seq 1 45); do
    if curl -fsS "http://127.0.0.1:$BACKEND_PORT/health/" >/dev/null 2>&1; then break; fi
    sleep 1
  done
  if ! curl -fsS "http://127.0.0.1:$BACKEND_PORT/health/" >/dev/null 2>&1; then
    warn "Backend did not become healthy. Check .run/logs/backend.log"
  fi
}

stop_everything() {
  local name
  for name in "${APP_PROCS[@]}"; do stop_proc "$name"; done
  if docker_available; then
    docker stop "$PG_CONTAINER" "$REDIS_CONTAINER" >/dev/null 2>&1 || true
  fi
  ok "Everything stopped (database data is kept in the Docker volume)."
}

print_summary() {
  cat <<EOF

  BLOODLINK is running on dedicated ports:

    Web app        http://localhost:$FRONTEND_PORT
    API            $API_URL
    API docs       http://localhost:$BACKEND_PORT/api/docs/
    Django admin   http://localhost:$BACKEND_PORT/admin/
    PostgreSQL     127.0.0.1:$POSTGRES_PORT   (container: $PG_CONTAINER)
    Redis          127.0.0.1:$REDIS_PORT   (container: $REDIS_CONTAINER)

  Logs:    .run/logs/            Stop:  ./run.sh stop
  Press Ctrl-C to stop the application processes (database keeps running).

EOF
}

show_status() {
  local name state
  printf '%-14s %-8s %s\n' "PROCESS" "PID" "STATE"
  for name in "${APP_PROCS[@]}"; do
    if pid_alive "$name"; then state="running"; else state="stopped"; fi
    printf '%-14s %-8s %s\n' "$name" "$(cat "$PID_DIR/$name.pid" 2>/dev/null || echo -)" "$state"
  done
  if docker_available; then
    docker ps --filter "name=$PG_CONTAINER" --filter "name=$REDIS_CONTAINER" --format 'container      {{.Names}}  {{.Status}}  {{.Ports}}'
  fi
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
case "${1:-start}" in
  start)
    info "Project root: $ROOT"
    # Resolve app ports first (never steal another project's address).
    BACKEND_PORT="$(find_free_port "$BACKEND_PORT" "backend")"
    FRONTEND_PORT="$(find_free_port "$FRONTEND_PORT" "frontend")"
    API_URL="http://localhost:$BACKEND_PORT/api/v1"
    export NEXT_PUBLIC_API_URL="$API_URL"
    ensure_backend_deps
    ensure_frontend_deps
    ensure_env_files
    start_services
    prepare_database
    start_apps
    print_summary
    trap 'echo; info "Stopping application processes..."; for n in "${APP_PROCS[@]}"; do stop_proc "$n"; done; exit 0' INT TERM
    wait
    ;;
  stop)
    stop_everything
    ;;
  status)
    show_status
    ;;
  logs)
    tail -n 20 -f "$LOG_DIR"/*.log
    ;;
  *)
    echo "Usage: $0 [start|stop|status|logs]" >&2
    exit 2
    ;;
esac
