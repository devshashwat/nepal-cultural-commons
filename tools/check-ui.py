"""Optional local browser regression checks. Run from the repository root.

    python -m pip install playwright
    python -m playwright install chromium
    python tools/check-ui.py

With an existing Chromium, skip the browser install and run
    python tools/check-ui.py --chromium /usr/bin/chromium

For the full phone, tablet and desktop checks in three engines, run
    python -m playwright install chromium firefox webkit
    python tools/check-ui.py --matrix

Serves the checkout under its Pages prefix on loopback. No external requests.
"""

import re
from argparse import ArgumentParser, RawDescriptionHelpFormatter
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "/nepal-cultural-commons"


class PagesHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix(PREFIX))

    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass  # Navigating away may cancel a local scan or image download.


def fits(page):
    width, content = page.evaluate("[innerWidth, document.documentElement.scrollWidth]")
    assert content <= width + 1, f"Page width {content}px exceeds {width}px viewport"


def visit(page, url):
    # Discovery loads transcriptions sequentially. Parsing a volume can take
    # longer than the browser's network-idle interval on a busy machine.
    with page.expect_response("**/data/text/lebon.json", timeout=45000) as last_book:
        page.goto(url, wait_until="domcontentloaded", timeout=45000)
    assert last_book.value.ok
    assert last_book.value.body()


def phone_suggestions(page):
    query = page.locator("#query")
    suggestions = page.locator("#searchSuggestions")
    choices = suggestions.locator("button")
    answer = page.locator("#instant .answerLead")
    expect(page.locator("#search .go")).to_be_hidden()
    expect(query).to_have_attribute("enterkeyhint", "search")
    query.tap()
    start = query.bounding_box()
    query.fill("Kath")
    expect(choices).to_have_count(3)
    expect(choices.first).to_contain_text("Kathmandu")
    expect(choices.last).to_be_in_viewport()
    expect(query).to_be_focused()
    expect(answer).to_have_count(0)
    expect(page.locator("#tileFacets")).to_be_hidden()
    assert page.evaluate("window.originalField === document.querySelector('#query')")
    for prop in ("x", "y", "width"):
        assert abs(query.bounding_box()[prop] - start[prop]) < 2
    fits(page)

    query.press("Escape")
    expect(query).to_have_value("Kath")
    expect(suggestions).to_be_hidden()
    page.locator("#erase").tap()
    expect(query).to_have_value("")
    expect(suggestions).to_be_hidden()
    expect(answer).to_have_count(0)

    # Leave the composition open beyond the suggestion delay. No intermediate
    # spelling should update the suggestions or submit an answer.
    query.focus()
    query.evaluate("""el => {
        el.dispatchEvent(new CompositionEvent('compositionstart', {bubbles: true}))
        el.value = 'मादल'
        el.dispatchEvent(new InputEvent('input', {isComposing: true, bubbles: true}))
    }""")
    page.wait_for_timeout(450)
    expect(suggestions).to_be_hidden()
    expect(answer).to_have_count(0)
    query.dispatch_event("compositionend", {"data": "मादल"})
    expect(choices.first).to_contain_text("Madal")
    expect(answer).to_have_count(0)
    choices.first.tap()
    expect(suggestions).to_be_hidden()
    expect(answer).to_contain_text("Madal")

    # An edit to an already-submitted search is a draft too.
    query.fill("Everest")
    expect(choices.first).to_contain_text("Everest")
    expect(answer.locator("h2").filter(has_text="Everest")).to_have_count(0)
    query.press("Enter")
    expect(suggestions).to_be_hidden()
    expect(answer).to_contain_text("8,848.86")
    query.fill("")
    expect(answer).to_contain_text("8,848.86")
    expect(suggestions).to_be_hidden()
    page.locator("#erase").tap()
    expect(page.locator(".peak")).to_be_visible()

    query.fill("Tharu")
    page.locator("#search .phoneSubmit").tap()
    expect(answer.locator("h2")).to_contain_text("Tharu")
    expect(suggestions).to_be_hidden()
    query.fill("")
    query.press("Enter")
    expect(page.locator(".peak")).to_be_visible()


