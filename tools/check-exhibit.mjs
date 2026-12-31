// Coverage and markup checks for Gallery, including text-only collections.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { getArchive } from '../catalog.js?v=archive2'
import { discovery } from '../discovery.js?v=guide1'
import { exhibitTile, galleryOrder } from '../exhibit.js'

const root = new URL('../',import.meta.url)
globalThis.fetch = async path => {
  assert.match(path,/^data\/[\w-]+\.json(?:\?[\w=-]+)?$/)
  return {ok:true, json:() => JSON.parse(readFileSync(new URL(path.split('?')[0],root),'utf8'))}
}
const db = await discovery(await getArchive())
const hrefs = rows => rows.map(x => x.href)
const distinct = rows => [...new Set(hrefs(rows))]
const sourceOrder = hrefs(db.rows)
const illustrated = x => !!x.picture
const order = galleryOrder(db.rows)

function coverage(rows, input) {
  const expected = new Set(hrefs(input))
  assert.equal(rows.length,expected.size)
  for (const x of rows) assert.ok(expected.delete(x.href),x.href)
}
coverage(order,db.rows)
assert.deepEqual(hrefs(order),hrefs(galleryOrder(db.rows)))
assert.deepEqual(hrefs(galleryOrder(db.rows,{ranked:true})),distinct(db.rows))
assert.ok(order.slice(0,12).every(illustrated))
assert.equal(new Set(order.slice(0,12).map(x => x.picture)).size,12)
const leads = order.slice(0,10)
for (const test of [x=>x.r?.type==='Manuscript',x=>x.r?.category==='festival',
  x=>x.r?.cover && x.date<1951,x=>x.type==='places']) assert.ok(leads.some(test))
const types = new Set(db.rows.map(x=>x.type))
assert.deepEqual(new Set(order.slice(0,72).map(x=>x.type)),types)
for (const type of types) {
  const subset = db.rows.filter(x=>x.type===type)
  coverage(galleryOrder(subset),subset)
  coverage(galleryOrder(subset,{curated:false}),subset)
}
for (const subset of [[],db.rows.filter(illustrated),db.rows.filter(x=>!x.picture),
  db.rows.filter(x=>x.r?.category==='artifact'),db.rows.slice(5,44)]) {
  coverage(galleryOrder(subset),subset)
  coverage(galleryOrder(subset,{curated:false}),subset)
}
for (const clip of db.rows.filter(x=>x.audio!=null)) {
  const record = db.byHref.get(clip.href)
  assert.deepEqual(galleryOrder([clip,record]),[record])
  assert.deepEqual(galleryOrder([record,clip]),[record])
}
assert.deepEqual(hrefs(db.rows),sourceOrder)

const escape = v => String(v ?? '').replace(/[&<>"']/g,c=>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const ui = {escape,icon:()=>''}
const thumb = path=>path
for (const x of order) {
  const html = exhibitTile(x,ui,thumb)
  assert.equal(html.match(/<a\b/g)?.length,1,x.href)
  assert.ok(html.includes('href="'+escape(x.href)+'"'),x.href)
  assert.ok(html.includes(escape(x.title)),x.href)
  assert.ok(html.includes('class="exhibitLink'),x.href)
  assert.doesNotMatch(html,/<script|\son\w+=|\sstyle=|>undefined<|>NaN</i,x.href)
  if (x.ne) assert.ok(html.includes('lang="ne"'),x.href)
  if (x.picture) {
    assert.ok(statSync(new URL(x.picture,root)).size>0)
    assert.ok(html.includes('src="'+escape(x.picture)+'"'),x.href)
    if (x.g && x.context) {
      assert.ok(html.includes(escape(x.context)))
      assert.ok(!html.includes('revealLabel'))
    }
  } else {
    assert.doesNotMatch(html,/<img\b/,x.href)
    assert.ok(html.includes('exhibitSheet'))
  }
  if (x.area) {
    const population=x.area.counts[1].toLocaleString('en-US')
    assert.ok(html.includes(population),x.href)
    const values=x.area.wards || x.children.map(child=>child.area.counts)
    const heights=[...html.matchAll(/<rect\b[^>]*height="(\d+)"/g)].map(m=>Number(m[1]))
    assert.deepEqual(heights,values.map(([,n])=>n))
  }
}

const unsafe = '"<&>'
const issue = '1968 Volume 5, Number 2 ' + unsafe
const serial = {type:'archive',label:'Journal',href:'#record/serial',date:'1968',
  title:'Bulletin of Tibetology · ' + issue}
const volume = exhibitTile(serial,ui,thumb,'1968')
assert.ok(volume.includes('<strong>Bulletin of Tibetology</strong>'))
assert.ok(volume.includes('<small>'+escape(issue)+'</small>'))
for (const picture of [undefined,'art'+unsafe]) {
  const x = {href:'#entry/'+unsafe, title:'Title '+unsafe, ne:'नाम'+unsafe,
    label:'Kind '+unsafe, g:{}, context:'Context '+unsafe, picture, type:'heritage'}
  const date = 'when '+unsafe
  const html = exhibitTile(x,ui,thumb,date)
  assert.ok(!html.includes(unsafe))
  for (const v of [date,x.href,x.title,x.ne,x.context,picture || x.label])
    assert.ok(html.includes(escape(v)))
  assert.ok(!html.includes('revealLabel'))
}
console.log(`Gallery passed for ${order.length} destinations across ${types.size} collections, ${order.filter(illustrated).length} illustrated.`)
