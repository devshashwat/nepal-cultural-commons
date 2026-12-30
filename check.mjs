import { citation, ris } from './citations.js'
import { checkPlate } from './safety.js'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { getArchive, indexReadings, normalize } from './catalog.js'

globalThis.fetch = async (path) => ({
  ok: true,
  json: () => JSON.parse(readFileSync(path.split('?')[0], 'utf8')),
})
const { records, images, clips, readings } = await getArchive()
assert.equal(new Set(records.map((r) => r.id)).size, records.length)
const profiles = records.filter((r) => r.category === 'community' && r.readings)
for (const name of ['Gurung', 'Limbu', 'Magar', 'Newar', 'Rai', 'Sherpa', 'Tamang', 'Tharu']) {
  const profile = profiles.find((r) => r.title === name)
  assert.ok(profile?.readings.length >= 2, name)
  for (const note of profile.readings) {
    assert.ok(profile.search.includes(normalize(note.title)), note.id)
    const sources = new Set()
    for (const c of note.citations) {
      const book = records.find((r) => r.id === 'book-' + c.book)
      assert.ok(book.readings.includes(note))
      sources.add(book.scan.url)
    }
    assert.ok(sources.size >= 2, note.id)
  }
}
const sample = readings[0]
const [first, second] = sample.citations
for (const invalid of [
  { communities: ['no-such-profile'] },
  { citations: [first] },
  { citations: [first, first] },
  { citations: [first, { ...second, scan: 999999 }] },
  { citations: [first, { ...second, page: 0 }] },
  { citations: [first, { ...second, book: '../unknown' }] },
])
  assert.throws(() => indexReadings(records, [{ ...sample, ...invalid }]))
console.log(profiles.length, 'profiles and', readings.length, 'cross-source readings checked.')
const plates = new Set()
const originals = new Set(images.map((m) => m.file))
const names = new Set()
for (const file of originals) {
  if (!file.endsWith('.webp')) continue
  const name = file.split('/').at(-1)
  assert.ok(!names.has(name), name)
  names.add(name)
  assert.ok(existsSync('assets/thumbs/' + name), file)
}
assert.equal(normalize('Narsĩngā १७७७'), 'narsinga 1777')
assert.notEqual(normalize('मादल'), normalize('मदल'))
for (const file of [
  'data/media/stupa.webp',
  'data/media/sarangi.webp',
  'assets/objects/cma-133068.webp',
  'assets/objects/met-78187.webp',
  'assets/photos/tharu.webp',
])
  assert.ok(originals.has(file), file)
const entryLink = (r) => 'https://example.org/#entry/' + r.id
for (const r of records) {
  const text = citation(r, entryLink)
  const exported = ris(r, entryLink)
  assert.ok(text.includes(r.title), r.id)
  assert.doesNotMatch(text + exported, /undefined|\[object Object\]/)
  assert.match(exported, /^TY  - (BOOK|JOUR|ART|ELEC)\r\nTI  - .+\r\n/)
  assert.match(exported, /\r\nUR  - https?:\/\/.+\r\nER  -\r\n$/)
  if (exported.startsWith('TY  - ELEC')) {
    assert.ok(text.includes('” The Nepal Archive. Accessed ') && text.endsWith(entryLink(r)), r.id)
    assert.ok(exported.includes('\r\nT2  - The Nepal Archive\r\n'), r.id)
    assert.ok(exported.includes('\r\nUR  - ' + entryLink(r) + '\r\n'), r.id)
  }
  if (r.doi) assert.ok(exported.includes('DO  - ' + r.doi + '\r\n'))
  if (r.category === 'book') {
    assert.match(r.readUrl, /^https?:\/\//)
    assert.ok(r.authors.length && r.publisher && r.language && r.access && r.genre, r.title)
    assert.ok(Number.isInteger(r.year))
    assert.ok(r.cover.type && existsSync(r.cover.file), r.id)
    assert.match(r.cover.source, /^https?:\/\//)
    assert.equal([r.text, r.scan, r.frame].filter(Boolean).length, r.reader ? 1 : 0)
    if (r.frame) assert.match(r.frame, /^https:\/\//)
    if (r.scan) {
      assert.ok(Number.isInteger(r.scan.pages) && r.scan.pages > 0, r.id)
      const start = r.scan.startPage || r.cover.page || 1
      assert.ok(Number.isInteger(start) && start > 0 && start <= r.scan.pages, r.id)
      assert.ok(Number.isInteger(r.scan.size) && r.scan.size > 0, r.id)
      if (r.scan.url.startsWith('library/')) {
        assert.equal(statSync(r.scan.url).size, r.scan.size, r.id)
        assert.ok(r.rights, r.id)
      } else assert.match(r.scan.url, /^https:\/\/(archivenepal\.s3\.amazonaws\.com|zenodo\.org)\//)
    }
    if (r.text) {
      const sections = JSON.parse(readFileSync('data/text/' + r.text + '.json', 'utf8'))
      assert.ok(sections.length > 0)
      for (const section of sections) {
        assert.ok(section.title && section.blocks.length, r.title)
        for (const block of section.blocks) {
          assert.ok(
            typeof block === 'string' || block.heading || block.table || block.plate,
            r.title,
          )
          if (block.plate) {
            checkPlate(block.plate)
            assert.ok(block.alt && existsSync('assets/plates/' + block.plate), block.plate)
            plates.add(block.plate)
          }
        }
      }
    }
  }
  if (r.category === 'artifact') {
    assert.ok(r.date && r.medium && r.museum && r.accession && r.images.length, r.title)
    assert.ok(Number.isInteger(r.year), r.title)
  }
  if (r.category === 'history') assert.ok(r.date && Number.isInteger(r.year), r.title)

  assert.match(r.id, /^[a-zA-Z0-9-]+$/)
  assert.ok(r.title && r.description && r.sources.length, r.title)
  for (const { url } of r.sources) assert.match(url, /^https?:\/\//)
  for (const image of r.images) assert.ok(images.includes(image), r.title)
}
for (const image of images)
  assert.ok(
    records.some((r) => r.images.includes(image)),
    image.title,
  )
for (const c of clips)
  assert.ok(
    records.some((r) => r.audio === c),
    c.title,
  )
for (const m of [...images, ...clips]) {
  assert.ok(existsSync(m.file), m.file)
  assert.ok(m.source && m.author && m.license && m.licenseUrl && m.originalTitle, m.file)
}
assert.ok(records.some((r) => r.search.includes('मादल')))
console.log(
  records.length,
  'unique records,',
  images.length,
  'images,',
  names.size,
  'thumbnails,',
  plates.size,
  'book illustrations and',
  clips.length,
  'recordings checked.',
)

const books = records.filter((r) => r.category === 'book')
console.log(
  books.length,
  'titles,',
  books.filter((b) => b.reader).length,
  'onsite,',
  books.reduce((pages, b) => pages + (b.scan?.pages || 0), 0),
  'PDF pages.',
)
