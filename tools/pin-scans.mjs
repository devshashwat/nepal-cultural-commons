// Usage from site root: node tools/pin-scans.mjs slug reviewed.pdf [slug reviewed.pdf ...]
// Input must come from independently checked source copies, never from a live reader.
import {
  readFileSync,
  statSync,
  writeFileSync,
  existsSync,
  openSync,
  readSync,
  closeSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { checkBook, chunkSize } from '../safety.js'

// Reject incomplete sparse download files before recording any fingerprints.
const emptyBlock = createHash('sha256').update(Buffer.alloc(chunkSize)).digest('base64')
const catalogue = JSON.parse(readFileSync('data/books.json', 'utf8')).filter((b) => b.scan)
const manifest = 'data/scan-checks.json'
const updates = process.argv.slice(2)
const check = updates.length === 1 && updates[0] === '--check'
const pins = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {}
function checksums(path, expectedSize) {
  assert.equal(statSync(path).size, expectedSize)
  const fd = openSync(path, 'r')
  try {
    const buffer = Buffer.alloc(chunkSize)
    const hashes = []
    for (let start = 0; start < expectedSize; start += chunkSize) {
      const len = Math.min(expectedSize - start, chunkSize)
      assert.equal(readSync(fd, buffer, 0, len, start), len)
      if (!start) assert.equal(buffer.toString('ascii', 0, 5), '%PDF-')
      hashes.push(createHash('sha256').update(buffer.subarray(0, len)).digest('base64'))
    }
    return hashes
  } finally {
    closeSync(fd)
  }
}
if (!check) {
  assert.ok(
    updates.length && updates.length % 2 === 0,
    'Provide a slug and a reviewed PDF for each update',
  )
  for (let i = 0; i < updates.length; i += 2) {
    const book = catalogue.find((b) => b.id === 'book-' + updates[i])
    assert.ok(book, 'Unknown edition')
    checkBook(book)
    pins[book.scan.url] = checksums(updates[i + 1], book.scan.size)
  }
}
const sorted = {}
for (const book of catalogue) {
  checkBook(book)
  const { url, size } = book.scan
  assert.ok(!pins[url]?.includes(emptyBlock), 'Empty scan block in ' + book.id)
  assert.equal(pins[url]?.length, Math.ceil(size / chunkSize), book.id)
  for (const digest of pins[url]) assert.match(digest, /^[0-9a-zA-Z+/]{43}=$/)
  if (url.startsWith('library/')) assert.deepEqual(checksums(url, size), pins[url], book.id)
  sorted[url] = pins[url]
}
const citations = JSON.parse(readFileSync('data/readings.json', 'utf8')).flatMap((n) => n.citations)
for (const c of citations.filter((ref) => ref.copyBytes)) {
  assert.match(c.book, /^[a-z0-9-]+$/)
  assert.ok(Number.isSafeInteger(c.scan) && c.scan > 0)
  const url = 'library/excerpt-' + c.book + '-' + c.scan + '.pdf'
  assert.deepEqual(checksums(url, c.copyBytes), pins[url], url)
  sorted[url] = pins[url]
}
const output = JSON.stringify(sorted, null, 2) + '\n'
if (check) assert.ok(readFileSync(manifest, 'utf8') === output, 'Review the PDF manifest')
else writeFileSync(manifest, output)
console.log('Checked', catalogue.length, 'PDF manifests and every locally hosted PDF block.')
