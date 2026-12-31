"""Check Browse, Shuffle, and search at common and narrow viewport sizes.

Run python tools/check-dock.py or pass --chromium /usr/bin/chromium.
Only the local checkout served under its Pages prefix is allowed to load.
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


def check_tray(page):
    browse = page.locator("#glassStart")
    tray = page.locator("#glassTray")
    close = tray.locator("[data-dismiss]")
    theme = tray.locator("#themeToggle")
    browse.press("Enter")
    expect(close).to_be_focused()
    expect(browse).to_have_attribute("aria-expanded", "true")
    expect(tray).to_be_in_viewport(ratio=0.99)
    assert tray.evaluate("el => el.scrollWidth <= el.clientWidth")
    page.keyboard.press("Shift+Tab")
    expect(theme).to_be_focused()
    expect(theme).to_be_in_viewport(ratio=0.99)
    expect(close).to_be_in_viewport(ratio=0.99)
    label = theme.get_attribute("aria-label")
    page.keyboard.press("Enter")
    expect(theme).not_to_have_attribute("aria-label", label)
    page.keyboard.press("Tab")
    expect(close).to_be_focused()

    # Visit every enabled target in order. A sticky heading must not cover
    # a link when focus wraps around on a landscape or small phone screen.
    count = tray.locator("button:enabled:visible, a:visible, input:enabled:visible").count()
    for _ in range(count - 1):
        page.keyboard.press("Tab")
        state = tray.evaluate("""tray => {
            const el = document.activeElement, r = el.getBoundingClientRect()
            return {target: el.id || el.href, inside: tray.contains(el),
                top: r.top - tray.querySelector('header').getBoundingClientRect().bottom,
                bottom: tray.getBoundingClientRect().bottom - r.bottom}
        }""")
        assert state["inside"] and min(state["top"], state["bottom"]) >= -1, state
    expect(theme).to_be_focused()
    page.keyboard.press("Escape")
    expect(tray).to_be_hidden()
    expect(browse).to_be_focused()
    expect(browse).to_have_attribute("aria-expanded", "false")


def run(browser, base, width, height, scheme):
    touch = width <= 900
    page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=touch,
                            has_touch=touch, service_workers="block", reduced_motion="reduce",
                            color_scheme=scheme)
    page.route(re.compile(r"^https?://(?!" + re.escape(base.split("://")[1]) + ")"),
               lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base, wait_until="domcontentloaded")
    trail = page.locator('[data-kind="trail"]').first
    expect(trail).to_be_visible()
    page.evaluate("document.fonts.ready")
    page.evaluate("window.originalField = document.querySelector('#query')")
    page.evaluate("window.scrollTo(0, 1100)")
    if width <= 680:
        expect(page.locator("#resumeSearch")).to_be_visible()
        page.evaluate("window.scrollBy(0, -100)")
    expect(page.locator("#search")).to_have_css("position", "fixed")
    checks = page.evaluate("""() => {
        const rect = s => document.querySelector(s).getBoundingClientRect()
        const controls = ['#newMix', '#glassStart', '#search'].map(rect)
        return controls.every((r,i) => r.width >= 44 && r.height >= 44 &&
            r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
            (!i || controls[i-1].right <= r.left + 1))
    }""")
    assert checks, f"Missing, overlapping or undersized controls at {width}px"
    if width <= 680:
        page.keyboard.press("/")
        query = page.locator("#query")
        expect(query).to_be_focused()
        query.fill("Kath")
        choices = page.locator("#searchSuggestions")
        expect(choices.locator("button")).to_have_count(3)
        expect(choices).to_be_in_viewport(ratio=0.99)
        assert choices.bounding_box()["width"] >= width - 40
        query.fill("")
        query.press("Escape")
    check_tray(page)
    browse = page.locator("#glassStart")
    browse.click()
    old = trail.get_attribute("data-key")
    page.locator("#newMix").click()
    expect(page.locator("#glassTray")).to_be_hidden()
    expect(trail).not_to_have_attribute("data-key", old)
    expect(page.locator("#search")).to_have_css("position", "relative")
    assert page.evaluate("window.originalField === document.querySelector('#query')")
    browse.press("Enter")
    page.locator('#glassTray a[href="#books"]').press("Enter")
    expect(page.locator("#main")).to_be_focused()
    expect(page.locator("#glassTray")).to_be_hidden()
    ui["fits"](page)
    assert not errors, errors
    page.close()
    print(f"Dock and Browse passed at {width}×{height} in {scheme} mode", flush=True)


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
                for size in [(320, 658, "dark"), (390, 844, "light"), (768, 1024, "dark"),
                             (844, 390, "light"), (1440, 900, "light")]:
                    run(browser, base, *size)
        finally:
            server.shutdown()
