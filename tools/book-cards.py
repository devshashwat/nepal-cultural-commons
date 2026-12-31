"""Build local social previews with Python 3.10+ and Playwright Chromium.

Run python tools/book-cards.py [slug ...] after updating books.json or covers.
Install playwright and run playwright install chromium if Chromium isn't on PATH.
"""
import json
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets/share/books"
ORIGIN = "http://book-cards.test/"
HTML = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="style.css">
<style>
html {scrollbar-gutter:auto}
body {position:relative;height:630px;color:var(--ink);
      background:linear-gradient(106deg,var(--surface),var(--bg) 44%,var(--accent-soft))}
main {position:absolute;inset:62px auto 62px 73px;width:593px}
header {position:static;border:0;background:none;display:flex;align-items:center;gap:14px;font:550 38px/1 var(--serif);letter-spacing:-1px}
header span {padding-top:7px}
header img {width:53px;height:53px}
section {position:absolute;top:83px;bottom:68px;width:100%;display:flex;
         flex-direction:column;justify-content:center}
h1,p {flex:none;text-wrap:balance}
h1 {font:520 90px/1.02 var(--serif);letter-spacing:-.032em;margin-left:-2px}
p {font:480 32px/1.25 var(--sans);letter-spacing:-.015em;margin-top:20px;color:var(--ink-soft)}
h1.devanagari {line-height:1.33;letter-spacing:normal}
p.devanagari {line-height:1.4;letter-spacing:normal}
footer {padding:0;background:none;border:0;position:absolute;bottom:0;display:flex;align-items:center;gap:17px;
        color:var(--brand);font:570 27px/1.25 var(--sans);letter-spacing:-.015em}
footer::before {content:"";width:38px;height:2px;background:currentColor}
figure {position:absolute;right:75px;top:55px;width:397px;height:520px;
        display:grid;place-items:center}
