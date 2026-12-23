// Exercise the same index used by the collection pages, with local JSON only.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getArchive, searchRecords } from '../catalog.js'

globalThis.fetch = async (path) => ({
  ok: true,
  json: () => JSON.parse(readFileSync(path.split('?')[0], 'utf8')),
})
const { records } = await getArchive()
const find = (query) => searchRecords(records, query)
const before = records.slice()
for (const r of records) {
  assert.equal(find(r.id)[0]?.id, r.id, r.id)
  if (r.accession) assert.equal(find(r.accession)[0]?.id, r.id, r.accession)
  if (r.doi) assert.equal(find('https://doi.org/' + r.doi)[0]?.id, r.id, r.doi)
}
for (const [query, title] of [
  ['māḍal', 'Madal'],
  ['मा\u200dदल', 'Madal'],
  ['सारंगी', 'Nepalese sarangi'],
  ['दशैं', 'Dashain'],
  ['२०१२.४४४.२', 'Bhairava'],
  ['Indra–Jatra', 'Indra Jatra'],
  ['Rai', 'Rai'],
])
  assert.equal(find(query)[0]?.title, title, query)
assert.ok(find('थारू पुस्तक').some((r) => r.id === 'book-tharu'))
assert.ok(!find('मदल').some((r) => r.title === 'Madal'))
const phrase = find('“Bear Encounter”')
assert.ok(phrase.some((r) => r.id === 'book-pipal-bear-encounter-khaling'))
assert.ok(phrase.every((r) => r.search.includes('bear encounter')))
assert.ok(find('bear encounter').length > phrase.length)
const reverse = [...records].reverse()
const matches = find('Nepal')
assert.equal(matches[0]?.title, 'Nepal')
assert.deepEqual(searchRecords(reverse, 'Nepal', false), reverse.filter((r) => matches.includes(r)))
assert.deepEqual(records, before)
console.log('Verified ranked bilingual search, phrase queries and all catalogue identifiers.')
