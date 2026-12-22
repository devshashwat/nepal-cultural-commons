"""Run against a seeded, disposable local server with python -m tests.browser."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

from tests.atlas import check

BASE = os.getenv("NCC_URL", "http://127.0.0.1:8000").rstrip("/")
AXE = Path(os.getenv("AXE_PATH", "node_modules/axe-core/axe.min.js"))
ROUTES = (
    "/",
    "/categories/",
    "/categories/music/",
    "/entity/Q6726202/",
    "/entity/Q7144236/",
    "/graph/",
    "/timeline/",
    "/media/",
    "/media/ne-lumbini/",
    "/library/",
    "/sources/",
    "/datasets/",
    "/about/",
    "/governance/",
    "/contribute/",
    "/register/",
    "/login/",
    "/atlas/",
    "/search/?q=मादल",
)


def run():
    issues: list[object] = []
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM") or None)
        page = browser.new_page()
        page.set_default_timeout(8000)
        page.on("pageerror", lambda err: issues.append(str(err)))
        page.on(
            "console",
            lambda message: (
                issues.append((page.url, message.text[:160]))
                if message.type == "error"
                else None
            ),
        )
        page.add_init_script(path=AXE)
        for width in [1366, 390, 320]:
            page.set_viewport_size({"width": width, "height": 844})
            for path in ROUTES:
                response = page.goto(BASE + path)
                if not response or response.status != 200:
                    issues.append((path, "status", response and response.status))
                    continue
                page.evaluate("() => document.fonts.ready")
                if page.evaluate(
                    "document.documentElement.scrollWidth>window.innerWidth"
                ):
                    issues.append((width, path, "overflow"))
                if width != 320:
                    errors = page.evaluate(
                        """async () => (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])"""
                    )
                    if errors:
                        issues.append((width, path, errors))
                if path == "/media/ne-lumbini/":
                    assert page.locator("audio").evaluate(
                        "async a=>{await a.play();a.pause();return a.duration>0}"
                    )
                if path == "/":
                    page.locator('[data-direction="1"]').click()
                    assert page.locator(".slide:visible figcaption").count() == 1
                if path == "/atlas/":
                    page.locator(".atlas-active").wait_for()
            print("Checked", len(ROUTES), "routes at", width, flush=True)
            if width == 1366:
                check(page, BASE)
                page.goto(BASE + "/")
                page.locator(".locale").click()
                page.wait_for_selector("html[lang=ne]")
            elif width == 390:
                page.locator(".menu").click()
                page.locator('.primary a[href="/timeline/"]').click()
                page.wait_for_url("**/timeline/")
                page.locator(".locale").click()
                page.wait_for_selector("html[lang=en]")
        page.goto(BASE + "/")
        page.locator(".hero-search input").fill("मादल")
        page.locator(".hero-search button").click()
        page.locator('.entry[href="/entity/Q6726202/"]').click()
        page.locator('a[href="/graph/Q6726202/"]').click()
        page.locator(".graph-node").first.click()
        assert "/graph/" in page.url and "Q6726202" not in page.url
        browser.close()
    if issues:
        raise AssertionError(issues)
    print("Navigation, media, atlas, language and accessibility checks passed.")


if __name__ == "__main__":
    run()
