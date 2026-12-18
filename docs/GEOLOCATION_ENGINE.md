# Geolocation Engine

Location is the most sensitive field in BLOODLINK. The rules are enforced in `apps/geolocation/services.py` and `apps/donor_discovery/repositories.py`:

1. Exact coordinates are never returned to another user.
2. Coordinates are snapped to a coarse grid before leaving the API.
3. Geocoding is optional; the list-based experience works without it.

## Distance calculation

`haversine_km(lat1, lon1, lat2, lon2)` computes the great-circle distance (Earth radius 6371.0088 km). It is used by the portable repository and by nearby-request search.

## Coordinate obfuscation

`obfuscate_coordinates(latitude, longitude, radius_m=None)` snaps coordinates to a grid of `LOCATION_OBFUSCATION_METRES` (default **500 m**):

- Latitude step: `radius_m / 111000`.
- Longitude step: `radius_m / (111000 * cos(latitude))`, with a floor to avoid division blow-ups near the poles.
- Result is rounded to 4 decimal places.

The search projection returns only this snapped pair as `approximate_coordinates`, plus a rounded `approx_distance_km`. Raw donor lat/long stays server-side.

## Two search backends

`get_repository()` in `apps/donor_discovery/repositories.py` chooses a strategy:

| Condition | Repository |
| --- | --- |
| `USE_POSTGIS=true` and PostGIS detected | `PostGISDonorDiscoveryRepository` |
| Otherwise | `RelationalDonorDiscoveryRepository` |

Detection runs `SELECT 1 FROM pg_extension WHERE extname='postgis'`. Positive results are cached for 5 minutes; negative results for only 10 seconds so a transient connection failure cannot disable PostGIS for long. Any database error logs a warning and falls back.

### PostGIS path (primary in production)

Migration `apps/donors/migrations/0002_postgis_spatial_index.py`:

- Creates the `postgis` extension if missing (PostgreSQL only).
- Adds `location_geom geometry(Point, 4326)` as a **generated stored column** from `longitude`/`latitude` (so it cannot drift).
- Adds a GiST index `donors_donorprofile_geom_gist`.

Queries use `ST_DWithin(geography)` for the radius filter and `ST_Distance(geography)` for ordering, exploiting the index. On non-PostgreSQL databases the migration is a no-op.

### Relational fallback

Pure ORM: an indexed latitude/longitude bounding box narrows candidates, then exact haversine filtering is applied in Python. It works on SQLite and any PostgreSQL without PostGIS, at the cost of scanning the candidate box.

## Geocoding

`get_geocoding_provider()` returns:

- `NominatimGeocodingProvider` when `GEOCODER_URL` is set (optional OSM adapter, 4 s timeout, `countrycodes=in`).
- `OfflineGeocodingProvider` otherwise (returns no results; city search still works by donor centroid).

Geocoder failures are logged and return an empty list; they never break the request flow.
