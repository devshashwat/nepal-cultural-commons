"""Exercise the home feed, reading trails, inline map and Saved in Playwright.

Run python tools/check-flow.py or pass --chromium /usr/bin/chromium.
Uses the same local Pages prefix as check-ui.py and blocks external requests.
"""

import json
import re
import runpy
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ui = runpy.run_path(str(Path(__file__).with_name("check-ui.py")))
TRAIL = '#mosaic > [data-kind="trail"]'
ROWS = '#mosaic > [data-kind="row"]'


def destinations(page):
    # Audio cards have a notes link. Trail stops and widget links can intentionally
    # cross-reference these records and should not count as separate feed rows.
    links = page.locator(ROWS).evaluate_all("""tiles => tiles.map(tile =>
        tile.querySelector('a.recordLink, a.tileContextLink')?.getAttribute('href'))""")
    assert links and all(links), "A feed row is missing its record destination"
    assert len(links) == len(set(links)), "Duplicate record across feed batches"
    return links


def opening_layout(page):
    page.evaluate("document.fonts.ready")
    width = page.viewport_size["width"]
    quick = page.locator(".quick button")
    rows = quick.evaluate_all("buttons => buttons.map(b => b.offsetTop)")
    assert max(rows) - min(rows) <= 2, f"Opening prompts wrap at {width}px"
    if width < 960:
        book = page.locator('.paper .boardPhoto[href^="#entry/book-"]')
        gap = book.evaluate("""tile => tile.querySelector('.tileCaption').getBoundingClientRect().top -
            tile.querySelector('.tileBg img').getBoundingClientRect().bottom""")
        assert gap >= 0, f"Cover overlaps the title at {width}px"
    ui["fits"](page)


def opening(page):
    original = page.viewport_size
    # Check the breakpoints with a desktop scrollbar as well as touch viewports.
    if original["width"] == 1440:
        for width in (320, 640, 781, 959, 960, 1041):
            page.set_viewport_size({"width": width, "height": 740})
            opening_layout(page)
        page.set_viewport_size(original)
    opening_layout(page)
    audio = page.locator(".audio .trackTile")
    expect(audio.locator(".trackPortrait")).to_be_visible()
    page.locator("#player").evaluate("player => player.muted = true")
    audio.click()
    expect(audio).to_have_accessible_name(re.compile("^Pause"))
    expect(audio.locator(".soundWave .past").first).to_be_attached()
    audio.click()
    expect(audio).to_have_accessible_name(re.compile("^Play"))
    assert page.locator("#player").evaluate("player => player.paused")
    page.evaluate("scrollTo({top:0,behavior:'instant'})")
    if page.viewport_size["width"] <= 680:
        query = page.locator("#query")
        query.fill("old boo")
        suggestion = page.locator("#searchSuggestions button").first
        expect(suggestion).to_contain_text("Old books")
        query.press("ArrowDown")
        expect(suggestion).to_be_focused()
        suggestion.press("Enter")
        expect(query).to_have_value("Old books")
        books = json.loads((ui["ROOT"] / "data/books.json").read_text(encoding="utf-8"))
        earliest = min((b for b in books if b.get("year") and 0 < b["year"] < 1951),
                       key=lambda b: (b["year"], b["id"]))
        expect(page.locator(".answerLead")).to_contain_text(earliest["title"])
        page.locator("#erase").click()
        query.press("Tab")
        expect(page.locator("#query")).to_have_value("")


def shuffle(page):
    first = page.locator(TRAIL).first
    expect(first).to_be_visible()
    before = first.get_attribute("data-key")
    photos = page.locator('#mosaic > [data-kind="hero"] a.boardPhoto')
    old_photos = set(photos.evaluate_all("links => links.map(a => a.href)"))
    old = destinations(page)
    page.locator("#glassStart").click()
    page.locator("#newMix").click()
    expect(first).not_to_have_attribute("data-key", before)
    new_photos = set(photos.evaluate_all("links => links.map(a => a.href)"))
    assert old_photos and new_photos - old_photos, "Shuffle offered no new photo destinations"
    assert old != destinations(page), "Shuffle did not change the record order"
    expect(page.locator("#query")).to_have_value("")
    return first.get_attribute("data-key")


