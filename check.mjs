import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { getArchive } from './catalog.js'

globalThis.fetch = async (path) => ({
  ok: true,
  json: () => JSON.parse(readFileSync(path, 'utf8')),
})
const { records, images, clips } = await getArchive()
assert.equal(new Set(records.map((r) => r.id)).size, records.length)
for (const r of records) {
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
  assert.ok(
    m.source && m.author && m.license && m.licenseUrl && m.originalTitle,
    m.file,
  )
}
assert.ok(records.some((r) => r.search.includes('मादल')))
console.log(
  records.length,
  'unique records,',
  images.length,
  'images and',
  clips.length,
  'recordings checked.',
)
