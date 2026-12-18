# Database Schema

This document is derived from the Django model files and migrations in `backend/apps/`. It describes the logical schema, key constraints/indexes, and the PostGIS spatial extension. `python manage.py makemigrations --check --dry-run --settings=config.settings.testing` reported **No changes detected** at the time of writing.

## 1. Storage and naming

- **Engine**: PostgreSQL via `DATABASE_URL` (default `postgresql://bloodlink:bloodlink@localhost:5432/bloodlink`). SQLite is used only by `config.settings.testing`.
- **Primary keys**: most domain models inherit `common.models.BaseModel`, which combines `UUIDModel` (`id = UUIDField(primary_key=True, default=uuid4)`) and `TimeStampedModel` (`created_at`, `updated_at`). `User`, `Role`, `BloodGroup`, `CompatibilityRule`, `OneTimeCode`, `RefreshSession`, `AccountDeletionRequest`, and `AuditLog` inherit `UUIDModel` directly; `User` and `Role` also inherit `TimeStampedModel`.
- **Soft delete**: `SoftDeleteModel` exists in `common/models.py` but **no model inherits it**. There is no project-wide soft-delete policy.
- **Table names**: default Django names, e.g. `accounts_user`, `donors_donorprofile`, `emergency_requests_emergencyrequest`.
- **Time zone**: `Asia/Kolkata`; `USE_TZ=True`.

## 2. Base models

| Base | Fields | Notes |
| --- | --- | --- |
| `UUIDModel` | `id` UUID PK | Avoids enumerable sequential IDs in public responses. |
| `TimeStampedModel` | `created_at` (indexed), `updated_at` | Default ordering `-created_at`. |
| `BaseModel` | UUID + timestamps | Most domain models use this. |
| `SoftDeleteModel` | `deleted_at` (indexed), `deleted_by` | Unused in current models. |

## 3. Model inventory

### 3.1 Accounts (`apps/accounts`)

**`Role`**: `code` (unique, indexed), `name`, `description`, `is_system`.
**`User`**: custom `AbstractBaseUser` + `PermissionsMixin`.
- Identity: `email` (unique, indexed, USERNAME_FIELD), `phone` (unique nullable, indexed), `full_name`, `date_of_birth`, `profile_photo`.
- Location: `state`, `district`, `city` (indexed), `locality`, `pincode` (indexed), `latitude`, `longitude` (Decimal 9,6).
- Preferences/verification: `preferred_language`, `email_verified_at`, `phone_verified_at`.
- Access: `is_active` (indexed), `is_suspended` (indexed), `suspension_reason`, `deactivated_at`; roles via `UserRole`.
- Indexes: `(city, state)`, `(is_active, is_suspended)`.
- Properties: `is_staff` derived from `admin`/`super_admin` roles; `verification_status` derived from email/phone timestamps; `has_role()` short-circuits for superusers.

**`UserRole`**: `user` FK, `role` FK, `granted_by` nullable FK; unique `(user, role)`. The `registered_user` role is created and assigned by a `post_save` signal.

### 3.2 Authentication (`apps/authentication`)

**`OneTimeCode`**: `purpose` (`email_verification`, `phone_verification`, `password_reset`; indexed), `user` FK, `destination` (indexed), `code_hash`, `expires_at` (indexed), `consumed_at`, `attempts`, `created_at`. Index on `(purpose, destination, created_at)`. Codes are 6 digits, 10-minute TTL, max 5 attempts, stored with Django password hashing.

**`RefreshSession`**: `user` FK, `jti` unique/indexed, `device_label`, `ip_address`, `user_agent`, `revoked` indexed, `created_at`, `last_used_at`. Ordered by `-last_used_at`.

**`AccountDeletionRequest`**: one-to-one `user`, `reason`, `requested_at`, `scheduled_for` (indexed), `completed_at`, `cancelled_at`. Records a 30-day grace period; no deletion job exists.

### 3.3 Profiles (`apps/profiles`)

**`UserProfile`**: one-to-one `user`, `bio` (max 500), `preferred_contact_method` (`in_app`, `phone`, `sms`, `email`), `available_for_emergency_updates`.

**`UserLocation`**: `user` FK, `label`, `city` (indexed), `district`, `state`, `pincode` (indexed), `latitude`/`longitude` (Decimal 9,6), `is_primary` (indexed). Unique `(user, label)`; index `(latitude, longitude)`.

### 3.4 Donors (`apps/donors`)

