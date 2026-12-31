"""Exercise animated navigation, rapid reversals and motion preferences.

Run python tools/check-motion.py --chromium /usr/bin/chromium or select a
Playwright browser with --engine webkit or --engine firefox.
"""
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import re
import runpy
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ui = runpy.run_path(str(Path(__file__).with_name("check-ui.py")))
GALLERY = '.glassBar [href="#gallery"]'
TIMELINE = '.glassBar [href="#timeline"]'
SETTINGS = '[aria-controls="browseSettings"]'


# Record real effects even on machines where they finish before the next
# Playwright assertion. Hold the first frame of a view change during the preference test.
PROBE = """
const animate = Element.prototype.animate
window.effects = []
Element.prototype.animate = function (...args) {
    const effect = animate.apply(this, args)
    window.effects.push(effect)
    if (window.holdNext && /^archive-(route|grid)/.test(effect.id)) {
        effect.pause()
        effect.currentTime = 0
        window.held = effect
    }
    return effect
}
"""


def settle(page):
    # Include detached elements and deferred starts. The menu, tiles and
    # reader should all release their in-flight effects on interruption.
    page.wait_for_function("""() => !document.documentElement.hasAttribute("data-record-motion") &&
        window.effects.every(effect => ['finished', 'idle'].includes(effect.playState) &&
            !effect.pending)""", timeout=5000)
    ui["fits"](page)
    return page.evaluate("() => window.effects.splice(0).map(effect => effect.id)")


def burst(page, *selectors):
    # One task avoids Playwright's intentional wait for controls to stop moving.
    page.evaluate("""selectors => {
        for (const selector of selectors) document.querySelector(selector).click()
    }""", selectors)


def menu(page):
    toggle = page.locator("#glassStart")
    tray = page.locator("#glassTray")
    toggle.press("Enter")
    expect(tray.locator("[data-dismiss]")).to_be_focused()
    burst(page, ".browseMore", "#glassTray [data-back]", SETTINGS)
    expect(page.locator("#browseSettings")).to_be_visible()
    expect(tray.locator("[data-back]")).to_be_focused()
    effects = settle(page)
    assert {"dock-tray", "dock-pane"}.issubset(effects), effects
    tray.locator("[data-back]").press("Enter")
    expect(tray.locator(SETTINGS)).to_be_focused()
    burst(page, "#glassStart", "#glassStart")
    expect(tray.locator("[data-dismiss]")).to_be_focused()
    page.keyboard.press("Escape")
    expect(tray).to_be_hidden()
    expect(toggle).to_be_focused()
    settle(page)


def scan_arrival(page):
    # Hold the scan response long enough for a visitor to start reading.
    # Additional matches should update the result count without replacing the lead.
    path = "**/data/scan-words-c.json"
    held = []
    page.route(path, lambda route: held.append(route))
    with page.expect_request(path):
        page.locator(".quick button").first.click()
    lead = page.locator("#instant .answerLead")
    expect(lead).to_contain_text("Constitution")
    expect(lead).to_be_focused()
    page.evaluate("window.reading = document.activeElement")
    status = page.locator("#announce")
    count = status.text_content()
    held[0].continue_()
    expect(status).not_to_have_text(count)
    page.unroute(path)
    settle(page)
    assert lead.evaluate("el => el === window.reading && el === document.activeElement")
    page.locator("#erase").click()
    settle(page)


def trail_return(page):
    # The native disclosure is animated only when motion is on. Back should
    # restore the selected item, even when the same URL is also a Next link.
    first = page.locator('[data-kind="trail"] ol a').first
    first.click()
    nav = page.locator(".trailProgress")
    nav.locator("summary").click()
    target = nav.locator("ol a").nth(1)
    target.click()
    expect(nav.locator("summary")).to_contain_text("Stop 2")
    page.go_back()
    expect(target).to_be_focused()
    expect(target).to_be_in_viewport()
    page.go_back()
    expect(first).to_be_focused()
    settle(page)
    page.evaluate("window.scrollTo(0, 0)")


def answer_toggle(page):
    field = page.locator("#query")
    field.fill("history")
    field.press("Enter")
    lead = page.locator(".answerLead")
    expect(lead).to_contain_text("The Gorkha campaigns")
    toggle = lead.locator("[data-read-answer]")
    expect(toggle).to_be_visible()
    settle(page)
    top = field.bounding_box()["y"]
    toggle.click()
    expect(toggle).to_have_attribute("aria-expanded", "true")
    assert "archive-answer" in settle(page)
    assert lead.evaluate("el => el.scrollHeight <= el.clientHeight + 2")
    burst(page, "[data-read-answer]", "[data-read-answer]", "[data-read-answer]")
    expect(toggle).to_have_attribute("aria-expanded", "false")
    settle(page)
    assert not lead.evaluate("el => el.classList.contains('resizingAnswer')")
    assert abs(field.bounding_box()["y"] - top) <= 2


