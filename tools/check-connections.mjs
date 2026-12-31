// Offline checks for the Gallery and Timeline connection rail.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getArchive } from '../catalog.js?v=archive2'
import { discovery, fold } from '../discovery.js?v=guide1'
import { connectionGroups, mountConnections, prepareConnections } from '../connections.js'
import { chronology, dateLabel } from '../chronology.js?v=1'
import { recommend, prepareRecommendations } from '../recommendations.js?v=glide1'

const root = new URL('../', import.meta.url)
globalThis.fetch = async path => {
  assert.match(path, /^data\/(?:text\/)?[\w-]+\.json(?:\?[\w=-]+)?$/)
  return {ok:true,json:() => JSON.parse(readFileSync(new URL(path.split('?')[0],root),'utf8'))}
}
const db = await discovery(await getArchive())
globalThis.fetch = () => assert.fail('Connections must work offline')
const get = href => {
  const row = db.byHref.get(href)
  assert.ok(row,href)
  return row
}
const related = x => recommend(db,{anchors:[x]})
const groups = x => connectionGroups(x,db,related(x))
const items = (x,key) => {
  const g = groups(x).find(group => group.key === key)
  assert.ok(g,x.href + ' should offer ' + key)
  return g.items
}

const types = new Set(db.rows.map(x => x.type))
// Even when a reader has already visited every recommendation, each
// non-guide record should still offer a catalogue path to keep browsing.
for (const x of db.byHref.values()) {
  if (x.guide) continue
  const choices = connectionGroups(x,db,[])
  assert.ok(choices.length,x.href)
  for (const group of choices) {
    for (const {row,note} of group.items) {
      assert.ok(note && row !== x && row === get(row.href),x.href)
    }
  }
}
for (const type of types) {
  const x = db.rows.find(row => row.type === type)
  const outcomes = groups(x)
  assert.ok(outcomes.length || x.guide,type)
  for (const group of outcomes) {
    assert.ok(group.items.length && group.items.length <= 4)
    const used = new Set([x.href])
    for (const {row,note} of group.items) {
      assert.equal(get(row.href),row)
      assert.ok(!used.has(row.href) && !row.original && note)
      used.add(row.href)
      if (group.key === 'collection') assert.equal(row.type,x.type)
    }
  }
}

const art = get('#entry/object-met-78187')
const tags = x => (x.r?.tags || x.story?.tags || x.dataset?.tags || []).map(fold)
for (const {row,note} of items(art,'subjects')) {
  for (const term of note.split(' · ')) assert.ok(tags(art).includes(fold(term)) && tags(row).includes(fold(term)))
}
for (const {row} of items(art,'region')) assert.equal(row.r.region,art.r.region)
for (const {row} of items(art,'type')) assert.equal(row.r.type,art.r.type)
assert.ok(items(art,'suggested').some(({row}) => row.href === '#entry/Q301339'))
const book = get('#entry/book-brown')
for (const {row} of items(book,'genre')) assert.equal(row.r.genre,book.r.genre)
for (const {row,note} of items(book,'period')) {
  const [group,other] = chronology([book,row])
  assert.equal(other,undefined)
  assert.notEqual(group.id,'undated')
  assert.equal(note,dateLabel(row))
}
const kathmandu = get('#record/area-kathmandu-8')
for (const {row} of items(kathmandu,'place')) assert.equal(row.parent,kathmandu.parent)

const mentalHealth = get('#record/guide-suicide-prevention-helpline')
const blocked = [art,get('#record/guide-ambulance-nepal'),get('#record/guide-passport-steps')]
assert.deepEqual(connectionGroups(mentalHealth,db,blocked),[])
const policy = get('#record/guide-mental-health-policy')
const allowed = connectionGroups(mentalHealth,db,[...blocked,policy,policy])
assert.deepEqual(allowed.map(g => g.items.map(item => item.row.href)),[[policy.href]])

// Exercise filter changes and Back restoration without requiring a browser.
const escape = v => String(v ?? '').replace(/[&<>"']/g,c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const ui = {escape,icon:() => ''}
const select = {}, rail = {}
const host = {dataset:{},querySelector:selector => selector === 'select' ? select : rail}
const render = key => mountConnections(host,art,db,related(art),ui,s => s,key)
render()
select.value = 'region'
select.onchange()
assert.equal(host.dataset.connection,'region')
render(host.dataset.connection)
assert.ok(host.innerHTML.includes(rail.innerHTML))
assert.match(host.innerHTML,/value="region" selected/)
render('stale')
assert.notEqual(host.dataset.connection,'stale')

const unsafe = '"><script>alert(1)</script>'
const fake = {href:'#entry/test',type:'history',title:unsafe,label:unsafe,picture:'https://untrusted.example/pixel'}
const invalid = {...fake,href:'javascript:alert(1)',title:'External link'}
const small = {byHref:new Map([art,invalid,fake].map(row => [row.href,row]))}
mountConnections(host,art,small,[invalid,fake],ui,s => s)
assert.ok(host.innerHTML.includes(escape(unsafe)))
assert.doesNotMatch(host.innerHTML,/<script>|javascript:|untrusted\.example/)
assert.match(host.innerHTML,/href="#entry\/test"/)
console.log('Verified connection groups for',types.size,'collections, source labels, guide boundaries and Back restoration.')

// A click must return the same recommendations whether the browser has
// completed the background work, paused partway through, or never started it.
function snapshot(catalogue) {
  return ['#stories/everest', '#entry/object-met-78187', '#record/area-kathmandu-8'].map(href => {
    const anchor = get(href)
    const related = recommend(catalogue, {anchors:[anchor]})
    return [
      related.map(row => row.href),
      connectionGroups(anchor, catalogue, related).map(group =>
        [group.key, group.items.map(item => item.row.href)]),
    ]
  })
}
const expected = snapshot(db)
const pending = []
const clock = globalThis.performance
let tick = 0
try {
  globalThis.requestIdleCallback = fn => pending.push(fn)
  globalThis.performance = {now:() => ++tick}
  const step = () => pending.shift()({timeRemaining:() => 3})
  for (const before of [0, 2, 36, 500]) {
    const catalogue = {...db}
    for (const prepare of [prepareRecommendations,prepareConnections]) {
      prepare(catalogue)
      prepare(catalogue)
    }
    assert.equal(pending.length,2)
    for (let i = 0; i < before && pending.length; i++) step()
    assert.deepEqual(snapshot(catalogue),expected)
    for (let i = 0; i < 500 && pending.length; i++) step()
    assert.equal(pending.length,0)
    assert.deepEqual(snapshot(catalogue),expected)
  }
} finally {
  globalThis.performance = clock
  delete globalThis.requestIdleCallback
}
console.log('Interrupted background indexing preserved recommendation and connection order.')
