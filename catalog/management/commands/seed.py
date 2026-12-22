"""Transactional install of the release-reviewed catalogue, never a live web fetch."""

import hashlib
import json
import re

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.timezone import now

from catalog.models import (
    KINDS,
    Claim,
    Entity,
    ImportBatch,
    Media,
    Name,
    Relationship,
    Revision,
    Source,
)
from ingestion.wikidata import audit

DATA = settings.BASE_DIR / "data"


def require(test, message):
    if not test:
        raise CommandError(message)


def wikidata(url):
    require(
        re.match(r"https://www\.wikidata\.org/(wiki/|w/index.php\?)", url),
        "Expected Wikidata evidence",
    )


def check_media(item):
    require(
        item["license"]
        in {
            "CC BY 2.0",
            "CC BY-SA 4.0",
            "CC BY-SA 3.0",
            "CC BY 3.0",
            "CC BY 4.0",
            "CC0",
        }
        and item["license_url"].startswith("https://creativecommons.org/")
        and item["url"].startswith("https://commons.wikimedia.org/wiki/File:")
        and item["creator"]
        and item["credit"],
        "Unreviewed media rights",
    )
    require(
        re.fullmatch(r"/media/[a-z0-9-]+\.(webp|ogg)", item["file"]), "Invalid file"
    )
    file = DATA / item["file"].lstrip("/")
    require(
        hashlib.sha256(file.read_bytes()).hexdigest() == item["sha256"],
        "Media digest mismatch",
    )


def sync_media(items, ids, *, replay):
    """Refresh release-owned credits without republishing withdrawn material."""
    keys = {item["id"] for item in items}
    files = {item["file"] for item in items}
    require(len(items) == len(keys) == len(files), "Duplicate media ID or file")
    # /media/ is reserved for packaged files. Uploaded derivatives use /uploads/.
    Media.objects.filter(file__startswith="/media/", access="public").exclude(
        pk__in=keys
    ).update(access="restricted")
    for item in items:
        key = item["id"]
        require(item["entity"] in ids, "No linked media subject for " + key)
        require(
            not Media.objects.filter(file=item["file"]).exclude(pk=key).exists(),
            "Media file already belongs to a different ID: " + key,
        )
        identity = dict(
            kind=item.get("kind", "image"), entity_id=item["entity"], file=item["file"]
        )
        rights = {
            k: item[k] for k in ("url", "creator", "credit", "license", "license_url")
        }
        row = Media.objects.select_for_update().filter(pk=key).first()
        if row is None:
            if not replay:
                Media.objects.create(
                    pk=key,
                    title=item["title"],
                    title_ne=item["title_ne"],
                    **identity,
                    **rights,
                )
            continue
        require(
            all(getattr(row, k) == value for k, value in identity.items()),
            "Review changed media file, kind or subject before importing: " + key,
        )
        if any(getattr(row, k) != value for k, value in rights.items()):
            Media.objects.filter(pk=key).update(**rights)


class Command(BaseCommand):
    help = (
        "Load the approved release. Never undo restrictions or overwrite local edits."
    )

    @transaction.atomic
    def handle(self, *args, **options):
        try:
            audit(DATA)
        except ValueError as exc:
            raise CommandError(str(exc)) from exc
        files = [
            (DATA / f"{name}.json").read_bytes()
            for name in ["sources", "records", "media", "audio"]
        ]
        digest = hashlib.sha256(b"".join(files)).hexdigest()
        sources, records, images, audio = [json.loads(f) for f in files]
        images = images + audio
        for image in images:
            check_media(image)
        ids = {r["id"] for r in records}
        require(len(ids) == len(records), "Duplicate record")
        if ImportBatch.objects.filter(digest=digest).exists():
            sync_media(images, ids, replay=True)
            self.stdout.write("This release has already been installed.")
            return
        for row in sources:
            attrs = {
                k: row[k] for k in ("name", "url", "coverage", "license", "strategy")
            }
            Source.objects.update_or_create(
                id=row["id"], defaults=dict(attrs, details=row)
            )
        Source.objects.get_or_create(
            id="community",
            defaults={
                "name": "Community contributions",
                "url": "/governance/",
                "license": "CC0-1.0",
            },
        )
        require(
            Source.objects.filter(pk="wikidata", license="CC0-1.0").exists(),
            "CC0 registry check failed",
        )
        inserted = set()
        changed = []
        for r in records:
            require(
                r["source"] == "wikidata"
                and re.fullmatch(r"Q[1-9][0-9]*", r["id"])
                and r["kind"] in KINDS
                and r["name"],
                "Unknown record type",
            )
            wikidata(r["url"])
            fields = {
                k: r.get(k, "")
                for k in (
                    "name",
                    "name_ne",
                    "description",
                    "description_ne",
                    "kind",
                    "url",
                    "province",
                    "district",
                    "municipality",
                )
            }
            fields.update({k: r.get(k) for k in ("lat", "lon", "year")})
            e, created = Entity.objects.get_or_create(
                pk=r["id"],
                defaults=dict(fields, source_id="wikidata", verified_at=now()),
            )
            if not created:
                if e.url != r["url"]:
                    changed.append(e.pk)
                continue
            inserted.add(e.pk)
            for lang, label in [
                *r["names"].items(),
                *(("und", a) for a in r["aliases"]),
            ]:
                if label and label not in (e.name, e.name_ne):
                    Name.objects.get_or_create(
                        entity=e, language=lang, value=label, defaults={"url": e.url}
                    )
            Revision.objects.create(
                entity=e, summary="Wikidata · CC0-1.0 · initial import", url=e.url
            )
        for r in records:
            if r["id"] not in inserted:
                continue
            for key in ["claims", "relations"]:
                for fact in r[key]:
                    wikidata(fact["url"])
                    props = {
                        k: fact.get(k, "")
                        for k in ("predicate", "date", "url", "scope", "uncertainty")
                    }
                    require(props["predicate"], "Missing predicate")
                    if key == "claims":
                        Claim.objects.create(
                            entity_id=r["id"], value=fact["value"], **props
                        )
                    else:
                        require(fact["target"] in ids, "Missing target")
                        Relationship.objects.create(
                            subject_id=r["id"], target_id=fact["target"], **props
                        )
        sync_media(images, ids, replay=False)
        counts = {
            "new": len(inserted),
            "public": Entity.objects.public().count(),
            "claims": Claim.objects.public().count(),
            "relations": Relationship.objects.public().count(),
            "media": Media.objects.public().count(),
            "upstream_changes_held_for_review": changed,
        }
        ImportBatch.objects.create(digest=digest, counts=counts)
        self.stdout.write(json.dumps(counts))
