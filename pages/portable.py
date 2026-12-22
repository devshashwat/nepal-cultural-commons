"""Bundle a reviewed local Pages tree as a single read-only, offline HTML viewer.

Build from this folder with python portable.py site /path/to/Nepal-Cultural-Commons.html.
No server, service worker or CDN is used. Only package the trusted static build.
"""

import argparse
import base64
import gzip
import html
import json
import posixpath
import re
from pathlib import Path
from urllib.parse import urlsplit

TYPES = {
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webp": "image/webp",
    ".ogg": "audio/ogg",
    ".woff2": "font/woff2",
    ".css": "text/css",
    ".js": "text/javascript",
    ".csv": "text/csv",
    ".txt": "text/plain",
    ".jsonld": "application/ld+json",
    ".geojson": "application/geo+json",
    ".json": "application/json",
}
# Only resource URLs need remapping. Navigation and search keep their relative URLs.
RESOURCE = re.compile(
    r"""(?P<attr>\b(?:src|data-relief|data-geography)|<link\b[^>]*?\bhref)=(?P<q>['"])(?P<url>[^"']+)(?P=q)""",
    re.IGNORECASE,
)
CSS_RESOURCE = re.compile(
    r"""url\(\s*(?P<q>['"]?)(?P<url>[^)"']+)(?P=q)\s*\)""", re.IGNORECASE
)


def prepare(name, text, pattern, assets):
    def resource(attr):
        ref = html.unescape(attr["url"])
        if ref.startswith(("#", "data:")):
            return attr[0]
        url = urlsplit(ref)
        key = posixpath.normpath(posixpath.join(posixpath.dirname(name), url.path))
        if url.netloc or url.scheme or key not in assets:
            raise ValueError(f"Unresolved resource in {name}: {ref}")
        return attr[0].replace(
            attr["url"],
            f"@@NCC[{key}]@@" + ("#" + url.fragment if url.fragment else ""),
        )

    return pattern.sub(resource, text)


def package(site):
    pages, assets = {}, {}
    for file in sorted(site.rglob("*")):
        if file.is_symlink():
            raise ValueError("Do not package symbolic links")
        if not file.is_file():
            continue
        key = file.relative_to(site).as_posix()
        if key in (".nojekyll", "README.md"):
            continue
        if not re.fullmatch("[A-Za-z0-9_./-]+", key) or any(
            part.startswith(".") for part in file.relative_to(site).parts
        ):
            raise ValueError(f"Unexpected file: {key}")
        if file.suffix == ".html":
            pages[key] = file.read_text(encoding="utf-8")
            continue
        mime = "text/plain" if key == "LICENSE" else TYPES[file.suffix]
        payload = (
            file.read_text(encoding="utf-8")
            if file.suffix == ".css"
            else base64.b64encode(file.read_bytes()).decode()
        )
        assets[key] = [mime, payload]
    if "index.html" not in pages:
        raise ValueError("No home page in input tree")
    # A partially rendered build can have a home page but lack numerous destinations.
    for name in pages:
        if name.endswith("/index.html") or name == "index.html":
            other = name[3:] if name.startswith("ne/") else "ne/" + name
            if other not in pages:
                raise ValueError(f"Missing language counterpart for {name}")
    record_ids = {Path(k).stem for k in assets if k.startswith("downloads/records/")}
    if not record_ids or any(
        f"{kind}/{pk}/index.html" not in pages
        for pk in record_ids
        for kind in ("entity", "graph")
    ):
        raise ValueError("Incomplete static build, check the exported records")
    for key, page in pages.items():
        pages[key] = prepare(key, page, RESOURCE, assets)
    for key, asset in assets.items():
        if asset[0] == "text/css":
            asset[1] = prepare(key, asset[1], CSS_RESOURCE, assets)
    content = json.dumps(
        [pages, assets], ensure_ascii=False, separators=(",", ":")
    ).encode()
    compressed = base64.b64encode(gzip.compress(content, mtime=0)).decode()
    return SHELL.replace("BUNDLE_DATA", compressed)


