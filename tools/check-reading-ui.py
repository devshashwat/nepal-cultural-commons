"""Test expanded records and the inline reader offline with Playwright.

Run python tools/check-reading-ui.py --chromium /usr/bin/chromium from the checkout.
"""

import re
import runpy
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ui = runpy.run_path(str(Path(__file__).with_name("check-ui.py")))


def check_panel(page, base, path):
    page.goto(base + "#" + path)
    panel = page.locator(f'.is-expanded[data-expanded-href="#{path}"] .tileExpanded')
    expect(panel).to_be_visible()
    expect(panel.locator("#expanded-title")).to_be_in_viewport()
    ui["fits"](page)
    assert panel.evaluate("el => el.scrollWidth <= el.clientWidth + 1"), path
    return panel


def in_front(control):
    # A visible control may still be covered by the floating dock.
    expect(control).to_be_in_viewport(ratio=1)
    assert control.evaluate("""el => {
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    }"""), "Another element covers the control"


def book(page, base):
    detail = check_panel(page, base, "entry/book-hamilton")
    read = detail.locator("[data-inline-read]")
    in_front(read)
    tools = detail.locator(".tileDetailTools")
    assert tools.evaluate("""el => [...el.children].every(
        button => button.offsetTop === el.firstElementChild.offsetTop)""")
    cover = detail.locator(".tileBookStage img")
    expect(cover).to_be_visible()
    assert cover.evaluate("el => el.offsetWidth <= el.parentElement.clientWidth")
    assert detail.locator(".tileFootMeta a").bounding_box()["height"] >= 44
    read.press("Enter")
    reader = detail.locator(".tileReader")
    expect(reader.locator(".paper h2").first).to_be_visible()
    expect(reader.locator(".closeReader")).to_be_focused()
    page.keyboard.press("f")
    expect(reader).to_have_class(re.compile("readingFocus"))
    page.keyboard.press("/")
    field = reader.locator('input[type="search"]')
    expect(field).to_be_focused()
    field.fill("Kathmandu")
    expect(reader.locator(".passage").first).to_be_visible()
    page.keyboard.press("Escape")
    expect(reader.locator(".paper")).to_be_focused()
    page.keyboard.press("Escape")
    expect(reader).to_be_hidden()
    expect(read).to_be_focused()
    in_front(read)


def sections(page, base):
    detail = check_panel(page, base, "communities/gurung")
    tab = detail.locator('[role="tab"][aria-selected="true"]')
    tab.focus()
    for key, target in (("ArrowRight", "figures"), ("End", "research"), ("Home", "origins")):
        page.keyboard.press(key)
        expect(tab).to_have_attribute("data-studio-tab", target)
        expect(tab).to_be_focused()
        expect(detail.locator('[role="tabpanel"]:visible')).to_have_attribute("data-panel", target)
        ui["fits"](page)
    detail = check_panel(page, base, "entry/object-met-78187")
    pin = detail.locator("[data-pin]").first
    pin.press("Enter")
    expect(pin).to_have_attribute("aria-pressed", "true")
    detail.locator("[data-reset-pin]").press("Enter")
    expect(pin).to_be_focused()
    expect(pin).to_have_attribute("aria-pressed", "false")
    for path in ("stories/everest", "entry/history-tilaurakot"):
        citation = check_panel(page, base, path).locator("sup a").first
        expect(citation).to_have_attribute("aria-label", re.compile(r"Source .{12,}"))
    check_panel(page, base, "record/heritage-tb90rg")
    check_panel(page, base, "entry/paper-10-3126-dsaj-v2i0-1357")


def citation_scan(page, base):
    detail = check_panel(page, base, "entry/community-rai")
    scan = detail.locator('a[data-edition="book-puma"][data-scan="16"]').first
    scan.click()
    expect(page.locator(".scanFrame canvas")).to_be_visible(timeout=15000)
    number = page.locator('.pager input[type="text"]')
    expect(number).to_have_value("16")
    forward = page.locator(".pager [data-next]")
    in_front(forward)
    forward.click()
    expect(number).to_have_value("17")
    page.go_back()
    expect(detail).to_be_visible()
    expect(scan).to_be_focused()


def test(browser, base, width, height, theme):
    page = browser.new_page(viewport={"width": width, "height": height}, color_scheme=theme,
                            reduced_motion="reduce", has_touch=width < 680,
                            is_mobile=width < 680, service_workers="block")
    page.route(re.compile(r"^https?://(?!" + re.escape(base.split("://")[1]) + ")"),
               lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    ui["visit"](page, base)
    book(page, base)
    sections(page, base)
    citation_scan(page, base)
    assert not errors, errors
    page.close()
    print(f"Reading panels passed at {width}×{height} in {theme} mode", flush=True)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", help="Path to an existing Chromium executable")
    args = parser.parse_args()
    handler = partial(ui["PagesHandler"], directory=str(ui["ROOT"]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as tool:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}{ui['PREFIX']}/"
        chrome = tool.chromium.launch(executable_path=args.chromium)
        for viewport in [(320, 680, "dark"), (390, 805, "light"), (1300, 885, "light")]:
            test(chrome, url, *viewport)
        chrome.close()
        server.shutdown()
