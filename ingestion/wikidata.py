"""Narrow Wikidata linked-data adapter. No Action API, Wikipedia content, or media."""

import argparse
import hashlib
import json
import re
import time
import unicodedata
from collections import Counter
from collections.abc import Iterable, Iterator
from datetime import UTC, datetime
from email.message import Message
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Any
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

Row = dict[str, Any]
BASE = "https://www.wikidata.org"
LICENSE_URL = BASE + "/wiki/Wikidata:Licensing"
QID = re.compile(r"Q[1-9][0-9]{0,15}")
LIMIT = 5_000_000


def require(valid: object, message: str) -> None:
    if not valid:
        raise ValueError(message)


def dump(path: Path, obj: object) -> None:
    temp = path.with_suffix(".tmp")
    temp.write_text(
        json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    temp.replace(path)


def log(path: Path, **entry: object) -> None:
    with path.open("a", encoding="utf-8") as stream:
        stream.write(
            json.dumps({"time": datetime.now(UTC).isoformat(), **entry}) + "\n"
        )


def permits(robots: str, path: str) -> bool:
    # urllib.robotparser doesn't support the wildcard and longest-match
    # precedence required by Wikimedia's explicit Special:EntityData exception.
    agents: list[str] = []
    rules: list[tuple[str, str]] = []
    groups: list[tuple[list[str], list[tuple[str, str]]]] = []
    for line in robots.splitlines():
        key, _, val = line.split("#", 1)[0].partition(":")
        key, val = key.strip().lower(), val.strip()
        if key == "user-agent":
            if rules:
                groups.append((agents, rules))
                agents, rules = [], []
            agents.append(val.lower())
        elif key in ("allow", "disallow", "crawl-delay") and val:
            rules.append((key, val))
    groups.append((agents, rules))
    matched = [r for a, r in groups if "nepalculturalcommonsbot" in a]
    if not matched:
        matched = [r for a, r in groups if "*" in a]
    found = []
    for group in matched:
        for kind, val in group:
            if kind == "crawl-delay":
                require(
                    float(val) <= 1.5,
                    "Source asks for slower polling. Update policy and review.",
                )
                continue
            pattern = re.escape(val.removesuffix("$")).replace(r"\*", ".*") + (
                "$" if val.endswith("$") else ""
            )
            if re.match(pattern, path):
                found.append((len(val), kind == "allow"))
    # Require an explicit exception to the usual block on /wiki/Special:*
    return max(found, default=(0, False))[1]


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, *args: Any) -> None:
        return None


