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


def tab_order(page, tray):
    # Every enabled target should be reachable without being covered by the
    # sticky heading, even on landscape phones with the directory scrolled.
    targets = tray.locator("button:enabled:visible, a:visible, input:enabled:visible")
    expect(targets.first).to_be_focused()
    for i in range(targets.count()):
        expect(targets.nth(i)).to_be_focused()
        state = tray.evaluate("""tray => {
            const el = document.activeElement, r = el.getBoundingClientRect()
            const header = tray.querySelector('header').getBoundingClientRect()
            return {target: el.id || el.href, inside: tray.contains(el),
                top: r.top - (el.closest('header') ? header.top : header.bottom),
                bottom: tray.getBoundingClientRect().bottom - r.bottom,
                width: r.width, height: r.height}
        }""")
        assert state["inside"] and min(state["top"], state["bottom"]) >= -1, state
        assert min(state["width"], state["height"]) >= 44 or targets.nth(i).evaluate(
            "el => el.closest('label')?.getBoundingClientRect().height >= 44"), state
        page.keyboard.press("Tab")
    expect(targets.first).to_be_focused()
    page.keyboard.press("Shift+Tab")
    expect(targets.last).to_be_focused()
    page.keyboard.press("Tab")
    expect(targets.first).to_be_focused()


def check_tray(page):
    browse = page.locator("#glassStart")
    tray = page.locator("#glassTray")
    close = tray.locator("[data-dismiss]")
    back = tray.locator("[data-back]")
    theme = tray.locator("#themeToggle")
    settings = tray.locator('[aria-controls="browseSettings"]')
    more = tray.locator('[aria-controls="browseCollections"]')
    browse.press("Enter")
    expect(close).to_be_focused()
    expect(browse).to_have_attribute("aria-expanded", "true")
    expect(tray).to_be_in_viewport(ratio=0.99)
    assert tray.evaluate("el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight")
    expect(tray.locator(".browsePicks a:visible")).to_have_count(4)
    expect(tray.locator("#browseCollections")).to_be_hidden()
    expect(theme).to_be_hidden()
    tab_order(page, tray)
    more.press("Enter")
    expect(back).to_be_focused()
    expect(more).to_have_attribute("aria-expanded", "true")
    expect(tray.locator("#browseHome")).to_be_hidden()
    expect(tray.locator("#browseTitle")).to_have_text("More collections")
    routes = tray.locator("#browseCollections a:visible").evaluate_all(
        "links => links.map(a => a.getAttribute('href'))")
    assert set(routes) == {"#readings", "#stories", "#research", "#sounds", "#history", "#artifacts",
                           "#culture", "#areas", "#datasets", "#all", "#collections", "#sources", "#about"}
    tab_order(page, tray)
    back.press("Enter")
    expect(more).to_be_focused()
    settings.press("Enter")
    expect(back).to_be_focused()
    expect(theme).to_be_visible()
    tab_order(page, tray)
    label = theme.get_attribute("aria-label")
    theme.press("Enter")
    expect(theme).not_to_have_attribute("aria-label", label)
    expect(theme).to_have_text(theme.get_attribute("aria-label"))
    page.keyboard.press("Escape")
    expect(tray).to_be_hidden()
    expect(browse).to_be_focused()
    expect(browse).to_have_attribute("aria-expanded", "false")


def check_swipe(page):
    """A long swipe should hide the visible row before swapping in the field."""
    page.emulate_media(reduced_motion="no-preference")
    expect(page.locator("#cycle")).to_be_enabled()
    page.evaluate("""() => {
        const root = document.documentElement
        const left = () => document.querySelector('#glassStart').getBoundingClientRect().left
        const opacity = s => Number(getComputedStyle(document.querySelector(s)).opacity)
        const start = left()
        const observer = new MutationObserver(() => {
            if (root.classList.contains('compactDock')) {
                window.hideJump ??= Math.abs(left() - start)
            } else if (window.hideJump !== undefined) {
                window.revealGap = Math.abs(opacity('#search') - opacity('.glassBar'))
                observer.disconnect()
            }
        })
        observer.observe(root, {attributeFilter:['class']})
    }""")
    page.evaluate("window.scrollTo(0, 1100)")
    expect(page.locator("#resumeSearch")).to_be_visible()
    expect(page.locator(".glassBar")).to_have_css("opacity", "0")
    assert page.evaluate("window.hideJump") < 1
    page.evaluate("window.scrollBy(0, -100)")
    expect(page.locator("#search")).to_have_css("opacity", "1")
    assert page.evaluate("window.revealGap") < .02
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator("#cycle")).to_be_disabled()


def check_reversals(page):
    """Interrupt Browse midway through a close, before Playwright waits for stability."""
    page.emulate_media(reduced_motion="no-preference")
    cycle = page.locator("#cycle")
    expect(cycle).to_be_enabled()
    tray = page.locator("#glassTray")
    page.locator("#glassStart").press("Enter")
    jumps = tray.evaluate("""tray => {
        const click = selector => tray.querySelector(selector).click()
        const settle = () => {
            for (const a of tray.getAnimations({subtree:true}))
                if (a.id.startsWith('dock-')) a.finish()
        }
        const settings = '[aria-controls="browseSettings"]'
        const jumps = {}
        settle()
        for (const pane of [settings, '.browseMore']) {
            click(pane)
            settle()
            click('[data-dismiss]')
            const closing = tray.getAnimations().find(a => a.id === 'dock-tray')
            closing.pause()
            closing.currentTime = closing.effect.getTiming().duration * .4
            const top = tray.getBoundingClientRect().top
            document.querySelector('#glassStart').click()
            jumps[pane] = Math.abs(tray.getBoundingClientRect().top - top)
            settle()
        }
        click(settings)
        settle()
        click('[data-back]')
        const first = tray.scrollTop
        settle()
        jumps.back = Math.abs(tray.scrollTop - first)
        return jumps
    }""")
    assert max(jumps.values()) < 1, jumps
    tray.locator('[aria-controls="browseSettings"]').press("Enter")
    # Tapping the replaced text of the Pause button must not dismiss Settings.
    for action in ("Resume", "Pause"):
        cycle.locator("span").click()
        expect(cycle).to_have_attribute("aria-label", action + " live tiles")
        expect(tray.locator("#browseSettings")).to_be_visible()
        expect(page.locator("#glassStart")).to_have_attribute("aria-expanded", "true")
    page.keyboard.press("Escape")
    expect(tray).to_be_hidden()
    page.emulate_media(reduced_motion="reduce")
    expect(cycle).to_be_disabled()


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
    expect(page.locator(".glassBar > :is(button,a):visible")).to_have_count(4)
    expect(page.locator("#newMix")).to_be_hidden()
    expect(page.locator("#savedLink")).to_be_hidden()
    if width == 390:
        check_swipe(page)
    else:
        page.evaluate("window.scrollTo(0, 1100)")
        if width <= 680:
            expect(page.locator("#resumeSearch")).to_be_visible()
            page.evaluate("window.scrollBy(0, -100)")
    expect(page.locator("#search")).to_be_visible()
    expect(page.locator("#search")).to_have_css("position", "fixed")
    checks = page.evaluate("""() => {
        const rect = s => document.querySelector(s).getBoundingClientRect()
        const controls = [...document.querySelectorAll('.glassBar > :is(button,a)')]
            .filter(el => el.getClientRects().length).map(el => el.getBoundingClientRect())
        controls.push(rect('#search'))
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
    if width in (390, 1440):
        check_reversals(page)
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
