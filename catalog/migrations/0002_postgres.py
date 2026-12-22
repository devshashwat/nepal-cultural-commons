"""PostGIS and search accelerators. Local offline SQLite uses portable coordinates."""

from django.db import migrations

SQL = [
    "CREATE EXTENSION IF NOT EXISTS pg_trgm",
    "CREATE EXTENSION IF NOT EXISTS postgis",
    "CREATE INDEX entity_names_trgm ON catalog_entity USING gin (name gin_trgm_ops, name_ne gin_trgm_ops)",
    "CREATE INDEX entity_location ON catalog_entity USING gist (ST_SetSRID(ST_MakePoint(lon,lat),4326)) WHERE lat IS NOT NULL",
    """CREATE INDEX entity_document ON catalog_entity USING gin (
    to_tsvector('simple'::regconfig, coalesce(name,'') || ' ' || coalesce(name_ne,'') || ' ' ||
    coalesce(description,'') || ' ' || coalesce(description_ne,'')))""",
]


def apply(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        for statement in SQL:
            schema_editor.execute(statement)


def reverse(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        for name in ["entity_names_trgm", "entity_location", "entity_document"]:
            schema_editor.execute("DROP INDEX IF EXISTS " + name)


class Migration(migrations.Migration):
    dependencies = [("catalog", "0001_initial")]
    operations = [migrations.RunPython(apply, reverse)]
