"""Browser assertions against the public map and the accompanying catalogue list."""

import json
from typing import Any


def check(page: Any, base: str) -> None:
    page.goto(base.rstrip("/") + "/atlas/")
    page.locator(
        ".atlas-active .atlas-pin, .atlas-active .atlas-cluster"
    ).first.wait_for()
    points = json.loads(page.locator("#points").text_content())
    rows = page.locator("#atlas-list li:visible")
    assert len(points) == rows.count() > 0
    assert page.locator("#atlas-province option").count() == 8
    assert page.locator("#atlas-district option").count() == 78
    assert page.locator("#atlas-area option").count() == 776
    page.locator("#atlas-province").select_option("NPL.003")
    assert 1 < page.locator("#atlas-district option").count() < 78
    page.locator("#atlas-district").select_option(index=1)
    assert 1 < page.locator("#atlas-area option").count() < 776
    page.locator("#atlas-area").select_option(index=1)
    page.locator("#atlas-reset").click()
    assert rows.count() == len(points)
    page.locator("#atlas-q").fill("unmatched-atlas-query")
    assert page.locator("#atlas-none").is_visible() and rows.count() == 0
    page.locator("#atlas-reset").click()
    dated = [p["year"] for p in points if p["year"] is not None]
    if dated:
        page.locator(".atlas-period summary").click()
        page.locator("#atlas-from").fill(str(dated[0]))
        page.locator("#atlas-to").fill(str(dated[0]))
        assert rows.count() == dated.count(dated[0])
        page.locator("#atlas-to").press("Escape")
        page.locator("#atlas-reset").click()
    first = points[0]
    page.locator("#atlas-q").fill(first["name"])
    page.locator("#atlas-theme").select_option(first["kind"])
    assert rows.count() > 0
    assert rows.first.locator("a").get_attribute("href") == first["url"]
    rows.first.locator("button").click()
    popup = page.locator(".leaflet-popup-content a")
    popup.wait_for()
    assert popup.get_attribute("href") == first["url"]
    page.locator(".leaflet-popup-close-button").click()
    page.locator("#atlas-reset").click()
    page.locator(".leaflet-control-zoom-in").click()
    page.locator("#atlas-fit").click()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
