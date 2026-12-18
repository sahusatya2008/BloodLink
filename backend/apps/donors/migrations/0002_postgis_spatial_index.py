"""Add a GiST-indexed geometry column for PostGIS-backed proximity search.

The column is generated from the donor's stored approximate latitude/longitude,
so it can never drift from the canonical values. The operation is a no-op on
non-PostgreSQL databases; those use the portable repository automatically.
"""
from django.db import migrations


def enable_spatial_search(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute("CREATE EXTENSION IF NOT EXISTS postgis")
        cursor.execute(
            """
            ALTER TABLE donors_donorprofile
            ADD COLUMN IF NOT EXISTS location_geom geometry(Point, 4326)
            GENERATED ALWAYS AS (
                ST_SetSRID(
                    ST_MakePoint(longitude::double precision, latitude::double precision),
                    4326
                )
            ) STORED
            """
        )
        cursor.execute(
            "CREATE INDEX IF NOT EXISTS donors_donorprofile_geom_gist "
            "ON donors_donorprofile USING GIST (location_geom)"
        )


def disable_spatial_search(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute(
            "DROP INDEX IF EXISTS donors_donorprofile_geom_gist"
        )
        cursor.execute(
            "ALTER TABLE donors_donorprofile DROP COLUMN IF EXISTS location_geom"
        )


class Migration(migrations.Migration):
    dependencies = [
        ("donors", "0001_initial"),
    ]

    operations = [migrations.RunPython(enable_spatial_search, disable_spatial_search)]
