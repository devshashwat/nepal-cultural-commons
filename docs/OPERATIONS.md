# Deploy, back up and restore

## First boot

Start with the [README](../README.md) commands. The reference stack runs a small single-host service. Confirm with `docker compose logs --tail=30 setup web`, `docker compose ps -a` and `curl -fsS http://127.0.0.1:8000/api/datasets/`. A setup exit of zero is expected. Never print a rendered Compose configuration containing secrets.

| Setting | Purpose |
| --- | --- |
| SECRET_KEY | Stable random Django key. Rotate if compromised and invalidate outstanding sessions |
| POSTGRES_PASSWORD, WEB_DB_PASSWORD | Separate owner and application credentials. Inject from the private environment. The initial database script runs once on an empty volume |
| WEB_PORT | Loopback port on the host, default 8000 |
| ALLOWED_HOSTS | Comma-separated hostnames without schemes or paths. Include localhost only when needed |
| CSRF_TRUSTED_ORIGINS | Exact HTTPS origins including scheme, comma-separated, where a reverse proxy needs them |
| HTTPS | Set to 1 only once HTTPS works. Enables secure cookies, HTTPS redirects and one-year HSTS for this host |
| TRUST_HTTPS_PROXY | Set to 1 only when the sole upstream proxy overwrites X-Forwarded-Proto with its verified value |
| POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER | Compose wires these as needed. Outside Compose, supply the database host and runtime user's password in POSTGRES_PASSWORD. Default database is commons and port is 5432 |
| DEBUG | Keep unset or 0 on exposed hosts |

For an existing server, set the domain and origin, then proxy TLS traffic to the loopback web port. Preserve the hostname, set the protocol header, limit bodies to 8 MiB and impose per-client throttling. An illustrative Caddy configuration follows. Replace the reserved example domain before use.

```caddy
commons.example.org {
    request_body {
        max_size 8MB
    }
    reverse_proxy 127.0.0.1:8000 {
        header_up X-Forwarded-Proto https
    }
}
```

Disable logs containing full request URLs and cookies. Do not cache application paths or serve any media directory directly. Check an account login, language switch, restricted record and upload through the proxy. Keep web and database ports off public interfaces. Configure gateway rate limits separately. No hosted account, paid service or DNS zone is provisioned by these files.

Run `docker compose exec web python manage.py check --deploy`. Django warns about HSTS subdomain inclusion and preload. These remain disabled deliberately because the operator must control all relevant subdomains and understand long-lived browser policies before enabling them. Only configured operators should use [role assignment commands](EDITORIAL.md).

## Updates

Pause incoming writes at the proxy. Take a backup, preserve the exact source revision, review database migrations and run the test suite. Rebuild with `docker compose up --build -d`. Inspect the setup job before opening traffic. The seed checks digests and preserves holds. Follow the [ingestion review](../ingestion/README.md) for new data. Never automate approval. Avoid running multiple setup jobs simultaneously. Schedule `python manage.py clearsessions` daily through the web container and review file retention manually.

On every seed, the reviewed manifests supply the creator, credit, source URL and license details for bundled media. Keep corrections to those fields in the reviewed manifests. Existing captions and access holds survive a refresh. The seed restricts previously public files under `/media/` that leave the manifests. Private submissions and their `/uploads/` derivatives are managed separately. A returning item stays restricted until authorized restoration. Use stable IDs, subjects, media types and file paths. A conflicting assignment aborts the transaction for operator review. Never assign a new ID to evade a hold. Check restored or changed records for other references to a withdrawn work.

The web container uses a read-only root, a temporary filesystem and a persistent private media volume. If credential rotation is required, change the actual role password through an authenticated administrative session as well as updating the secret store. Editing the environment file alone does not update an initialized database.

## Backup

1. Enable maintenance mode at the proxy and finish outstanding requests. Keep the database and web containers running. On a trusted host, choose an encrypted destination outside the repository.
2. From the project root run `ops/backup.sh /secure/ncc-backup-01` with a new path. The helper queries the running web service for the active PostgreSQL database and checks access to the catalogue. It supports the reference Compose server at `db:5432` with database names containing letters, digits and underscores. It saves the name in `database`, a custom PostgreSQL dump, the private media tar, checksums and the Git revision when available. Check its exit code and confirm the saved database name. Treat a partial directory as an incomplete backup. Listing the archives checks their structure. Verify recoverability with a restore drill.
3. Protect the matching code, approved manifests, keys and role assignments separately. Encrypt off-host copies, apply a retention schedule and keep a private record of withdrawals made since the backup. Resume writes. Schedule regular backups with monitoring after agreeing on retention with custodians.

For the standalone edition, stop the server and copy the SQLite database and private media directory together with the relevant source version. Store its key separately. Resume only after checking the copy.

## Restore into a fresh installation

Never run a first restore over live records. Use a different host or isolated Compose project and new volumes. Keep all inbound traffic disabled. The following procedure assumes a verified, trusted backup and matching code. Generate a fresh configuration first and keep the same database role names.

```sh
export BACKUP=/secure/ncc-backup-01
(cd "$BACKUP" && sha256sum -c SHA256SUMS)
docker compose build web
docker compose up -d --wait db
docker compose exec -T db createdb -U commons commons_restored
docker compose exec -T db pg_restore --single-transaction --exit-on-error -U commons -d commons_restored < "$BACKUP/catalog.dump"
docker compose exec -T db psql -U commons -d commons_restored -c 'SET ROLE ncc_web; SELECT count(*) FROM catalog_entity'
docker compose run --no-deps --rm -T web tar -C /app/.private/media -xf - < "$BACKUP/media.tar"
```

Use an override file to set `POSTGRES_DB: commons_restored` in **both** setup and web service environments. The DB service can keep the original maintenance database.

```yaml
services:
  setup:
    environment:
      POSTGRES_DB: commons_restored
  web:
    environment:
      POSTGRES_DB: commons_restored
```

Save it as `compose.override.yaml` next to `compose.yaml`. Run `docker compose up -d` and verify setup exits zero. Reconcile holds and erasure requests, clear restored sessions, test access with independent accounts and compare counts, export rights, file checksums and sample attachments. Switch the proxy only after review. Retain the old installation offline until rollback is no longer needed.

During an isolated restore drill, add a synthetic record and apply a hold to it in the restored database. Run the backup helper again with a fresh destination. Confirm that `database` contains `commons_restored`. Restore this second backup into another isolated installation and confirm the synthetic record and its hold survived. Keep drill data separate from live deployments.
