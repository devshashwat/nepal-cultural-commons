# Dependency register

The checked runtime versions are in [requirements.txt](../requirements.txt) and tools in [requirements-dev.txt](../requirements-dev.txt). Review those pins before upgrading. The checks below used distribution metadata, packaged license files, upstream project documentation and working installations. Some hosted manuals refused direct retrieval, so the corresponding upstream repository documentation was used. Review downstream packaging and native library notices before redistributing a binary image.

| Component | License | Role and upstream reference |
| --- | --- | --- |
| Python 3.12 | PSF | [Runtime](https://www.python.org/downloads/) in a Debian slim base |
| Django 5.2 LTS | BSD-3-Clause | [Sessions, forms, ORM, migrations](https://docs.djangoproject.com/en/5.2/) |
| asgiref, sqlparse | BSD-3-Clause | Django dependencies for [async adapters](https://github.com/django/asgiref) and [SQL parsing](https://github.com/andialbrecht/sqlparse) |
| PostgreSQL 17 and pg_trgm | [PostgreSQL License](https://www.postgresql.org/about/licence/) | [Database manual](https://www.postgresql.org/docs/17/) and [search](https://www.postgresql.org/docs/17/pgtrgm.html) |
| PostGIS 3.5 | GPL-2.0-or-later, separate database extension | [Spatial functions and indexing](https://postgis.net/docs/). Version family pinned by the Compose image. Check the image’s Debian copyright files for its bundled components |
| SQLite | [Public domain](https://www.sqlite.org/copyright.html) | [Local database](https://www.sqlite.org/docs.html) supplied by Python |
| Psycopg 3 and binary package | LGPL-3.0-only | [PostgreSQL driver](https://github.com/psycopg/psycopg/tree/master/docs). Binary wheel includes native dependencies with their own notices |
| Gunicorn | MIT | [WSGI server](https://gunicorn.org/) |
| WhiteNoise | MIT | [Local static assets](https://github.com/evansd/whitenoise) |
| Pillow | MIT-CMU | [Photograph validation and re-encoding](https://github.com/python-pillow/Pillow) |
| Leaflet 1.9.4 and markercluster 1.5.3 | BSD-2-Clause and MIT | [Map references and distribution notes](ATLAS.md) |
| Lucide Static 1.94.0 | ISC and MIT | [Icons](https://lucide.dev/guide/). Local SVG symbols retain the bundled notices |
| Fontsource variable subsets | OFL-1.1 | [Distribution](https://github.com/fontsource/fontsource). Newsreader, DM Sans and Noto Serif Devanagari 5.3.1, Noto Sans Devanagari 5.3.2 |
| Ruff, mypy, django-stubs | MIT | [Formatting and lint](https://github.com/astral-sh/ruff), [types](https://github.com/python/mypy), [Django plugin](https://github.com/typeddjango/django-stubs) |
| Playwright and axe-core | Apache-2.0 and MPL-2.0 | [Browser tests](https://playwright.dev/python/) and [accessibility rules](https://github.com/dequelabs/axe-core). Test-only tools |

Frontend resources ship in the repository and require no npm install to run. [Data licenses](../DATA_LICENSES.md) and [media credits](MEDIA.md) govern the collection. No model weights are bundled.
