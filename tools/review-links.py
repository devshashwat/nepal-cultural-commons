"""Queue guide links for editorial review. Never change the catalogue or follow redirects.

Use on the maintained catalogue only. Exit 0 means no flags, 1 means review needed,
and 2 means invalid input or setup. Online checks require curl.
"""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
from urllib.parse import urlsplit


GUIDE = Path(__file__).resolve().parents[1] / "data" / "guide.json"
NEPAL = timezone(timedelta(hours=5, minutes=45))
# Explicitly review new publishers before scheduled jobs contact them.
PARTNERS = {
    "commons.wikimedia.org", "ctevt.org.np", "danam.cats.uni-heidelberg.de",
    "data.worldbank.org", "deafnepal.org.np", "download.geofabrik.de", "kukl.org.np",
    "mapping.ctevt.org.np", "nafanepal.org", "nea.org.np", "nepalpicturelibrary.org",
    "nfdn.org.np", "nmc.org.np", "nocnepal.org.np", "pustakalaya.org", "the-anfa.com",
    "whc.unesco.org", "wiki.openstreetmap.org", "www.digitalhimalaya.com",
    "www.himalayandatabase.com", "www.nepjol.info", "www.nhrcnepal.org", "www.nrb.org.np",
    "www.paralympic.org",
}


def publisher(url):
    if not isinstance(url, str) or re.search(r"[\x00-\x20\x7f\\]", url):
        raise ValueError
    parts = urlsplit(url)
    host = parts.hostname
    if not host or parts.scheme != "https" or parts.netloc.lower() != host:
        raise ValueError
    if not re.fullmatch(r"[a-z0-9.-]+", host) or ".." in host:
        raise ValueError
    return host


def queue(rows, today):
    if not isinstance(rows, list) or not rows:
        raise ValueError
    problems = defaultdict(list)
    batches = defaultdict(lambda: defaultdict(list))
    seen = set()
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError
        identifier = row["id"]
        days = row["reviewDays"]
        if not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,99}", identifier) or identifier in seen:
            raise ValueError
        seen.add(identifier)
        if type(days) is not int or days <= 0:
            raise ValueError
        if not row.get("checked"):
            problems[identifier].append("no-review-date")
        else:
            checked = date.fromisoformat(row["checked"])
            if checked > today:
                problems[identifier].append("future-review-date")
            elif (today - checked).days >= days:
                problems[identifier].append("editorial-review-due")
        if row.get("accessNote"):
            problems[identifier].append("recheck-access-note")
        url = row["url"]
        host = publisher(url)
        if not host.endswith((".gov.np", ".edu.np")) and host not in PARTNERS:
            problems[identifier].append("unapproved-host-skipped")
        else:
            batches[host][url.split("#", 1)[0]].append(identifier)
    return batches, problems


class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ignore = False
        self.text = []
        self.refresh = False
        self.fallback = False

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.ignore = True
        if tag == "noscript":
            self.fallback = True
        if tag == "meta" and not self.fallback:
            meta = dict(attrs)
            if (meta.get("http-equiv") or "").lower() == "refresh" and "url" in (meta.get("content") or "").lower():
                self.refresh = True

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.ignore = False
        if tag == "noscript":
            self.fallback = False

    def handle_data(self, data):
        if not self.ignore:
            self.text.append(data)


def classify(code, body):
    if 300 <= code < 400:
        return "redirect"
    if code != 200:
        return f"http-{code}"
    if body.startswith(b"%PDF-"):
        return None
    page = VisibleText()
    try:
        page.feed(body.decode("utf-8", errors="replace"))
        page.close()
    except (ValueError, AssertionError):
        return "unreadable"
    if page.refresh:
        return "meta-refresh"
    text = " ".join(" ".join(page.text).lower().split())
    intro = text[:500]
    if re.search(r"access denied|web page blocked|verify you are human|just a moment\.\.\.|checking your browser|"
                 r"page not found|404 not found|service unavailable|domain (is )?for sale|"
                 r"website suspended|under maintenance|domain (?:has )?expired|"
                 r"buy this domain|online casino|पृष्ठ फेला परेन", intro):
        return "possible-error-page"
    if len(text) < 500 and re.search(r"enable javascript|javascript (is )?required", text):
        return "javascript-required"
    if len(text) < 45:
        return "little-visible-text"
    return None


