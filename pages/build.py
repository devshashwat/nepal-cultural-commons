"""Build an isolated read-only project Pages tree from the reviewed release."""

import csv
import hashlib
import json
import posixpath
import re
import secrets
import sys
from datetime import datetime
from pathlib import Path

import django
from django.conf import settings

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PUBLIC = ROOT / "public"
OUT = HERE / "site"
RIGHTS = HERE / "rights.tsv"
sys.path.insert(0, str(ROOT))
# Deliberately never import the installation's settings, environment, database or users.
settings.configure(
    BASE_DIR=ROOT,
    SECRET_KEY=secrets.token_urlsafe(48),
    USE_TZ=True,
    INSTALLED_APPS=["django.contrib.auth", "django.contrib.contenttypes", "catalog"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    STATIC_URL="/static/",
    ALLOWED_HOSTS=["testserver"],
    TIME_ZONE="UTC",
    TEMPLATES=[
        {
            "BACKEND": "django.template.backends.django.DjangoTemplates",
            "DIRS": [HERE / "templates", ROOT / "templates"],
            "APP_DIRS": True,
            "OPTIONS": {"context_processors": ["catalog.i18n.context"]},
        }
    ],
)
django.setup()

# ruff: noqa: E402
from django.core.management import call_command
from django.template.loader import render_to_string
from django.test import RequestFactory
from django.utils.translation import override

from catalog import api, views
from catalog.models import KINDS, Claim, Entity, Media, Relationship, Revision, Source
from catalog.search import cited

# Explicit allowlist. New upstream assets never get picked up automatically.
INCLUDE = set(
    [
        "stupa",
        "pokhara",
        "bhaktapur",
        "patan-night",
        "janakpur",
        "sarangi",
        "madal",
        "tharu-food",
        "yomari",
        "ranjana",
        "basantapur",
        "taumadhi",
        "boudhanath",
        "tihar",
        "ne-lumbini",
        "ne-changu-narayan",
    ]
)
THEMES = {
    "festival": ("tihar", "calendar-days"),
    "music": ("sarangi", "music"),
    "heritage": ("bhaktapur", "landmark"),
    "language": ("ranjana", "languages"),
    "object": ("yomari", "shapes"),
    "place": ("pokhara", "map-pin"),
    "community": (None, "users"),
    "institution": (None, "library"),
    "practice": (None, "layers"),
    "event": (None, "history"),
    "archive": (None, "archive"),
    "publication": (None, "book-open"),
    "person": (None, "users"),
}
FORMATS = [
    (
        "csv",
        "Names, dates and source references for spreadsheets.",
        "स्प्रेडसिटका लागि नाम, मिति र स्रोत।",
    ),
    (
        "json",
        "All 101 records, 285 statements and 141 directed relationships.",
        "१०१ अभिलेख, २८५ कथन र १४१ सम्बन्ध।",
    ),
    (
        "jsonld",
        "Linked data using stable Wikidata entity identifiers.",
        "विकिडाटा सङ्केतसहितको अन्तरसम्बन्धित तथ्याङ्क।",
    ),
    ("geojson", "28 approximate points for mapping.", "नक्साका लागि २८ अनुमानित स्थान।"),
]
NOTICE = {
    "Lucide & Feather": "lucide-LICENSE.txt",
    "Leaflet": "map/Leaflet-LICENSE.txt",
    "MarkerCluster": "map/MarkerCluster-LICENSE.txt",
    "DM Sans": "fonts/dm-sans-LICENSE.txt",
    "Newsreader": "fonts/newsreader-LICENSE.txt",
    "Noto Sans Devanagari": "fonts/noto-sans-devanagari-LICENSE.txt",
    "Noto Serif Devanagari": "fonts/noto-serif-devanagari-LICENSE.txt",
}
ICONS = {
    match[1]: match[0].replace('id="', 'id="glyph-', 1)
    for match in re.finditer(
        r'<symbol [^>]*id="([^"]+)".*?</symbol>',
        (PUBLIC / "icons.svg").read_text(),
        re.DOTALL,
    )
}
GEO = json.loads((PUBLIC / "map/geography.json").read_text())


def read_data(name):
    return json.loads((ROOT / "data" / f"{name}.json").read_text())


def save(name, data):
    target = OUT / name
    target.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(data, bytes):
        target.write_bytes(data)
    else:
        target.write_text(data, encoding="utf-8")


def store_json(name, data):
    save(
        "downloads/" + name + ".json",
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
    )


def prepare_media():
    with RIGHTS.open(encoding="utf-8") as file:
        evidence = {r["id"]: r for r in csv.DictReader(file, delimiter="\t")}
    selected = {}
    for item in read_data("media") + read_data("audio"):
        key = item["id"]
        if key not in INCLUDE:
            continue
        entry = evidence[key]
        raw = (ROOT / entry["path"]).read_bytes()
        if not (
            entry["path"] == "data" + item["file"]
            and entry["selected_license"] == item["license"]
            and entry["commons_source"] == item["url"]
            and entry["license_url"] == item["license_url"]
            and entry["sha256"] == item["sha256"] == hashlib.sha256(raw).hexdigest()
        ):
            raise ValueError("Unreviewed asset " + key)
        changes = entry["transformations_verified"]
        if key == "pokhara":
            changes += " · Prior hue and curve adjustments by Wikipeder."
        if key == "basantapur":
            changes += " · Prior watermark removal by Carl Henderson."
        item.update(changes=changes, reviewed_revision=entry["reviewed_revision"])
        selected[key] = item
        save(item["file"].lstrip("/"), raw)
    if set(selected) != INCLUDE:
        raise ValueError("Media inventory changed")
    store_json("media", list(selected.values()))
    # This is the transient build database. Only the explicitly selected items can render.
    if Media.objects.exclude(pk__in=INCLUDE).exists():
        raise ValueError("Re-review media before modifying the snapshot")
    photos = {}
    for photo in Media.objects.public().select_related("entity"):
        item = selected[photo.pk]
        for field in ["changes", "transcript", "original_title"]:
            setattr(photo, field, item.get(field, ""))
        photo.terms = " ".join(
            [
                photo.title,
                photo.title_ne,
                photo.creator,
                photo.entity.name,
                photo.entity.name_ne,
                photo.original_title,
            ]
        )
        photos[photo.pk] = photo
    return photos


def assets():
    save(".nojekyll", "")
    save("downloads/LICENSE.txt", (ROOT / "LICENSE").read_bytes())
    for rel in [
        "emblem.svg",
        "pattern.svg",
        "grain.svg",
        "atlas.css",
        "map/leaflet.css",
        "map/MarkerCluster.css",
        "map/leaflet.js",
        "map/leaflet.markercluster.js",
        "map/relief.webp",
        *NOTICE.values(),
        *(p.relative_to(PUBLIC).as_posix() for p in PUBLIC.glob("fonts/*.woff2")),
        *(p.relative_to(PUBLIC).as_posix() for p in PUBLIC.glob("map/images/*.png")),
    ]:
        save("static/" + rel, (PUBLIC / rel).read_bytes())
    save(
        "static/site.css",
        (PUBLIC / "site.css").read_text(),
    )
    save(
        "static/site.js", (PUBLIC / "site.js").read_text().split("const excerpts =")[0]
    )
    for name in ["filters.css", "filters.js"]:
        save("static/" + name, (HERE / name).read_text())
    atlas = (
        (PUBLIC / "atlas.js")
        .read_text()
        .replace(
            "new URLSearchParams(location.search)",
            "new URLSearchParams(window.NCC_SEARCH ?? location.search)",
        )
    )
    atlas = atlas.replace(
        "fetch(source.geography).then(response => response.json()).then(start)",
        'Promise.resolve().then(() => start(JSON.parse(document.getElementById("geography").textContent)))',
    )
    save("static/atlas.js", atlas)


def downloads():
    class Identifiers:
        def build_absolute_uri(self, path):
            qid = re.fullmatch("/entity/(Q[0-9]+)/", path)
            if not qid:
                raise ValueError(path)
            return "http://www.wikidata.org/entity/" + qid[1]

    store_json("sources", read_data("sources"))
    for fmt in ("csv", "geojson", "json"):
        resp = api.export(RequestFactory().get("/api/export/", {"format": fmt}))
        if resp.status_code != 200:
            raise ValueError(fmt)
        if fmt != "json":
            save("downloads/commons." + fmt, resp.content)
        else:
            data = json.loads(resp.content)
            for row in data["results"]:
                row.pop("path", None)
                store_json("records/" + row["id"], row)
            store_json("commons", data)
            save(
                "downloads/commons.jsonld",
                api._jsonld(Identifiers(), data["results"]).content,
            )


def write_page(route, ne, template, **ctx):
    prefix = "ne/" if ne else ""
    path = prefix + route
    opposite = ("" if ne else "ne/") + route + "index.html"

    # Routes and assets remain valid under a repository prefix and from an extracted ZIP.
    def relative(url):
        document, _, fragment = url.partition("#")
        location, _, query = document.partition("?")
        if location.startswith(("/static/", "/downloads/")) or location.endswith(
            (".ogg", ".webp")
        ):
            dest = location[1:]
        else:
            if not location.endswith("/"):
                raise ValueError(location)
            dest = prefix + location[1:] + "index.html"
        return (
            posixpath.relpath(dest, path or ".")
            + ("?" + query if query else "")
            + ("#" + fragment if fragment else "")
        )

    ctx.update(ne=ne, alternate=posixpath.relpath(opposite, path or "."))
    rendered = render_to_string(template + ".html", ctx)
    symbols = set(re.findall("/static/icons.svg#([a-z0-9-]+)", rendered))
    sprite = (
        '<svg aria-hidden="true" style="position:absolute;width:0;height:0" xmlns="http://www.w3.org/2000/svg">'
        + "".join(ICONS[k] for k in sorted(symbols))
        + "</svg>"
    )
    rendered = rendered.replace("/static/icons.svg#", "#glyph-").replace(
        "<body>", "<body>" + sprite
    )
    rendered = re.sub(
        r'\b(href|src|action|data-relief)="(/[^"]*)"',
        lambda m: m[1] + '="' + relative(m[2]) + '"',
        rendered,
    )
    save(path + "index.html", rendered)


def render_collection(photos):
    rows = list(
        views.with_images(
            cited(Entity.objects.public())
            .select_related("source")
            .prefetch_related("names")
        )
    )
    claims = list(Claim.objects.public().prefetch_related("citations"))
    edges = list(
        Relationship.objects.public()
        .select_related("subject", "target")
        .prefetch_related("citations")
        .order_by("predicate", "pk")
    )
    if (len(rows), len(claims), len(edges)) != (101, 285, 141):
        raise ValueError("Unreviewed snapshot")
    revisions = list(Revision.objects.visible())
    records = {row.pk: row for row in rows}
    index = [
        {
            **{
                k: getattr(row, k)
                for k in [
                    "id",
                    "name",
                    "name_ne",
                    "kind",
                    "province",
                    "district",
                    "municipality",
                    "year",
                    "description",
                    "description_ne",
                ]
            },
            "source": row.source_id,
            "aliases": [n.value for n in row.names.all()],
            "facts": [c.value for c in claims if c.entity_id == row.pk],
        }
        for row in rows
    ]
    for ne in (False, True):
        with override("ne" if ne else "en"):

            def render(route, tpl, ne=ne, **kw):
                write_page(route, ne, tpl, **kw)

            themes = [
                dict(
                    kind=k,
                    photo=photos.get(img),
                    icon=icon,
                    label=KINDS[k][int(ne)],
                    count=sum(e.kind == k for e in rows),
                )
                for k, (img, icon) in THEMES.items()
            ]
            slides = [
                (photos[k], photos[k].title_ne if ne else photos[k].title)
                for k in ["stupa", "pokhara", "patan-night", "bhaktapur"]
            ]
            render(
                "",
                "home",
                slides=slides,
                suggestions=[
                    records[k]
                    for k in ["Q301339", "Q33979", "Q6726202"]
                    if k in records
                ],
                themes=themes[:5],
                art=photos["madal"],
            )
            render("categories/", "categories", themes=themes)
            for kind in [None, *THEMES]:
                render(
                    "categories/" + kind + "/" if kind else "search/",
                    "search",
                    page=rows,
                    section=kind,
                    index=index,
                    total=sum(not kind or e.kind == kind for e in rows),
                    filters={"kind": kind or ""},
                    categories=themes,
                    provinces=sorted({e.province for e in rows if e.province}),
                    sources=[Source.objects.get(pk="wikidata")],
                )
            for row in rows:
                related = [
                    edge
                    for edge in edges
                    if row.pk in [edge.subject_id, edge.target_id]
                ]
                render(
                    f"entity/{row.pk}/",
                    "entity",
                    row=row,
                    media=sorted(
                        [p for p in photos.values() if p.entity_id == row.pk],
                        key=lambda p: p.kind != "image",
                    ),
                    claims=[c for c in claims if c.entity_id == row.pk],
                    links=related,
                    history=[r for r in revisions if r.entity_id == row.pk],
                )
                render(f"graph/{row.pk}/", "graph", root=row, nodes=rows, page=related)
                if row.pk == "Q3037":
                    render("graph/", "graph", root=row, nodes=rows, page=related)
            render("media/", "media", page=list(photos.values()))
            for key, photo in photos.items():
                render(f"media/{key}/", "object", photo=photo)
            render(
                "timeline/",
                "timeline",
                rows=sorted(
                    [e for e in rows if e.year is not None], key=lambda e: e.year
                ),
            )
            render(
                "sources/",
                "sources",
                sources=Source.objects.exclude(pk="community").order_by("name"),
            )
            render(
                "library/",
                "library",
                records=[
                    e
                    for e in rows
                    if e.kind in ("institution", "publication", "archive")
                ],
            )
            for page in ["about", "governance"]:
                render(page + "/", page)
            render(
                "credits/",
                "credits",
                collection=list(photos.values()),
                notices=[(n, "static/" + f) for n, f in NOTICE.items()],
            )
            render("datasets/", "datasets", count=len(rows), formats=FORMATS)
            # Reuse the same geographic eligibility and association logic as the full site.

            request = RequestFactory().get("/atlas/")
            request.ne = ne
            points = views.atlas_points(request)
            if len(points) != 32:
                raise ValueError("Review atlas coverage")
            for point in points:
                point.pop("url")
            # Use the Django URL for the actual links, without baking root paths into inline JSON.
            render("atlas/", "atlas", points=points, geography=GEO)


def main():
    if OUT.exists():
        if not (OUT / ".nojekyll").is_file() or OUT.is_symlink():
            raise ValueError("Expected generated site directory")
        # Preserve the old candidate until the new one has been tested.
        import tempfile

        backup = Path(tempfile.mkdtemp(prefix="prior-", dir=HERE))
        OUT.rename(backup / "site")
    call_command("migrate", interactive=False, verbosity=0)
    call_command("seed", verbosity=0)
    stamp = datetime.fromisoformat(read_data("ingest-report")["retrieved_through"])
    Entity.objects.update(verified_at=stamp, updated_at=stamp)
    Revision.objects.update(created_at=stamp)
    for model in (Claim, Relationship):
        model.objects.update(recorded_at=stamp)
    assets()
    photos = prepare_media()
    downloads()
    render_collection(photos)
    print(
        "Generated",
        len(list(OUT.rglob("*.html"))),
        "HTML files and",
        len(photos),
        "media objects.",
    )


if __name__ == "__main__":
    main()