def search(page, base):
    visit(page, base)
    page.locator("#mosaic > article").first.wait_for()
    query = page.locator("#query")
    expect(page.get_by_role("searchbox")).to_have_count(1)
    page.evaluate("window.originalField = document.querySelector('#query')")
    page.evaluate("document.fonts.ready")
    answer = page.locator("#instant")
    panel = page.locator("#answerPanel")
    primary = answer.locator(".answerLead")
    form = page.locator("#search")
    phone = page.viewport_size["width"] <= 680
    if phone:
        phone_suggestions(page)
    else:
        expect(form.locator(".go")).to_be_visible()
    start_y = query.bounding_box()["y"]

    def enter_query(text):
        query.fill(text)
        if phone:
            query.press("Enter")

    enter_query("Gurung vs Magar population 2011")
    for i, count in enumerate(["522,641", "1,887,733"]):
        expect(answer.locator(".answerText").nth(i)).to_contain_text(count)
        expect(answer.locator(".answerVisual .answerBar").nth(i)).to_contain_text(count)
    expect(answer.locator(".answerVisual")).to_contain_text("2011")
    expect(answer.locator(".answerLead.tile .answerText")).to_have_count(2)
    expect(answer.locator(".answerVisual.tile")).to_be_visible()
    expect(answer.locator(".answerFindings article.tile")).to_have_count(2)
    expect(answer.locator(".answerCitations a")).to_have_count(4)
    assert abs(query.bounding_box()["y"] - start_y) < 3
    if not phone:
        query.press("Enter")
    expect(primary).to_be_focused()
    expect(answer.locator(".inlineSource")).to_have_count(2)
    expect(form).to_have_css("position", "relative")
    expect(form).to_be_in_viewport()
    assert abs(query.bounding_box()["y"] - start_y) < 3
    assert page.evaluate("window.originalField === document.querySelector('#query')")
    fits(page)

    answer.locator("[data-edit-query]").click()
    expect(query).to_be_focused()
    assert query.evaluate("el => el.selectionStart === 0 && el.selectionEnd === el.value.length")
    enter_query("Gurung literacy in 2011")
    expect(answer.locator(".answerText").first).to_contain_text("no 2011 literacy figure")
    expect(answer.locator(".answerVisual")).to_have_count(0)
    enter_query("Where do Tharu people live and how many are there?")
    expect(answer.locator(".answerText").first).to_contain_text("Kailali")
    expect(answer.locator(".answerText").nth(1)).to_contain_text("1,807,124")
    expect(answer.locator(".inlineSource")).to_have_count(2)
    sources = answer.locator('[data-panel="sources"]')
    sources.click()
    expect(panel.locator(".dismissPanel")).to_be_focused()
    page.keyboard.press("Escape")
    expect(panel).to_be_hidden()
    expect(sources).to_be_focused()
    expect(sources).to_have_attribute("aria-expanded", "false")

    # Scrolling to a source can collapse the phone dock. Reopen it as a reader would.
    page.keyboard.press("/")
    expect(query).to_be_focused()
    enter_query("Tharu population")
    # The previous two-part answer also contains the same population.
    expect(answer.locator(".answerVisual figcaption")).to_contain_text("Census counts")
    expect(answer).to_contain_text("1,807,124")
    answer.locator('[data-panel="data"]').click()
    expect(panel).to_be_visible()
    page.keyboard.press("/")
    query.fill("Tharu origins")
    query.select_text()
    query.press_sequentially("height of Everest", delay=10)
    if phone:
        query.press("Enter")
    expect(answer).to_contain_text("8,848.86")
    expect(answer).not_to_contain_text("Tharu")
    expect(panel).to_be_hidden()
    expect(query).to_have_value("height of Everest")
    expect(answer.locator('.answerTools a[href="#stories/everest"]')).to_be_visible()
    expect(page.locator('#mosaic a[href="#stories/everest"]')).to_have_count(0)
    # Wait for the field to settle if it was returning from the dock.
    expect(form).to_have_css("transform", "none")
    # Measure the tiles independently of any entrance animation.
    lead, right, left, portrait, panorama = answer.locator(
        "article.tile, .portrait, .panorama"
    ).evaluate_all(
        """tiles => tiles.map(el => {
            let x = 0, y = 0
            for (let node = el; node; node = node.offsetParent) {
                x += node.offsetLeft
                y += node.offsetTop
            }
            return [x, y, el.offsetWidth, el.offsetHeight]
        })"""
    )
    # Read the viewport offset and scroll position in the same frame. A smooth
    # scroll can otherwise advance between two separate Playwright calls.
    field = form.evaluate("""el => {
        const {x, y, width, height} = el.getBoundingClientRect()
        return {x, y: y + window.scrollY, width, height}
    }""")
    assert abs(field["x"] + field["width"] / 2 - page.evaluate("document.body.getBoundingClientRect().width") / 2) < 2
    assert lead[1] + lead[3] <= field["y"] + 1
    width = page.viewport_size["width"]
    if width >= 960:
        assert panorama[1] > field["y"] + field["height"]
        assert panorama[2] > portrait[2] and portrait[3] > panorama[3]
    elif width >= 640:
        left, right = portrait, panorama
    else:
        assert portrait[1] == panorama[1] > field["y"] + field["height"]
        assert left[1] > right[1] > portrait[1]
    if width >= 640:
        middle = field["y"] + field["height"] / 2
        assert left[0] + left[2] < field["x"] < field["x"] + field["width"] < right[0]
        assert left[1] < middle < left[1] + left[3]
        assert right[1] < middle < right[1] + right[3]
    fits(page)

    page.evaluate("window.scrollTo({top: 1500, behavior: 'instant'})")
    page.keyboard.press("/")
    enter_query("Tharu")
    expect(answer.locator(".answerLead h2")).to_contain_text("Tharu")
    if not phone:
        query.press("Enter")
    expect(primary).to_be_focused()
    expect(form).to_be_in_viewport()
    expect(query).to_have_value("Tharu")
    label = page.locator("#tileFacets .facetMenu span")
    expect(label).to_be_visible()
    expect(label).to_have_text("All filters")
    chart = page.locator("#mosaic .typeChart")
    expect(chart).to_have_count(1)
    expect(chart.get_by_role("heading")).to_have_text("Results by type")
    menu = page.locator("#tileFacets .facetMenu select")
    books = chart.locator('[data-facet="books"]')
    books.click()
    expect(label).to_have_text("Books")
    expect(books).to_have_attribute("aria-pressed", "true")
    expect(menu).to_have_value("books")
    first = page.locator("#mosaic > article").first
    expect(first.locator('a[href^="#entry/book-"]').first).to_be_visible()
    books.click()
    expect(menu).to_have_value("all")
    menu.select_option("books")
    expect(books).to_have_attribute("aria-pressed", "true")
    chart.locator('[data-facet="all"]').click()
    expect(label).to_have_text("All filters")
    fits(page)

    # The full dock may be tucked away after scrolling down to the chart.
    page.keyboard.press("/")
    page.locator("#glassStart").click()
    expect(page.locator("#glassTray [data-dismiss]")).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.locator("#glassTray")).to_be_hidden()
    expect(page.locator("#glassStart")).to_be_focused()
    if not page.locator('.glassBar a[href="#books"]').is_visible():
        page.locator("#glassStart").click()
    page.locator('#glassDock a[href="#books"]:visible').click()
    expect(query).to_have_value("")
    expect(chart).to_have_count(0)
    expect(page.locator("[data-onsite-toggle]")).to_be_visible()
    fits(page)


