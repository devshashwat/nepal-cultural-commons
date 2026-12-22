"""Offline tests using small CC0 data excerpts from two published Wikidata revisions."""

import json
import tempfile
from email.message import Message
from pathlib import Path
from unittest import TestCase
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError

from ingestion import wikidata as wd

ROBOTS = """User-agent: *
Disallow: /wiki/Special:
Allow: /wiki/Special:EntityData/*.
"""
CONTACT = "https://example.org/"
FIXTURE = Path(__file__).with_name("test_items.json")


def response(body: bytes, headers: dict[str, str] | None = None) -> MagicMock:
    mock = MagicMock()
    mock.__enter__.return_value = mock
    mock.read.return_value = body
    mock.status = 200
    mock.headers = headers or {}
    return mock


class AdapterTests(TestCase):
    def setUp(self) -> None:
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.root = Path(root.name)
        source_ids = wd.load(FIXTURE)["entities"]
        self.rows = [r for r in wd.load(wd.SELECTION) if r["id"] in source_ids]
        self.registry = [
            r for r in wd.load(wd.DATA / "sources.json") if r["id"] == "wikidata"
        ]
        self.cache = self.root / "cache"
        self.headers = {
            "Content-Type": "application/json; charset=UTF-8",
            "Last-Modified": "Mon, 14 Dec 2026 16:17:51 GMT",
        }
        self.network = MagicMock()
        self.network.open.side_effect = [
            response(ROBOTS.encode()),
            response(FIXTURE.read_bytes(), self.headers),
            response(FIXTURE.read_bytes(), self.headers),
        ]
        with (
            patch.object(wd, "build_opener", return_value=self.network),
            patch("ingestion.wikidata.time.sleep"),
        ):
            self.adapter = wd.Wikidata(self.cache, CONTACT)
            for row in self.rows:
                self.adapter.fetch(row["id"])

    def test_robot_policy(self) -> None:
        path = "/wiki/Special:EntityData/Q837.json"
        self.assertTrue(wd.permits(ROBOTS, path))
        self.assertFalse(wd.permits(ROBOTS, "/wiki/Special:Other"))
        self.assertFalse(wd.permits("", path))
        self.assertFalse(wd.permits(ROBOTS + "Disallow: " + path + "$\n", path))
        self.assertFalse(
            wd.permits(
                ROBOTS + "User-agent: NepalCulturalCommonsBot\nDisallow: /", path
            )
        )
        with self.assertRaisesRegex(ValueError, "slower polling"):
            wd.permits(ROBOTS + "Crawl-delay: 10\n", path)

    def test_http_cache_and_cooldown(self) -> None:
        throttle = Message()
        throttle["Retry-After"] = "600"
        self.network.open.side_effect = [
            HTTPError("", 304, "Not modified", Message(), None),
            HTTPError("", 429, "Rate limited", throttle, None),
        ]
        with patch("ingestion.wikidata.time.sleep") as sleep:
            item = self.adapter.fetch("Q837")
            self.assertEqual(item["item"]["id"], "Q837")
            req = self.network.open.call_args.args[0]
            self.assertEqual(
                req.get_header("If-modified-since"), self.headers["Last-Modified"]
            )
            self.assertIn("NepalCulturalCommonsBot", req.get_header("User-agent"))
            self.assertGreater(sleep.call_args.args[0], 0)
            with self.assertRaises(HTTPError):
                self.adapter.fetch("Q837")
        with self.assertRaisesRegex(ValueError, "backoff"):
            wd.Wikidata(self.cache, CONTACT)

    def test_pinned_revision_and_source_boundary(self) -> None:
        rev = wd.load(FIXTURE)["entities"]["Q837"]["lastrevid"]
        self.assertEqual(self.adapter.fetch("Q837", rev)["item"]["lastrevid"], rev)
        self.network.open.side_effect = [response(FIXTURE.read_bytes(), self.headers)]
        with (
            patch("ingestion.wikidata.time.sleep"),
            self.assertRaisesRegex(ValueError, "unexpected revision"),
        ):
            self.adapter.fetch("Q837", rev + 1)
        self.assertTrue(
            self.network.open.call_args.args[0].full_url.endswith(
                f"?revision={rev + 1}"
            )
        )
        with self.assertRaisesRegex(ValueError, "Invalid Wikidata"):
            self.adapter.fetch("../../secrets")
        with self.assertRaisesRegex(ValueError, "contact"):
            wd.Wikidata(self.cache, "")

    def test_normalization_and_identity(self) -> None:
        rows = self.rows + self.rows
        data = wd.stage(self.cache, self.registry, rows)
        self.assertEqual(len(data), 2)
        self.assertEqual(wd.report(data, rows)["duplicates_collapsed"], 2)
        self.assertEqual(data[1]["name_ne"], "मादल")
        self.assertEqual(data[1]["relations"][0]["target"], "Q837")
        self.assertIn("#P495", data[1]["relations"][0]["url"])
        self.assertEqual(
            wd.unique(["māḍal", "MA\u0304ḌAL", " मा दल "]), ["māḍal", "मा दल"]
        )
        with self.assertRaisesRegex(ValueError, "Conflicting entity"):
            wd.selected([*rows, dict(rows[0], kind="object")])

    def test_rights_fail_closed(self) -> None:
        changes: list[wd.Row] = [
            {"mode": "link"},
            {"license": "unknown"},
            {"evidence": []},
        ]
        for change in changes:
            with self.assertRaisesRegex(ValueError, "licensing"):
                wd.stage(self.cache, [dict(self.registry[0], **change)], self.rows)
        for change in [{"license": "unknown"}, {"url": "https://example.org"}]:
            record = dict(wd.load(self.cache / "Q837.json"), **change)
            with self.assertRaisesRegex(ValueError, "rights"):
                wd.validate_item(record, self.rows[0])

    def test_gates_on_unreviewed_data(self) -> None:
        changes: list[wd.Row] = [
            {"kind": "community", "plot": True},
            {"kind": "language", "plot": True},
            {"label": "changed"},
        ]
        for change in changes:
            with self.assertRaises(ValueError):
                wd.stage(self.cache, self.registry, [dict(self.rows[0], **change)])
        data = wd.stage(self.cache, self.registry, self.rows)
        data[1]["claims"][0]["url"] = data[0]["url"]
        with self.assertRaisesRegex(ValueError, "Citation mismatch"):
            wd.report(data, self.rows)

    def test_qualified_and_deprecated_omitted(self) -> None:
        source = wd.load(FIXTURE)["entities"]["Q6726202"]
        statement = source["claims"]["P495"][0]
        changes: list[wd.Row] = [{"rank": "deprecated"}, {"qualifiers": {"P582": []}}]
        for change in changes:
            source["claims"]["P495"] = [dict(statement, **change)]
            self.assertEqual(list(wd.values(source, "P495")), [])

    def test_review_replay_and_tamper_detection(self) -> None:
        selection = self.root / "manifest.json"
        wd.dump(selection, self.rows)
        wd.dump(self.root / "sources.json", self.registry)
        staged = self.cache / "staged.json"
        wd.dump(staged, wd.stage(self.cache, self.registry, self.rows))
        with patch.object(wd, "SELECTION", selection):
            with self.assertRaisesRegex(ValueError, "Stale review"):
                wd.release(self.cache, "incorrect checksum", self.root)
            self.assertFalse((self.root / "records.json").exists())
            approval = wd.digest(staged)
            first = wd.release(self.cache, approval, self.root)
            self.assertEqual(first, wd.release(self.cache, approval, self.root))
            self.assertEqual(first, wd.audit(self.root))
            wd.dump(self.root / "records.json", [])
            with self.assertRaisesRegex(ValueError, "hash mismatch"):
                wd.audit(self.root)
            wd.dump(staged, [])
            with self.assertRaisesRegex(ValueError, "Stale review"):
                wd.release(self.cache, wd.digest(staged), self.root)
        self.assertEqual(
            json.loads((self.cache / "review.jsonl").read_text().splitlines()[0])[
                "approved"
            ],
            approval,
        )

    def test_public_snapshot(self) -> None:
        stats = wd.audit()
        self.assertEqual(stats["pinned_revisions"], stats["records"])
        self.assertGreater(stats["mapped"], 0)
        data = {r["id"]: r for r in wd.load(wd.DATA / "records.json")}
        self.assertEqual(data["Q7144236"]["municipality"], "Lalitpur")
        self.assertEqual(data["Q7144236"]["province"], "Bagmati Province")
        self.assertIsNone(data["Q33823"]["lat"])
        self.assertEqual(data["Q19830062"]["year"], 2015)
