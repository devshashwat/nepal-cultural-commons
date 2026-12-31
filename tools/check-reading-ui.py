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
    read.focus()
    origin = read.bounding_box()["y"]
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
    assert abs(read.bounding_box()["y"] - origin) < 2, "The new Continue reading shelf moved the book"

    # A second tap can arrive before the native dialog's close event. It
    # should take a single Back gesture to return to the same book.
    share = detail.locator("[data-share]")
    share.evaluate("""button => {
        button.focus()
        button.click()
        document.querySelector('#sharing .close').click()
        button.click()
    }""")
    expect(page.locator("#sharing")).to_be_visible()
    assert page.evaluate("history.state.tool") == 1
    page.go_back()
    expect(page.locator("#sharing")).to_be_hidden()
    expect(share).to_be_focused()
    assert page.evaluate("!history.state?.tool")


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
    # Reopen during the native close event, after Back is requested and
    # before popstate. The stale navigation must leave the new image usable.
    zoom = detail.locator("[data-enlarge]").first
    zoom.evaluate("""button => {
        button.focus()
        button.click()
        const viewer = document.querySelector('#viewer')
        viewer.addEventListener('close', () => button.click(), {once:true})
        window.addEventListener('popstate', () => window.imageReturned = true, {once:true})
        viewer.close()
    }""")
    page.wait_for_function("window.imageReturned", timeout=5000)
    viewer = page.locator("#viewer")
    expect(viewer).to_be_visible()
    viewer.locator('[aria-label="Zoom in"]').click()
    expect(viewer.locator('[aria-label="Reset zoom"]')).to_have_text("150%")
    page.keyboard.press("Escape")
    expect(zoom).to_be_focused()
    page.wait_for_function("!history.state?.tool", timeout=5000)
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