SHELL = r"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src 'self' about:; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline' blob:; font-src blob:; img-src blob: data:; media-src blob:; object-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>Nepal Cultural Commons</title>
<style>
  html,body,iframe{width:100%;height:100%;border:none;margin:0;display:block}
  body{background:#faf7f0;color:#222f42}
  main{max-width:34em;padding:12vh 7vw;margin:auto}
  h1{font:normal clamp(2.2rem,6vw,3.4rem)/1.08 Georgia,serif}
  p{font:1.05rem/1.5 system-ui,sans-serif}
  p[lang=ne]{color:#99213a}
</style>
</head>
<body>
<main><p lang="ne">नेपाल सांस्कृतिक ज्ञानकोश</p><h1>Nepal Cultural Commons</h1>
<p id="status" role="status">Opening the offline catalogue… Save this HTML file and open it in your browser if this message remains.</p>
<noscript>Open the downloaded HTML in a browser with JavaScript enabled.</noscript></main>
<script type="application/octet-stream" id="bundle">BUNDLE_DATA</script>
<script>
"use strict";
(async () => {
  function bytes(value) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(value);
    const binary = atob(value);
    const decoded = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) decoded[i] = binary.charCodeAt(i);
    return decoded;
  }
  const bundle = document.querySelector('#bundle');
  const raw = new Blob([bytes(bundle.textContent)]).stream().pipeThrough(new DecompressionStream('gzip'));
  const [pages, assets] = await new Response(raw).json();
  bundle.remove();
  const resources = new Map();
  function resource(key) {
    if (!resources.has(key)) {
      const [type, data] = assets[key];
      const content = type === 'text/css' ? resolve(data) : bytes(data);
      resources.set(key, URL.createObjectURL(new Blob([content], {type})));
    }
    return resources.get(key);
  }
  function resolve(text) {
    return text.replace(/@@NCC\[([A-Za-z0-9_./-]+)\]@@/g, (_, key) => resource(key));
  }
  if (assets['static/emblem.svg']) {
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.href = resource('static/emblem.svg');
    document.head.append(icon);
  }

  // A private URL namespace for resolving relative links. No requests to this host.
  const root = new URL('https://catalogue.invalid/');
  const filename = url => url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
  const current = () => {
    try {
      const url = new URL(location.hash.slice(1), root);
      if (url.origin === root.origin && Object.hasOwn(pages, filename(url))) return url;
    } catch {}
    return new URL('index.html', root);
  };

  function go(url) {
    if (url.origin !== root.origin || !Object.hasOwn(pages, filename(url))) return;
    const target = '#' + url.pathname + url.search + url.hash;
    if (location.hash === target) draw();
    else location.hash = target;
  }

  function jump(doc, hash) {
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    const anchor = doc.getElementById(id);
    if (anchor) {
      anchor.scrollIntoView();
      if (anchor.tabIndex === -1 && !anchor.hasAttribute('tabindex')) anchor.setAttribute('tabindex','-1');
      anchor.focus({preventScroll: true});
    }
  }

  // A fresh frame preserves script execution order and releases previous map state.
  // Keep the outer file's back/forward history in control of all internal routes.
  window.bindCatalogue = win => {
    const doc = win.document;
    const route = current();
    win.NCC_SEARCH = route.search;
    win.NCC_ROUTE = route.pathname + route.search + route.hash;
    doc.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || event.defaultPrevented) return;
      const raw = link.getAttribute('href');
      if (raw.startsWith('blob:')) return;
      if (raw.startsWith('#')) {
        event.preventDefault();
        if (raw.length > 1) jump(doc, raw);
        return;
      }
      const url = new URL(raw, route);
      if (url.origin !== root.origin) {
        if (!['http:', 'https:'].includes(url.protocol)) event.preventDefault();
        else {
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
        return;
      }
      event.preventDefault();
      const name = filename(url);
      if (Object.hasOwn(assets, name)) {
        const dl = doc.createElement('a');
        dl.href = resource(name);
        dl.download = link.getAttribute('download') || name.split('/').pop();
        doc.body.append(dl);
        dl.click();
        dl.remove();
      } else go(url);
    });
    win.addEventListener('submit', event => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      const form = event.target;
      if (form.method !== 'get') return;
      const url = new URL(form.getAttribute('action') || route.href, route);
      url.search = new URLSearchParams(new win.FormData(form)).toString();
      go(url);
    });
    win.addEventListener('DOMContentLoaded', () => {
      if (win !== document.querySelector('iframe')?.contentWindow) return;
      document.title = doc.title;
      document.documentElement.lang = doc.documentElement.lang;
      win.frameElement.title = doc.title;
      if (route.hash) jump(doc, route.hash);
    });
  };

  function draw() {
    const route = current();
    const frame = document.createElement('iframe');
    frame.title = 'Nepal Cultural Commons';
    frame.srcdoc = resolve(pages[filename(route)]).replace(/<head>/i,
      '<head><script>parent.bindCatalogue(window)<\/script>');
    document.body.replaceChildren(frame);
  }
  addEventListener('hashchange', draw);
  draw();
})().catch(() => {
  document.getElementById('status').textContent = 'Save this HTML file and open it in a current version of Chrome, Edge, Firefox or Safari with JavaScript enabled.';
});
</script></body></html>
"""


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    payload = package(args.site)
    args.output.write_text(payload, encoding="utf-8")
    print(f"{args.output.name} · {args.output.stat().st_size:,} bytes")
