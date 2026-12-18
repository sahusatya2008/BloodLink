# Privacy Policy Requirements

This document maps the implemented privacy controls to the policy and operational obligations a BLOODLINK deployment must satisfy. It is **engineering guidance, not legal advice**. Qualified counsel must approve the final notice, consent wording, retention schedule, and cross-border arrangements before public use, particularly in India.

## 1. Product promise

BLOODLINK coordinates willingness to donate and consented contact between people. It must be presented as:

- **not** a medical device, diagnostic service, emergency service, or blood bank;
- **not** a source of clinical eligibility or transfusion compatibility decisions;
- a platform where donor profiles are self-declared and matches are *potential* contacts only.

The backend carries these notices in `settings.COMPATIBILITY_WARNING` and `settings.EMERGENCY_DISCLAIMER`, and discovery results include the compatibility warning. Legal/medical review should also require visible UI copy, terms of use, and emergency guidance.

## 2. Personal data processed

Based on the models and serializers:

| Category | Fields / records | Sensitivity notes |
| --- | --- | --- |
| Account identity | email, phone, full name, date of birth, profile photo, preferred language | Direct identifiers; DOB/age used for minimum-age validation. |
| Location | user city/state/district/pincode/latitude/longitude; saved `UserLocation`; donor city/area/coordinates; emergency-request hospital location | Precise coordinates exist server-side. Donor coordinates are obfuscated before leaving the API. |
| Donor data | blood group, availability, availability log, verification status/note, last donation date, contact preference, discovery/notification consent | Blood group and donation history are health-adjacent and should be treated as sensitive pending counsel. |
| Seeker data | emergency requests with hospital, required units, required-by, contact person/phone, additional information, consent flag, status history, donor matches | Contact details are visible to the request owner; nearby-request view omits them. |
| Communication | contact requests, conversations, message bodies, blocks, message reports | Private content between consenting participants. |
| Preferences/consent | `PrivacyPreference`, `ConsentRecord`, `RecipientPreference` | Consent version/withdrawal history is retained. |
| Notifications | notification bodies/payloads and delivery attempts across in-app/email/SMS/push | Contains event references and titles; not delivery of medical advice. |
| Donations | donation records, institution, certificate file, verification status | Certificates may contain identity/health data. |
| Transactions/audit | refresh sessions (IP, user-agent, jti), OTP records (hashed), audit logs (actor/action/target/IP/request id) | Security and accountability data. |
| Institution data | hospital/blood-bank details, staff links, availability notices | Business contact details plus manual inventory notices. |

No live blood inventory is modeled. `BloodAvailabilityNotice` is explicitly a manually posted notice with a warning.

## 3. Lawful basis and consent design

The implementation relies on user consent for discovery and notifications.

### Consent purposes (`apps/privacy`)

- `donor_discovery`
- `emergency_notifications`
- `contact_requests`
- `email_notifications`
- `sms_notifications`
- `analytics`

`ConsentRecord` stores `user`, `purpose`, `version` (default `v1.0`), `granted`, timestamps, and `source`, with a unique `(user, purpose, version)` constraint. `ConsentService.set_consent()` mirrors `donor_discovery` and `emergency_notifications` onto `DonorProfile.consent_to_discovery` / `consent_to_notifications`, so revocation excludes the donor immediately. `DELETE /api/v1/privacy/consents/` revokes all consents.

`PrivacyPreference` adds channel-level controls (`email_notifications`, `sms_notifications`, `browser_push`, `allow_contact_requests`, `allow_nearby_request_notifications`, `show_approximate_distance`) and `data_processing_consent`.

### Required consent notice content

A compliant notice should state, in clear language:

1. Who the data fiduciary/controller is and how to contact them.
2. Exactly what data is collected (including blood group, approximate/precise location, donation history, messages).
3. The specific purposes: donor discovery, nearby emergency alerts, contact requests, notification channels, aggregated analytics.
4. That consent is optional, how to withdraw it (`/privacy/consents/` and `/donors/me/`), and consequences (donor disappears from search, no alerts).
5. Who data is shared with: other users (privacy-projected results), email/SMS providers, geocoder if enabled, hospitals/blood banks for requests/notices, processors/hosting providers.
6. Retention periods and deletion process.
7. Security measures and breach-notification contact.
8. Grievance officer details and rights exercise process.
9. The medical disclaimer and compatibility warning.
10. Version/date of the notice and change-log.

Consent must be a separate, explicit affirmative action. Do not bundle it into registration terms.

## 4. Data minimization implemented

- Public donor search returns no email, phone, exact address, or exact coordinates.
- Coordinates are snapped to a grid using `LOCATION_OBFUSCATION_METRES` (default 500 m) with latitude/longitude steps adjusted for latitude, then rounded to 4 decimals.
- Display names are first name plus last initial.
- Nearby emergency requests omit contact person/phone and exact coordinates.
- Donor match payloads omit private contact data.
- Notification delivery respects channel preferences; SMS is off by default; browser push is off by default.
- Integration status endpoint exposes no credentials.
- OTPs and verification codes are hashed, not stored in plaintext.
- `ContactRequest` has a unique triple `(requester, donor, emergency_request)` limiting duplicate contact spam.

## 5. DPDP (India) considerations

