// Offline release checks for the illustrated history and the searchable chronology.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { getArchive, searchRecords, chronology } from '../catalog.js?v=archive2'
import { chapters, historyDetail } from '../journey.js'
import { snippet } from '../discovery.js'
import { externalLink } from '../safety.js'

const data = name => JSON.parse(readFileSync(name, 'utf8'))
globalThis.fetch = async path => ({ ok:true, json:()=>data(path.split('?')[0]) })
const { records } = await getArchive()
const events = records.filter(r=>r.category==='history').sort(chronology)
const essays = events.filter(r=>!r.brief)
const extra = events.filter(r=>r.brief)
assert.ok(extra.length>=300 && extra.filter(r=>r.year===2026).length>=15)
for (const r of extra) {
  assert.match(r.id,/^chron-[a-z0-9-]+$/)
  assert.ok(Number.isInteger(r.year) && r.date && r.title && r.description && r.region && r.sources.length, r.id)
  for (const s of r.sources) {
    externalLink(s.url)
    assert.ok(s.label)
  }
}
assert.equal(searchRecords(events,'Balendra Shah').some(r=>r.year===2026),true)
assert.equal(new Set(events.map(r=>r.id)).size,events.length)
const notes = ['early','modern'].flatMap(name=>data('data/history-'+name+'.json'))
assert.deepEqual(notes.map(r=>r.id).sort(), essays.map(r=>r.id).sort())
let dates = 0
for (const {id,historyNote:note} of essays) {
  assert.ok(note.details.length >= 2 && note.text.length > 200, id)
  const cited = new Set()
  for (const text of [...note.text.split(/\n\n+/),...note.details.map(d=>d.text)]) {
    const refs = [...text.matchAll(/\[(\d+)\]/g)]
    assert.ok(refs.length, id+' missing citation in '+text)
    for (const [,n] of refs) {
      assert.ok(note.sources[n-1]?.label, id+' reference '+n)
      cited.add(n)
    }
  }
  assert.equal(cited.size,note.sources.length,id)
  note.sources.forEach(s=>externalLink(s.url))
  let year = -Infinity
  for (const d of note.details) {
    assert.ok(d.date && Number.isInteger(d.year) && d.year>=year, id)
    year = d.year
    dates++
  }
  const html = historyDetail({historyNote:note},{escape:s=>s,link:(label,url)=>label+url})
  assert.ok(!html.includes('undefined') && html.includes(note.sources[0].url),id)
}
const pos = id => events.findIndex(r=>r.id===id)
assert.equal(pos(chapters[0].start),0)
let count = 0
const charts = new Set()
for (const [i,ch] of chapters.entries()) {
  const boundary = id=>events.findIndex(r=>r.year>=events[pos(id)].year)
  const start = boundary(ch.start), end = chapters[i+1] ? boundary(chapters[i+1].start) : events.length
  let prior = start-1
  assert.ok(start>=0 && start<end && ch.scenes.length,ch.title)
  for (const [id,key,title,caption,context] of ch.scenes) {
    assert.ok(title && caption && pos(id)>prior && pos(id)<end,id)
    prior = pos(id)
    if(key) {
      assert.ok(['broadcast','september','election'].includes(key),key)
      charts.add(key)
    }
    const photo = records.find(r=>r.id===(context || id)).images[0]
    assert.ok(key || photo,id)
    if (photo) {
      assert.ok(photo.author && photo.description && photo.license && existsSync(photo.file), id)
      externalLink(photo.source)
    }
    count++
  }
}
for(const photo of data('data/history-images.json')){
  assert.equal(events[pos(photo.event)]?.images[0].file,photo.file)
  assert.ok(photo.changes && photo.license && photo.author && existsSync(photo.file))
  externalLink(photo.source)
  externalLink(photo.licenseUrl)
}
assert.ok(searchRecords(events,'Mukherji').some(r=>r.id==='history-tilaurakot'))
assert.ok(searchRecords(events,'mushroom farming').some(r=>r.id==='history-kamaiya'))
const early = events[0]
assert.match(snippet({r:early,text:early.description},'Mukherji'), /Mukherji/)
console.log(essays.length,'accounts,',extra.length,'additional events,', dates,'dated notes,',count,'scenes and',charts.size,'data panels checked.')