def routes(page):
    field = page.locator("#query")
    question = "पोखरा वडा ६"
    field.fill(question)
    expect(field).to_be_focused()
    field.press("Enter")
    answer = page.locator(".answerLead")
    expect(answer).to_contain_text("14,455")
    settle(page)
    burst(page, GALLERY, TIMELINE, GALLERY)
    expect(page.locator(GALLERY)).to_have_attribute("aria-current", "true")
    effects = settle(page)
    assert "archive-route" in effects, effects
    page.go_back()
    expect(page.locator(TIMELINE)).to_have_attribute("aria-current", "true")
    page.go_forward()
    expect(page.locator(GALLERY)).to_have_attribute("aria-current", "true")
    settle(page)
    expect(page.locator("#discovery")).to_have_attribute("data-lens", "gallery")
    expect(answer).to_contain_text("14,455")
    expect(field).to_have_value(question)
    assert field.evaluate("node => node === window.originalField")
    assert page.url.endswith("#gallery")
    page.locator("#erase").click()
    field.press("Tab")
    page.locator("#viewCollection").select_option("objects")
    settle(page)


def reader(page):
    cards = page.locator("#mosaic .exhibitLink")
    first = cards.first
    second_url = cards.nth(1).get_attribute("href")
    dialog = page.locator("#viewReader")
    record = dialog.locator(".is-expanded")
    first.click()
    expect(record).to_have_attribute("data-expanded-href", first.get_attribute("href"))
    assert "archive-reader-open" in settle(page)
    burst(page, "#viewNext", "#viewNext", "#viewBack")
    expect(record).to_have_attribute("data-expanded-href", second_url)
    assert "archive-reader-step" in settle(page)
    expect(record).to_have_css("opacity", "1")
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()
    expect(first).to_be_focused()
    settle(page)
    expect(page.locator("dialog[open]")).to_have_count(0)


def preferences(page):
    cycle = page.locator("#cycle")
    expect(page.locator("#illustrated")).not_to_have_css("transition-duration", "0s")
    page.evaluate("window.holdNext = true")
    page.locator(TIMELINE).click()
    page.wait_for_function("window.held?.playState === 'paused'", timeout=5000)
    page.evaluate("window.holdNext = false")
    ui["fits"](page)
    page.emulate_media(reduced_motion="reduce")
    expect(cycle).to_be_disabled()
    expect(page.locator("#illustrated")).to_have_css("transition-duration", "0s")
    page.wait_for_function("window.held.playState === 'idle'", timeout=5000)
    settle(page)
    burst(page, GALLERY, TIMELINE, GALLERY)
    expect(page.locator("#discovery")).to_have_attribute("data-lens", "gallery")
    effects = settle(page)
    assert not effects, f"Movement despite reduced motion: {effects}"
    page.emulate_media(reduced_motion="no-preference")
    expect(cycle).to_be_enabled()
    expect(cycle).to_have_attribute("aria-label", "Pause live tiles")
    page.locator("#glassStart").click()
    page.locator(SETTINGS).click()
    cycle.click()
    expect(cycle).to_have_attribute("aria-label", "Resume live tiles")
    page.keyboard.press("Escape")
    expect(page.locator("#glassTray")).to_be_hidden()
    settle(page)
    page.emulate_media(reduced_motion="reduce")
    expect(cycle).to_be_disabled()
    page.emulate_media(reduced_motion="no-preference")
    expect(cycle).to_have_attribute("aria-label", "Resume live tiles")
    page.locator(TIMELINE).click()
    expect(page.locator("#periodNav")).to_be_visible()
    expect(page.locator("#illustrated")).to_have_css("transition-duration", "0s")
    effects = settle(page)
    assert not effects, f"Movement despite Pause: {effects}"


def run(browser, base, width, height):
    engine = browser.browser_type.name
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=width < 680 and engine != "firefox", has_touch=width < 680,
                            service_workers="block", reduced_motion="no-preference")
    page.route(re.compile(r"^https?://(?!" + re.escape(base.split("://")[1]) + ")"),
               lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.add_init_script(PROBE)
    ui["visit"](page, base)
    page.evaluate("document.fonts.ready")
    page.wait_for_function("() => document.querySelector('.homeLink img').naturalWidth > 0")
    assert page.evaluate("""() => {
        const icon = document.querySelector('link[rel="icon"]')
        return ['.homeLink img', '.crest img', 'footer .brand img'].every(
            selector => document.querySelector(selector).src === icon.href)
    }""")
    page.evaluate("window.originalField = document.querySelector('#query')")
    expect(page.locator("#cycle")).to_have_attribute("aria-label", "Pause live tiles")
    settle(page)
    menu(page)
    scan_arrival(page)
    trail_return(page)
    answer_toggle(page)
    routes(page)
    reader(page)
    preferences(page)
    assert not errors, errors
    page.close()
    print(f"{engine} {width}×{height} motion and interruption checks passed", flush=True)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", help="Path to an existing Chromium executable")
    parser.add_argument("--engine", choices=["chromium", "webkit", "firefox"], default="chromium")
    args = parser.parse_args()
    handler = partial(ui["PagesHandler"], directory=str(ui["ROOT"]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            base = f"http://127.0.0.1:{server.server_port}{ui['PREFIX']}/"
            expect.set_options(timeout=15000)
            with sync_playwright() as pw:
                exe = args.chromium if args.engine == "chromium" else None
                with getattr(pw, args.engine).launch(executable_path=exe) as browser:
                    for size in [(390, 844), (1440, 900)]:
                        run(browser, base, *size)
        finally:
            server.shutdown()