figure img {width:397px;height:auto;max-height:506px;max-width:100%;
            transform:rotate(-5deg);
            box-shadow:-4px 5px 5px #10204442,-11px 15px 20px #112e642b,0 0 1px 1px #0d285a36}
</style></head>
<body><main>
<header><img src="assets/mark.svg" alt=""><span>The Nepal Archive</span></header>
<section><h1></h1><p></p></section><footer></footer>
</main><figure><img alt=""></figure></body></html>"""

LAYOUT = r"""async book => {
    const get = sel => document.querySelector(sel);
    const title = get('h1'), authors = get('p'), info = get('footer'), cover = get('figure img');
    const write = (el, text) => {
        el.textContent = text;
        el.classList.toggle('devanagari', /[\u0900-\u097f]/.test(text));
    };
    write(title, book.title);
    write(authors, book.authors.join(', '));
    if (book.authors.length > 1)
        authors.textContent = book.authors.map(name => name.replaceAll(' ', '\u00a0')).join(', ');
    const lang = book.language === 'Unspecified' ? 'Language unlisted' : book.language;
    write(info, book.year + '  ·  ' + lang);
    cover.src = book.cover.file;
    await Promise.all(Array.from(document.images, img => img.decode()));
    cover.style.width = Math.min(397, 506 * cover.naturalWidth / cover.naturalHeight) + 'px';
    await document.fonts.ready;

    // Fit complete text without clipping titles, abbreviating names or splitting syllables.
    function fit(el, max, min, height) {
        for (let size = max; size >= min; size--) {
            el.style.fontSize = size + 'px';
            if (el.offsetHeight <= height && el.scrollWidth <= el.clientWidth + 1)
                return size;
        }
        throw Error('Text overflow in ' + book.id + ': ' + el.textContent);
    }
    fit(authors, 32, 23, 91);
    fit(title, title.classList.contains('devanagari') ? 76 : 90, 35,
        get('section').clientHeight - authors.offsetHeight - 21);
    await document.fonts.ready;
    const rect = el => el.getBoundingClientRect();
    const art = rect(cover);
    for (const el of [title, authors, info, get('header'), cover]) {
        const box = rect(el);
        if (box.left < 40 || box.right > 1160 || box.top < 40 || box.bottom > 590 ||
            (el !== cover && box.right + 25 > art.left))
            throw Error('Outside safe area: ' + book.id);
    }
    if (rect(title).top < rect(get('header')).bottom + 20 ||
        rect(authors).bottom + 20 > rect(info).top ||
        document.body.scrollWidth > 1200 || document.body.scrollHeight > 630)
        throw Error('Overlap in ' + book.id);
    for (const family of ['News', 'DM', 'Noto', 'NotoSerif']) {
        if (!document.fonts.check('500 42px ' + family))
            throw Error('Font unavailable: ' + family);
    }
}"""


# Reuse the book template's header, fonts and viewport for the two directory cards.
SITE_LAYOUT = """async kind => {
    const archive = kind === 'archive'
    document.documentElement.dataset.resolvedTheme = archive ? 'dark' : 'light'
    document.body.className = kind
    document.querySelector('section').innerHTML = archive
        ? '<h1>Nepal’s history<br>&amp; <em>heritage</em></h1><p>Books, artifacts and stories from<br>communities across Nepal</p>'
        : '<h1>Books on<br><em>Nepal</em></h1><p>Anthropology, ethnicity<br>and history</p>'
    document.querySelector('footer').hidden = true
    document.querySelector('figure').innerHTML = archive
        ? '<img src="data/media/stupa.webp" alt=""><small>Bijay Chaurasia Photography · CC BY-SA 4.0</small>'
        : ['brown','landor','oldfield-1','levi-1'].map(slug =>
            '<img src="assets/covers/' + slug + '.webp" alt="">').join('')
    await Promise.all(Array.from(document.images, img => img.decode()))
    await document.fonts.ready
}"""

SITE_STYLES = """
main {z-index:1;top:68px}
figure {display:block;inset:0;width:100%;height:100%}
figure img {position:absolute;max-height:none}
section {top:141px;bottom:auto}
h1,p {text-wrap:nowrap}
.archive figure img {width:100%;height:100%;object-fit:cover;object-position:left;transform:none}
.archive figure::after {content:"";position:absolute;inset:0;
  background:linear-gradient(90deg,#06132ff5,#0a1e43c9 39%,transparent 80%),linear-gradient(transparent 49%,#04112bd9)}
.archive small {position:absolute;right:42px;bottom:40px;z-index:1;font-size:18px}
.archive h1 {font-size:96px}
.archive em {color:var(--positive)}
.archive p {color:inherit;font-size:30px;margin-top:38px}
.library section {top:125px}
.library h1 {font-size:115px;line-height:.99}
.library em {color:var(--brand)}
.library p {margin-top:54px}
.library figure {display:grid;grid-template-columns:repeat(2,248px);gap:26px;
  inset:-42px auto auto 606px;width:auto;height:auto;transform:rotate(-9deg)}
.library figure img {position:static;width:248px;height:362px;object-fit:cover;transform:none}
"""


def local_resource(route):
    """Serve bundled styles, fonts and artwork directly, without any network requests."""
    url = route.request.url
    if url == ORIGIN:
        route.fulfill(content_type="text/html", body=HTML)
        return
    path = (ROOT / unquote(urlsplit(url).path).lstrip("/")).resolve()
    if url.startswith(ORIGIN) and (
        path == ROOT / "style.css" or path == ROOT / "assets/mark.svg"
        or path == ROOT / "data/media/stupa.webp"
        or path.is_relative_to(ROOT / "assets/fonts")
        or path.is_relative_to(ROOT / "assets/covers")
    ) and path.is_file():
        route.fulfill(path=path)
    else:
        route.abort()


def main():
    catalog = json.loads((ROOT / "data/books.json").read_text(encoding="utf8"))
    books = {book["id"].removeprefix("book-"): book for book in catalog}
    if len(books) != len(catalog) or not all(re.fullmatch("[a-z0-9-]+", key) for key in books):
        raise ValueError("Duplicate or invalid slug")
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(viewport={"width": 1200, "height": 630})
        page.route("**/*", local_resource)
        page.goto(ORIGIN)
        page.evaluate("Promise.all(Array.from(document.fonts, font => font.load()))")
        for slug in sys.argv[1:] or books:
            page.evaluate(LAYOUT, books[slug])
            for quality in (95, 98, 100):
                data = page.screenshot(type="jpeg", quality=quality, full_page=True)
                if len(data) >= 80000:
                    break
            for quality in (93, 90, 87):
                if len(data) <= 170000:
                    break
                data = page.screenshot(type="jpeg", quality=quality, full_page=True)
            (OUT / f"{slug}.jpg").write_bytes(data)
            print(slug, len(data))
        if not sys.argv[1:]:
            page.add_style_tag(content=SITE_STYLES)
            for kind in ("archive", "library"):
                page.evaluate(SITE_LAYOUT, kind)
                page.screenshot(path=OUT.parent / f"{kind}.jpg", quality=95)
        browser.close()


if __name__ == "__main__":
    main()
