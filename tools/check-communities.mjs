import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { directory, findGroups } from '../communities.js'
import { getArchive } from '../catalog.js'
import { externalLink } from '../safety.js'

globalThis.fetch = async (path) => ({
  ok: true,
  json: () => JSON.parse(readFileSync(path.split('?')[0], 'utf8')),
})
const archive = await getArchive()
const { groups, census, residence, byId, literacy } = await directory(archive)
assert.equal(census.groups.length, 142)
assert.equal(groups.filter((g) => g.c).length, 142)
assert.equal(groups.length, 153)
assert.equal(census.groups.reduce((n, c) => n + c.population, 0), 29016847)
assert.equal(residence.provinces.length, 7)
for (const s of [...census.sources, residence.source, literacy.source, literacy.check]) externalLink(s.url)
assert.deepEqual(Object.keys(literacy.counts).sort(), census.groups.map((g) => g.name).sort())
const topics = new Set(['Migration','Identity','Ritual','Language','Work','Rights','Education','Environment','Health'])
const publications = new Set()
let researchNotes = 0
const years = census.groups.flatMap((c) => c.history.map((row) => row.year))
assert.deepEqual([1991, 2001, 2011].map((y) => years.filter((x) => x === y).length), [10, 91, 125])
const collection = JSON.parse(readFileSync('data/community-photos.json', 'utf8'))
const photos = new Set()
const sourceImages = new Set()
for (const id of Object.keys(collection)) assert.ok(byId.has(id), id)
function checkImage(file) {
  const bytes = readFileSync(file)
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', file)
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', file)
}
let events = 0
for (const g of groups) {
  assert.match(g.id, /^[a-z0-9-]+$/)
  assert.notEqual(g.id, 'research')
  assert.ok(g.studies?.[0]?.year >= 2020, g.id)
  assert.ok(g.studies.some((s) => !s.regional), g.id)
  assert.equal(new Set(g.studies.map((s) => s.url)).size, g.studies.length, g.id)
  let lastYear = Infinity
  for (const s of g.studies) {
    assert.ok(s.title && s.text && s.label && topics.has(s.topic), g.id)
    assert.ok(s.regional === undefined || typeof s.regional === 'boolean', g.id)
    if (s.year === null) assert.match(s.label, /undated/i)
    else {
      assert.ok(Number.isInteger(s.year) && s.year >= 2000 && s.year <= new Date().getUTCFullYear(), s.label)
      assert.ok(s.label.includes(String(s.year)), s.label)
    }
    assert.ok((s.year ?? 0) <= lastYear, g.id)
    lastYear = s.year ?? 0
    publications.add(externalLink(s.url).href.split('#')[0])
    researchNotes++
  }
  assert.ok(g.title && g.ne && (g.note || g.record || g.context || g.origins), g.id)
  if (g.c) {
    const { name, history, population, ne } = g.c
    const row = literacy.counts[name]
    for (const key of ['total','readWrite','male','maleReadWrite','female','femaleReadWrite'])
      assert.ok(Number.isSafeInteger(row[key]) && row[key] >= 0, name)
    assert.equal(row.total, row.female + row.male, name)
    assert.equal(row.readWrite, row.femaleReadWrite + row.maleReadWrite, name)
    assert.ok(row.total > 0 && row.total <= population && row.maleReadWrite <= row.male && row.femaleReadWrite <= row.female, name)
    for (const q of [name, ne]) assert.ok(findGroups(groups, q).includes(g), q)
    const totals = residence.counts[name]
    assert.equal(totals.length, 7, name)
    const districts = Object.values(residence.districts[name])
    assert.ok(districts.length && districts.length <= 3 && districts.every((n) => n > 0))
    assert.ok(districts.reduce((sum,n) => sum + n, 0) <= population)
    assert.deepEqual(districts, [...districts].sort((a,b) => b-a))
    assert.ok(totals.every((n) => n === null || (Number.isSafeInteger(n) && n > 0)), name)
    const gap = population - totals.reduce((sum,n) => sum + (n ?? 0), 0)
    assert.ok(gap >= 0 && gap < 70, name)
    let previous = 0
    for (const h of history) {
      assert.ok(h.name && h.year > previous && h.year < 2021 && h.population > 0, name)
      previous = h.year
    }
  }
  assert.ok(g.images.length, g.id)
  for (const m of g.images) {
    assert.ok(['district', 'community', 'context'].includes(m.role), g.id)
    if (m.role === 'district')
      assert.ok(residence.districts[g.c.name][m.district] > 0, g.id)
    if (collection[g.id]?.includes(m)) {
      if(m.crossBorder) assert.equal(m.role,'context',m.file)
      assert.match(m.file, /^assets\/communities\/[0-9]+\.webp$/)
      assert.ok(m.title && m.description && m.originalTitle && m.changes, g.id)
      assert.ok(!sourceImages.has(m.source) && !photos.has(m.file), m.file)
      sourceImages.add(m.source)
      checkImage(m.file)
      checkImage(m.file.replace('communities/', 'communities/thumbs/'))
    }

    assert.ok(m && m.author && m.license && existsSync(m.file), g.id)
    externalLink(m.source)
    externalLink(m.licenseUrl)
    photos.add(m.file)
  }
  if (g.note) externalLink(g.note.url)
  assert.ok(g.timeline?.length >= 3, g.id)
  assert.ok(g.timeline.length && g.sources.length && g.origins, g.id)
  const check = (n) => assert.ok(Number.isInteger(n) && g.sources[n - 1], g.id)
  assert.match(g.origins, /\[\d+\]/)
  for (const m of g.origins.matchAll(/\[(\d+)\]/g)) check(+m[1])
  for (const item of g.timeline) {
    assert.ok(item.date && item.text && item.sources.length, g.id)
    item.sources.forEach(check)
    events++
  }
  for (const s of g.sources) {
    assert.ok(s.label, g.id)
    const scan = /^books\/([a-z0-9-]+)\/\?scan=([1-9]\d*)$/.exec(s.url)
    if (!scan) externalLink(s.url)
    else {
      const book = archive.records.find((r) => r.id === 'book-' + scan[1])
      assert.ok(+scan[2] <= book?.scan?.pages, s.url)
    }
  }
}
for (const record of archive.records.filter((r) => r.category === 'community'))
  assert.equal(byId.get(record.title.toLowerCase().replaceAll(' ', '-'))?.record, record)
for (const name of ['Khas Arya', 'खस आर्य']) assert.equal(findGroups(groups, name)[0].id, 'khas-arya')
assert.equal(byId.get('khas-arya').c, undefined)
assert.ok(byId.get('khas-arya').studies.some((s) => s.topic === 'Rights' && s.year >= 2024))
console.log(researchNotes, 'research notes,', publications.size, 'distinct source links and', Object.keys(literacy.counts).length, 'literacy tables checked.')
assert.ok(['chhetri','bahun','thakuri','sannyasi-dasnami'].every((k) => byId.get(k)?.c))
console.log(groups.length, 'community profiles,', events, 'historical entries,', photos.size, 'photographs and', years.length, 'earlier census counts checked.')