def inline_map(page):
    url = page.url
    country = page.locator(".country[data-show-map]")
    country.click()
    expect(country).to_have_attribute("aria-expanded", "true")
    close = page.locator("[data-close-map]")
    expect(close).to_be_focused()
    expect(page.locator(".atlasTileBody .atlas-canvas.leaflet-container")).to_be_visible()
    assert page.url == url, "Inline map changed the page address"
    ui["fits"](page)
    close.click()
    expect(page.locator(".atlasTileBody")).to_have_count(0)
    expect(country).to_have_attribute("aria-expanded", "false")
    expect(country).to_be_focused()


def follow_trail(page, trail_key):
    home = page.url
    before = destinations(page)
    start = page.locator(TRAIL).first.locator("ol a").first
    first_href = start.get_attribute("href")
    start.click()
    detail = page.locator('#mosaic > [data-kind="expanded"]')
    expect(detail).to_have_attribute("data-expanded-href", first_href)
    first_url = page.url
    assert first_url != home
    related = page.locator('#mosaic > [data-kind="related"] .nextLink')
    expect(related.first).to_be_visible()
    choices = related.evaluate_all("links => links.map(a => a.getAttribute('href'))")
    assert first_href not in choices and len(choices) == len(set(choices))
    ui["fits"](page)
    related.first.click()
    expect(detail).to_have_attribute("data-expanded-href", choices[0])
    expect(detail).to_have_count(1)
    page.go_back()
    expect(detail).to_have_attribute("data-expanded-href", first_href)
    expect(page).to_have_url(first_url)
    expect(related.first).to_have_attribute("href", choices[0])
    expect(related.first).to_be_focused()
    page.go_back()
    expect(page).to_have_url(home)
    expect(detail).to_have_count(0)
    expect(page.locator(TRAIL).first).to_have_attribute("data-key", trail_key)
    expect(start).to_be_focused()
    assert destinations(page)[:len(before)] == before, "Back reordered visible tiles"


def next_stop(page):
    trail = page.locator(TRAIL).first
    links = trail.locator("ol a")
    stops = links.evaluate_all("items => items.map(a => a.hash)")
    links.first.click()
    nav = page.locator(".trailProgress")
    expect(nav.locator("summary")).to_contain_text(f"Stop 1 of {len(stops)}")
    expect(nav.locator(".left")).to_have_count(0)
    nav.locator(".right").click()
    expect(nav.locator("summary")).to_contain_text(f"Stop 2 of {len(stops)}")
    expect(nav.locator(".left")).to_have_attribute("href", stops[0])
    expect(nav.locator(".right")).to_have_attribute("href", stops[2])
    ui["fits"](page)
    page.go_back()
    expect(nav.locator(".right")).to_be_focused()
    page.go_forward()
    expect(nav.locator("summary")).to_contain_text("Stop 2")
    nav.locator("summary").click()
    expect(nav.locator("li a")).to_have_count(len(stops))
    expect(nav.locator('[aria-current="step"]')).to_have_attribute("href", stops[1])
    nav.locator("li a").last.click()
    expect(nav.locator("summary")).to_contain_text(f"Stop {len(stops)} of {len(stops)}")
    expect(nav.locator("[data-all-trails]")).to_be_visible()
    ui["fits"](page)
    page.go_back()
    expect(nav.locator("li a").last).to_be_focused()
    page.go_back()
    expect(nav.locator("summary")).to_contain_text("Stop 1")
    page.go_back()
    expect(nav).to_have_count(0)
    expect(links.first).to_be_focused()