def tile_motion(page):
    # Compare positions in the same frame, before and after a genre change.
    # Checking just the final layout misses cards that teleport on the first frame.
    jumps = page.evaluate("""async () => {
        const grid = document.querySelector('#mosaic')
        const genre = innerWidth < 640 ? 'History' : 'Ethnography'
        await document.fonts.ready
        await Promise.allSettled(grid.getAnimations({subtree:true})
            .filter(a => a.id === 'tile').map(a => a.finished))
        // The phone's History book starts in the second row. Set the viewport
        // after the route transition settles so both leading books are visible.
        grid.querySelector('[data-kind="row"]').scrollIntoView({block:'start',behavior:'instant'})
        const previous = [...grid.querySelectorAll('[data-kind="row"]')]
            .map(el => [el, el.getBoundingClientRect()])
            .filter(([, r]) => r.top < innerHeight && r.bottom > 0)
        grid.querySelector('[data-book-genre="' + genre + '"]').click()
        return previous.filter(([el]) => el.isConnected).map(([el, r]) => {
            const next = el.getBoundingClientRect()
            return Math.max(Math.abs(next.x - r.x), Math.abs(next.y - r.y))
        })
    }""")
    assert jumps and max(jumps) < 2, jumps
    fits(page)


def dock(page, base):
    visit(page, base)
    page.locator(".peak").wait_for()
    query = page.locator("#query")
    page.evaluate("window.scrollTo(0, 980)")
    compact = page.locator("#resumeSearch")
    if page.viewport_size["width"] <= 680:
        expect(compact).to_be_visible()
        expect(query).to_be_hidden()
        page.evaluate("window.scrollBy(0, -80)")
        expect(query).to_be_visible()
        page.evaluate("window.scrollBy(0, 160)")
        expect(compact).to_be_visible()
        compact.tap()
        expect(page.locator("#search")).to_have_css("transform", "none")
        start = query.bounding_box()
        scroll = page.evaluate("window.scrollY")
        query.fill("Kath")
        expect(page.locator("#searchSuggestions button")).to_have_count(3)
        expect(page.locator("#searchSuggestions button").first).to_be_in_viewport()
        expect(page.locator("#instant .answerLead")).to_have_count(0)
        assert abs(query.bounding_box()["y"] - start["y"]) < 2
        assert abs(page.evaluate("window.scrollY") - scroll) < 2
    else:
        expect(compact).to_be_hidden()
        page.keyboard.press("/")
    expect(query).to_be_focused()
    query.fill("थारूको जनसंख्या कति छ?")
    query.press("Enter")
    expect(page.locator("#instant")).to_contain_text("1,807,124")
    prompt = page.locator(".answerPrompts button").first
    followup = prompt.get_attribute("data-search-term")
    prompt.click()
    expect(query).to_have_value(followup)
    expect(page.locator("#search")).to_be_in_viewport()
    expect(page.locator("#search")).to_have_css("position", "relative")
    page.locator(".prior summary").click()
    expect(page.locator(".prior button")).to_contain_text("थारूको जनसंख्या कति छ?")
    expect(page.locator(".prior p")).to_contain_text("1,807,124")
    if page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"):
        assert not page.locator("#instant").evaluate("el => el.getAnimations({subtree:true}).length")
    assert page.url == base
    page.go_back()
    expect(query).to_have_value("थारूको जनसंख्या कति छ?")
    expect(page.locator(".prior")).to_have_count(0)
    page.go_forward()
    expect(query).to_have_value(followup)
    expect(page.locator(".prior summary")).to_be_visible()
    page.locator("#erase").click()
    expect(query).to_have_value("")
    expect(page.locator("#search")).to_have_css("position", "relative")
    expect(page.locator(".peak")).to_be_visible()
    fits(page)


