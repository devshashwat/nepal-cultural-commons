// Run from the branch root with Node 22 or newer. No network access required.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { checkScan, checkBook, checkPlate, externalLink } from '../safety.js'

const read = (path) => readFileSync(path, 'utf8')
const suppliers = JSON.parse(read('tools/vendor-checks.json'))
const files = new Set()
for (const pkg of Object.values(suppliers)) {
  for (const [path, digest] of Object.entries(pkg.files)) {
    assert.ok(lstatSync(path).isFile(), path)
    assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), digest, path)
    files.add(path)
  }
}
for (const root of ['assets/map', 'assets/pdfjs']) {
  for (const item of readdirSync(root, { recursive: true })) {
    if (/\.(js|mjs|css|wasm|bcmap)$/.test(item)) assert.ok(files.has(root + '/' + item), item)
  }
}
const html = read('index.html')
const policy = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1]
assert.ok(policy && html.indexOf(policy) < html.indexOf('<script'))
const rules = Object.fromEntries(
  policy.split(';').map((d) => {
    const [name, ...sources] = d.trim().split(/\s+/)
    return [name, sources]
  }),
)
for (const key of ['object-src', 'default-src', 'form-action', 'script-src-attr'])
  assert.deepEqual(rules[key], ["'none'"], key)
for (const key of ['base-uri', 'script-src', 'style-src', 'worker-src', 'media-src'])
  assert.deepEqual(rules[key], ["'self'"], key)
assert.deepEqual(rules['connect-src'], [
  "'self'",
  'https://archivenepal.s3.amazonaws.com/digitalhimalaya/collections/',
  'https://zenodo.org/api/records/',
])
assert.deepEqual(rules['frame-src'], ['https://publishing.cdlib.org/ucpressebooks/public/book/'])
assert.match(html, /<meta name="referrer" content="no-referrer"/)
assert.doesNotMatch(html, /<script(?![^>]* src="(?:app|start)\.js)|\son\w+=/i)
assert.match(read('library.js'), /setAttribute\('sandbox', ''\)/)
for (const path of ['assets/mark.svg', 'assets/icons.svg']) {
  assert.doesNotMatch(read(path), /<(?:script|foreignObject)\b|\son\w+=|\bhref=["'](?!#)/i, path)
}
for (const file of ['index.html', ...readdirSync('.').filter((name) => name.endsWith('.js'))]) {
  for (const tag of read(file).matchAll(/<a\b[^>]*target="_blank"[^>]*>/g))
    assert.match(tag[0], /rel="noopener noreferrer"/)
}
for (const link of [
  'http://example.org/',
  '//example.org/',
  'https://reader@example.org/',
  'file:///book.pdf',
])
  assert.throws(() => externalLink(link))
assert.throws(() => checkPlate('../book.jpg'))
const books = JSON.parse(read('data/books.json'))
const sample = books.find((b) => b.frame)
assert.throws(() => checkBook({ ...sample, frame: 'https://example.org/' }))
const { scan } = books.find((b) => b.scan)
for (const change of [{ url: 'https://example.org/title.pdf' }, { size: -1 }, { pages: 0 }]) {
  assert.throws(() => checkScan({ ...scan, ...change }))
}
console.log(files.size, 'vendor files, document policy, links and reader boundaries checked.')
for (const step of [
  ['check.mjs'],
  ['tools/check-search.mjs'],
  ['tools/check-journey.mjs'],
  ['tools/check-communities.mjs'],
  ['tools/check-community-stories.mjs'],
  ['tools/check-collections.mjs'],
  ['tools/check-discovery.mjs'],
  ['tools/check-questions.mjs'],
  ['tools/check-recommendations.mjs'],
  ['tools/check-flow.mjs'],
  ['tools/check-exhibit.mjs'],
  ['tools/check-chronology.mjs'],
  ['tools/check-connections.mjs'],
  ['tools/check-guide.mjs'],
  ['tools/share-pages.mjs', '--check'],
  ['tools/pin-scans.mjs', '--check'],
]) {
  execFileSync(process.execPath, step, { stdio: 'inherit' })
}