class Wikidata:
    def __init__(self, root: Path, contact: str) -> None:
        parsed = urlparse(contact)
        require(
            parsed.scheme == "https"
            and parsed.hostname
            and parsed.username is None
            and not parsed.query
            and not parsed.fragment
            and contact.isascii()
            and not re.search(r"[\s()]", contact),
            "Set a public operator contact URL without credentials or query parameters.",
        )
        self.headers = {"User-Agent": f"NepalCulturalCommonsBot/0.1 ({contact})"}
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        self.log = self.root / "requests.jsonl"
        self.pause = self.root / "retry.json"
        if self.pause.exists():
            require(
                time.time() >= load(self.pause)["after"],
                "Respect source backoff before restarting",
            )

        self.opener = build_opener(NoRedirects())
        self.next_at = 0.0
        self.robots = self._get("/robots.txt")[0].decode("utf-8")
        require(
            permits(self.robots, "/wiki/Special:EntityData/Q42.json"),
            "No permission in robots.txt",
        )

    def _get(
        self, path: str, headers: dict[str, str] | None = None
    ) -> tuple[bytes, Message]:
        time.sleep(max(0, self.next_at - time.monotonic()))
        req = Request(BASE + path, headers={**self.headers, **(headers or {})})
        try:
            with self.opener.open(req, timeout=30) as response:
                payload = response.read(LIMIT + 1)
                require(len(payload) <= LIMIT, "Response too large")
                log(self.log, request_path=path, status=response.status)
                return payload, response.headers
        except HTTPError as exc:
            log(
                self.log,
                request_path=path,
                status=exc.code,
                retry_after=exc.headers.get("Retry-After"),
            )
            if exc.code in (429, 503) or exc.headers.get("Retry-After"):
                delay = exc.headers.get("Retry-After", "3600")
                if delay.isdigit():
                    after = time.time() + int(delay)
                else:
                    try:
                        after = parsedate_to_datetime(delay).timestamp()
                    except (ValueError, OverflowError):
                        after = time.time() + 3600
                dump(self.pause, {"after": max(after, time.time() + 60)})
            # Stop the entire run on throttle. Never retry in the same run.
            raise
        finally:
            self.next_at = time.monotonic() + 1.5

    def fetch(self, qid: str, revision: int | None = None) -> Row:
        require(QID.fullmatch(qid), "Invalid Wikidata item ID")
        path = f"/wiki/Special:EntityData/{qid}.json"
        if revision is not None:
            require(type(revision) is int and revision > 0, "Invalid revision")
            path += f"?revision={revision}"
        require(permits(self.robots, path), "robots.txt denies access")
        dest = self.root / (qid + ".json")
        previous: Row = (
            json.loads(dest.read_text(encoding="utf-8")) if dest.exists() else {}
        )
        if revision and previous and previous["item"]["lastrevid"] == revision:
            return previous
        headers = {"Accept": "application/json"}
        if not revision and previous.get("modified"):
            headers["If-Modified-Since"] = previous["modified"]
        try:
            raw, response = self._get(path, headers)
        except HTTPError as exc:
            if exc.code == 304 and previous and not revision:
                return previous
            raise
        require(
            response.get("Content-Type", "").split(";")[0] == "application/json",
            "Unexpected data format",
        )
        item = json.loads(raw)["entities"][qid]
        if revision:
            require(
                item["lastrevid"] == revision, "Source returned an unexpected revision"
            )
        require(
            item["type"] == "item" and item["ns"] == 0 and item["id"] == qid,
            "Wrong namespace, redirect or entity",
        )
        require(
            isinstance(item["lastrevid"], int) and item["lastrevid"] > 0,
            "Missing revision",
        )
        if previous:
            require(
                item["lastrevid"] >= previous["item"]["lastrevid"],
                "Older revision received",
            )
        record = {
            "item": item,
            "license": "CC0-1.0",
            "license_url": LICENSE_URL,
            "url": BASE + path.partition("?")[0],
            "modified": response.get("Last-Modified"),
            "fetched": datetime.now(UTC).isoformat(),
        }
        dump(dest, record)
        return record


ROOT = Path(__file__).resolve().parents[1]
SELECTION = Path(__file__).with_name("selection.json")
DATA = ROOT / "data"
KINDS = {
    "place",
    "heritage",
    "practice",
    "object",
    "person",
    "music",
    "community",
    "language",
    "festival",
    "event",
    "institution",
    "publication",
    "archive",
}
LANGS = ("new", "mai", "bho", "awa")
# Ambiguous or outdated Wikidata labels discovered during source review.
OMIT = {
    "Q3037": {"new"},
    "Q9213": {"new"},
    "Q6640": {"new"},
    "Q6647": {"new", "mai"},
    "Q440856": {"new"},
    "Q378649": {"new"},
    "Q25104015": {"bho"},
    "Q25104016": {"bho", "mai"},
    "Q25104008": {"bho", "mai"},
    "Q25104017": {"bho", "mai"},
    "Q25104019": {"bho", "mai"},
    "Q588239": {"bho"},
    "Q262223": {"new"},
    "Q1062150": {"new"},
}
AUTHORITY = {
    "P220": "ISO 639-3 code",
    "P244": "Library of Congress identifier",
    "P757": "World Heritage identifier",
    "P1566": "GeoNames identifier",
}
LINKS = {
    "P36": "has capital",
    "P37": "lists official language",
    "P131": "located in",
    "P361": "part of",
    "P706": "located in",
    "P282": "written in",
    "P279": "type of",
    "P495": "origin recorded in",
    "P1412": "uses language",
    "P407": "in language",
    "P103": "language association",
    "P2936": "language association",
    "P2341": "associated with",
    "P1018": "regulated by",
    "P149": "architectural style",
    "P159": "headquarters in",
    "P276": "located in",
    "P457": "established by",
}
DATES = {"P571": "Inception", "P580": "Start date", "P585": "Event date"}


