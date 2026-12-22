# Nepal Cultural Commons API

The public catalogue is available at `/api/`. It accepts GET and HEAD without a token. The [OpenAPI 3.1.1 description](../public/openapi.json) is served at `/static/openapi.json`. The API exposes the same public records to all callers, including signed-in editors. Submit changes through the moderated contribution interface.

## First query

Set `NCC_URL` to the origin of your installation. These commands work with a local Django server on port 8000.

```sh
export NCC_URL=http://127.0.0.1:8000
curl -fsSG "$NCC_URL/api/search/" --data-urlencode 'q=नेपाल' --data-urlencode 'page_size=5'
curl -fsS "$NCC_URL/api/datasets/"
curl -fsS "$NCC_URL/api/export/?format=json" -o commons.json
python docs/clients/search.py 'नेपाल'
node docs/clients/search.mjs 'Nepal'
```

The [Python](clients/search.py) and [JavaScript](clients/search.mjs) examples follow pagination and preserve source and license information. They use only standard libraries.

## Resources

| Path | Contents | Optional selectors |
| --- | --- | --- |
| `/api/entities/` and `/api/search/` | Published records, alternate names, source, license and dates | Record filters |
| `/api/entities/{id}/` | One record, claims, incoming and outgoing links, media credits | Replace `{id}` with the exact stable identifier from a list |
| `/api/places/` | Published records that have a public coordinate pair | Record filters |
| `/api/relationships/` | Directed public relationships with evidence | `entity` matches either end, `predicate` matches the exact predicate |
| `/api/media/` | Source URLs, creators, credits and media licenses | `entity`, `kind` |
| `/api/revisions/` | Publication summaries, newest first | `entity` |
| `/api/sources/` | Source registry, rights and ingestion strategy | Pagination |
| `/api/datasets/` | Current reusable metadata counts, rights and downloads | None |
| `/api/export/` | Unpaginated metadata snapshot | Record filters, `format` |
| `/api/answer/` | Up to five cited excerpts, or an explanation of insufficient evidence | Requires `q`. Accepts other record filters and optional `semantic=1` |

**Record filters.** Use `q` for Unicode names, alternative spellings, descriptions, identifiers and public claims. Use up to 180 characters and ten words. PostgreSQL adds text ranking and trigram matches. Combine exact `kind`, `source`, `province`, `district` and `municipality` values from the records. The inclusive `from` and `to` year filters omit undated material. Years are signed integers between −9999 and 9999.

**Pagination.** Lists return `count`, `page`, `page_size`, `next`, `previous` and `results`. Pages start at one. The default size is 20 and the maximum is 100. Follow the relative `next` URL until it is null. Publications can change between requests. Use a snapshot for reproducible analysis and retain the download date and ETag.

**Evidence.** `url` points to source evidence and `path` to a local record. For descriptions, use `description_url` and `description_ne_url` when quoting text. These fields track approved edits and fall back to the original record source. A statement has its own evidence URL and may have additional `citations` with source IDs, URLs and locators. Inspect each statement's date, verification, scope and uncertainty. An empty field means no value was supplied. A record date can refer to inception or an event. Points represent documented associations and should never be interpreted as exclusive territory.

## Rights and snapshots

All four downloads omit private and pending records, records without evidence URLs, records carrying Traditional Knowledge labels and any license other than CC0-1.0. This policy is intentionally narrower than public visibility. Claims and edges inherit the metadata grant of their parent record. Keep citations, community credit and source links with reused data. External works and audiovisual files retain their own rights. Consult [data licenses](../DATA_LICENSES.md) and [community protocols](../DATA_ETHICS.md) before reuse.

| `format` | Representation |
| --- | --- |
| `json` (default) | UTF-8 `{license, results}` with multilingual names, statements and outgoing links. Every target is in the same download. |
| `jsonld` | Embedded [JSON-LD 1.1](https://www.w3.org/TR/json-ld11/) context and graph. [DCMI Metadata Terms](https://www.dublincore.org/specifications/dublin-core/dcmi-terms/) describe titles, identifiers, relations, sources and rights. Schema.org Claim nodes carry evidence and qualifications. |
| `csv` | One row per record, UTF-8, header row and JSON array in the names field. Text beginning with a spreadsheet formula trigger receives an apostrophe. Use JSON for exact text and relationships. |
| `geojson` | [RFC 7946](https://datatracker.ietf.org/doc/html/rfc7946) FeatureCollection with WGS84 points ordered longitude then latitude. Only records with public coordinates are included. |

The service assembles these snapshots on demand in memory for the current small collection. Review download capacity and move to a controlled snapshot worker before processing large collections. For a withdrawal, refresh any downstream copies and remove superseded material. The server cannot revoke downloaded files.

## Operational behavior

The application limits requests by socket client IP per worker and minute. Ordinary API routes share a limit of 120. The answer route has a separate limit of 10. A reverse proxy may group callers under one address. Set up a trusted edge limiter before scaling across workers. Respect `Retry-After` and back off on 429.

For read requests, keep the returned ETag and send it as `If-None-Match`. The application checks current access on every request before returning 304. Answers and errors use `no-store`. Never include sensitive information in query strings. Browser histories and upstream services may retain URLs.

| Status | Handling |
| --- | --- |
| 400 | Check page number, page size, year, format and query length. |
| 404 | No public record is available for that identifier. |
| 405 | Use GET or HEAD. Unsafe requests may also fail Django's CSRF check. |
| 429 | Wait 60 seconds before retrying. |
| 503 | Local inference is unavailable. Remove `semantic=1` to use ordinary retrieval. |

## Optional local retrieval

The default answer endpoint uses ordinary catalogue search and returns quoted descriptions with numbered links in `evidence`. It reports `insufficient` for no usable evidence. If retrieved records carry public uncertainty notes on claims or reusable links, it reports `uncertain` and supplies up to 20 qualifying statements. This conservative check depends on annotations. It cannot detect every disagreement. The endpoint never writes to the catalogue.

To enable semantic queries, run a trusted local embedding server in the application's network namespace, choose a model permitted for your use, and configure the application process.

| Variable | Behavior |
| --- | --- |
| `NCC_MODEL_PROVIDER` | `ollama` by default, or `openai` for a compatible local HTTP service |
| `NCC_MODEL_URL` | Defaults to `http://127.0.0.1:11434`. Accepts loopback HTTP origins only. |
| `NCC_EMBED_MODEL` | Locally available embedding model name. Unset by default. |
| `NCC_CHAT_MODEL` | Optional local model supporting JSON output for extractive retrieval-augmented generation. |

After restarting, request `/api/answer/?q=Nepal&semantic=1`. Only eligible CC0 descriptions enter the model prompt. Local [Ollama embeddings](https://docs.ollama.com/api/embed) or OpenAI-compatible embeddings are compared by cosine similarity. The service considers at most 256 records after filtering, retains at most five above a 0.45 threshold, and limits each description sent to 512 characters. This threshold is a heuristic requiring evaluation with local speakers. An optional [chat model](https://docs.ollama.com/api/chat) selects excerpt indices from the retrieved candidates. The server validates those indices and renders the original passages. Untrusted generated prose is discarded.

No model weights are included. Review license terms and local server logging before enabling inference. The automated tests stub both provider protocols. They verify access controls and grounding, without assessing the quality of any model or language.