def reading(page, base):
    scan_page = page.locator('.pager input[type="text"]')
    visit(page, base + "communities/?group=rai")
    expect(page.locator(".tileExpanded")).to_contain_text("Rai")
    fits(page)
    visit(page, base + "readings/?community=rai")
    page.locator('a[data-edition="book-puma"]').first.click()
    expect(page.locator(".scanFrame canvas")).to_be_visible()
    expect(scan_page).to_have_value("16")
    page.go_back()
    expect(page).to_have_url(base + "readings/?community=rai")
    expect(page.locator('[data-reading-slug="rai"]')).to_have_attribute("aria-pressed", "true")
    visit(page, base + "books/puma/?scan=16")
    expect(page.locator(".scanFrame canvas")).to_be_visible()
    expect(scan_page).to_have_value("16")
    page.locator(".pager [data-next]").click()
    expect(scan_page).to_have_value("17")
    fits(page)



def directories(page, base):
    visit(page, base + "#guide")
    topic = page.locator('select[data-directory="topic"]')
    topic.select_option("education")
    page.locator('[data-directory="kind"]').select_option("government")
    page.locator('a.recordLink[href="#record/guide-see-exam-notices"]').click()
    detail = page.locator(".tileExpanded")
    expect(detail).to_contain_text("Grade 10")
    expect(detail.locator('a[href*="see.gov.np"]').first).to_be_visible()
    fits(page)
    page.go_back()
    expect(topic).to_have_value("education")
    page.locator('.guideControls a[href="#areas"]').click()
    page.locator('[data-directory="province"]').select_option("4")
    page.locator('[data-directory="level"]').select_option("district")
    expect(page.locator(".recordLink")).to_have_count(11)
    page.locator('a.recordLink[href="#record/area-kaski"]').click()
    expect(detail).to_contain_text("600,051")
    detail.locator('a[href="#record/area-kaski-4"]').click()
    expect(detail).to_contain_text("513,504")
    expect(detail.locator("tbody tr")).to_have_count(33)
    fits(page)
    page.goto(base + "#datasets")
    page.locator('[data-directory="license"]').select_option("cc-zero")
    expect(page.locator("a.recordLink").first).to_be_visible()
    fits(page)
    page.locator("#glassStart").click()
    page.locator('#glassTray a[href="#guide"]').click()
    page.keyboard.press("/")
    query = page.locator("#query")
    query.fill("janma darta")
    if page.viewport_size["width"] <= 680:
        expect(page.locator("#searchSuggestions button").first).to_be_visible()
    query.press("Enter")
    expect(page.locator(".answerLead")).to_contain_text("Register a birth")
    for phrase, label, host in [
        ("एसईई नतिजा २०८२", "Grade 10", "see.gov.np"),
        ("mero kitta", "Mero Kitta", "merokitta.dos.gov.np"),
        ("ambulance in Pokhara", "Ambulance Nepal", "heoc.mohp.gov.np"),
    ]:
        page.keyboard.press("/")
        query.fill(phrase)
        query.press("Enter")
        expect(page.locator(".answerLead")).to_contain_text(label)
        expect(page.locator(".answerLead .inlineSource")).to_have_attribute(
            "href", re.compile(r"^https://" + re.escape(host) + r"/"))
        fits(page)
    page.keyboard.press("/")
    query.fill("पोखरा महानगरपालिका वडा ६")
    query.press("Enter")
    expect(page.locator(".answerLead")).to_contain_text("ward 6")
    expect(page.locator(".answerLead .inlineSource")).to_have_attribute("href", re.compile("files/ward/P4/"))
    page.keyboard.press("/")
    query.fill("Pokhara population")
    query.press("Enter")
    expect(page.locator(".answerVisual")).to_contain_text("Largest wards")
    expect(page.locator(".answerVisual .answerBar")).to_have_count(5)
    fits(page)


