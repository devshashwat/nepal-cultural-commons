"""Check the shared Discover, Gallery and Timeline interface under the Pages prefix."""

from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import re
import runpy
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ui = runpy.run_path(str(Path(__file__).with_name('check-ui.py')))
CARD = '#mosaic .exhibitLink'
READER = '#viewReader'


def layout(page):
    ui['fits'](page)
    for selector in ['.finder', '#search', '#viewCount', '#glassDock .glassBar', '#periodNav']:
        node = page.locator(selector)
        if node.is_visible():
            rect = node.bounding_box()
            assert rect['x'] >= -1 and rect['x'] + rect['width'] <= page.viewport_size['width'] + 1, (
                selector, rect, page.viewport_size)
    expect(page.locator('.glassBar [aria-current]')).to_have_count(1)


def modes(page):
    def mode(name):
        link = page.locator(f'.glassBar [href="#{name}"]')
        link.click()
        expect(link).to_have_attribute('aria-current', 'true')
        layout(page)

    mode('gallery')
    first = page.locator(CARD).first
    expect(first).to_be_visible()
    count = page.locator('#viewCount')
    total = count.inner_text()
    assert int(total.split()[0].replace(',', '')) > 8000
    page.locator('#illustrated').click()
    expect(count).not_to_have_text(total)
    assert not page.locator('#mosaic .exhibitSheet').count()
    select = page.locator('#viewCollection')
    select.select_option('objects')
    expect(page).to_have_url(re.compile(r'#gallery\?type=objects&images=1$'))
    reader = page.locator(READER)
    first.click()
    expect(reader).to_be_visible()
    href = first.get_attribute('href')
    record = reader.locator('.is-expanded')
    expect(record).to_have_attribute('data-expanded-href', href)
    save = reader.locator('[data-save]').first
    save.click()
    expect(save).to_have_attribute('aria-pressed', 'true')
    expect(reader.locator('#toast')).to_contain_text('Saved')
    reader.locator('[data-enlarge]').first.click()
    expect(page.locator('#viewer')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#viewer')).to_be_hidden()
    expect(reader).to_be_visible()
    forward = page.locator('#viewNext')
    forward.press('Enter')
    expect(record).not_to_have_attribute('data-expanded-href', href)
    expect(forward).to_be_focused()
    # Reader arrows step through results in place. Related links push a new step.
    page.locator('#viewBack').press('Enter')
    expect(record).to_have_attribute('data-expanded-href', href)
    expect(forward).to_be_focused()
    related = reader.locator('.connectionLink').first
    destination = related.get_attribute('href')
    related.click()
    expect(record).to_have_attribute('data-expanded-href', destination)
    page.go_back()
    expect(related).to_be_focused()
    page.keyboard.press('Escape')
    expect(reader).to_be_hidden()
    expect(first).to_be_focused()
    select.select_option('saved')
    expect(count).to_have_text('1 record')
    expect(first).to_have_attribute('href', href)
    mode('timeline')
    expect(count).to_have_text('1 record')
    expect(select).to_have_value('saved')
    select.select_option('all')
    page.locator('#illustrated').click()
    expect(count).to_have_text(total)
    picker = page.locator('#periodChoice')
    expect(picker).to_have_value('bce')
    page.locator('#nextPeriod').click()
    expect(picker).not_to_have_value('bce')
    slider = page.locator('#periodSlider')
    # Many pointer samples in one frame must not rebuild a wall per sample.
    # A click arriving before the next frame still wins immediately.
    slider.evaluate('''el => {
        const title = document.querySelector('.periodTitle')
        for (let i = 0; i <= +el.max; i++) {
            el.value = i
            el.dispatchEvent(new Event("input", {bubbles:true}))
        }
        if (!title.isConnected) throw Error('Intermediate slider inputs rebuilt the timeline')
        document.querySelector("#priorPeriod").click()
    }''')
    expect(page).to_have_url(re.compile(r'#timeline\?period=2022-on$'))
    expect(page.locator('.periodTitle').first).to_contain_text('2022 onward')
    expect(page.locator('#dateHelp')).to_have_count(1)
    slider.press('End')
    expect(picker).to_have_value('undated')
    expect(page.locator('.periodTitle').first).to_contain_text('Undated')
    picker.select_option('2021')
    expect(page).to_have_url(re.compile(r'#timeline\?period=2021$'))
    expect(page.locator('.periodTitle').first).to_contain_text('2021')
    layout(page)
    select.select_option('areas')
    expect(picker).to_have_value('2021')
    expect(first.locator('.exhibitBars')).to_be_visible()
    expect(page.locator('#periodNav')).to_be_hidden()
    expect(page.locator('#dateHelp')).to_contain_text('2021 census')
    first.click()
    expect(reader.locator('.connectionLink').first).to_be_visible()
    # The census is asynchronous. Reload must replace the pending dialog too.
    page.reload(wait_until='domcontentloaded')
    expect(reader.locator('.connectionLink').first).to_be_visible(timeout=45000)
    page.locator('#exitView').click()
    expect(reader).to_be_hidden()
    expect(select).to_have_value('areas')
    select.select_option('all')
    search = page.locator('#query')
    question = 'पोखरा वडा ६'
    search.fill(question)
    search.press('Enter')
    answer = page.locator('.answerLead')
    expect(answer).to_contain_text('14,455')
    for name in ['gallery', 'explore']:
        mode(name)
        expect(search).to_have_value(question)
        expect(answer).to_contain_text('14,455')
        assert page.url.endswith('#' + name)


def run(browser, base, width, height):
    engine = browser.browser_type.name
    page = browser.new_page(viewport={'width': width, 'height': height},
                            is_mobile=width < 680 and engine != 'firefox', has_touch=width < 680,
                            reduced_motion='reduce', service_workers='block',
                            color_scheme='dark' if width in (320, 768) else 'light')
    page.route(re.compile(r'^https?://(?!' + re.escape(base.split('://')[1]) + ')'),
               lambda route: route.abort())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    ui['visit'](page, base)
    modes(page)
    assert not errors, errors
    page.close()
    print(f'{engine} {width}×{height} view checks passed', flush=True)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', help='Path to an existing Chromium executable')
    parser.add_argument('--engine', choices=['chromium', 'webkit', 'firefox'], default='chromium')
    args = parser.parse_args()
    handler = partial(ui['PagesHandler'], directory=str(ui['ROOT']))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            base = f"http://127.0.0.1:{server.server_port}{ui['PREFIX']}/"
            expect.set_options(timeout=15000)
            with sync_playwright() as pw:
                exe = args.chromium if args.engine == 'chromium' else None
                with getattr(pw, args.engine).launch(executable_path=exe) as browser:
                    for width, height in [(320, 800), (390, 844), (768, 1024), (1440, 900)]:
                        run(browser, base, width, height)
        finally:
            server.shutdown()
