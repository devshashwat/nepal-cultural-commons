"""Browser smoke and accessibility checks. Runs on the static loopback preview."""

import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = os.environ.get("NCC_TEST_URL", "http://127.0.0.1:8137/nepal-cultural-commons/")
AXE = Path(os.environ.get("AXE_PATH", "node_modules/axe-core/axe.min.js"))
screens = Path(os.environ.get("SCREENSHOTS", "test-results/pages"))
screens.mkdir(exist_ok=True, parents=True)
issues = []
paths = [
    "",
    "categories/",
    "categories/music/",
    "search/",
    "entity/Q3037/",
    "entity/Q6726202/",
    "media/",
    "media/ne-lumbini/",
    "media/stupa/",
    "atlas/",
    "graph/",
    "graph/Q837/",
    "about/",
    "credits/",
    "sources/",
    "datasets/",
    "timeline/",
    "library/",
    "governance/",
]


def msg(message):
    if message.type == "error":
        issues.append(message.text[:160])


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page()
    page.set_default_timeout(5000)
    page.on("console", msg)
    page.on("pageerror", lambda error: issues.append(str(error)))
    page.on(
        "response",
        lambda r: issues.append((r.url, r.status)) if r.status >= 400 else None,
    )
    page.on(
        "request",
        lambda r: (
            issues.append(("external request", r.url))
            if not r.url.startswith((BASE, "data:", "blob:"))
            else None
        ),
    )
    if AXE.is_file():
        page.add_init_script(path=AXE)
    for w, language in [(1366, ""), (390, "ne/"), (320, ""), (1440, "ne/"), (390, "")]:
        page.set_viewport_size({"width": w, "height": 900})
        for path in paths if w != 1440 else ["", "search/", "atlas/"]:
            url = BASE + language + path + "index.html"
            page.goto(url)
            page.evaluate("document.fonts.ready")
            assert page.locator("html").get_attribute("lang") == (
                "ne" if language else "en"
            )
            if path == "atlas/":
                page.locator(".atlas-active").wait_for()
                assert page.locator("#atlas-list li").count() == 32
            if path in [
                "",
                "atlas/",
                "search/",
                "categories/music/",
                "media/",
                "graph/",
            ]:
                page.screenshot(
                    path=screens
                    / f"{w}-{'ne' if language else 'en'}-{path.strip('/').replace('/', '-') or 'home'}.jpg",
                    quality=87,
                )
            if page.evaluate("document.documentElement.scrollWidth>innerWidth"):
                issues.append(
                    (
                        "overflow",
                        w,
                        url,
                        page.evaluate("document.documentElement.scrollWidth"),
                    )
                )
            if AXE.is_file() and w in (1366, 390):
                errs = page.evaluate(
                    """async ()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>[n.target,n.failureSummary.slice(0,175)])])"""
                )
                if errs:
                    issues.append(("axe", w, url, errs))
            if path == "media/ne-lumbini/":
                assert page.locator("audio").evaluate(
                    "async a=>{await a.play();a.pause();return a.duration>0}"
                )
        print("checked", w, language or "en", len(issues), "issues", flush=True)
    page.goto(BASE)
    page.locator(".hero-search input").fill("मादल")
    page.locator(".hero-search button").click()
    page.locator('.entry[data-id="Q6726202"]').click()
    page.locator('a.button[href*="graph/Q6726202/"]').click()
    page.locator(".graph-node").first.click()
    assert "graph/" in page.url and "Q6726202" not in page.url
    page.locator(".graph-form select").select_option("Q3037")
    page.locator(".graph-form button").click()
    assert "/graph/Q3037/index.html" in page.url
    page.locator("a.locale").click()
    assert "/ne/graph/Q3037/index.html" in page.url
    page.goto(BASE + "atlas/index.html")
    page.locator("#atlas-q").fill("Kathmandu")
    assert 0 < page.locator("#atlas-list li:visible").count() < 32
    page.locator("#atlas-list li:visible button").first.click()
    page.locator(".leaflet-popup-content a").click()
    assert "/entity/" in page.url
    print("Browser interactions passed", flush=True)
    browser.close()
print("issues", len(issues), issues[:12])
sys.exit(bool(issues))