def run(browser, base, width, height):
    errors = []
    engine = browser.browser_type.name
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=width < 1100 and engine != "firefox",
                            has_touch=width < 1100, service_workers="block")
    # Keep local asset requests on the browser's normal network path.
    page.route(re.compile(r"^https?://(?!" + re.escape(base.split("://")[1]) + ")"),
               lambda route: route.abort())
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    expect.set_options(timeout=20000)
    search(page, base)
    tile_motion(page)
    dock(page, base)
    page.emulate_media(reduced_motion="reduce", color_scheme="dark")
    dock(page, base)
    reading(page, base)
    directories(page, base)
    assert not errors, errors
    page.close()
    print(engine, width, height, "browser checks passed", flush=True)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__, formatter_class=RawDescriptionHelpFormatter)
    parser.add_argument("--chromium", help="Path to an existing Chromium executable")
    parser.add_argument("--engine", choices=["chromium", "firefox", "webkit"],
                        help="Limit the run to one browser engine")
    parser.add_argument("--matrix", action="store_true", help="Run three engines at four sizes")
    args = parser.parse_args()
    handler = partial(PagesHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                engines = [pw.chromium, pw.webkit, pw.firefox] if args.matrix else [pw.chromium]
                if args.engine:
                    engines = [getattr(pw, args.engine)]
                sizes = [(320, 800)]
                if args.matrix:
                    sizes.extend([(390, 844), (768, 1024), (1440, 900)])
                for engine in engines:
                    executable = args.chromium if engine.name == "chromium" else None
                    with engine.launch(executable_path=executable) as browser:
                        for width, height in sizes:
                            run(browser, f"http://127.0.0.1:{server.server_port}{PREFIX}/", width, height)
        finally:
            server.shutdown()
