"""Verify every internal URL, media digest and exported ID before local packaging."""

import csv
import hashlib
import json
import posixpath
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

BASE = Path(__file__).resolve().parent
SITE = BASE / "site"
FILES = {p.relative_to(SITE).as_posix(): p for p in SITE.rglob("*") if p.is_file()}
pages = {k for k in FILES if k.endswith(".html")}
anchors = {}
internal = []
external = set()
children = {}
issues = []


def check_link(page, raw, tag):
    url = urlsplit(raw)
    if url.scheme in ("https", "http") and tag == "a":
        external.add(raw)
        return
    if url.scheme or url.netloc or url.path.startswith("/"):
        issues.append(("absolute", page, raw))
        return
    dst = (
        posixpath.normpath(posixpath.join(posixpath.dirname(page), url.path))
        if url.path
        else page
    )
    if dst not in FILES:
        issues.append(("missing", page, dst))
    if dst in pages:
        children.setdefault(page, set()).add(dst)
    internal.append((page, dst, url.fragment))


class Audit(HTMLParser):
    def __init__(self, name):
        super().__init__()
        self.name = name
        anchors[name] = set()

    def handle_starttag(self, tag, attrs):
        args = dict(attrs)
        if "id" in args:
            assert args["id"] not in anchors[self.name], (self.name, args["id"])
            anchors[self.name].add(args["id"])
        if tag == "form":
            assert args.get("method", "get").lower() == "get"
        if tag == "input":
            assert args.get("type", "") not in ["password", "file"]
        for field in ["href", "src", "action", "data-relief"]:
            if field in args:
                check_link(self.name, args[field], tag)


for name, file in FILES.items():
    assert not file.is_symlink()
    assert name == ".nojekyll" or not any(
        s.startswith(".") for s in file.relative_to(SITE).parts
    )
    assert name in [".nojekyll", "index.html"] or name.endswith(
        (
            ".css",
            ".js",
            ".svg",
            ".jpg",
            ".png",
            ".woff2",
            ".txt",
            ".json",
            ".geojson",
            ".jsonld",
            ".csv",
            ".ogg",
            ".webp",
            ".html",
        )
    )
    if name in pages or file.suffix in (
        ".json",
        ".jsonld",
        ".csv",
        ".geojson",
        ".css",
        ".js",
    ):
        data = file.read_text(encoding="utf-8")
        for term in [
            "127.0.0.1",
            "localhost",
            "/workspace/",
            "preview.chatgpt.site",
            "csrfmiddlewaretoken",
            "/login/",
            "/contribute/",
            "/api/export/",
            "/review/",
            "POSTGRES_PASSWORD",
            "SECRET_KEY",
        ]:
            assert term not in data, (name, term)
    if name in pages:
        parser = Audit(name)
        parser.feed(data)
        parser.close()
        assert 'lang="ne"' in data if name.startswith("ne/") else 'lang="en"' in data
    elif name.endswith(".css"):
        for url in re.findall(r"url\(([^)]+)\)", data):
            if not url.startswith("#"):
                check_link(name, url, "css")

for url, dst, fragment in internal:
    if fragment and fragment not in anchors.get(dst, {}):
        issues.append(("anchor", url, dst, fragment))
if issues:
    raise AssertionError(issues[:6])
visited = set()
pending = ["index.html"]
while pending:
    current = pending.pop()
    if current not in visited:
        visited.add(current)
        pending.extend(children[current] - visited)
assert pages == visited, pages - visited
assert len(pages) == 488


def load(name):
    return json.loads(FILES["downloads/" + name].read_bytes())


rows = load("commons.json")["results"]
ids = {r["id"] for r in rows}
assert len(ids) == len(rows) == 101
assert all(
    r["license"] == "CC0-1.0"
    and r["source"] == "wikidata"
    and not r["tk_label"]
    and "oldid=" in r["url"]
    for r in rows
)
assert sum(len(r["claims"]) for r in rows) == 285
assert sum(len(r["relationships"]) for r in rows) == 141
for row in rows:
    qid = row["id"]
    assert load("records/" + qid + ".json") == row
    for label in ["", "ne/"]:
        assert (
            f"{label}entity/{qid}/index.html" in pages
            and f"{label}graph/{qid}/index.html" in pages
        )
    for item in row["claims"] + row["relationships"]:
        assert item["url"].startswith(row["url"]) and item.get("target", qid) in ids
assert {r["@id"] for r in load("commons.jsonld")["@graph"]} == {
    "http://www.wikidata.org/entity/" + i for i in ids
}
assert {r["id"] for r in load("commons.geojson")["features"]} == {
    r["id"] for r in rows if r["lat"] is not None
}
with FILES["downloads/commons.csv"].open() as fd:
    assert {r["id"] for r in csv.DictReader(fd)} == ids
media = load("media.json")
assert len(media) == 16
assert {r["file"].lstrip("/") for r in media} == {
    k for k in FILES if k.startswith("media/") and not k.endswith(".html")
}
for obj in media:
    file = FILES[obj["file"].lstrip("/")]
    assert hashlib.sha256(file.read_bytes()).hexdigest() == obj["sha256"]
    assert (
        obj["license_url"]
        and obj["credit"]
        and obj["original_title"]
        and obj["reviewed_revision"]
    )
print(
    len(pages),
    "reachable pages,",
    len(internal),
    "local references,",
    len(external),
    "external citations/links (not fetched)",
)
print("All four catalogue formats, every item JSON and all 16 media digests passed.")
out = BASE.parent / "Nepal-Cultural-Commons-Pages.zip"
with ZipFile(out, "w", compression=ZIP_DEFLATED) as z:
    for key, file in sorted(FILES.items()):
        info = ZipInfo(key)
        info.external_attr = 0o100644 << 16
        z.writestr(info, file.read_bytes(), compress_type=ZIP_DEFLATED)
with ZipFile(out) as z:
    assert z.testzip() is None and set(z.namelist()) == FILES.keys()
    assert all(z.read(name) == p.read_bytes() for name, p in FILES.items())
print(
    "Verified",
    len(FILES),
    "files in",
    out.name,
    hashlib.sha256(out.read_bytes()).hexdigest(),
)
