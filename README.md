# Nepal Cultural Commons
## नेपाल सांस्कृतिक ज्ञानकोश

**[Open the website](https://nepal-cultural-commons.shashwatdevmishra.chatgpt.site/)** · [नेपाली](https://nepal-cultural-commons.shashwatdevmishra.chatgpt.site/ne/) · [Browse all records](https://nepal-cultural-commons.shashwatdevmishra.chatgpt.site/search/) · [Cultural atlas](https://nepal-cultural-commons.shashwatdevmishra.chatgpt.site/atlas/) · [Downloads](https://nepal-cultural-commons.shashwatdevmishra.chatgpt.site/datasets/)

The public website is a read-only snapshot. The full Django application in this repository adds contributor accounts, moderated proposals, protected uploads, editorial review and a queryable API. The [static edition guide](pages/README.md) shows how to rebuild the public site or an offline copy.

Explore Nepal’s cultural heritage in English and Nepali. Start with a name in either script, open a cited record, follow a relationship, or find a place on an offline map. Contributors can propose a change, add another interpretation and ask for a record to be withheld.

This independent pilot collects selected public metadata. It has no institutional mandate. The source checks establish what a particular source says. Independent scholarly and community review is still needed. Nepali interface copy and editorial captions are drafts.

**नेपालका भाषा, सङ्गीत, परम्परा र सांस्कृतिक सम्पदाको साझा ज्ञानकोश।** यो सीमित प्रारम्भिक सङ्ग्रह हो। स्थानीय समुदाय र सम्बन्धित विज्ञबाट समीक्षा हुन बाँकी छ।

## Explore the first collection

- [101 Wikidata records](data/records.json), including 95 Nepali names and 53 Nepali descriptions. The [import report](data/ingest-report.json) counts 285 statements and 141 directed links. Each item has a pinned source revision.
- [14 images](docs/MEDIA.md) and [two pronunciation recordings](docs/AUDIO.md) from Wikimedia Commons, with separate licenses. No music was copied from streaming platforms.
- [28 approximate locations and four explicit place associations](docs/ATLAS.md). The timeline includes 17 records with event or inception years.
- [29 source and policy entries](DATA_SOURCES.md). These include sources available for reference only. UNESCO’s national inventory targets are separate from this collection.

## Run with Docker Compose

Use Docker Engine with Compose v2 and Python 3.12 or newer. From the root of a fresh checkout or extracted release, run the following commands. A Git bundle can be cloned with `git clone nepal-cultural-commons.bundle nepal-cultural-commons`.

```sh
python3 ops/configure.py
docker compose up --build -d
docker compose ps -a
```

The configuration command creates a private `.env` and refuses to overwrite one. Wait for `setup` to exit with status 0. Visit [the local application](http://127.0.0.1:8000/) or [the dataset index](http://127.0.0.1:8000/api/datasets/). Set `WEB_PORT` in `.env` to use another port. Start and stop with `docker compose up -d` and `docker compose stop`. Keep both named volumes. The installation includes PostgreSQL 17, PostGIS, a restricted application role and local file storage. No external map keys, cloud accounts or AI services are required.

For public hosting, read [deployment and restoration](docs/OPERATIONS.md) and [security](SECURITY.md) first. The local profile binds to loopback and expects a TLS reverse proxy for external use.

## Run without containers

Python 3.12 on Linux is the reference environment. These commands start the standalone SQLite edition. Full-text ranking, trigrams and spatial indexes require PostgreSQL.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed
python manage.py collectstatic --noinput
gunicorn --no-control-socket --bind 127.0.0.1:8000 --threads 4 catalog.wsgi:application
```

For local editing, use `DEBUG=1 python manage.py runserver 127.0.0.1:8000` instead of Gunicorn. Django reads exported environment variables. Compose reads `.env` itself. The standalone edition generates a private local key when none is supplied.

## Try a complete workflow

1. Search for **मादल**, then open Madal and follow its connections. Try the atlas, filter by a province and compare the result with the list.
2. Open **Media → Audio**, listen to a pronunciation and check its source and license. Visit **Research → Datasets & API** for CSV, JSON, JSON-LD and GeoJSON.
3. Register a pseudonym at `/register/` and propose a sourced statement on a record. Register a separate reviewer in another browser session. With an authorized operator, grant that account the reviewer role using `docker compose exec web python manage.py commons_access USERNAME reviewer` or `python manage.py commons_access USERNAME reviewer` locally.
4. Open `/review/` as the reviewer. Review the evidence, discuss the submission and decide. Approved changes appear in the record history. A contributor cannot approve their own work. Use a disposable development database for trials and never submit fictitious records to a public instance.

Anyone can request a correction, restriction or removal at `/contribute/` without signing in. See [community protocols](DATA_ETHICS.md), [editorial roles](docs/EDITORIAL.md) and [governance](GOVERNANCE.md).

## Develop and verify

```sh
python -m pip install -r requirements-dev.txt
ruff format --check .
ruff check .
mypy catalog ingestion tests
python manage.py makemigrations --check --dry-run
python -m ingestion.wikidata audit
python manage.py test
```

Use a separate test installation for browser checks. Install Node.js with npm, then run these commands with the seeded app already running. The browser suite tests navigation, accessibility, playback, filters and both languages. `CHROMIUM` can select an installed executable.

```sh
npm install --no-save --ignore-scripts axe-core@4.14.1
python -m playwright install chromium
NCC_URL=http://127.0.0.1:8000 python -m tests.browser
```

See [CI](.github/workflows/ci.yml), [test evidence](docs/VERIFICATION.md), [architecture](ARCHITECTURE.md), [API and clients](docs/API.md), [import guide](ingestion/README.md), [contribution guide](CONTRIBUTING.md), [code of conduct](CODE_OF_CONDUCT.md), [implementation log](IMPLEMENTATION_PLAN.md) and [roadmap](ROADMAP.md).

## Rights

Original software uses [Apache 2.0](LICENSE). Structured Wikidata facts and original open metadata use CC0. Media, maps, typography and libraries carry their own terms. Retain [rights and attribution](DATA_LICENSES.md) with redistributed copies and consult the [source registry](data/sources.json) before proposing an import.
