import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { getArchive, normalize } from './catalog.js'

globalThis.fetch = async (path) => ({
  ok: true,
  json: () => JSON.parse(readFileSync(path, 'utf8')),
})
const { records, images, clips } = await getArchive()
assert.equal(new Set(records.map((r) => r.id)).size, records.length)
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
for (const r of records) {
  if (r.category === 'book') {
    assert.match(r.readUrl, /^https?:\/\//)
    assert.ok(r.authors.length && r.publisher && r.language && r.access && r.genre, r.title)
    assert.ok(Number.isInteger(r.year))
    if (r.reader) {
      const sections = JSON.parse(readFileSync('data/text/' + r.reader + '.json', 'utf8'))
      assert.ok(sections.length > 0)
      for (const section of sections) {
        assert.ok(section.title && section.blocks.length, r.title)
        for (const block of section.blocks) {
          assert.ok(
            typeof block === 'string' || block.heading || block.table || block.plate,
            r.title,
          )
          if (block.plate) {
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
