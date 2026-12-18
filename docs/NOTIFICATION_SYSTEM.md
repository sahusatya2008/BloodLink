# Notification System

Implemented in `apps/notifications` (`models.py`, `services.py`, `tasks.py`, `consumers.py`) with Celery tasks defined in `apps/notifications/tasks.py`.

## Events

| Event type | Trigger | Channels |
| --- | --- | --- |
| `nearby_request` | A published request has matching donors (`notify_new_request_matches`). | in_app, email, sms |
| Request/contact updates | Created by domain services as workflows change. | Configured per call |
| `availability_reminder` | Periodic reminder (24 h cooldown). | Configured per call |

## Creation pipeline

`NotificationService.notify(user, event_type, title, body, payload, dedupe_key, channels)`:

1. **Deduplication** – returns `None` if a notification with the same `dedupe_key` already exists for the user.
2. **Cooldown** – `nearby_request` is limited to one per 30 minutes per user; `availability_reminder` to one per 24 hours.
3. Persists `Notification` plus one `NotificationDelivery` row per channel.
4. Pushes a realtime event to the Channels group `notifications_<user_id>` (best effort; failures are logged).
5. Schedules `dispatch_notification` with `transaction.on_commit`, so rolled-back transactions never notify.

## Delivery

`dispatch_notification(notification_id)`:

- Reads `PrivacyPreference` per user and gates email/SMS/push; disabled channels become `skipped`.
- `in_app` is always delivered (it is already persisted and pushed).
- Email/SMS use the provider adapters from `apps/authentication/providers.py`; missing phone numbers are skipped.
- Success sets `sent` + `sent_at`; failure sets `failed`, stores `last_error` (max 500 chars) and increments `attempts`.

`retry_failed_deliveries` runs every **300 s** via Celery beat (`config/celery.py` picks up the schedule) and re-enqueues deliveries with `state="failed"` and `attempts < 3`.

## Match notification caps

`notify_new_request_matches(request_id)`:

- Only for `published` / `notifications_initiated` requests.
- Only matches never notified and with `notification_count < 2`.
- Skips donors who are not `available` or have withdrawn notification consent (the match is still marked notified).
- Uses `dedupe_key = request-<id>-donor-<id>`.
- Moves the request to `notifications_initiated`.

## Realtime

`NotificationConsumer` authenticates the JWT from the query string, joins the user-specific group and forwards `notification.event` payloads. The in-memory channel layer is used in tests; production uses Redis (`CHANNEL_LAYERS`).

## Delivery states

`pending → sent | failed | skipped`. Failures are inspectable through `GET /api/v1/notifications/health/` and per-notification `GET /api/v1/notifications/{id}/deliveries/`.

## Known limitations

- `push` has no browser-push transport; it is treated as a preference-gated no-op.
- `dispatch_notification` retries the whole task, so a partial failure could re-dispatch SMS rows that already succeeded. Delivery rows are idempotent in state, but provider calls are not exactly-once.