The Digital Personal Data Protection Act, 2023 and its rules impose duties that a deployment must plan for. Relevant items for BLOODLINK:

- **Notice and consent**: Provide a standalone itemized notice before collecting data; obtain free, specific, informed, unconditional, unambiguous consent with clear affirmative action.
- **Purpose limitation**: Use data only for stated purposes. Educational compatibility lookup is informational, not a clinical decision.
- **Withdrawal ease**: Withdrawal must be as easy as giving consent. The API supports one-purpose and all-purpose revocation; the UI must expose it prominently.
- **Data principal rights**: Access, correction, erasure, grievance redressal, and nomination. The current `GET /privacy/data-export/` endpoint is a partial export (see gap below); a full DSAR workflow must be added.
- **Children**: The product constant is `MINIMUM_AGE_YEARS = 16`, while DPDP treats children under 18 specially (verifiable parental consent and restrictions on tracking/behavioural advertising). Counsel must decide whether to raise the minimum age to 18, implement parental consent, or restrict processing.
- **Sensitive data**: Treat blood group, donation/health-related data, and precise location as sensitive; apply stricter access controls and explicit consent.
- **Breach notification**: Define and rehearse notification to the Data Protection Board and affected data principals as required by the final rules.
- **Grievance officer**: Publish contact details and an SLA.
- **Retention/erasure**: Define purpose-based retention and delete or anonymize when purpose is served. Current code records deletion requests but does not execute them.
- **Cross-border transfers**: If hosting, email/SMS, monitoring (Sentry), or geocoding providers process data outside India, document transfers and contractual safeguards.
- **Consent manager/DPDP rules**: Monitor final rules for registered consent-manager and additional technical requirements.

## 6. Data subject request support in code

| Right / action | Implemented support | Gap |
| --- | --- | --- |
| Access/export | `GET /api/v1/privacy/data-export/` returns account, roles, donor profile subset, consents, minimal requests/donations/notifications. | Not a full export: missing saved locations, messages, blocks, availability logs, reports, audit logs, institution staff, delivery details. No downloadable file/identity verification workflow. |
| Correction | `PATCH /users/me/`, `/profiles/me/`, `/donors/me/`, `/recipients/preferences/`, `/privacy/` allow self-service updates. | Verification_status is intentionally admin-controlled. |
| Erasure | `POST/DELETE /auth/account-deletion/` records a 30-day grace request. | No job deletes or anonymizes data; `completed_at` is never set. |
| Consent withdrawal | `/privacy/consents/` POST/DELETE; immediate effect on donor flags. | UI must make this equally easy. |
| Objection/restriction | Channel preferences and donor availability states effectively limit processing. | No formal "processing restricted" state beyond consent flags. |
| Grievance | No in-app grievance model. | Must be added operationally (email/helpdesk) and reflected in the policy. |

## 7. Retention and deletion requirements

The deployment owner must define and enforce a retention schedule. Current code does **not** implement automated retention:

- `RefreshSession` rows accumulate unless revoked; no purge task.
- `OneTimeCode` rows remain after expiry/consumption; no purge task.
- Notifications/messages/donations/requests remain until manual DB action.
- `AuditLog` is intended to be append-only; define a legally acceptable retention period.
- Uploaded files live under `MEDIA_ROOT` and are not removed by the deletion request.
- Backups created by `scripts/backup.sh` are not automatically expired.

Minimum required work before launch:

1. Add a scheduled job for the 30-day deletion flow, including related rows and media files.
2. Purge expired OTPs and old revoked sessions.
3. Define retention for messages, emergency requests, notifications, and audit logs.
4. Ensure backups inherit the same deletion/retention policy.

## 8. Sharing and processors

The API exposes privacy-projected donor results to other authenticated/anonymous search users. Emergency requests expose hospital/contact details to the request owner and selected information to nearby donors. Deployment must disclose:

- email/SMS providers (see `apps/authentication/providers.py`);
- optional Nominatim geocoder when `GEOCODER_URL` is set;
- hosting/database/backups;
- Sentry if `SENTRY_DSN` is configured;
- hospitals/blood banks and moderators who see verification/report data.

Do not enable analytics/tracking or advertising in a health-context product without separate legal review.

## 9. Security controls supporting privacy

- JWT session revocation, hashed OTPs, Axes login lockout.
- Role gates on admin data and read-only audit logs.
- Coordinate obfuscation and privacy projection in discovery.
- Notification preference gating at dispatch time.
- HTTPS expected in production (but nginx currently HTTP-only — see `docs/DEPLOYMENT.md`).

## 10. Launch checklist

- [ ] Publish a standalone privacy notice and consent text with versioning.
- [ ] Obtain explicit opt-in for each purpose; show withdrawal controls.
- [ ] Decide handling of 16–17-year-old users under DPDP.
- [ ] Implement full data export and actual deletion pipeline.
- [ ] Define retention for OTPs, sessions, notifications, messages, uploads, backups, audit logs.
- [ ] Appoint/display grievance officer and breach-response contact.
- [ ] Review cross-border processors and contracts.
- [ ] Display compatibility warning and emergency disclaimer in UI.
- [ ] Verify no private donor fields leak in search/match/nearby endpoints (17 tests partially cover this).
- [ ] Complete TLS/proxy hardening before collecting real data.
