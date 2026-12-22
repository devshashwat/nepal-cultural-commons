# Architecture and decision record

## System boundary

A single Django application owns HTML views, authentication, editorial transactions, ingestion commands and a read-only HTTP API. The browser receives server-rendered HTML plus small local scripts. Search, category navigation, evidence, graph traversal, the timeline and map list work without a JavaScript framework. A deployment needs one database, a private filesystem and a reverse proxy for public TLS. No visitor analytics or external font or tile requests are configured.

```text
Browser / API client → TLS proxy → Gunicorn → Django
                                               ├─ public querysets → PostgreSQL + PostGIS
                                               ├─ moderation → proposals, audit, revisions
                                               ├─ file gate → private originals and derivatives
                                               └─ optional excerpts → loopback models

Wikidata → policy and rate checks → private stage → release review → CC0 snapshot
Commons file pages → per-work rights review → checked media manifests
Approved snapshot + manifests → transactional seed → catalogue
```

## Why these choices

| Decision | Reason and tradeoff |
| --- | --- |
| A focused monolith | [Arches](https://www.archesproject.org/) provides heritage resource models and GIS. [Wikibase](https://wikiba.se/) has collaborative statements, references and federation. [Mukurtu](https://mukurtu.org/) foregrounds Indigenous authority and cultural protocols. This small installation needs relational claims, linked identifiers and immediate holds. Operating all three platforms or customizing a general collection system would increase maintenance. Institutions needing detailed protocol networks should evaluate Mukurtu directly. |
| Django LTS and progressive enhancement | A [Next.js](https://nextjs.org/docs) and TypeScript frontend would help a large client application. Python already runs the import adapter. Django makes one permission model, form validation, session and migration system available to every route. HTML, local CSS and small scripts avoid a separate application build. Mypy checks Python and browser tests cover interactions. |
| PostgreSQL, PostGIS, SQLite | Production supports full-text and trigram matching plus spatial indexing of public point coordinates. The map currently reads a small filtered point set. SQLite keeps single-machine demos operable offline with Unicode substring matching. It lacks PostgreSQL ranking and is unsuitable for many concurrent writers. |
| Relational links | Foreign keys, direction, predicates, source URLs and scopes answer one-hop queries without graph infrastructure. Traversal rechecks both endpoints at every hop. Consider recursive SQL before adding another service. |
| Local storage and Django sessions | Avoid a paid identity service and object store. Runtime uploads sit outside static roots. Access is checked before serving a reviewed derivative. Horizontal scaling would require shared private storage, quota management and a shared rate counter. |
| Leaflet and bundled geography | The [atlas decision](docs/ATLAS.md) favors a portable dataset and accessible list. MapLibre and vector tiles become useful at larger map scales. Generalized polygons never assign a cultural identity. |
| Optional retrieval | Search uses indexed names, aliases, text and approved claims. An optional loopback provider ranks eligible passages and may select citations. At this scale computing similarity on demand avoids a persistent embedding index. Introduce pgvector only with measured need, an evaluation set and withdrawal-aware invalidation. |

## Logical model

- `Entity` has a stable QID or generated Commons ID. Its kind is a string controlled by an extensible bilingual vocabulary in `catalog/models.py`. Add a kind by updating the vocabulary, display mapping and import selection policy. Predicates are open strings. New categories and relationships do not need new tables.
- `Name` stores other language codes, variant spellings and links. English and Nepali names and summaries are cached on the entity for display. A public edit preserves a dated claim. The current summary points to matching approved evidence. Metadata search treats original names independently of interface language.
- `Claim` and `Relationship` share a source URL, predicate, recording time, date text, verification, scope, access and uncertainty. `Citation` extends either with more references, enforced by a database constraint. Alternatives coexist. Dates on imported descriptions may be source revision dates. Timeline years are separate.
- `Source` stores provider and rights details. `ImportBatch` records the digest and actual installed totals. The release seed is additive. A changed upstream revision is held for human review. Deleting a row from a release manifest does not delete an installed record.
- `Media` describes an image, recording, video, PDF, text, external catalogue item or IIIF link. The public player handles local authorized audio and video. Non-playable documents and IIIF link to the institution. This release includes images and audio. A full IIIF viewer, AV upload review and document conversion are deferred.
- `Proposal` and `EditorialEvent` contain private payloads, consent, actors, decisions and discussion. `Revision` is a public-safe publication summary, not a dump of private proposals. Review checks role, author, access, freshness and consent inside database transactions. Existing source revisions and approved claims preserve evidence. A point-in-time reconstruction of every database field is outside the current model.

## Interoperability and safety

The [JSON-LD export](docs/API.md) uses Dublin Core and Schema.org with persistent source identifiers. A future CIDOC CRM mapping could distinguish place (E53), event (E5) and information object (E73). The project makes no claim of a lossless CRM mapping. IIIF links require independent review of underlying canvas rights.

Business authorization is in Django. PostgreSQL grants separate schema ownership from runtime access. There is no per-user PostgreSQL row-level security. Never give a researcher the application database credentials. Use the public API. Static frontend assets contain no entity files or database dumps. The Git repository does include the openly licensed seed and cannot retract downloaded copies. See [security](SECURITY.md), [dependencies](docs/DEPENDENCIES.md) and [operations](docs/OPERATIONS.md).
