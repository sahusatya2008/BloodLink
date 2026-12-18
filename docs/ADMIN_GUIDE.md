# Admin Guide

Administration is enforced server-side by DRF permissions (`common.permissions.HasRole`); the `/admin` frontend page only hides UI for convenience.

## Roles

Seeded by `python manage.py seed_roles`:

| Code | Typical capabilities |
| --- | --- |
| `registered_user` | Baseline role assigned on signup. |
| `donor` | Donor profile ownership. |
| `blood_seeker` | Emergency request ownership. |
| `hospital_rep`, `blood_bank_rep` | Institution staff (institution authorization is still coarse; see Outstanding work). |
| `moderator` | Read reports, review flagged requests, view analytics. |
| `admin` | Everything moderators can do + audit logs + donor/institution verification + user suspension. |
| `super_admin` | Platform configuration management. |

Create the first superuser after seeding:

```bash
python manage.py seed_roles
python manage.py createsuperuser
```

## Admin console

Frontend: `/admin` (requires a signed-in admin/moderator; the API is authoritative).

It shows live analytics, user reports with resolve/dismiss actions, donor verification, and recent audit entries.

## Common tasks

### Verify a donor

`POST /api/v1/admin/donors/{donor_profile_id}/verify/` with `{"approved": true, "note": "..."}`.

- Sets `verification_status` to `verified`/`rejected`.
- Creates a `VerificationRecord` and an `AuditLog` entry (`donor.verification`).
- Verification is a **trust indicator**, not medical eligibility.

### Verify a hospital or blood bank

`POST /api/v1/admin/institutions/{hospital|blood-bank}/{id}/verify/` with `{"approved": true, "note": "..."}`.

### Review a flagged request

Duplicate-screened requests land in `under_review`. Use `POST /api/v1/admin/requests/{id}/review/`:

```json
{ "decision": "publish", "reason": "Confirmed unique request" }
```

`publish` makes it visible and triggers matching/notifications; `reject` closes it.

### Resolve a report

`POST /api/v1/admin/reports/{id}/resolve/` with `{"status": "resolved|dismissed|reviewing", "note": "..."}`.

### Suspend or restore a user

`POST /api/v1/users/users/{id}/suspend/` / `restore/` (admin only; superusers cannot be suspended). Suspended users cannot log in and are excluded from discovery.

### Audit log

`GET /api/v1/admin/audit-logs/?action=donor.verification` (admin/super admin). Every sensitive admin action recorded through `AuditService` is listed.

### Platform configuration

`/api/v1/admin/config/` CRUD is restricted to `super_admin`.

## Analytics

`GET /api/v1/analytics/dashboard/` (moderator+): user counts, discoverable donors, request breakdowns by status/blood group, institution verification backlog, moderation backlog, notification delivery states.

## Operational notes

- The Django admin at `/admin/` (backend) still exists for superusers created with `createsuperuser`.
- Never share donor contact details from the admin UI outside the consent workflow.
- Production deployments should review audit logs regularly.
