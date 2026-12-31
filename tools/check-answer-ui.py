"""Exercise the answer cards and panels on local Pages with Playwright.

Run python tools/check-answer-ui.py or pass --chromium /usr/bin/chromium.
"""

import re
import runpy
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ui = runpy.run_path(str(Path(__file__).with_name('check-ui.py')))


def answer_checks(browser, base, width, height, dark):
    page = browser.new_page(
        viewport={'width': width, 'height': height}, is_mobile=width < 960,
        has_touch=width < 960, color_scheme='dark' if dark else 'light',
        reduced_motion='reduce', service_workers='block')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route(re.compile(r'^https?://(?!' + re.escape(base.split('://')[1]) + ')'),
               lambda route: route.abort())
    ui['visit'](page, base)
    page.evaluate('document.fonts.ready')
    field = page.locator('#query')
    lead = page.locator('#instant .answerLead')
    toggle = lead.locator('[data-read-answer]')
    panel = page.locator('#answerPanel')
    copy = lead.locator('.answerCopy')

    def search(query, text):
        page.keyboard.press('/')
        field.fill(query)
        field.press('Enter')
        expect(lead).to_contain_text(text)
        ui['fits'](page)

    def readable():
        assert copy.evaluate('(el) => el.scrollHeight <= el.clientHeight+2')
        assert lead.evaluate('(el) => el.scrollWidth <= el.clientWidth+1')
        assert lead.evaluate('(el) => el.scrollHeight <= el.clientHeight+2')
        ui['fits'](page)

    search('history', 'The Gorkha campaigns')
    expect(toggle).to_be_visible()
    field_y = field.bounding_box()['y']
    toggle.click()
    expect(toggle).to_have_attribute('aria-expanded', 'true')
    readable()
    toggle.click()
    expect(toggle).to_have_attribute('aria-expanded', 'false')
    assert abs(field.bounding_box()['y'] - field_y) <= 2

    search('Kathmandu population', 'Two matching areas')
    expect(lead.locator('.answerTools a')).to_have_text(['District', 'City'])
    search('102', '102 for Ambulance Nepal')
    source = lead.locator('.inlineSource')
    expect(source).to_be_in_viewport()
    expect(source).to_have_attribute('href', 'https://heoc.mohp.gov.np/')
    expect(source).to_have_accessible_name(re.compile('Health Emergency Operation Center'))
    expect(lead.locator('.answerTools a[href="#record/guide-ambulance-nepal"]')).to_be_in_viewport()
    assert page.locator('#instant .resultLink strong').evaluate_all(
        '(titles) => titles.length > 0 && titles.every(el => el.scrollHeight <= el.clientHeight+2)')
    # Capture the copy operation in this page, leaving the system clipboard untouched.
    page.evaluate('''() => Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async text => { window.copiedAnswer = text }}
    })''')
    lead.locator('[data-copy-answer]').click()
    assert 'Health Emergency Operation Center — https://heoc.mohp.gov.np/' in page.evaluate('window.copiedAnswer')
    search('एसईई नतिजा २०८२', 'Grade 10')
    expect(lead.locator('h2 [lang="ne"]')).to_contain_text('एसईई')
    expect(source).to_be_in_viewport()
    expect(source).to_have_attribute('href', re.compile(r'^https://see\.gov\.np/'))
    search('Pokhara population', 'Pokhara Metropolitan City')
    bars = page.locator('#instant .answerVisual .answerBar')
    expect(bars).to_have_count(5)
    assert bars.evaluate_all('''rows => rows.every(row =>
        row.scrollWidth <= row.clientWidth+1 && row.querySelector('svg').clientWidth > 0)''')
    search('Where do Tharu people live and how many are there?', 'Kailali')
    for name in ('sources', 'data'):
        trigger = lead.locator(f'[data-panel="{name}"]')
        trigger.click()
        expect(panel.locator('.dismissPanel')).to_be_focused()
        ui['fits'](page)
        assert panel.evaluate('(el) => el.scrollWidth <= el.clientWidth+1')
        page.keyboard.press('Escape')
        expect(panel).to_be_hidden()
        expect(trigger).to_be_focused()
    # Observe the transient notice, even when the local scan shard loads immediately.
    page.evaluate('''() => new MutationObserver(() => {
        if (document.querySelector('#instant .searchNotice')?.textContent.includes('Searching'))
            window.waitNotice = true
    }).observe(document.querySelector('#instant'), {childList:true, subtree:true})''')
    search('qzzxxyyxxzz', 'No matches')
    assert page.evaluate('window.waitNotice')
    search('q' * 92, 'No matches')
    expect(lead.locator('[data-clear-search]')).to_be_in_viewport()
    assert not errors, errors
    page.close()
    print('Answer checks passed', width, height, 'dark' if dark else 'light', flush=True)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', help='Path to an existing Chromium executable')
    args = parser.parse_args()
    handler = partial(ui['PagesHandler'], directory=str(ui['ROOT']))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            base = f"http://127.0.0.1:{server.server_port}{ui['PREFIX']}/"
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=args.chromium)
                expect.set_options(timeout=15000)
                for width, height in [(320, 640), (390, 844), (768, 1024), (1440, 900)]:
                    for dark in (False, True):
                        answer_checks(browser, base, width, height, dark)
                browser.close()
        finally:
            server.shutdown()
