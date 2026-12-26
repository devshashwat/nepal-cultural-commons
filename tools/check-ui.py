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


def search(page, base):
    visit(page, base)
    page.locator("#mosaic > article").first.wait_for()
    query = page.locator("#query")
    expect(page.get_by_role("searchbox")).to_have_count(1)
    page.evaluate("window.originalField = document.querySelector('#query')")
    page.evaluate("document.fonts.ready")
    start_y = query.bounding_box()["y"]
    answer = page.locator("#instant")
    panel = page.locator("#answerPanel")

    query.fill("Gurung vs Magar population 2011")
    for i, count in enumerate(["522,641", "1,887,733"]):
        expect(answer.locator(".answerText").nth(i)).to_contain_text(count)
        expect(answer.locator(".answerVisual .answerBar").nth(i)).to_contain_text(count)
    expect(answer.locator(".answerVisual")).to_contain_text("2011")
    expect(answer.locator(".answerFindings article")).to_have_count(2)
    expect(answer.locator(".answerCitations a")).to_have_count(4)
    assert abs(query.bounding_box()["y"] - start_y) < 3
    query.press("Enter")
    expect(answer).to_be_focused()
    expect(page.locator("html")).to_have_class(re.compile(r"\bfloating\b"))
    assert page.evaluate("window.originalField === document.querySelector('#query')")
    fits(page)

    query.fill("Tharu population")
    expect(answer).to_contain_text("1,807,124")
    answer.locator('[data-panel="data"]').click()
    expect(panel).to_be_visible()
    query.fill("Tharu origins")
    query.select_text()
    query.press_sequentially("height of Everest", delay=10)
    expect(answer).to_contain_text("8,848.86")
    expect(answer).not_to_contain_text("Tharu")
    expect(panel).to_be_hidden()
    expect(query).to_have_value("height of Everest")

    page.evaluate("window.scrollTo({top: 1500, behavior: 'instant'})")
    query.fill("Tharu")
    expect(answer).to_contain_text("Tharu")
    query.press("Enter")
    expect(answer).to_be_focused()
    expect(answer).to_be_in_viewport()
    expect(query).to_have_value("Tharu")
    label = page.locator("#tileFacets .facetMenu span")
    expect(label).to_be_visible()
    expect(label).to_have_text("All filters")
    page.locator("#tileFacets .facetMenu select").select_option("books")
    expect(label).to_have_text("Books")
    first = page.locator("#mosaic > article").first
    expect(first.locator('a[href^="#entry/book-"]').first).to_be_visible()
    fits(page)

    page.locator("#glassStart").click()
    expect(page.locator("#glassTray [data-dismiss]")).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.locator("#glassTray")).to_be_hidden()
    expect(page.locator("#glassStart")).to_be_focused()
    if not page.locator('.glassBar a[href="#books"]').is_visible():
        page.locator("#glassStart").click()
    page.locator('#glassDock a[href="#books"]:visible').click()
    expect(query).to_have_value("")
    expect(page.locator("[data-onsite-toggle]")).to_be_visible()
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
    expect(page.locator("#instant")).to_be_in_viewport()
    assert page.url == base
    page.go_back()
    expect(query).to_have_value("थारूको जनसंख्या कति छ?")
    page.go_forward()
    expect(query).to_have_value(followup)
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
    dock(page, base)
    page.emulate_media(reduced_motion="reduce", color_scheme="dark")
    dock(page, base)
    reading(page, base)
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