**`DonorProfile`**: one-to-one `user`, `donor_identifier` unique/indexed (auto `BLD-<10 hex>`), `blood_group` FK `PROTECT`, `availability` (indexed), `availability_confirmed_at`, `availability_note` (240), location fields (`city`, `district`, `state`, `locality`, `pincode` all indexed as part of composites), approximate `latitude`/`longitude`, `preferred_contact_method`, `consent_to_discovery` (indexed), `consent_to_notifications` (indexed), `verification_status` (indexed), `verification_note`, `last_donation_date`, `is_deactivated` (indexed).
- Indexes: `(blood_group, availability, consent_to_discovery)`, `(latitude, longitude)`, `(city, district, state)`.
- `is_discoverable` requires consent + `available` + not deactivated + active/non-suspended user.

**`AvailabilityLog`**: `donor` FK, `previous`, `current`, `changed_by` nullable FK, `reason` (240).

**Migration `0002_postgis_spatial_index.py`** (PostgreSQL only):
- `CREATE EXTENSION IF NOT EXISTS postgis`.
- Adds generated stored column `donors_donorprofile.location_geom geometry(Point, 4326)` derived from `ST_MakePoint(longitude, latitude)` with SRID 4326.
- Creates GiST index `donors_donorprofile_geom_gist`.
- Reverse operation drops the index and column.
- No-op on non-PostgreSQL; the application then uses the relational repository.

### 3.5 Recipients (`apps/recipients`)

**`RecipientPreference`**: one-to-one `user`, `default_city`, `default_district`, `default_state`, `default_radius_km` (validated to 5/10/25/50/100 by serializer), `notify_on_status_change`.

### 3.6 Blood groups and compatibility

**`BloodGroup`**: `code` unique/indexed (e.g. `O+`), `abo` indexed, `rh_factor` indexed, `display_name`; ordered by `code`.

**`CompatibilityRule`**: `component_type` indexed, `recipient_group` FK, `donor_group` FK, `is_compatible` indexed, `note`. Unique `(component_type, recipient_group, donor_group)`; index `(component_type, recipient_group, is_compatible)`. Educational reference only.

### 3.7 Emergency requests (`apps/emergency_requests`)

**`EmergencyRequest`**: `owner` FK, `reference` unique/indexed (auto `REQ-<10 hex>`), `blood_group` FK `PROTECT`, `component_type` (indexed), `required_units`, hospital/address/city/district/state, `latitude`/`longitude`, `required_by` (indexed), `priority` (indexed), `contact_person`, `contact_phone`, `additional_information`, `consent_confirmed`, `status` (indexed), `moderation_state` (indexed), `duplicate_of` self-FK nullable, `published_at`, `expires_at` (indexed), `fulfilled_at`, `cancelled_at`, `rejection_reason`.
- Indexes: `(status, priority, created_at)`, `(blood_group, city, status)`.
- Active statuses: `published`, `notifications_initiated`, `responses_received`.

**`RequestStatusHistory`**: `request` FK, `from_status` nullable, `to_status`, `changed_by` nullable FK, `note`; ordered by `created_at`.

**`DonorMatch`**: `request` FK, `donor` FK to `DonorProfile`, `distance_km`, `rank_score`, `notified_at`, `response` indexed, `responded_at`, `notification_count`. Unique `(request, donor)`; index `(request, response)`.

### 3.8 Discovery and geolocation

`apps/donor_discovery`, `apps/geolocation`, `apps/analytics`, and `apps/integrations` define **no models**; they operate over models owned by other apps.

### 3.9 Notifications (`apps/notifications`)

**`Notification`**: `recipient` FK, `event_type` indexed, `title`, `body`, `payload` JSON, `dedupe_key` indexed, `is_read` indexed, `read_at`. Conditional unique constraint on `(recipient, dedupe_key)` where `dedupe_key != ''`. Index `(recipient, is_read, created_at)`.

**`NotificationDelivery`**: `notification` FK, `channel` indexed, `state` indexed (`pending/sent/failed/skipped`), `attempts`, `last_error`, `sent_at`. Unique `(notification, channel)`.

### 3.10 Messaging (`apps/messaging`)

**`ContactRequest`**: `requester` FK, `donor` FK, nullable `emergency_request` FK (`SET_NULL`), `message` (1000), `status` indexed, `decided_at`. Unique `(requester, donor, emergency_request)`; index `(donor, status)`.

**`Conversation`**: `participant_a`, `participant_b`, nullable one-to-one `contact_request`, `is_active` indexed. Unique `(participant_a, participant_b)`.

**`Message`**: `conversation` FK, `sender` FK, `body` (4000), `is_read` indexed, `read_at`. Index `(conversation, created_at)`.

**`UserBlock`**: `blocker`, `blocked`; unique `(blocker, blocked)`.
**`MessageReport`**: `reporter` FK, `message` FK, `reason` (1000), `resolved`.

### 3.11 Privacy (`apps/privacy`)

