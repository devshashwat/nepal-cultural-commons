# Nepal Cultural Commons • नेपाल सांस्कृतिक ज्ञानकोश

The first release is a limited public catalogue. No claims of community endorsement, cultural completeness or human translation review. Release requires evidence in the repository.

## Milestones
- [x] Inspect Cloud, GitHub identity, Docker and PostgreSQL availability. Compare Arches, Wikibase and Mukurtu before choosing the framework.
- [x] Investigate source terms, including UNESCO inventory and community protocols. Record access failures. Only approved open facts and individually reviewed media may ship.
- [x] Model scoped citations, linked records, versions, restricted access, multilingual names and reviewed import batches. Test idempotence.
- [x] Build bilingual museum pages, search, graph, atlas, timelines, collections, datasets and public API.
- [x] Exercise account, contribution, consent, takedown, private storage and moderation boundaries.
- [x] Inspect real desktop and mobile renders, run automated checks, PostGIS and production builds. Fix observed defects.
- [x] Document deployment and restoration. Audit release contents before publishing Git history. Verify hosting and record any external blockers.

## Design and release gates
[Arches](https://www.archesproject.org/) models complex heritage inventories. [Wikibase](https://wikiba.se/) supports federated statements and references. [Mukurtu](https://mukurtu.org/) centers community protocols. Borrow those concepts in a Django LTS monolith for one authentication, review and ingestion boundary, with PostgreSQL and local media storage. Django includes sessions, permissions, forms and migrations. Introducing a separate Next.js application would duplicate data boundaries for this first collection. No graph service or mandatory AI account. Use progressively enhanced HTML and local assets.

Institutional resources default to links. Review sample statements and licensing independently of network success. Never equate an import with community verification. Keep sensitive data out of search, maps, revisions, APIs, prompts and downloads. Record test evidence, counts and deferred work at release.

## Implementation outcome

- The recorded [architecture](ARCHITECTURE.md) now runs in both the standalone and production profiles. The [import audit](data/ingest-report.json) records 101 selected QIDs. The [rights register](DATA_LICENSES.md) covers images, audio, maps and fonts separately.
- The [verification log](docs/VERIFICATION.md) records the database, browser, accessibility and restoration checks. The authenticated Cloud demo runs the standalone profile. The Docker stack also passed with PostGIS and a separate runtime role.
- The public repository starts from a clean source snapshot with 14 reviewed images and two recordings. The public website serves the read-only catalogue. See [the static build guide](pages/README.md).
- Independent translation and scholarly validation, community governance appointments, wider ingestion, restricted protocol groups and pre-launch operational checks remain open in the [roadmap](ROADMAP.md).
