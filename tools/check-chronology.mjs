// Full, offline coverage of the Timeline view and the date fields it relies on.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getArchive } from '../catalog.js?v=archive2'
import { discovery } from '../discovery.js?v=guide1'
import { chronology, dateLabel } from '../chronology.js'

const root = new URL('../', import.meta.url)
globalThis.fetch = async path => {
  assert.match(path, /^data\/(?:text\/)?[\w-]+\.json(?:\?[\w=-]+)?$/)
  const url = new URL(path.split('?')[0],root)
  return {ok:true, json:() => JSON.parse(readFileSync(url,'utf8'))}
}
const db = await discovery(await getArchive())
const hrefs = rows => rows.map(x => x.href)
const sourceOrder = hrefs(db.rows)
const groups = chronology(db.rows)
const all = groups.flatMap(g => g.rows)
assert.deepEqual(hrefs(db.rows),sourceOrder,'Timeline reordered search results')
assert.equal(all.length,db.byHref.size)
assert.deepEqual(new Set(hrefs(all)),new Set(db.byHref.keys()))
assert.equal(new Set(groups.map(g => g.id)).size,groups.length)
assert.equal(groups[0].id,'bce')
assert.equal(groups.at(-1).id,'undated')
assert.deepEqual(chronology([]),[])

const period = new Map()
for (const group of groups) {
  assert.match(group.id,/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  assert.ok(group.label && group.rows.length)
  for (const row of group.rows) {
    period.set(row.href,group.id)
    const label = dateLabel(row)
    assert.equal(!!label,group.id !== 'undated',row.href+' '+row.date)
    if (row.area) assert.equal(label,'2021 census')
    else if (label) assert.equal(label,String(row.date).trim(),row.href)
    if (row.dataset || row.guide || row.g || row.story || row.source)
      assert.equal(label,'','An administrative or incidental date entered the timeline')
    if (row.r?.category === 'history' || row.r?.category === 'artifact' || row.type === 'books')
      assert.ok(label,row.href)
  }
}
// Do not bury history or the other collections under 837 census entries.
const census = groups.find(g => g.id === '2021').rows
const types = rows => new Set(rows.map(x => x.type))
assert.deepEqual(types(census.slice(0,types(census).size)),types(census))
assert.equal(census.filter(x => x.area).length,db.rows.filter(x => x.area).length)
const undated = groups.at(-1).rows
assert.deepEqual(types(undated.slice(0,types(undated).size)),types(undated))
assert.equal(period.get('#entry/object-met-78187'),'1482-1767')
assert.equal(period.get('#entry/history-tilaurakot'),'bce')
assert.ok(groups.find(g => g.id === '1119').rows.some(x => x.date.includes('Newar Samvat')))

// The publisher confirms these years. Prevent a future Crossref refresh
// from replacing the twelve citation dates with the 1970 placeholder.
const papers = new Map(all.filter(x => x.r?.doi).map(x => [x.r.doi,x]))
for (const [volume,year,numbers] of [
  [1,2005,[273,277,283,284,285,290]],
  [2,2008,[1356,1357,1361,1366]],
  [4,2010,[4511,4512]],
]) {
  for (const number of numbers) {
    const doi = `10.3126/dsaj.v${volume}i0.${number}`
    const paper = papers.get(doi)
    assert.equal(paper?.date,year,doi)
    assert.equal(period.get(paper.href),year < 2010 ? '2000s' : '2010s',doi)
  }
}

// Test input in the wrong order to exercise chronological sorting without
// depending on any editorial order in the actual catalogue.
const cases = [
  ['1500–1000 BCE','bce'], ['6th century BCE','bce'], ['249 BCE','bce'],
  ['464 CE','1-878'], ['8th–9th century','1-878'],
  ['c. 1000s','879-1118'], ['14th–15th century','1120-1481'],
  ['Dated to 1777 (Samvat 897)','1768-1899'], ['Around 1910','1900-1949'],
  ['Early 20th century','1900-1949'], ['09 JAN 1949','1900-1949'],
  ['pre-1970s','1960s'], [1970,'1970s'],
  ['1975 March 22','1970s'], ['3 April 1975','1970s'], ['April 12, 1975','1970s'],
  ['BS 2041','1980s'], ['2056–2077 BS','1990s'], ['BS 2057','2000s'],
  ['2001–2015','2000s'], ['December 2020','2020'], ['2021','2021'],
  ['2022','2022-on'], ['Undated (copies made c. 1981–82)','undated'],
]
const sample = cases.map(([date],i) => Object.freeze({href:'#'+i,date,type:'heritage'}))
const shuffled = Object.freeze([...sample].reverse())
const result = chronology(shuffled)
assert.deepEqual(result.flatMap(g => g.rows),sample)
assert.deepEqual(result.flatMap(g => g.rows.map(() => g.id)),cases.map(([,id]) => id))
console.log(`Timeline checked ${all.length} destinations in ${types(all).size} collections and ${groups.length} periods, including ${undated.length} undated records.`)