def probe(url):
    # No cookies, curl configuration, redirects or form submissions. Never log remote text.
    command = [
        "curl", "--disable", "--silent", "--globoff", "--proto", "=https",
        "--connect-timeout", "6", "--max-time", "18", "--max-filesize", "2097152",
        "--user-agent", "NepalArchive-LinkReview/1.0", "--write-out", "%{response_code}",
        "--url", url,
    ]
    try:
        result = subprocess.run(command, stdin=subprocess.DEVNULL, capture_output=True, timeout=22)
    except subprocess.TimeoutExpired:
        return "timeout"
    if result.returncode:
        return {6: "dns", 28: "timeout", 60: "tls", 63: "size-limit"}.get(result.returncode, "network-error")
    return classify(int(result.stdout[-3:]), result.stdout[:-3])


def review_batch(links):
    flags = {}
    stop = False
    for index, (url, ids) in enumerate(links.items()):
        if stop:
            issue = "skipped-after-host-error"
        else:
            if index:
                time.sleep(1)
            issue = probe(url)
            stop = issue in ("http-429", "http-503", "tls", "timeout", "dns", "network-error")
        if issue:
            flags.update((identifier, issue) for identifier in ids)
    return flags


def self_test():
    today = date(2026, 1, 8)
    item = dict(id="a", url="https://example.gov.np/", checked="2026-01-01", reviewDays=7)
    batches, problems = queue([item, dict(item, id="b", checked="2026-01-02")], today)
    assert problems == {"a": ["editorial-review-due"]}
    assert len(batches["example.gov.np"]) == 1
    assert queue([dict(item, url="https://localhost/")], today)[0] == {}
    for url in ["http://example.gov.np", "https://example.gov.np@localhost/", "https://x.gov.np:123/"]:
        try:
            publisher(url)
        except ValueError:
            continue
        raise AssertionError("Rejected URL was accepted")
    assert classify(302, b"") == "redirect"
    assert classify(200, b'<meta http-equiv="refresh" content="0; url=/">') == "meta-refresh"
    assert classify(429, b"") == "http-429"
    assert classify(200, b"<script>ignore this</script>Please enable JavaScript") == "javascript-required"
    assert classify(200, b"Access denied") == "possible-error-page"
    assert classify(200, b"<main>Publication catalogue with browse and search services.</main>") is None
    print("Guide review tests passed.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", nargs="?", type=Path, default=GUIDE)
    parser.add_argument("--offline", action="store_true", help="Check dates and publishers without network access")
    parser.add_argument("--self-test", action="store_true", help="Run local tests only")
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return 0
    today = datetime.now(NEPAL).date()
    try:
        rows = json.loads(args.file.read_text(encoding="utf-8"))
        batches, problems = queue(rows, today)
    except (OSError, KeyError, TypeError, ValueError):
        print("Invalid guide. Check file, unique IDs, dates, review intervals and HTTPS URLs.", file=sys.stderr)
        return 2
    if not args.offline:
        if not shutil.which("curl"):
            print("Online review requires curl.", file=sys.stderr)
            return 2
        with ThreadPoolExecutor(max_workers=5) as pool:
            for flags in pool.map(review_batch, batches.values()):
                for identifier, issue in flags.items():
                    problems[identifier].append(issue)
    print(json.dumps({
        "dateNepal": str(today), "records": len(rows), "offline": args.offline,
        "note": "Reachability does not establish accuracy. Review sources before updating checked.",
        "reviewCount": len(problems), "review": dict(sorted(problems.items())),
    }, indent=2))
    return int(bool(problems))


if __name__ == "__main__":
    sys.exit(main())