def load(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def clean(value: str) -> str:
    return unicodedata.normalize("NFC", " ".join(value.split()))


def unique(values: Iterable[str]) -> list[str]:
    index: dict[str, str] = {}
    for raw in values:
        value = clean(raw)
        if value:
            index.setdefault(value.casefold(), value)
    return list(index.values())


def validate_source(registry: list[Row]) -> None:
    sources = [source for source in registry if source["id"] == "wikidata"]
    require(len(sources) == 1, "Ambiguous source entry")
    source = sources[0]
    require(
        source["license"] == "CC0-1.0"
        and source["mode"] == "metadata"
        and LICENSE_URL in source["evidence"],
        "Review Wikidata licensing and ingestion policy",
    )


def validate_item(record: Row, config: Row) -> None:
    item = record["item"]
    qid = config["id"]
    require(
        QID.fullmatch(qid)
        and qid == item["id"]
        and item["ns"] == 0
        and item["type"] == "item",
        "Expected Wikidata item",
    )
    require(
        record["url"] == f"{BASE}/wiki/Special:EntityData/{qid}.json"
        and record["license"] == "CC0-1.0"
        and record["license_url"] == LICENSE_URL,
        "Unapproved rights or origin",
    )
    require(
        item["labels"]["en"]["value"] == config["label"], "Label changed, review " + qid
    )
    require(
        isinstance(item["lastrevid"], int) and item["lastrevid"] > 0, "Missing revision"
    )
    require(config["kind"] in KINDS, "Unknown ontology term")
    require(
        not config.get("plot")
        or config["kind"] in {"institution", "archive", "place", "heritage"},
        "Location withheld",
    )


def values(item: Row, prop: str) -> Iterator[tuple[Any, str]]:
    """Truthy values only. Never flatten qualified historical or disputed statements."""
    rows = item["claims"].get(prop, [])
    best = "preferred" if any(row["rank"] == "preferred" for row in rows) else "normal"
    for row in rows:
        if row["rank"] != best or row["mainsnak"]["snaktype"] != "value":
            continue
        qualifiers = row.get("qualifiers", {})
        scope = ""
        if qualifiers:
            if (
                prop != "P131"
                or set(qualifiers) != {"P580"}
                or len(qualifiers["P580"]) != 1
            ):
                continue
            scope = "Since " + calendar_date(
                qualifiers["P580"][0]["datavalue"]["value"]
            )
        yield row["mainsnak"]["datavalue"]["value"], scope


def calendar_date(time_value: Row) -> str:
    require(time_value["calendarmodel"].endswith("/Q1985727"), "Gregorian dates only")
    require(
        not time_value.get("before") and not time_value.get("after"),
        "Approximate date, review required",
    )
    precision = time_value["precision"]
    require(
        precision in {9, 10, 11}
        and re.match(r"^\+\d{4}-\d\d-\d\dT", time_value["time"]),
        "Ambiguous date",
    )
    value: str = time_value["time"][1 : 5 + 3 * (precision - 9)]
    datetime.strptime(value, {9: "%Y", 10: "%Y-%m", 11: "%Y-%m-%d"}[precision])
    return value


def normalize(record: Row, config: Row, index: dict[str, Row]) -> Row:
    validate_item(record, config)
    item = record["item"]
    qid = item["id"]
    url = f"{BASE}/w/index.php?title={qid}&oldid={item['lastrevid']}"
    kind = config["kind"]
    labels = {key: clean(v["value"]) for key, v in item["labels"].items()}
    titles = [
        clean(item["sitelinks"][key]["title"])
        for key in ("enwiki", "newiki")
        if key in item["sitelinks"]
    ]
    variants = [
        clean(a["value"])
        for language in ("en", "ne", "new")
        for a in item["aliases"].get(language, [])
    ]
    name = config.get("display", labels["en"])
    require(
        name in [labels["en"], *titles, *variants], "Unsupported display name " + name
    )
    name = name[:1].upper() + name[1:]
    name_ne = labels.get("ne", "")
    aliases = config.get("aliases", [])
    require(all(clean(a) in variants for a in aliases), "Check aliases " + qid)
    # Sitelink titles provide spelling variants only. Never import page content.
    alternatives = unique(
        [name, name_ne, labels["en"], *aliases, *(t for t in titles if "(" not in t)]
    )
    aliases = [v for v in alternatives if v not in (name, name_ne)]
    names = {
        k: labels[k].replace("_", " ")
        for k in LANGS
        if k in labels and k not in OMIT.get(qid, set())
    }
    descriptions = {key: clean(v["value"]) for key, v in item["descriptions"].items()}
    desc = config.get("excerpt", descriptions["en"])
    require(desc in descriptions["en"], "Recheck description " + qid)
    description = desc[:1].upper() + desc[1:].rstrip(".") + "."
    ne = descriptions["ne"] if config.get("ne_description") else ""
    claims = []
    links: dict[tuple[str, str], Row] = {}
    revised = item["modified"][:10]

    def evidence(
        predicate: str,
        prop: str = "",
        scope: str = "",
        uncertainty: str = "",
        date: str = revised,
    ) -> dict[str, str]:
        return {
            "predicate": predicate,
            "url": url + ("#" + prop if prop else ""),
            "scope": scope,
            "date": date,
            "uncertainty": uncertainty,
        }

    claims.append(
        dict(
            value=desc,
            **evidence(
                "Source description",
                scope="Wikidata · English excerpt"
                if "excerpt" in config
                else "Wikidata · English",
                uncertainty="One catalogue description. Usage and interpretations can vary."
                if kind in {"community", "festival", "music", "practice", "language"}
                else "",
            ),
        )
    )
    if ne:
        claims.append(
            dict(value=ne, **evidence("Source description", scope="Wikidata · नेपाली"))
        )
    for prop, predicate in AUTHORITY.items():
        if prop == "P757" and kind != "heritage":
            continue
        if prop == "P1566" and kind != "place":
            continue
        for value in unique([v for v, _ in values(item, prop)]):
            claims.append(
                dict(value=value, **evidence(predicate, prop, "Wikidata · " + prop))
            )
    year = lat = lon = None
    if "date" in config:
        prop = config["date"]
        dates = unique([calendar_date(v) for v, _ in values(item, prop)])
        require(len(dates) == 1, "Date requires source review " + qid)
        year = int(dates[0][:4])
        claims.append(
            dict(
                value=dates[0],
                **evidence(DATES[prop], prop, "Gregorian calendar", date=dates[0]),
            )
        )
    if config.get("plot"):
        points = [v for v, _ in values(item, "P625")]
        require(
            len(points) == 1 and points[0]["globe"].endswith("/Q2"),
            "Missing or ambiguous map point",
        )
        lat, lon = round(points[0]["latitude"], 2), round(points[0]["longitude"], 2)
        require(26 < lat < 31 and 80 < lon < 89, "Unexpected location")
        claims.append(
            dict(
                value=f"{lat:.2f}, {lon:.2f}",
                **evidence(
                    "Approximate location",
                    "P625",
                    "WGS 84 · latitude, longitude",
                    "Rounded to 0.01°. No boundary is implied.",
                ),
            )
        )
    for prop, predicate in LINKS.items():
        if prop == "P131" and kind not in {
            "place",
            "heritage",
            "archive",
            "institution",
        }:
            continue
        if prop == "P407" and kind == "language":
            continue
        if prop == "P276" and qid == "Q588239":
            continue  # retain district only, city association ambiguous
        if prop == "P2936" and qid == "Q837":
            continue  # avoid a partial national inventory
        for value, scope in values(item, prop):
            target = value["id"]
            if target not in index or target == qid:
                continue
            if prop == "P2341" and index[target]["kind"] != "community":
                continue
            if (
                prop == "P131"
                and target == "Q837"
                and config.get("level") != "province"
            ):
                continue
            caveat = (
                "Associations are non-exclusive and may vary."
                if kind in {"language", "community", "music"}
                else ""
            )
            links.setdefault(
                (predicate, target),
                dict(
                    target=target,
                    **evidence(predicate, prop, scope or "Wikidata · " + prop, caveat),
                ),
            )
    for mention in config.get("mentions", []):
        language = mention["language"]
        target = mention["target"]
        predicate = mention["predicate"]
        require(
            target in index
            and target != qid
            and mention["match"] in descriptions[language],
            "Recheck description-based link",
        )
        links[(predicate, target)] = dict(
            target=target,
            **evidence(
                predicate,
                scope=f"Wikidata description ({language}) · " + mention["match"],
                uncertainty="This association is non-exclusive.",
            ),
        )
    if (
        not links
        and any(v["id"] == "Q837" for v, _ in values(item, "P17"))
        and "Q837" in index
        and qid != "Q837"
    ):
        predicate = {"festival": "observed in", "event": "event in"}.get(
            kind, "associated with"
        )
        links[(predicate, "Q837")] = dict(
            target="Q837",
            **evidence(
                predicate,
                "P17",
                "Wikidata · P17",
                "Other countries may also be associated.",
            ),
        )
    return {
        "id": qid,
        "name": name,
        "name_ne": name_ne,
        "aliases": aliases,
        "names": names,
        "kind": kind,
        "description": description,
        "description_ne": ne,
        "source": "wikidata",
        "url": url,
        "year": year,
        "lat": lat,
        "lon": lon,
        "province": "",
        "district": "",
        "municipality": "",
        "claims": claims,
        "relations": list(links.values()),
    }


def resolve(records: list[Row], index: dict[str, Row]) -> list[Row]:
    """Derive administrative filter labels by following cited location links."""
    by_id = {v["id"]: v for v in records}
    for entity in records:
        stack = [entity["id"]]
        seen = set()
        while stack:
            qid = stack.pop()
            if qid in seen:
                continue
            seen.add(qid)
            target = by_id[qid]
            if level := index[qid].get("level"):
                require(
                    not entity[level] or entity[level] == target["name"],
                    "Conflicting administrative labels",
                )
                entity[level] = target["name"]
            stack.extend(
                link["target"]
                for link in target["relations"]
                if link["predicate"] == "located in"
            )
        for edge in entity["relations"]:
            require(edge["target"] in by_id, "Missing target " + edge["target"])
    return records


def selected(rows: list[Row]) -> dict[str, Row]:
    index: dict[str, Row] = {}
    for spec in rows:
        qid = spec["id"]
        require(QID.fullmatch(qid), "Invalid item ID")
        require(
            spec.get("level") in (None, "province", "district", "municipality"),
            "Invalid administrative level",
        )
        require(type(spec.get("plot", False)) is bool, "Explicit map opt-in required")
        require(
            spec.get("date") is None or spec["date"] in DATES,
            "Unexpected time property",
        )
        require(index.setdefault(qid, spec) == spec, "Conflicting entity definitions")
    return index


def stage(cache: Path, registry: list[Row], rows: list[Row]) -> list[Row]:
    validate_source(registry)
    index = selected(rows)
    normalized = [
        normalize(load(cache / (qid + ".json")), config, index)
        for qid, config in index.items()
    ]
    return resolve(normalized, index)


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def report(records: list[Row], rows: list[Row]) -> Row:
    index = selected(rows)
    ids = {r["id"] for r in records}
    require(
        ids and ids == set(index) and len(records) == len(ids),
        "Selection mismatch or duplicates",
    )
    connected = set()
    for record in records:
        qid = record["id"]
        url = record["url"]
        require(
            record["source"] == "wikidata" and record["kind"] == index[qid]["kind"],
            "Unexpected source or type",
        )
        require(
            re.fullmatch(
                re.escape(BASE + f"/w/index.php?title={qid}&oldid=") + r"[1-9]\d*", url
            ),
            "Unpinned revision",
        )
        require(record["name"] and record["claims"], "Name and citation required")
        for fact in record["claims"] + record["relations"]:
            require(
                fact["predicate"]
                and fact["date"]
                and re.fullmatch(re.escape(url) + r"(#P\d+)?", fact["url"]),
                "Citation mismatch",
            )
        for link in record["relations"]:
            require(
                link["target"] in ids and link["target"] != qid,
                "Dangling or reflexive relationship",
            )
            connected.update([qid, link["target"]])
        if record["lat"] is not None or record["lon"] is not None:
            require(
                index[qid].get("plot")
                and record["kind"] in {"place", "heritage", "archive", "institution"},
                "Unexpected map data",
            )
            require(
                all(
                    type(v) in (int, float) and round(v, 2) == v
                    for v in [record["lat"], record["lon"]]
                ),
                "Unexpected map precision",
            )
    return {
        "source": "wikidata",
        "credit": "Wikidata contributors",
        "license": "CC0-1.0",
        "license_url": LICENSE_URL,
        "scope": "Selected public Wikidata items only. Source-checked metadata, no assertion of community verification.",
        "selected": len(rows),
        "duplicates_collapsed": len(rows) - len(index),
        "records": len(records),
        "by_kind": dict(sorted(Counter(v["kind"] for v in records).items())),
        "claims": sum(len(v["claims"]) for v in records),
        "relations": sum(len(v["relations"]) for v in records),
        "connected_records": len(connected),
        "mapped": sum(v["lat"] is not None for v in records),
        "dated": sum(v["year"] is not None for v in records),
        "nepali_names": sum(bool(v["name_ne"]) for v in records),
        "nepali_descriptions": sum(bool(v["description_ne"]) for v in records),
        "aliases": sum(len(v["aliases"]) for v in records),
        "pinned_revisions": len(ids),
    }


def release(cache: Path, approval: str, output: Path = DATA) -> Row:
    rows = load(SELECTION)
    records = stage(cache, load(output / "sources.json"), rows)
    staged = cache / "staged.json"
    require(
        records == load(staged) and approval == digest(staged),
        "Stale review. Restage and inspect the changed output.",
    )
    stats = report(records, rows)
    stats["selection_sha256"] = digest(SELECTION)
    fetched = [load(cache / (r["id"] + ".json"))["fetched"] for r in records]
    stats["retrieved_from"] = min(fetched)
    stats["retrieved_through"] = max(fetched)
    dump(output / "records.json", records)
    stats["records_sha256"] = digest(output / "records.json")
    dump(output / "ingest-report.json", stats)
    log(cache / "review.jsonl", approved=approval, stats=stats)
    return stats


def audit(output: Path = DATA) -> Row:
    validate_source(load(output / "sources.json"))
    stats: Row = load(output / "ingest-report.json")
    require(
        stats["selection_sha256"] == digest(SELECTION)
        and stats["records_sha256"] == digest(output / "records.json"),
        "Release hash mismatch",
    )
    actual = report(load(output / "records.json"), load(SELECTION))
    require(
        all(stats.get(key) == value for key, value in actual.items()),
        "Inconsistent report",
    )
    return stats


def main() -> None:
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--cache", type=Path, default=ROOT / ".private" / "wikidata")
    ops = cli.add_subparsers(dest="command", required=True)
    fetch = ops.add_parser(
        "fetch", help="Refresh the private cache and stage candidates"
    )
    fetch.add_argument("--contact", required=True, help="Real operator contact URL")
    reproduce = ops.add_parser(
        "reproduce",
        help="Fetch pinned revisions into a separate cache and compare to this release",
    )
    reproduce.add_argument("--contact", required=True, help="Real operator contact URL")
    ops.add_parser("stage", help="Rebuild the private candidate file offline")
    publish = ops.add_parser("release", help="Write the reviewed snapshot into data/")
    publish.add_argument(
        "--approve", required=True, help="SHA-256 of the reviewed staging file"
    )
    ops.add_parser("audit", help="Check the public release offline without a cache")
    args = cli.parse_args()
    if args.command == "audit":
        print(json.dumps(audit(), indent=2))
    elif args.command == "reproduce":
        stats = audit()
        cache = args.cache / "replay" / stats["records_sha256"]
        source = Wikidata(cache, args.contact)
        for record in load(DATA / "records.json"):
            revision = int(record["url"].rsplit("=", 1)[1])
            source.fetch(record["id"], revision=revision)
        rebuilt = stage(cache, load(DATA / "sources.json"), load(SELECTION))
        dump(cache / "rebuilt.json", rebuilt)
        require(
            digest(cache / "rebuilt.json") == stats["records_sha256"],
            "Pinned source differs from this snapshot",
        )
        print("Reproduced", stats["records"], "records from Wikidata revisions.")
    elif args.command == "release":
        print(json.dumps(release(args.cache, args.approve), indent=2))
    else:
        registry = load(DATA / "sources.json")
        validate_source(registry)
        rows = load(SELECTION)
        if args.command == "fetch":
            source = Wikidata(args.cache, args.contact)
            for qid in selected(rows):
                source.fetch(qid)
        records = stage(args.cache, registry, rows)
        stats = report(records, rows)
        path = args.cache / "staged.json"
        dump(path, records)
        log(args.cache / "review.jsonl", staged=digest(path), stats=stats)
        print(json.dumps(stats, indent=2))
        print("Review", path, "SHA-256", digest(path))


if __name__ == "__main__":
    main()