**`PrivacyPreference`**: one-to-one `user`; booleans `show_approximate_distance`, `allow_contact_requests`, `allow_nearby_request_notifications`, `email_notifications`, `sms_notifications`, `browser_push`, `data_processing_consent`; `consent_version` (default `v1.0`).

**`ConsentRecord`**: `user` FK, `purpose` indexed, `version`, `granted` indexed, `granted_at`, `revoked_at`, `source`. Unique `(user, purpose, version)`; index `(user, purpose, granted)`.

**`VerificationRecord`**: `subject_type` (`donor`, `hospital`, `blood_bank`), `subject_id` UUID, `status`, `verified_by` nullable FK, `notes`, `decided_at`; indexes on type/id/status.

### 3.12 Moderation and audit

**`UserReport`**: `reporter` FK, `subject_type`, `subject_id` UUID, `reason`, `details` (2000), `status`, `reviewed_by` nullable FK, `resolution_note`; indexes on type/id/reason/status.

**`PlatformConfiguration`**: `key` unique/indexed, `value` JSON, `description`.

**`AuditLog`**: `actor` nullable FK (`SET_NULL`), `action` indexed, `target_type` indexed, `target_id` indexed, `metadata` JSON, `request_id` indexed, `ip_address`, `created_at` indexed; index `(action, created_at)`. Rows are written by `AuditService.record` and are intended to be append-only.

### 3.13 Institutions, donations, campaigns, community

**`Hospital`**: name/registration/address/location/contact fields, `is_verified` indexed, `verification_note`, `verified_at`, `inventory_synced`, `inventory_source`. Unique `(name, city)`.
**`InstitutionStaff`**: `hospital` FK, one-to-one `user`, `designation`, `is_authorized`, `authorized_by` nullable FK.

**`BloodBank`**: similar institution fields plus `license_number`; unique `(name, city)`.
**`BloodAvailabilityNotice`**: `blood_bank` FK, `blood_group` FK `PROTECT`, `component_type`, `status` (`available/low/none`), `note`, `posted_by` nullable FK, `expires_at`. Manually posted notice — not live inventory.

**`DonationRecord`**: `donor` FK, `donation_date` indexed, `donation_type`, nullable `hospital`/`blood_bank` FKs (`SET_NULL`), `institution_name`, `certificate` file, `verification_status` indexed (`self_reported`/`institution_confirmed`), `confirmed_by` nullable FK, `confirmed_at`, `note`; ordered by `-donation_date`.

**`Campaign`**: `title`, unique `slug`, `summary`, `description`, `cover_image`, `starts_at`, `ends_at`, `status` indexed, `created_by`/`approved_by` nullable FKs.
**`CommunityContent`**: `kind` indexed, `title`, unique `slug`, `body`, `summary`, `city` indexed, `event_date`, `is_published` indexed, `created_by` nullable FK; index `(kind, is_published)`.

## 4. Constraints and integrity notes

- `PROTECT` on blood-group FKs prevents deletion while referenced by donor profiles, emergency requests, notices, or compatibility rules.
- Most user-owned records use `CASCADE`; audit/verification/donation institution links use `SET_NULL` to preserve history.
- Consent is deliberately duplicated: `DonorProfile.consent_to_discovery`/`consent_to_notifications` are fast search flags; `ConsentRecord` keeps purpose/version history. `ConsentService.set_consent()` keeps them synchronized.
- `Notification.dedupe_key` uniqueness is conditional, so blank keys do not collide.
- `DonorMatch` uniqueness prevents duplicate request/donor pairs.
- There is no database-level constraint enforcing medical eligibility; the system explicitly does not make that decision.

## 5. Migration and backup operations

```bash
cd /Users/rolexsns/Documents/blood-donner/backend
.venv/bin/python manage.py makemigrations --check --dry-run --settings=config.settings.testing
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_blood_groups
.venv/bin/python manage.py seed_compatibility
```

Compose `db` service mounts `scripts/init-postgis.sql`, which runs `CREATE EXTENSION IF NOT EXISTS postgis` on first database initialization. Logical backup/restore helpers are `scripts/backup.sh` and `scripts/restore.sh` (restore is destructive and asks for `YES`).

## 6. Known schema-related limitations

- SQLite tests force `USE_POSTGIS=False`, so migration `0002` is a no-op there; PostGIS SQL is not integration-tested in the current suite.
- No management command seeds all roles; `create_superuser()` creates `super_admin` on demand, but role bootstrap for normal admin use is not automated.
- `SoftDeleteModel` is unused; account deletion is a request record, not a purge.
- File uploads (`profiles/`, `certificates/`, `campaigns/`) have no explicit type/size validation in serializers; nginx caps request size at 8 MB.
