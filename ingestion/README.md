# Importing Wikidata metadata

The released catalogue uses selected **CC0 1.0 structured item data from Wikidata contributors**. [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) covers those statements, labels, aliases, descriptions and sitelink titles. Other namespaces and linked images, articles, maps and recordings have their own rights. The adapter never retrieves those works. See [source registry](../data/sources.json), [research notes](../DATA_SOURCES.md) and [ethics](../DATA_ETHICS.md).

## Inspect the current release

Use Python 3.12 or later from the project root. The adapter and its tests use the standard library. The website and its database are unnecessary for reading or validating the data.

```sh
python -m ingestion.wikidata audit
python -m unittest discover -s ingestion
```

[records.json](../data/records.json) is a UTF-8 array of public records. Join each directed relationship's `target` to a record's `id`. The URL on each record, claim and edge identifies its exact source revision. A fragment such as `#P495` identifies a property. Source descriptions and explicit text mentions point to the item revision. A source check means the value was present in Wikidata. It does not establish the accuracy of the underlying assertion or community endorsement.

[ingest-report.json](../data/ingest-report.json) gives retrieval times in UTC, release hashes, record counts and completeness. The first release has 101 unique records, 141 relationships and 285 claims. Claims include 154 source descriptions in English or Nepali, 86 identifiers, 28 approximate locations and 17 dates. All 101 records have at least one incoming or outgoing edge. Of these, 95 have a Nepali label and 53 have a Nepali description. Missing text remains blank. The item selection and source wording need continuing review by language and community specialists.

The initial run selected records by subject, inspected Wikidata item labels and statements and excluded ambiguous names and locations. The report counts the selected batch only. Exploratory lookups outside that batch are excluded. The source snapshot was reviewed for this release by the implementation agent. It has not undergone independent scholarly, translation or community review. [Small test excerpts](test_items.json) retain the Wikidata QIDs and source revision numbers for two CC0 items.

## Replay the exact source revisions

This optional network check uses the [linked-data interface](https://www.wikidata.org/wiki/Wikidata:Data_access) and the documented `revision` query parameter. Set `OPERATOR_URL` to a real public project or operator contact page without credentials. The replay stores responses privately under a directory named after the release hash. A missing or suppressed revision stops the run. The command checks the resulting bytes against the release digest without updating the public data.

```sh
python -m ingestion.wikidata reproduce --contact "$OPERATOR_URL"
```

## Refresh candidates

1. Check [licensing](https://www.wikidata.org/wiki/Wikidata:Licensing), [API policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines), [user agent policy](https://foundation.wikimedia.org/wiki/Policy:User-Agent_policy), [robots directives](https://www.wikidata.org/robots.txt), the registry and any open takedown requests. Identify the operator in the user agent. Automate this small curated batch only. For a large expansion, evaluate Wikimedia dumps and community consent before changing the transport.
2. Add approved QIDs and their expected English labels to [selection.json](selection.json). Set a kind and any explicit alias, excerpt, date property, administrative level, text mention or public map authorization. A display name must already be a label, alias or sitelink title. Recheck any changed label or redirected ID manually. The adapter never merges different QIDs by similar spelling.
3. Fetch into the private cache and compare the candidate output with the current release.

```sh
python -m ingestion.wikidata fetch --contact "$OPERATOR_URL"
diff -u data/records.json .private/wikidata/staged.json
```

The adapter reads one item at a time, leaving at least 1.5 seconds between requests. It honors the explicit EntityData exception to the Special namespace block, checks each path and stops on redirects, unexpected results or throttling. A 429 or 503 stops the run and stores a cooldown, respecting `Retry-After`. Cached responses support `If-Modified-Since` and HTTP 304. A lower revision number is refused. On failure review the private request log and retry only after the source permits. Never work around access restrictions.

`python -m ingestion.wikidata stage` regenerates candidates offline after a selection change if all relevant source files are cached. The cache, staging file, request log and review log live in `.private/wikidata` by default. Use `--cache PATH` before the subcommand to relocate them. Restrict this directory to the import operator, outside web roots and Git. It may include unselected raw source fields. Remove expired raw material under your retention policy.

For scheduled incremental checks, set the operator URL and the project directory in the host scheduler. For example, a monthly cron entry on Linux can run the following command. Replace the paths with those on the host. Keep one job per source and monitor its exit status. No refresh job is installed automatically.

```cron
17 3 1 * * cd /srv/nepal-cultural-commons && flock -n .private/wikidata.lock .venv/bin/python -m ingestion.wikidata fetch --contact "$OPERATOR_URL"
```

## Review and install

Check every changed assertion, the exact identity of both endpoints of each new link, alternative interpretations, dates, community requests, map safety and rights. A public source can still contain inappropriate material. Exclude it from selection. Re-stage after changes. The checksum printed by staging binds the decision to that snapshot. It checks integrity only. Record reviewer identity separately in the release history. Only a reviewer with release access should perform this step. Do not schedule publication.

```sh
python -m ingestion.wikidata release --approve "$REVIEWED_SHA256"
python -m ingestion.wikidata audit
python manage.py seed
```

Release re-normalizes the cache, compares the reviewed result and checksum, writes the snapshot and report, and logs the decision. Commit the related files together after review. The Django command requires a migrated database. It installs new records, retains local restrictions and edits, and lists existing records with newer upstream revisions for separate editorial handling. An unchanged release produces no additional records. A removal from the source list alone does not take down an installed record. Use the moderation process as well.

## Interpretation and scope

- Names use NFC and normalized whitespace. Matching duplicate spellings uses Unicode case folding. Other labels may include Nepal Bhasa, Maithili, Bhojpuri and Awadhi. English summaries come from Wikidata descriptions or contiguous excerpts with initial capitalization and final punctuation. Nepali descriptions are selected directly from Wikidata. No generated translation is substituted.
- The adapter selects named properties and best-ranked values. It skips deprecated, unknown and qualified statements except administrative links carrying a single start date, retained in scope. The snapshot is a narrow view of the source. Consult the full revision for conflicting statements, qualifiers and underlying references.
- `date` on ordinary source claims and links gives the revision date. Calendar claims preserve the stated year, month or day. Only explicitly selected inception, event or start dates supply the timeline year. The adapter rejects approximate, ambiguous or non-Gregorian timeline inputs.
- A small set of links uses explicit text in a source description. Each mapping records the language and matched words. For instance, the Nepali description of [Indra Jatra](https://www.wikidata.org/wiki/Q301339) mentions the Kathmandu Valley. Such links express associations with a place or some members of a community. They cannot define membership, exclusivity or territorial rights.
- Administrative filters follow cited location links. The 28 selected public map points span seven provinces, 14 districts and 14 municipalities. Coordinates are rounded to 0.01 degrees. Some markers consequently overlap. Never use this rounding rule to publish a sensitive location. Omit such records. People, communities and languages are ineligible for map coordinates.
- For another institution, add a separate adapter with an independently reviewed scope, rights check, access policy, identifiers, validation and tests. Mapping metadata into a common schema does not transfer reuse permissions. Source registry entries alone never authorize harvesting.
