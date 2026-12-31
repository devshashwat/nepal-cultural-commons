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
    files = {"assets/mark.svg", "assets/provinces.svg", "assets/share/archive.jpg",
             "assets/share/library.jpg", "assets/share/books/brown.jpg",
             "flow.css", "flow.js", "recommendations.js", "data/trails.json",
             "index.html", "questions.js", "guide.js", "geography.js", "data/guide.json",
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
        page.goto(SITE + "?v=" + revision, wait_until="domcontentloaded")
        first = page.locator('#mosaic [data-kind="trail"]').first
        start = first.locator("ol a").first
        expect(start).to_be_visible(timeout=80000)
        expect(page.locator(".glassBar > :is(a,button):visible")).to_have_count(4)
        page.locator("#glassStart").click()
        tray = page.locator("#glassTray")
        expect(tray.locator(".browsePicks a:visible")).to_have_count(4)
        expect(tray.locator("#browseCollections")).to_be_hidden()
        tray.locator(".browseMore").click()
        expect(tray.locator('[href="#datasets"]')).to_be_visible()
        tray.locator("[data-back]").click()
        expect(tray.locator(".browseMore")).to_be_focused()
        tray.locator('[aria-controls="browseSettings"]').click()
        expect(tray.locator("#themeToggle")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator("#glassStart")).to_be_focused()
        print("Checked Browse, the collections directory and Settings.", flush=True)
        path = start.get_attribute("href")
        second = first.locator("ol a").nth(1).get_attribute("href")
        start.click()
        expect(page.locator(".is-expanded")).to_have_attribute("data-expanded-href", path)
        expect(page.locator(".nextLink").first).to_be_visible()
        nav = page.locator(".trailProgress")
        expect(nav.locator(".right")).to_have_attribute("href", second)
        nav.locator(".right").click()
        expect(page.locator(".is-expanded")).to_have_attribute("data-expanded-href", second)
        expect(nav.locator(".left")).to_have_attribute("href", path)
        page.go_back()
        expect(page.locator(".is-expanded")).to_have_attribute("data-expanded-href", path)
        expect(nav.locator(".right")).to_be_focused()
        page.go_back()
        expect(page.locator(".is-expanded")).to_have_count(0)
        expect(start).to_have_attribute("href", path)
        expect(start).to_be_focused()
        first.locator("[data-all-trails]").click()
        expect(page.locator(".answerLead .byline")).to_contain_text(f'{len(rows("trails"))} trails')
        search = page.locator("#query")
        search.fill("सगरमाथा कति अग्लो छ?")
        search.press("Enter")
        expect(page.locator(".answerLead .inlineSource")).to_have_count(2)
        expect(page.locator(".answerLead")).to_contain_text("8,848.86")
        print("Checked a reading trail, related tiles, Back and the Everest citations.", flush=True)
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
        page.goto(url + "gallery?type=objects", wait_until="domcontentloaded")
        tile = page.locator("#mosaic .exhibitLink").first
        expect(tile).to_be_visible(timeout=80000)
        expect(page.locator("#viewCollection")).to_have_value("objects")
        tile.click()
        expect(page.locator("#viewReader .connectionLink").first).to_be_visible()
        page.locator("#exitView").click()
        expect(tile).to_be_focused()
        page.locator('.glassBar [href="#timeline"]').click()
        expect(page.locator("#viewCollection")).to_have_value("objects")
        page.locator("#viewCollection").select_option("areas")
        expect(page.locator("#periodChoice")).to_have_value("2021")
        expect(page.locator("#viewCount")).to_have_text(f'{len(rows("areas")):,} records')
        expect(page.locator(".exhibitBars").first).to_be_visible()
        print("Checked Gallery, related records, focus return and the 2021 census in Timeline.", flush=True)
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
