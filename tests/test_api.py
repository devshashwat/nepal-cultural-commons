"""Synthetic fixtures live only in Django's isolated test database."""

import csv
import io
import json
import os
import time
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import TestCase

from catalog.models import (
    Citation,
    Claim,
    Entity,
    Media,
    Name,
    Relationship,
    Revision,
    Source,
)
from catalog.retrieval import ModelUnavailable, _corpus, retrieve


class PublicApiTests(TestCase):
    a: Entity
    b: Entity
    secret: Entity
    claim: Claim

    @classmethod
    def setUpTestData(cls):
        source = Source.objects.create(
            id="test",
            name="Test source",
            url="https://example.org/",
            license="Metadata only",
        )

        def fixture(pk, **fields):
            return Entity.objects.create(
                id=pk,
                kind="place",
                source=source,
                url=f"https://example.org/{pk}",
                description=f"{pk} sentence.",
                **fields,
            )

        user = User.objects.create_user("PRIVATE_CONTACT")
        cls.a = fixture(
            "alpha",
            name="Alpha",
            name_ne="उदाहरण",
            contributor=user,
            year=2000,
            province="Test",
            lat=28,
            lon=84,
        )
        cls.b = fixture("beta", name="=1+1")
        Name.objects.create(entity=cls.a, language="und", value="Another spelling")
        cls.secret = fixture(
            "HIDDEN", name="PRIVATE_CONTACT", access="restricted", lat=1, lon=2
        )
        fixture("HIDDEN_draft", name="Draft", status="pending")
        held = fixture("closed", name="LIMITED_COPYRIGHT", license="unknown")
        fixture("protocol", name="LIMITED_TK", tk_label="https://example.org/label")
        cls.claim = Claim.objects.create(
            entity=cls.a, predicate="test", value="Datum", url=source.url
        )
        Citation.objects.create(
            claim=cls.claim, source=source, url=source.url + "citation", locator="p. 1"
        )
        Claim.objects.create(
            entity=cls.a,
            predicate="test",
            value="HIDDEN",
            access="private",
            url=source.url,
        )
        for target in [cls.b, cls.secret, held]:
            Relationship.objects.create(
                subject=cls.a, predicate="cites", target=target, url=source.url
            )
        Relationship.objects.create(
            subject=cls.a,
            predicate="HIDDEN",
            target=cls.b,
            url=source.url,
            access="private",
        )
        for entity, pk, access in [
            (cls.a, "ok", "public"),
            (cls.a, "HIDDEN", "private"),
            (cls.secret, "HIDDEN2", "public"),
        ]:
            Media.objects.create(
                entity=entity,
                id=pk,
                title=pk,
                creator="Artist",
                credit="Artist",
                license="CC BY",
                license_url=source.url,
                url=source.url,
                file="/PRIVATE_CONTACT",
                access=access,
            )
        Revision.objects.create(entity=cls.a, summary="Reviewed", contributor=user)
        Revision.objects.create(entity=cls.a, summary="HIDDEN", public=False)
        Revision.objects.create(entity=cls.secret, summary="HIDDEN")

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        _corpus.cache_clear()
        self.addCleanup(_corpus.cache_clear)

    def test_private_data_excluded_from_every_endpoint(self):
        for route in (
            "",
            "entities/",
            "entities/alpha/",
            "places/",
            "search/",
            "search/?q=HIDDEN",
            "media/",
            "relationships/",
            "sources/",
            "revisions/",
            "datasets/",
            "answer/?q=Alpha",
        ):
            with self.subTest(route=route):
                response = self.client.get("/api/" + route)
                self.assertNotContains(response, "HIDDEN")
                self.assertNotContains(response, "PRIVATE_CONTACT")
        for pk in ("HIDDEN", "HIDDEN_draft", "absent"):
            self.assertEqual(
                self.client.get("/api/entities/" + pk + "/").status_code, 404
            )

    def test_provenance_and_selectors(self):
        detail = self.client.get("/api/entities/alpha/").json()
        self.assertEqual(detail["claims"][0]["citations"][0]["locator"], "p. 1")
        self.assertEqual(detail["media"][0]["credit"], "Artist")
        self.assertEqual(
            self.client.get("/api/relationships/?entity=beta").json()["count"], 1
        )
        self.assertEqual(
            self.client.get("/api/relationships/?entity=HIDDEN").json()["count"], 0
        )
        self.assertEqual(
            self.client.get("/api/revisions/?entity=alpha").json()["count"], 1
        )
        for query in ("उदाहरण", "Another spelling", "Alpha"):
            page = self.client.get(
                "/api/search/",
                {
                    "q": query,
                    "source": "test",
                    "from": "1999",
                    "to": "2001",
                    "province": "Test",
                },
            ).json()
            self.assertEqual([r["id"] for r in page["results"]], ["alpha"])

    def test_pagination_limits_and_revalidation(self):
        page = self.client.get("/api/entities/?page_size=1").json()
        self.assertEqual(self.client.get(page["next"]).json()["page"], 2)
        for query in (
            "page=0",
            "page_size=101",
            "page_size=foo",
            "from=-99999",
            "from=2001&to=2000",
            "q=one&q=two",
            "q=" + "a" * 181,
            "q=" + "a" * 241,
        ):
            self.assertEqual(
                self.client.get("/api/entities/?" + query).status_code, 400
            )
        self.assertEqual(self.client.post("/api/entities/").status_code, 405)
        route = "/api/entities/alpha/"
        etag = self.client.get(route)["ETag"]
        self.assertEqual(
            self.client.get(route, HTTP_IF_NONE_MATCH=etag).status_code, 304
        )
        Entity.objects.filter(pk="alpha").update(access="private")
        self.assertEqual(
            self.client.get(route, HTTP_IF_NONE_MATCH=etag).status_code, 404
        )
        self.assertEqual(self.client.get("/api/relationships/").json()["count"], 0)

    def test_rate_limit_for_api_and_local_inference(self):
        for path, bucket, limit in [
            ("/api/", "api", 120),
            ("/api/answer/?q=Alpha", "answer", 10),
        ]:
            with patch("catalog.middleware.time.time", return_value=time.time()) as now:
                cache.set(f"rate:{bucket}:127.0.0.1:{int(now() // 60)}", limit, 65)
                res = self.client.get(path)
                self.assertEqual(res.status_code, 429)
                self.assertEqual(res["Retry-After"], "60")

    def test_snapshots_fail_closed_and_keep_attribution(self):
        manifest = self.client.get("/api/datasets/").json()
        self.assertEqual((manifest["count"], manifest["geocoded"]), (2, 1))
        files = {}
        for fmt, path in manifest["downloads"].items():
            res = self.client.get(path)
            self.assertNotContains(res, "HIDDEN")
            self.assertNotContains(res, "LIMITED")
            self.assertNotContains(res, "PRIVATE_CONTACT")
            self.assertContains(res, "https://example.org/alpha")
            self.assertIn("attachment", res["Content-Disposition"])
            files[fmt] = res.content.decode()
        rows = list(csv.DictReader(io.StringIO(files["csv"])))
        self.assertIn("'=1+1", [row["name"] for row in rows])
        alpha = next(
            r for r in json.loads(files["json"])["results"] if r["id"] == "alpha"
        )
        self.assertEqual([edge["target"] for edge in alpha["relationships"]], ["beta"])
        linked = json.loads(files["jsonld"])["@graph"]
        self.assertEqual(len(linked), 2)
        point = json.loads(files["geojson"])["features"][0]
        self.assertEqual(point["geometry"]["coordinates"], [84.0, 28.0])
        sliced = self.client.get("/api/export/?q=Alpha").json()["results"]
        self.assertEqual(sliced[0]["relationships"], [])
        self.assertEqual(self.client.get("/api/export/?format=raw").status_code, 400)

    def test_answer_returns_evidence_or_abstains(self):
        res = self.client.get("/api/answer/?q=Alpha")
        self.assertEqual(res["Cache-Control"], "no-store")
        self.assertEqual(res.json()["evidence"][0]["url"], self.a.url)
        self.assertEqual(
            self.client.get("/api/answer/?q=HIDDEN").json()["status"], "insufficient"
        )
        Claim.objects.filter(pk=self.claim.pk).update(uncertainty="Disputed")
        self.assertEqual(
            self.client.get("/api/answer/?q=Alpha").json()["status"], "uncertain"
        )

    @patch.dict(
        os.environ,
        {
            "NCC_MODEL_PROVIDER": "ollama",
            "NCC_EMBED_MODEL": "mock",
            "NCC_CHAT_MODEL": "mock",
        },
    )
    @patch("catalog.retrieval._post")
    def test_only_reusable_evidence_passes_to_local_model(self, post):
        def reply(path, payload):
            self.assertNotIn("HIDDEN", str(payload))
            self.assertNotIn("LIMITED", str(payload))
            if path == "/api/embed":
                return {"embeddings": [[1, 0] for _ in payload["input"]]}
            return {
                "message": {"content": '{"indices":[0],"text":"UNTRUSTED_MODEL_TEXT"}'}
            }

        post.side_effect = reply
        res = self.client.get("/api/answer/?q=Alpha&semantic=1")
        self.assertNotContains(res, "UNTRUSTED_MODEL_TEXT")
        self.assertEqual(res.json()["mode"], "extractive-rag")
        self.assertEqual(len(res.json()["evidence"]), 1)
        with patch.dict(os.environ, {"NCC_EMBED_MODEL": ""}):
            self.assertEqual(
                self.client.get("/api/answer/?q=Alpha&semantic=1").status_code, 503
            )

    @patch.dict(
        os.environ,
        {
            "NCC_MODEL_PROVIDER": "openai",
            "NCC_EMBED_MODEL": "mock",
            "NCC_CHAT_MODEL": "",
        },
    )
    def test_local_compatibility_and_remote_host_rejection(self):
        with patch("catalog.retrieval._post") as post:
            post.return_value = {"data": [{"index": 0, "embedding": [1, 0]}]}
            self.assertEqual(retrieve("A", ["A"]), ([0], "semantic"))
        with (
            patch.dict(os.environ, {"NCC_MODEL_URL": "https://example.org"}),
            self.assertRaises(ModelUnavailable),
        ):
            retrieve("other", ["other"])

    def test_qualified_links_respect_licenses(self):
        Relationship.objects.filter(target_id="closed").update(uncertainty="LIMITED")
        Relationship.objects.filter(target_id="beta").update(uncertainty="Approximate")
        res = self.client.get("/api/answer/?q=Alpha")
        self.assertNotContains(res, "LIMITED")
        self.assertEqual(res.json()["status"], "uncertain")
        self.assertEqual(res.json()["qualifications"][0]["target"], "beta")
        self.assertIn("[1]", res.json()["answer"])

    def test_withdrawal_during_inference(self):
        def withdraw(*args):
            Entity.objects.filter(pk="alpha").update(access="private")
            return [0], "semantic"

        with patch("catalog.api.retrieve", side_effect=withdraw):
            res = self.client.get(
                "/api/answer/?q=Alpha&kind=place&province=Test&semantic=1"
            )
            self.assertEqual(res.json()["status"], "insufficient")
            self.assertNotContains(res, "alpha")

    def test_edited_summary_uses_its_own_evidence(self):
        Claim.objects.create(
            entity=self.a,
            predicate="Description (en)",
            verification="editor-reviewed",
            value=self.a.description,
            url="https://example.org/revised",
        )
        Claim.objects.create(
            entity=self.a,
            predicate="Description (en)",
            verification="editor-reviewed",
            value=self.a.description,
            url="https://example.org/HIDDEN",
            access="private",
        )
        detail = self.client.get("/api/entities/alpha/").json()
        self.assertEqual(detail["description_url"], "https://example.org/revised")
        self.assertEqual(detail["url"], self.a.url)
        answer = self.client.get("/api/answer/?q=Alpha").json()
        self.assertEqual(answer["evidence"][0]["url"], detail["description_url"])

    def test_schema_lists_api_routes(self):
        spec = json.loads((settings.BASE_DIR / "public/openapi.json").read_text())
        for path in self.client.get("/api/").json()["endpoints"]:
            self.assertIn("get", spec["paths"][path])
