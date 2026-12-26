"""Optional local browser regression checks. Run from the repository root.

    python -m pip install playwright
    python -m playwright install chromium
    python tools/check-ui.py

With an existing Chromium, skip the browser install and run
    python tools/check-ui.py --chromium /usr/bin/chromium

Serves the checkout under its Pages prefix on loopback. No external requests.
"""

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


def search(page, base):
    page.goto(base)
    page.locator("#mosaic > article").first.wait_for()
    query = page.locator("#query")
    dock = page.locator("#glassQuery")
    answer = page.locator("#instant")
    panel = page.locator("#answerPanel")

    query.fill("Gurung vs Magar population 2011")
    for i, count in enumerate(["522,641", "1,887,733"]):
        expect(answer.locator(".answerText").nth(i)).to_contain_text(count)
        expect(answer.locator(".answerVisual .answerBar").nth(i)).to_contain_text(count)
    expect(answer.locator(".answerVisual")).to_contain_text("2011")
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
    expect(dock).to_have_value("height of Everest")

    page.evaluate("window.scrollTo({top: 1500, behavior: 'instant'})")
    dock.fill("Tharu")
    expect(answer).to_contain_text("Tharu")
    dock.press("Enter")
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
    page.locator('#glassTray a[href="#books"]').click()
    expect(query).to_have_value("")
    expect(page.locator("[data-onsite-toggle]")).to_be_visible()
    fits(page)


def reading(page, base):
    scan_page = page.locator('.pager input[type="text"]')
    page.goto(base + "communities/?group=rai")
    expect(page.locator(".tileExpanded")).to_contain_text("Rai")
    fits(page)
    page.goto(base + "readings/?community=rai")
    page.locator('a[data-edition="book-puma"]').first.click()
    expect(page.locator(".scanFrame canvas")).to_be_visible()
    expect(scan_page).to_have_value("16")
    page.go_back()
    expect(page).to_have_url(base + "readings/?community=rai")
    expect(page.locator('[data-reading-slug="rai"]')).to_have_attribute("aria-pressed", "true")
    page.goto(base + "books/puma/?scan=16")
    expect(page.locator(".scanFrame canvas")).to_be_visible()
    expect(scan_page).to_have_value("16")
    page.locator(".pager [data-next]").click()
    expect(scan_page).to_have_value("17")
    fits(page)


def run(browser, base):
    errors = []
    page = browser.new_page(viewport={"width": 320, "height": 800}, is_mobile=True,
                            has_touch=True, service_workers="block")
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    expect.set_options(timeout=10000)
    search(page, base)
    page.emulate_media(reduced_motion="reduce", color_scheme="dark")
    reading(page, base)
    assert not errors, errors
    print("Browser checks passed")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__, formatter_class=RawDescriptionHelpFormatter)
    parser.add_argument("--chromium", help="Path to an existing Chromium executable")
    args = parser.parse_args()
    handler = partial(PagesHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                with pw.chromium.launch(executable_path=args.chromium) as browser:
                    run(browser, f"http://127.0.0.1:{server.server_port}{PREFIX}/")
        finally:
            server.shutdown()