def timeline(page):
    chart = page.locator(".eraTimeline")
    chart.scroll_into_view_if_needed()
    columns = chart.locator(".eraCol")
    expect(columns).to_have_count(8)
    counts = [int(t) for t in columns.locator(".eraCount").all_inner_texts()]
    assert sum(counts) == int(page.locator('[data-history-mode="all"] span').inner_text())
    sizes = columns.evaluate_all("""items => items.map(b => {
        const svg = [...b.querySelectorAll('svg')].find(x => x.getBoundingClientRect().width)
        const {width,height} = svg.getBoundingClientRect()
        const bar = svg.querySelector('rect').getBoundingClientRect()
        return width > height ? bar.width / width : bar.height / height
    })""")
    assert all(abs(size - count / max(counts)) < .015 for size, count in zip(sizes, counts))
    ui["fits"](page)


def more_tiles(page):
    # Scroll twice after a trail to catch a recommendation that reorders the
    # already displayed portion, or moves a previously shown item back in.
    for _ in range(2):
        before = destinations(page)
        mounted = page.locator("#mosaic > .tile").count()
        # Give the observer a frame to register that the previous append
        # pushed the sentinel back outside its prefetch margin.
        page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
        page.locator("#tileSentinel").evaluate("el => el.scrollIntoView({behavior:'instant'})")
        page.wait_for_function(
            "n => document.querySelectorAll('#mosaic > .tile').length > n", arg=mounted, timeout=8000
        )
        assert destinations(page)[:len(before)] == before, "An existing batch moved"
        # A duplicate skipped during append could still increment the reported total.
        count = page.locator("#mosaic > .tile").count()
        expect(page.locator("#tileAnnouncement")).to_contain_text(f"{count} shown")
    ui["fits"](page)


def manual_load(page):
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    page.locator("#glassStart").click()
    page.locator('[aria-controls="browseSettings"]').click()
    auto = page.locator("#autoLoadTiles")
    expect(auto).to_be_checked()
    auto.uncheck()
    expect(auto).not_to_be_checked()
    page.keyboard.press("Escape")
    expect(page.locator("#glassTray")).to_be_hidden()
    before = destinations(page)
    button = page.locator("#loadMoreTiles")
    button.scroll_into_view_if_needed()
    expect(button).to_be_in_viewport()
    # Let IntersectionObserver run before asserting no automatic load.
    page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    assert destinations(page) == before, "Paused feed still appended a batch"
    button.press("Enter")
    expect(page.locator(ROWS).nth(len(before))).to_be_attached()
    assert destinations(page)[:len(before)] == before, "Manual loading reordered earlier rows"


