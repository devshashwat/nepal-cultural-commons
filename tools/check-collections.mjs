import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { getCollections, combine, searchIndex, collections } from '../collections.js'
import { getArchive } from '../catalog.js'
import { directory } from '../communities.js'
import { externalLink } from '../safety.js'

globalThis.fetch = async (path) => ({
  ok: true,
  json: () => JSON.parse(readFileSync(path.split('?')[0], 'utf8')),
})
const volumes = await getCollections()
const related = {}
for (const [i,volume] of volumes.entries()) {
  const key = Object.keys(collections)[i]
  if (key === 'heritage') continue // The historical photographs have a dedicated gallery.
  for (const x of volume) for (const id of x.groups || []) {
    const list = related[id] ||= []
    if (!list.some((s) => s.url === x.url))
      list.push({ publisher:collections[key].name, kind:x.lookup ? x.kind + ' · Catalogue search' : x.kind, label:x.title,
        description:x.description, url:x.url, date:x.date || '' })
  }
}
const output = JSON.stringify(related, null, 2) + '\n'
if (process.argv.includes('--write')) writeFileSync('data/community-links.json',output)
assert.equal(readFileSync('data/community-links.json','utf8'),output,'Rebuild with node tools/check-collections.mjs --write')
const { byId, portraits } = await directory(await getArchive())
const seen = new Set()
const photos = new Map()
for (const [i,volume] of volumes.entries()) {
  const key = Object.keys(collections)[i]
  externalLink(collections[key].url)
  for (const r of volume) {
    assert.ok(r.title && r.kind && r.description && r.key === key, r.url)
    assert.ok(r.tags?.every((s) => typeof s === 'string') ?? true, r.title)
    for (const id of r.groups || []) assert.ok(byId.has(id), id)
    if (key === 'lineages' && r.kind === 'Name') assert.ok(!r.groups?.length, r.title)
    const identity = [key,r.title,r.url].join('|')
    assert.ok(!seen.has(identity), identity)
    seen.add(identity)
    if (!r.image) continue
    assert.ok(['CC0','Public domain'].includes(r.rights) && key === 'heritage')
    assert.equal(readFileSync(r.image).readUInt16BE(0), 0xffd8)
    photos.set(r.image,r)
  }
}
assert.equal(photos.size, readdirSync('assets/heritage').length)
let pages = 0
for (const [id,album] of Object.entries(portraits)) {
  assert.ok(byId.has(id))
  for (const m of album) {
    const photo = photos.get(m.file)
    assert.ok(photo?.album && photo.groups.includes(id) && photo.rights === 'Public domain')
    assert.equal(m.url,photo.original)
    assert.equal(m.title,photo.title)
    pages++
  }
}
const rows = combine(volumes)
assert.equal(rows.length,seen.size-5)
assert.equal(combine(volumes).length,rows.length)
for (const [i,source] of Object.keys(collections).entries())
  assert.equal(searchIndex(rows,{source,q:''}).length,volumes[i].length)
assert.equal(searchIndex(rows,{q:'आचार्य',source:'lineages'})[0].title,'Acharya')
assert.equal(searchIndex(rows,{q:'Gurung',kind:'Fieldwork'})[0].title,'The Thak Archive')
assert.equal(searchIndex(rows,{q:'RP-F-2001-7-1122B-6',pictures:true})[0].image,'assets/heritage/rijks-200630611.jpg')
assert.equal(searchIndex(rows,{q:'',pictures:true}).length,photos.size)
assert.equal(searchIndex(rows,{q:'Nepali Times',source:'archive'}).length >= 1100,true)
console.log(rows.length,'linked entries,',photos.size,'open images and',pages,'album pages checked.')
