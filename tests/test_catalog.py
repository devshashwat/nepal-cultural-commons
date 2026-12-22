import json
from io import StringIO
from pathlib import Path

from django.core.cache import cache
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection
from django.test import Client, TestCase

from catalog.management.commands.seed import check_media
from catalog.models import Claim, Entity, ImportBatch, Media, Relationship, Revision
from catalog.search import search


class ReleaseTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", stdout=StringIO())

    def setUp(self):
        cache.clear()

    def test_release_counts_and_integrity(self):
        report = json.loads(Path("data/ingest-report.json").read_text())
        for field, rows in [
            ("records", Entity.objects.public()),
            ("claims", Claim.objects.public()),
            ("relations", Relationship.objects.public()),
        ]:
            self.assertEqual(rows.count(), report[field])
            self.assertFalse(rows.exclude(url__contains="oldid=").exists())
        self.assertEqual(Media.objects.public().count(), 16)
        self.assertEqual(Media.objects.public().filter(kind="image").count(), 14)
        self.assertEqual(Media.objects.public().filter(kind="audio").count(), 2)
        for field in ["creator", "credit", "url", "license", "license_url"]:
            self.assertFalse(Media.objects.public().filter(**{field: ""}).exists())
        self.assertEqual(Revision.objects.visible().count(), report["records"])

    def test_malformed_manifest_is_rejected(self):
        item = json.loads(Path("data/media.json").read_text())[0]
        for change in (
            dict(license="unknown"),
            dict(credit=""),
            dict(sha256=""),
            dict(file="/media/../.private/key"),
        ):
            with self.assertRaises(CommandError):
                check_media(item | change)

    def test_withdrawal_stays_effective_after_reinstall(self):
        photo = Media.objects.public().get(pk="patan-night")
        self.assertEqual(photo.entity_id, "Q7144236")
        self.assertEqual(photo.file, "/media/patan-night.webp")
        for path in (photo.file, "/media/patan-night/"):
            self.assertEqual(self.client.get(path).status_code, 200, path)
        Entity.objects.filter(pk="Q7144236").update(access="restricted")
        call_command("seed", stdout=StringIO())
        self.assertEqual(ImportBatch.objects.count(), 1)
        for path in (
            "/media/patan-night.webp",
            "/media/patan-night/",
            "/entity/Q7144236/",
            "/graph/Q7144236/",
            "/api/entities/Q7144236/",
        ):
            self.assertEqual(self.client.get(path).status_code, 404, path)
        for path in (
            "/",
            "/media/",
            "/atlas/",
            "/api/export/?format=json",
            "/api/media/",
            "/api/relationships/",
        ):
            content = self.client.get(path).content
            self.assertNotIn(b"Q7144236", content, path)
            self.assertNotIn(b"/media/patan-night.webp", content, path)

    def test_media_rights_refresh_during_upgrade_and_replay(self):
        item = json.loads(Path("data/media.json").read_text())[0]
        fields = ("creator", "credit", "license", "license_url", "url")
        # Simulate a database that previously installed a different manifest.
        ImportBatch.objects.update(digest="0" * 64)
        row = Media.objects.filter(pk=item["id"])
        row.update(title="Local caption", access="restricted")
        for _ in range(2):
            row.update(**dict.fromkeys(fields, "Obsolete"))
            call_command("seed", stdout=StringIO())
            self.assertEqual(row.values(*fields).get(), {k: item[k] for k in fields})
            self.assertEqual(row.get().title, "Local caption")
            self.assertEqual(row.get().access, "restricted")
            self.assertEqual(self.client.get(item["file"]).status_code, 404)
        self.assertEqual(ImportBatch.objects.count(), 2)

    def test_retired_files_are_held_and_uploads_untouched(self):
        retired = Media.objects.create(pk="retired", file="/media/retired.webp")
        upload = Media.objects.create(pk="image-upload", file="/uploads/example/")
        call_command("seed", stdout=StringIO())
        retired.refresh_from_db()
        upload.refresh_from_db()
        self.assertEqual(retired.access, "restricted")
        self.assertEqual(upload.access, "public")

    def test_seed_refuses_media_reassignment_and_rolls_back(self):
        photo = Media.objects.get(pk="patan-night")
        photo.entity_id = "Q3037"
        photo.save()
        retired = Media.objects.create(pk="retired", file="/media/retired.webp")
        with self.assertRaisesMessage(CommandError, "Review changed media"):
            call_command("seed", stdout=StringIO())
        retired.refresh_from_db()
        self.assertEqual(retired.access, "public")

    def test_bilingual_and_filters(self):
        for q, pk in [
            ("मादल", "Q6726202"),
            ("Nepal Bhasa", "Q33979"),
            ("Bisket", "Q20704257"),
            ("Kathmandu", "Q3037"),
        ]:
            self.assertIn(pk, search({"q": q}).values_list("pk", flat=True))
        self.assertTrue(
            search({"kind": "event", "from": "1934", "to": "1935"})
            .filter(year=1934)
            .exists()
        )
        self.assertFalse(search({"from": "invalid"}).exists())
        self.assertTrue(search({"source": "wikidata", "kind": "language"}).exists())
        self.assertFalse(search({"kind": "music", "province": "Unknown"}).exists())
        if connection.vendor == "postgresql":
            self.assertTrue(search({"q": "Kathmndu"}).filter(pk="Q3037").exists())

    def test_navigation_and_language_cookie(self):
        for path in (
            "",
            "search",
            "timeline",
            "atlas",
            "graph",
            "categories",
            "about",
            "datasets",
            "sources",
            "governance",
            "library",
            "media",
            "register",
            "login",
            "contribute",
            "entity/Q6726202",
        ):
            self.assertContains(
                self.client.get(f"/{path}/" if path else "/"), "Nepal Cultural Commons"
            )
        for kind in Entity.objects.order_by().values_list("kind", flat=True).distinct():
            self.assertEqual(self.client.get(f"/categories/{kind}/").status_code, 200)
        response = self.client.post("/language/", {"next": "//example.org/"})
        self.assertEqual(response.headers["Location"], "/")
        self.assertContains(self.client.get("/"), '<html lang="ne">')
        self.assertContains(self.client.get("/entity/Q6726202/"), "मादल")

    def test_csrf_host_and_security_headers(self):
        strict = Client(enforce_csrf_checks=True)
        for url in ["/language/", "/register/", "/login/", "/contribute/"]:
            self.assertEqual(strict.post(url).status_code, 403)
        self.assertEqual(
            strict.get("/", HTTP_HOST="untrusted.invalid").status_code, 400
        )
        response = strict.get("/")
        self.assertEqual(response.headers["X-Frame-Options"], "DENY")
        self.assertIn("script-src 'self'", response.headers["Content-Security-Policy"])
        self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
        self.assertEqual(
            strict.get("/media/ne-lumbini.ogg").headers["Content-Type"], "audio/ogg"
        )
