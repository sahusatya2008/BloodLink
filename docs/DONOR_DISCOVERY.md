# Donor Discovery

Public, consent-gated search implemented by `apps/donor_discovery`:

- `views.py` – HTTP layer (`GET /api/v1/donors/search/`, `GET /api/v1/donors/metadata/`).
- `services.py` – filtering orchestration, ranking and privacy projection.
- `repositories.py` – interchangeable PostGIS / relational query strategies.

## Eligibility gates

A donor appears in results only when **all** of the following hold:

- `consent_to_discovery = true` and the profile is not deactivated.
- The owning user is active and not suspended.
- Availability matches the requested state (default `available`).
- Coordinates are present and within the requested radius.

`ConsentService.set_consent(user, "donor_discovery", False)` writes the profile flag, so revocation excludes the donor from the very next search. This is covered by a test.

## Filters

| Parameter | Behaviour |
| --- | --- |
| `latitude`, `longitude` | Optional when `city` is given. Without them, city search is a plain text match and distance is unavailable. |
| `radius_km` | Default 25, capped at `MAX_SEARCH_RADIUS_KM` (100). |
| `blood_group` | Matching group code(s). |
| `use_compatible_groups` | Expands to educational compatible donor groups (requires a group; informational only). |
| `city`, `district`, `state` | Case-insensitive contains filters. |
| `availability` | Defaults to `available`. |
| `verification_status`, `verified_only` | Trust indicators, never medical eligibility. |
| `notification_consent` | Only donors who accept notifications. |
| `preferred_contact_method` | Contact preference. |

## Ranking (explainable, deterministic)

```
proximity  = max(0, 1 - distance_km / radius_km)
recency    = 0.15 if availability confirmed within 7 days else 0.05 (or 0)
verification = 0.15 if donor is verified
consent    = 0.10 if the donor accepts notifications

score = 0.50 * proximity + recency + verification + consent
```

The factors are returned with each result (`ranking_factors`) so the ordering is auditable. No medical-eligibility signal is used.

## Result projection (what the client receives)

```json
{
  "donor_id": "uuid",
  "donor_identifier": "BLD-XXXXXXXXXX",
  "display": "Asha D.",
  "blood_group": "O+",
  "approx_distance_km": 2.4,
  "locality": "Baner",
  "city": "Pune",
  "availability": "available",
  "verification_indicator": "verified",
  "contact_request_available": true,
  "approximate_coordinates": { "latitude": 18.5204, "longitude": 73.8567 },
  "ranking_factors": { "proximity": 0.9, "recent_availability": 0.15, "verified": true, "notification_consent": true },
  "note": "Potential donor only - medical eligibility is not established."
}
```

Never included: email, phone, exact coordinates, street address, password data.

`approx_distance_km` and `approximate_coordinates` are `null` when the donor
has not shared coordinates (possible in city-only search); the response then
sets `distance_available: false`. Donors without coordinates are only reachable
by text-based city/district/state search, never by radius search.

Every response also carries the compatibility warning (`disclaimer`).

## Throttling and caching

- `DonorSearchView` enables DRF's `ScopedRateThrottle` with scope `search`.
- `cached_metadata()` caches non-sensitive aggregate counts for 120 seconds.

## Contact flow

Search results are intentionally not directly contactable by phone/email. A signed-in user must send a contact request addressed to the donor's **user account**, which the donor accepts or declines in `/api/v1/messages/contact-requests/`. Only then is a conversation created.

## Medical safety

Blood-group compatibility in this platform is educational reference data (ABO/Rh). It never establishes transfusion compatibility or donor eligibility. The mandatory warning is attached wherever compatibility appears.
