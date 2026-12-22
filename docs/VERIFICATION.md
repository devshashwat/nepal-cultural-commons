# Pilot verification

The original implementation checks used a development collection. The public candidate uses a narrower media selection. Re-run [the automated checks](../README.md) on a new host. Tests use isolated databases. The release database contains no fabricated examples or test accounts.

| Check | Observed result |
| --- | --- |
| Catalogue import | The approved snapshot installed 101 entities, 285 claims, 141 directed relationships, 14 images and two recordings. Repeated installation retained counts and active restrictions. All 101 records have an incoming or outgoing edge. |
| Data integrity | Offline audit passed against the selected item and release hashes. The records have revision links. The seed checked SHA-256 on each media derivative or recording and required individual licenses. |
| Automated suite | The public candidate has 45 tests covering ingestion, API behavior, editorial controls, atlas privacy and catalogue integrity. Three regression tests address rights updates. The earlier 42-test suite also passed on PostgreSQL 17 with PostGIS. |
| Browser | Playwright and Chromium visited 19 routes at 1366, 390 and 320 CSS pixels. No horizontal overflow, console errors or failed navigation in the checked states. English and Nepali, audio playback, search, record and graph traversal, clustering and map filters were exercised. A separate trial in a temporary database exercised registration, mobile submission, desktop review and approval. |
| Accessibility | axe-core checked WCAG 2.0 and 2.1 A and AA rule tags at 1366 and 390 pixels on those routes without violations. This does not certify accessibility. Screen-reader and moderated testing in both languages are still needed. |
| Links | A crawl of local page, asset and form destinations covered 990 distinct paths and query combinations. The language switch accepts POST only and correctly returned 405 to a GET. Browser tests exercised its normal form. External institutional access limits are documented separately. |
| API | Four exports, privacy and license exclusions, revalidation, pagination and rate checks passed. OpenAPI schema checks covered 14 response representations. The Python and JavaScript clients both traversed a multi-page Nepali query. Local inference provider responses were simulated. |
| Build | Ruff check and format, mypy, migration consistency, static collection, Docker image, Compose bootstrap and repeated setup passed. The build in this proxied workspace used the host CA bundle as an ephemeral BuildKit secret for pip. No proxy credentials or CA certificates shipped in the image. |
| Database and recovery | The application account lacked superuser, role creation, database creation and public schema creation. A custom database dump restored into a separate PostgreSQL database. The application role counted 101 records, 141 links and the development media rows there. Media tar integrity was checked. No real user-submitted originals were present in this drill. Rehearse backup after a database switch before production use. |

The pilot has not received an independent privacy assessment, accessibility certification, community endorsement, model quality evaluation, production load test or a public hosting availability review. The GitHub Actions definition is included. Consult the repository Actions tab for hosted CI status.