def search_routes(page):
    query = page.locator("#query")
    lead = page.locator("#instant .answerLead")
    catalogue = ui["ROOT"] / "data"
    trails = json.loads((catalogue / "trails.json").read_text(encoding="utf-8"))
    expected = {"trail-" + row["id"] for row in trails}
    page.locator(f"{TRAIL} [data-all-trails]").first.click()
    expect(query).to_have_value("Reading trails")
    expect(lead.locator(".byline")).to_contain_text(f"{len(trails)} trails")
    # Automatic loading is off. Every trail must remain accessible with the button.
    cards = page.locator(TRAIL)
    while cards.count() < len(expected):
        count = cards.count()
        page.locator("#loadMoreTiles").click()
        expect(cards.nth(count)).to_be_attached()
    keys = cards.evaluate_all("tiles => tiles.map(tile => tile.dataset.key)")
    assert set(keys) == expected and len(keys) == len(expected), "Trail list skipped or repeated a trail"
    ui["fits"](page)

    page.keyboard.press("/")
    for title in ("How high is Everest?", "सगरमाथा कति अग्लो छ?"):
        query.fill(title)
        query.press("Enter")
        expect(lead).to_contain_text("8,848.86")
        expect(lead.locator(".inlineSource")).to_have_count(2)
        expect(cards).to_have_attribute("data-key", "trail-measuring-everest")
    query.fill("national map")
    query.press("Enter")
    expect(lead.locator('a[href="#atlas"]')).to_be_visible()
    expect(page.locator(".atlasTileBody .atlas-canvas.leaflet-container")).to_be_visible()
    expect(cards).to_have_count(0)
    ui["fits"](page)

    query.fill("102")
    query.press("Enter")
    expect(lead.locator(".answerText")).to_contain_text("102 for Ambulance Nepal")
    expect(lead.locator('a[href="https://heoc.mohp.gov.np/"]')).to_be_visible()
    expect(lead.locator('a[href="#record/guide-ambulance-nepal"]')).to_be_visible()
    expect(page.locator(".atlasTileBody")).to_have_count(0)
    # A matching accession number or book page is not supporting hotline information.
    guides = json.loads((catalogue / "guide.json").read_text(encoding="utf-8"))
    relevant = {"#record/guide-" + g["id"] for g in guides
                if "ambulance" in (g["title"] + " " + g["summary"]).lower()}
    links = page.locator('#instant a[href^="#"]').evaluate_all("links => links.map(a => a.hash)")
    expect(page.locator(".answerPrompts")).to_have_count(0)
    assert set(links) <= relevant, f"Unrelated hotline links: {set(links) - relevant}"
    ui["fits"](page)
    page.locator("#erase").click()
    expect(query).to_have_value("")
    expect(page.locator(".country[data-show-map]")).to_be_visible()


def saved(page):
    # firstLook includes both a guide and a book. Use the controls that an
    # actual reader sees, and make sure both bookmark formats survive reload.
    ids = []
    for prefix in ("book-", "#record/guide-"):
        button = page.locator(f'{ROWS} [data-save^="{prefix}"]').first
        ids.append(button.get_attribute("data-save"))
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    page.locator("#glassStart").click()
    page.locator("#savedLink").click()
    expect(page.locator(ROWS)).to_have_count(2)
    page.reload(wait_until="domcontentloaded")
    expect(page.locator(ROWS)).to_have_count(2)
    expect(page.locator("#savedCount")).to_have_text("2")
    with page.expect_download() as downloaded:
        page.locator("[data-export-ris]").click()
    ris = downloaded.value.path().read_text(encoding="utf-8")
    assert ris.count("ER  -") == 2 and "TY  - BOOK" in ris and ids[1] in ris
    page.locator(f'{ROWS} [data-save="{ids[1]}"]').click()
    expect(page.locator(ROWS)).to_have_count(1)
    expect(page.locator(f'{ROWS} [data-save="{ids[0]}"]')).to_have_attribute("aria-pressed", "true")
    ui["fits"](page)


def run(browser, base, width, height):
    mobile = width < 680
    page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=mobile,
                            has_touch=mobile, service_workers="block", reduced_motion="reduce")
    page.route(re.compile(r"^https?://(?!" + re.escape(base.split("://")[1]) + ")"),
               lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    ui["visit"](page, base)
    opening(page)
    trail = shuffle(page)
    inline_map(page)
    follow_trail(page, trail)
    next_stop(page)
    more_tiles(page)
    timeline(page)
    manual_load(page)
    search_routes(page)
    saved(page)
    assert not errors, errors
    page.close()
    print(f"Feed, trail, map and Saved passed at {width}×{height}", flush=True)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", help="Path to an existing Chromium executable")
    args = parser.parse_args()
    handler = partial(ui["PagesHandler"], directory=str(ui["ROOT"]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            base = f"http://127.0.0.1:{server.server_port}{ui['PREFIX']}/"
            expect.set_options(timeout=15000)
            with sync_playwright() as pw, pw.chromium.launch(executable_path=args.chromium) as browser:
                for width, height in [(320, 800), (390, 844), (768, 1024), (1440, 900)]:
                    run(browser, base, width, height)
        finally:
            server.shutdown()
