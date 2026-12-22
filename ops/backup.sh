#!/bin/sh
# Run from the project root after pausing writes. Never put these copies in Git.
set -eu
umask 077
dest="${1:?Supply a new secure backup directory}"
# The restore procedure can move the app to a different database on this server.
# Ask Django's live connection and fail if the application tables are missing.
database="$(docker compose exec -T web python manage.py shell -v 0 -c '
from django.db import connection
if connection.settings_dict["HOST"] != "db" or connection.settings_dict["PORT"] != "5432":
    raise SystemExit("Backup requires the Compose database service")
with connection.cursor() as cursor:
    cursor.execute("SELECT current_database(), EXISTS (SELECT 1 FROM catalog_entity)")
    print(cursor.fetchone()[0])
')"
case "$database" in
    ''|*[!a-zA-Z0-9_]*) echo "Unexpected database name" >&2; exit 1 ;;
esac
mkdir -m 700 "$dest"
printf '%s\n' "$database" > "$dest/database"
docker compose exec -T db pg_dump --format=custom --username=commons --dbname="$database" > "$dest/catalog.dump"
docker compose exec -T web tar -C /app/.private/media -cf - . > "$dest/media.tar"
docker compose exec -T db pg_restore --list < "$dest/catalog.dump" >/dev/null
tar -tf "$dest/media.tar" >/dev/null
if git rev-parse HEAD >/dev/null 2>&1; then git rev-parse HEAD > "$dest/version"; fi
(cd "$dest" && sha256sum database catalog.dump media.tar > SHA256SUMS)
