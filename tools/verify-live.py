"""Check a clean release checkout against both remote branches and the public archive."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import shutil
import subprocess

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://thenepalarchive.org/"
REFS = ("refs/heads/main", "refs/heads/gh-pages")


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def check_branches(revision):
    lines = git("ls-remote", "--refs", "origin", *REFS).splitlines()
    remote = {name: sha for sha, name in (line.split() for line in lines)}
    if remote != dict.fromkeys(REFS, revision):
        raise SystemExit(f"Remote branches do not both match {revision}: {remote}")


def published_files():
    files = {"index.html", "questions.js", "guide.js", "geography.js", "data/guide.json",
             "data/sources.json", "data/areas.json", "data/open-data.json", "data/dataset-notes.json"}
    # Include changed data and client code from a merge, even when outside the guide.
    parents = git("rev-list", "--parents", "-1", "HEAD").split()
    if len(parents) > 1:
        changed = git("diff", "--name-only", "--diff-filter=ACMR", parents[1], "HEAD")
        for name in changed.splitlines():
            if re.fullmatch(r"(?:data/(?:text/)?[a-z0-9-]+\.json|[a-z0-9-]+\.(?:js|css))", name):
                files.add(name)
    return sorted(files)


def check_files(revision):
    def compare(name):
        path = "" if name == "index.html" else name
        body = subprocess.check_output([
            "curl", "--disable", "--fail", "--silent", "--show-error", "--compressed",
            "--max-time", "45", "--retry", "2", "--proto", "=https", SITE + path + "?v=" + revision,
        ])
        return body == (ROOT / name).read_bytes()

    names = published_files()
    with ThreadPoolExecutor(max_workers=3) as pool:
        stale = [name for name, ok in zip(names, pool.map(compare, names)) if not ok]
    if stale:
        raise SystemExit(f"Public content differs from {revision}: {', '.join(stale)}")
    print(f"Matched {len(names)} public files.", flush=True)


def check_search(revision, chromium):
    def rows(name):
        return json.loads((ROOT / "data" / (name + ".json")).read_text(encoding="utf-8"))

    guides = {row["id"]: row for row in rows("guide")}
    url = SITE + "?v=" + revision + "#"
    with sync_playwright() as pw, pw.chromium.launch(executable_path=chromium) as browser:
        errors = []
        page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(60000)
        expect.set_options(timeout=30000)
        for section, size in [("areas", len(rows("areas"))), ("datasets", len(rows("open-data"))),
                              ("guide", len(guides))]:
            page.goto(url + section, wait_until="domcontentloaded")
            expect(page.locator(".guideFilters [role=status]")).to_have_text(f"{size} of {size}", timeout=80000)
        query = page.locator("#query")
        answer = page.locator(".answerLead")
        for phrase, identifier in [
            ("janma darta", "ward-registration"),
            ("SEE result 2083", "see-exam-notices"),
            ("मेरो कित्ता", "merokitta-survey"),
            ("ambulance in Pokhara", "ambulance-nepal"),
        ]:
            query.fill(phrase)
            query.press("Enter")
            expect(answer).to_contain_text(guides[identifier]["title"])
            expect(answer.locator(".inlineSource")).to_have_attribute("href", guides[identifier]["url"])
        query.fill("पोखरा वडा ६")
        query.press("Enter")
        expect(answer).to_contain_text("14,455")
        if errors:
            raise SystemExit(f"Browser errors: {errors}")
    print("Checked three directories, four service answers with source links and a ward count.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", default=shutil.which("chromium"))
    args = parser.parse_args()
    revision = git("rev-parse", "HEAD")
    if git("status", "--porcelain", "--untracked-files=no"):
        raise SystemExit("Use a clean checkout of the deployed commit.")
    check_branches(revision)
    check_files(revision)
    check_search(revision, args.chromium)
    check_branches(revision)
    print(f"Verified {SITE}, main and gh-pages at {revision}.")


if __name__ == "__main__":
    main()
