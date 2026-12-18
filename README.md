<div align="center">

<img src="docs/assets/banner.svg" alt="BLOODLINK - community blood donation platform" width="100%" />

<br />
<br />

[![Typing SVG](https://readme-typing-svg.demolab.com?font=Fira+Code&weight=700&size=26&pause=900&color=A51D42&center=true&vCenter=true&width=760&lines=Find+donors+without+exposing+them.;Coordinate+emergency+requests+safely.;Consent-first.+Privacy-by-design.;Built+with+Django+%2B+Next.js.)](https://github.com/sahusatya2008/BloodLink)

**Connecting willing blood donors with the people who need them.**

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![Django](https://img.shields.io/badge/Django-5.1-092E20?logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/DRF-REST%20API-ff1709?logo=django&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![PostGIS](https://img.shields.io/badge/PostGIS-spatial-336791?logo=postgresql&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-27%20passing-2ea44f?logo=pytest&logoColor=white)
![License](https://img.shields.io/badge/License-Proprietary-A51D42?logo=opensourceinitiative&logoColor=white)

[![Powered by SNSX](https://img.shields.io/badge/Powered%20by-SNSX-A51D42?style=for-the-badge)](https://github.com/sahusatya2008)

</div>

---

> [!WARNING]
> **BLOODLINK is not an emergency service and not a medical device.**
> Blood-group information alone does not establish transfusion compatibility. Final compatibility testing, donor screening and transfusion decisions must be performed by qualified medical professionals at a licensed hospital or blood bank. In India, call **112** in an emergency.

## 📖 Table of contents

- [Why BLOODLINK](#-why-bloodlink)
- [Feature highlights](#-feature-highlights)
- [Architecture](#-architecture)
- [Core flows](#-core-flows)
- [Donor discovery pipeline](#-donor-discovery-pipeline)
- [Data model](#-data-model)
- [Quality & testing](#-quality--testing)
- [Tech stack](#-tech-stack)
- [Repository layout](#-repository-layout)
- [Quick start](#-quick-start)
- [API surface](#-api-surface)
- [Security & privacy](#-security--privacy)
- [Roadmap](#-roadmap)
- [License & copyright](#-license--copyright)
- [Documentation](#-documentation)

---

## 🌍 Why BLOODLINK

Blood availability is often a coordination problem, not only a supply problem: donors are willing, but seekers cannot find them safely, and donors' contact details should never be exposed to do that. BLOODLINK coordinates **interest and consented contact**:

- 🔎 Donors are discoverable **only if they opt in**, and only as approximate, privacy-safe results.
- 🚨 Emergency requests are screened for duplicates, moderated when flagged, and matched to nearby willing donors.
- 🤝 Contact details are exchanged **only after the donor accepts** a contact request.
- 🏥 Hospitals and blood banks are separate, verifiable institutions - not replaced by this platform.

## ✨ Feature highlights

| Area | What it does |
| --- | --- |
| 🔐 **Identity & access** | Custom UUID user model, 8 RBAC roles, JWT access/refresh rotation with blacklist, device sessions, email & phone OTP, password reset/change, account suspension, 30-day deletion requests |
| 🧑‍⚕️ **Donor profiles** | Self-declared availability with an audit history, contact preferences, consent toggles, optional location, verification workflow |
| 🗺️ **Donor discovery** | Radius + city search, blood-group and compatible-group filters, explainable ranking, 500 m coordinate obfuscation, no contact details in results |
| 🚨 **Emergency requests** | Draft → submit → automated duplicate screening → publish / review → fulfil / cancel / expire, with a full status timeline |
| 🎯 **Matching** | Nearby consented donors become `DonorMatch` rows; donors can respond `interested` / `unavailable` without exposing their identity |
| 🤝 **Contact requests** | Consent-gated introduction; a conversation is created only when the donor accepts |
| 💬 **Messaging** | REST conversations and messages, read receipts, blocking, reporting, Channels WebSocket consumers |
| 🔔 **Notifications** | Dedupe keys, per-event cooldowns, delivery tracking (in-app/email/SMS/push), Celery retries, realtime group push |
| 🛡️ **Privacy** | Consent ledger with versions, privacy preferences, data export, mass revocation applied immediately |
| 🏥 **Institutions** | Hospitals and blood banks, staff records, availability notices, admin verification |
| 🧑‍⚖️ **Moderation** | Reports, flagged requests, donor/institution verification, audit logs, platform configuration |
| 📊 **Analytics** | Live aggregates for users, requests, institutions, moderation and notification delivery |
| ♿ **Experience** | Responsive accessible UI, loading / empty / error states everywhere, PWA manifest, mobile navigation |

## 🏗️ Architecture

A **modular monolith**: one Django ASGI project with 22 domain apps, one PostgreSQL database, and a separately deployable Next.js client. Apps call each other through Python services - no internal network boundaries.

```mermaid
flowchart TB
    U["🌐 Browser / PWA user"]

    subgraph EDGE["Edge"]
        N["Nginx reverse proxy"]
    end

    subgraph UI["Frontend"]
        NX["Next.js 15 · TypeScript · Tailwind<br/>React Query · Zustand · RHF + Zod"]
    end

    subgraph APP["Django ASGI application (uvicorn)"]
        API["REST API /api/v1<br/>serializers · services · permissions"]
        WS["Channels WebSockets<br/>notifications · chat"]
        ADM["Django admin · OpenAPI<br/>/api/docs · /api/redoc"]
    end

    subgraph DATA["Data layer"]
        PG[("PostgreSQL 16 + PostGIS<br/>UUID models · GiST index")]
        RD[("Redis<br/>cache · broker · channel layer")]
    end

    subgraph JOBS["Background"]
        CW["Celery worker<br/>notification delivery"]
        CB["Celery beat<br/>retry schedule"]
    end

    U --> N
    N --> NX
    N --> API
    API --> PG
    API --> RD
    WS --> RD
    API -->|"transaction.on_commit"| CW
    CW --> PG
    CW --> RD
    CB --> RD
    NX -->|"fetch /api/v1"| API
```

**Response contract** - every JSON endpoint answers with one envelope:

```jsonc
// success
{ "success": true, "data": { }, "message": "optional" }

// error
{ "success": false, "error": { "code": "validation_error", "message": "...", "details": { } } }
```

## 🔄 Core flows

### Emergency request lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor S as Seeker
    participant A as API
    participant V as Service layer
    participant D as PostgreSQL
    participant C as Celery
    actor N as Nearby donor

    S->>A: POST /emergency-requests/
    A->>V: create draft
    V->>D: request + status history
    S->>A: POST /{id}/submit/
    A->>V: submit
    V->>D: duplicate screening (6 h window)
    alt possible duplicate
        V->>D: status = under_review, flagged
        Note over S,D: A moderator reviews before anything is published
    else unique
        V->>D: status = published
        V->>D: create DonorMatch rows (nearby, consented)
        V->>C: notify_new_request_matches
        C-->>N: in-app / email / SMS notification
    end
    N->>A: POST /matches/{id}/respond/ {interested}
    S->>A: POST /{id}/fulfill/
    A->>V: fulfil
    V->>D: status = fulfilled + history
```

### From contact request to conversation

```mermaid
sequenceDiagram
    autonumber
    actor S as Seeker
    participant A as API
    participant D as PostgreSQL
    actor N as Donor

    S->>A: POST /messages/contact-requests/ {donor_id}
    A->>D: ContactRequest (pending)
    A-->>N: notification "New contact request"
    N->>A: POST /contact-requests/{id}/respond/ {accept: true}
    A->>D: Conversation created (participants ordered)
    A-->>S: notification "Contact request accepted"
    S->>A: POST /conversations/{id}/messages/
    N->>A: GET /conversations/{id}/ + POST /read/
    Note over S,N: REST polling every 10-30 s.<br/>Channels consumers are available for realtime.
```

## 🧭 Donor discovery pipeline

```mermaid
flowchart LR
    Q["Search query"] --> V{"City or coordinates?"}
    V -->|"coordinates"| P{"PostGIS available?"}
    V -->|"city only"| R["Relational strategy<br/>text match, no distance"]
    P -->|"yes"| G["ST_DWithin / ST_Distance<br/>GiST-indexed geometry"]
    P -->|"no"| B["Bounding box prefilter<br/>+ exact haversine"]
    G --> RK["Rank<br/>0.5·proximity + recency<br/>+ verification + consent"]
    B --> RK
    R --> RK
    RK --> PR["Privacy projection<br/>500 m grid · no email/phone<br/>exact coordinates never leave"]
    PR --> OUT["Results + compatibility warning"]
```

City-only search intentionally does **not** depend on a centroid: donors who never shared coordinates are still discoverable at city level, with distance marked unavailable.

## 🗄️ Data model

```mermaid
erDiagram
    USER ||--o| DONOR_PROFILE : "has"
    USER ||--o{ EMERGENCY_REQUEST : "owns"
    USER ||--o{ CONTACT_REQUEST : "sends / receives"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ CONSENT_RECORD : "grants"
    BLOOD_GROUP ||--o{ DONOR_PROFILE : "classifies"
    BLOOD_GROUP ||--o{ EMERGENCY_REQUEST : "needs"
    DONOR_PROFILE ||--o{ DONOR_MATCH : "matched as"
    EMERGENCY_REQUEST ||--o{ DONOR_MATCH : "generates"
    EMERGENCY_REQUEST ||--o{ REQUEST_STATUS_HISTORY : "tracks"
    CONTACT_REQUEST ||--o| CONVERSATION : "opens"
    CONVERSATION ||--o{ MESSAGE : "contains"
    HOSPITAL ||--o{ INSTITUTION_STAFF : "employs"
    BLOOD_BANK ||--o{ BLOOD_AVAILABILITY_NOTICE : "posts"

    USER {
        uuid id PK
        string email UK
        string phone UK
        string full_name
        bool is_suspended
        datetime email_verified_at
    }
    DONOR_PROFILE {
        uuid id PK
        uuid user FK
        uuid blood_group FK
        string availability
        bool consent_to_discovery
        decimal latitude
        decimal longitude
        geometry location_geom "generated (PostGIS)"
    }
    EMERGENCY_REQUEST {
        uuid id PK
        uuid owner FK
        uuid blood_group FK
        string status
        string moderation_state
        int required_units
        datetime required_by
    }
    CONTACT_REQUEST {
        uuid id PK
        uuid requester FK
        uuid donor FK
        string status
    }
    MESSAGE {
        uuid id PK
        uuid conversation FK
        uuid sender FK
        text body
        bool is_read
    }
```

All primary keys are UUIDs (`common/models.py`). Every model carries created/updated timestamps; a `SoftDeleteModel` base exists for future use.

## 🧪 Quality & testing

```mermaid
pie showData
    title Backend tests by area (27 passing)
    "Donor discovery" : 9
    "Messaging & privacy" : 7
    "Authentication" : 4
    "Emergency requests" : 4
    "API contract" : 3
```

| Check | Command | Result |
| --- | --- | --- |
| Backend tests | `cd backend && DJANGO_SETTINGS_MODULE=config.settings.testing .venv/bin/python -m pytest` | ✅ 27 passed |
| Django checks | `manage.py check` | ✅ no issues |
| Migration drift | `manage.py makemigrations --check --dry-run` | ✅ no changes |
| Frontend types | `cd frontend && npm run typecheck` | ✅ pass |
| Frontend build | `cd frontend && npm run build` | ✅ 29 routes |
| Attribution | `cd frontend && npm run verify:branding` | ✅ enforced in build + CI |

The suite runs on SQLite in memory with eager Celery and an in-memory channel layer. The PostGIS path is validated separately against a real `postgis/postgis:16-3.4` database. CI (`.github/workflows/verify.yml`) runs backend tests, branding verification, typecheck and build on every push.

## 🛠️ Tech stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, TanStack Query, Zustand, React Hook Form + Zod, Lucide icons |
| **Backend** | Python 3.12 target, Django 5.1, Django REST Framework, SimpleJWT, drf-spectacular, Channels, Celery |
| **Data** | PostgreSQL 16 + PostGIS 3 (primary), portable relational fallback, Redis 7 (cache / broker / channel layer) |
| **Infra** | Docker + Compose, Nginx, Uvicorn (ASGI), WhiteNoise |
| **Testing** | pytest + pytest-django (+ Playwright planned), GitHub Actions |

## 📂 Repository layout

```text
blood-donner/
├── backend/                    # Django ASGI project
│   ├── apps/                   # 22 domain apps (accounts, donors, emergency_requests, …)
│   ├── common/                 # envelopes, viewsets, permissions, pagination, validators
│   ├── config/                 # settings, URLs, ASGI/WSGI, Celery, API v1 router
│   ├── tests/                  # pytest suite (27 tests)
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/                   # Next.js 15 client (29 routes)
│   ├── app/                    # public, auth, dashboard and admin routes
│   ├── components/             # UI, forms, branding
│   ├── lib/                    # typed API client, hooks, schemas, types
│   ├── scripts/verify-branding.mjs
│   └── Dockerfile
├── docs/                       # architecture, API, security, deployment, …
├── nginx/, scripts/            # reverse proxy, backup/restore
├── run.sh                      # one-command local runner (dedicated ports)
├── docker-compose.yml
├── LICENSE · NOTICE            # proprietary terms · attribution
└── README.md
```

## ⚡ Quick start

### The one-command runner (recommended)

```bash
./run.sh          # installs dependencies and starts the whole stack
./run.sh status   # what is running
./run.sh logs     # follow logs
./run.sh stop     # stop apps and containers
```

It creates the virtualenv, installs Python & npm packages, starts dedicated PostgreSQL/PostGIS and Redis containers, migrates and seeds the database, then runs the API, Celery worker/beat and Next.js.

| Service | Default address |
| --- | --- |
| Web app | http://localhost:3010 |
| API | http://localhost:8010/api/v1 |
| Swagger docs | http://localhost:8010/api/docs/ |
| PostgreSQL | 127.0.0.1:55432 |
| Redis | 127.0.0.1:56379 |

Ports are auto-relocated when busy, so other projects on your machine are never disturbed. Override with `BACKEND_PORT`, `FRONTEND_PORT`, `POSTGRES_PORT`, `REDIS_PORT`.

### Docker Compose

```bash
cp .env.example .env
docker compose up --build db redis backend celery_worker celery_beat
```

### Manual

```bash
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export DJANGO_SETTINGS_MODULE=config.settings.development
python manage.py migrate
python manage.py seed_roles && python manage.py seed_blood_groups && python manage.py seed_compatibility
python manage.py runserver 0.0.0.0:8000

cd ../frontend
npm install
printf 'NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1\n' > .env.local
npm run dev
```

## 🧰 API surface

Everything lives under `/api/v1/` and is self-documented at `/api/docs/`.

| Prefix | Domain |
| --- | --- |
| `/auth/` | register, login, refresh, logout, OTP, password, sessions, account deletion |
| `/users/`, `/profiles/` | account, roles, profile, saved locations |
| `/donors/` | donor self-service, availability, search, metadata |
| `/blood-groups/`, `/compatibility/` | reference data (educational only) |
| `/emergency-requests/` | requests, submit/cancel/fulfil, history, matches, nearby |
| `/messages/` | contact requests, conversations, messages, read, block, report |
| `/notifications/` | list, unread count, read, deliveries, health |
| `/donations/`, `/hospitals/`, `/blood-banks/` | donation records, institutions, notices |
| `/campaigns/`, `/community/` | donation drives and awareness content |
| `/privacy/` | preferences, consent ledger, data export |
| `/admin/`, `/analytics/` | moderation, verification, audit logs, aggregates |

OpenAPI: `/api/schema/` · Swagger: `/api/docs/` · ReDoc: `/api/redoc/` · Health: `/health/` · Readiness: `/ready/`

## 🛡️ Security & privacy

- 🔑 JWT access tokens (15 min) + rotating refresh tokens (7 days) with blacklist and per-device session records.
- 🧂 One-time codes are stored only as salted hashes; plaintext is returned only in DEBUG.
- 🏷️ Server-side RBAC on every administrative endpoint (`HasRole`), not just hidden UI.
- 📍 Exact donor coordinates never leave the server; responses are snapped to a 500 m grid.
- 🧾 Consent ledger with versions; revocation applies to the next request immediately.
- 🧱 Field-level ownership checks (requests, conversations, donations, locations).
- 🚦 Throttling scopes for auth and search; `django-axes` tracks failed logins.
- 🧪 Secrets come from the environment only - no production defaults in settings.

## 🗺️ Roadmap

- [x] Auth, RBAC, sessions, OTP, consent ledger
- [x] Donor discovery (PostGIS + portable fallback), privacy projection
- [x] Emergency request lifecycle, duplicate screening, matching
- [x] Contact requests, conversations, messaging, read receipts
- [x] Notifications with dedupe/cooldowns, Celery delivery, WebSocket consumers
- [x] Admin moderation, verification, audit logs, analytics
- [x] Full Next.js client, Docker stack, one-command runner, 27 tests
- [ ] Playwright end-to-end journeys
- [ ] PostGIS tests inside the automated suite
- [ ] TLS termination in the shipped Nginx config
- [ ] Browser push transport and realtime chat client
- [ ] Upload validation and moderation retention jobs

## 🤝 Contributing & permissions

This is a **proprietary** project. Only developers explicitly permitted in writing by
Satya Narayan Sahu may contribute or use it. Unsolicited pull requests may be
closed without review. For permission, contact the copyright holder.

## 📜 License & copyright

**© 2026 Satya Narayan Sahu. All rights reserved.**

BLOODLINK is proprietary software: **permission is required** for any use,
copying, modification, deployment, redistribution or commercial use. Merely
being public does not grant a license. Read the full terms in
[`LICENSE`](LICENSE) and the attribution notice in [`NOTICE`](NOTICE).

<div align="center">

---

### Powered by SNSX

Made with ❤️ and 🩸 for the people who show up when it matters.

<sub>BLOODLINK is not an emergency service. Call 112 in India when appropriate.</sub>

</div>

## 📚 Documentation

| Document | Subject |
| --- | --- |
| [SYSTEM_ARCHITECTURE](docs/SYSTEM_ARCHITECTURE.md) | Apps, layers, request and async flows |
| [DATABASE_SCHEMA](docs/DATABASE_SCHEMA.md) | Models, constraints, indexes, PostGIS migration |
| [API_DOCUMENTATION](docs/API_DOCUMENTATION.md) | Endpoint inventory, envelopes, throttling |
| [AUTHENTICATION](docs/AUTHENTICATION.md) | JWT, OTP, sessions, password reset |
| [SECURITY](docs/SECURITY.md) | RBAC, transport, privacy, threat notes |
| [PRIVACY_POLICY_REQUIREMENTS](docs/PRIVACY_POLICY_REQUIREMENTS.md) | Consent, minimization, DPDP considerations |
| [DEPLOYMENT](docs/DEPLOYMENT.md) | Compose, env vars, migrations, backups, TLS |
| [DEVELOPMENT_SETUP](docs/DEVELOPMENT_SETUP.md) | Local Python, npm, Postgres, Redis |
| [TESTING](docs/TESTING.md) | pytest, scenarios, unverified checks |
| [GEOLOCATION_ENGINE](docs/GEOLOCATION_ENGINE.md) | PostGIS, haversine fallback, obfuscation |
| [DONOR_DISCOVERY](docs/DONOR_DISCOVERY.md) | Filters, ranking formula, result fields |
| [NOTIFICATION_SYSTEM](docs/NOTIFICATION_SYSTEM.md) | Events, channels, dedupe, Celery, WebSockets |
| [ADMIN_GUIDE](docs/ADMIN_GUIDE.md) | Moderation, verification, audit, analytics |
| [TROUBLESHOOTING](docs/TROUBLESHOOTING.md) | Common setup and runtime errors |
