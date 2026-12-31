// Offline checks for the catalogue feed, reading trails and supporting search routes.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { getArchive } from '../catalog.js?v=archive2'
import { discovery } from '../discovery.js?v=guide1'
import { archiveOrder, firstLook, answerContext, trailSearch, nextTiles, recordFigure, trailCard, trailProgress } from '../flow.js'
import { ask, textIndex } from '../questions.js?v=guide1'
import { externalLink } from '../safety.js'

const root = new URL('../', import.meta.url)
const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'))
globalThis.fetch = async path => {
  assert.match(path, /^data\/(?:text\/)?[\w-]+\.json(?:\?[\w=-]+)?$/)
  return {ok:true, json:() => read(path.split('?')[0])}
}
const db = await discovery(await getArchive())
const trails = read('data/trails.json')
const hrefs = rows => rows.map(x => x.href)
const types = rows => new Set(rows.map(x => x.type))
const collections = types(db.rows)
assert.ok(collections.size >= 17)
const sourceOrder = hrefs(db.rows)
const all = new Set(db.byHref.keys())
function coverage(rows, expected, context='feed') {
  assert.equal(rows.length,expected.size,'Unexpected result count in '+context)
  const remaining = new Set(expected)
  for (const row of rows) assert.ok(remaining.delete(row.href),context+' has duplicate or unexpected destination '+row.href)
}
const order = archiveOrder(db,73)
coverage(order,all)
assert.deepEqual(types(order.slice(0, collections.size)),collections,'Opening rotation skips collections')
assert.deepEqual(hrefs(archiveOrder(db,73)),hrefs(order))
assert.notDeepEqual(hrefs(archiveOrder(db,74)),hrefs(order))
const clips = db.rows.filter(x => x.audio != null)
assert.ok(clips.length)
assert.deepEqual(new Set(order.filter(x => x.audio != null)),new Set(clips),'Use the playable variant once per address')

// Promotion must respect exclusions, even for a duplicate priority or an audio alias.
const [a,b,c] = order.filter(x => x.audio == null)
const skip = new Set([a.href,clips[0].href])
const priority = [a,c,c,db.byHref.get(clips[0].href),b]
const mixed = archiveOrder(db,73,skip,priority)
assert.deepEqual(hrefs(mixed.slice(0,2)),[c.href,b.href])
assert.deepEqual([...skip],[a.href,clips[0].href])
coverage(mixed,new Set([...all].filter(href => !skip.has(href))))
assert.deepEqual(archiveOrder(db,73,all,priority),[])
assert.deepEqual(hrefs(db.rows),sourceOrder,'Feed construction reordered discovery results')

const opening = firstLook(order)
coverage(opening,all)
const [area,guide,photo,story,book,dataset] = opening
assert.ok(area.area && guide.guide && photo.picture && !photo.r?.cover)
assert.ok(story.story && book.r?.cover && dataset.dataset)
const promoted = new Set(opening.slice(0,6))
assert.deepEqual(hrefs(opening.slice(6)),hrefs(order.filter(x => !promoted.has(x))))
assert.deepEqual(firstLook([]),[])
assert.deepEqual(hrefs(firstLook([book,area])),[area.href,book.href])

const escape = v => String(v ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const ui = {escape,icon:() => ''}
const thumb = file => file
const ids = new Set(), stops = new Set(), covered = new Set()
assert.ok(trails.length >= 30,'Expected at least 30 curated trails')
for (const trail of trails) {
  const {id,title,ne,intro,hrefs:links} = trail
  assert.match(id,/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  assert.ok(!ids.has(id),'Duplicate trail '+id)
  ids.add(id)
  assert.match(title,/\p{Script=Latin}/u,id)
  assert.match(ne,/\p{Script=Devanagari}/u,id)
  assert.match(intro,/\S/,id)
  assert.ok(links.length >= 4 && links.length <= 6,id+' should have 4–6 stops')
  const rows = links.map(href => {
    assert.match(href,/^#(?:(?:entry|stories|record|communities)\/[\w-]+|study\/[\w-]+\/\d+)$/,id)
    const x = db.byHref.get(href)
    assert.ok(x,id+' has a broken stop '+href)
    assert.ok(!stops.has(href),id+' repeats stop '+href)
    stops.add(href)
    covered.add(x.type)
    if (x.picture) {
      assert.match(x.picture,/^(?:assets|data)\/[\w-]+\/[\w.-]+\.(?:webp|jpg)$/,id)
      const file = statSync(new URL(x.picture,root))
      assert.ok(file.isFile() && file.size > 0,x.picture)
    }
    return x
  })
  assert.ok(types(rows).size > 1,id+' should connect different collections')
  const lead = rows.find(x => x.picture)
  assert.ok(lead,id+' needs an illustration')
  const html = trailCard(trail,db,ui,thumb)
  assert.ok(html.includes('src="'+lead.picture+'"'),id)
  assert.ok(html.includes('lang="ne"'),id)
  for (const text of [title,ne,intro,...rows.map(x => x.title)]) assert.ok(html.includes(escape(text)),id)
  assert.deepEqual([...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(m => m[1]),links,id)
  assert.equal(trailProgress(trail,'#unrelated',db,ui),'')
  for (const [index, href] of links.entries()) {
    const nav = trailProgress(trail,href,db,ui)
    assert.ok(nav.includes(`Stop ${index+1} of ${links.length}`),id)
    assert.equal(nav.match(/aria-current="step"/g)?.length,1,id)
    assert.ok(nav.includes(`href="${href}" aria-current="step"`),id)
    assert.deepEqual([...nav.matchAll(/href="([^"]+)" class="trailStep/g)].map(m => m[1]),
      [links[index-1],links[index+1]].filter(Boolean),id)
    assert.equal(nav.includes('data-all-trails'),index === links.length - 1,id)
  }
}
assert.deepEqual(covered,collections,'Trails should reach every collection')

// Check escaping of text and attributes independently from validation of the real data.
const unsafe = '"<&>'
const fake = {href:'#entry/'+unsafe,title:'Stop '+unsafe,type:'other',label:'Kind '+unsafe,picture:'photo'+unsafe}
const sample = {title:'Title '+unsafe,ne:'शीर्षक '+unsafe,intro:'Intro '+unsafe,hrefs:[fake.href]}
const card = trailCard(sample,{byHref:new Map([[fake.href,fake]])},ui,thumb)
const grid = nextTiles([fake],ui,thumb,sample.title,true)
const progress = trailProgress({...sample, id:unsafe},fake.href,{byHref:new Map([[fake.href,fake]])},ui)
assert.ok(!progress.includes(unsafe))
for (const value of [sample.title,fake.title,fake.href]) assert.ok(progress.includes(escape(value)))
for (const html of [card,grid]) {
  assert.ok(!html.includes(unsafe))
  for (const value of [sample.title,fake.title,fake.href,fake.picture]) assert.ok(html.includes(escape(value)))
}
for (const value of [sample.ne,sample.intro]) assert.ok(card.includes(escape(value)))
assert.ok(grid.includes(escape(fake.label)))
assert.match(grid,/data-draw-next/)
assert.doesNotMatch(nextTiles([book],ui,thumb,'Related',false),/data-draw-next/)

for (const x of db.rows.filter(x => x.area)) {
  const figure = recordFigure(x,escape)
  const units = {province:'districts',district:'local levels',local:'wards'}[x.level]
  const populations = (x.area.wards || x.children.map(child => child.area.counts)).map(counts => counts[1])
  assert.ok(figure.includes(populations.length+' '+units),x.href)
  const heights = [...figure.matchAll(/<rect\b[^>]*\bheight="([^"]+)"/g)].map(m => Number(m[1]))
  assert.equal(heights.length,populations.length,x.href)
  assert.ok(heights.every(n => Number.isFinite(n) && n >= 0),x.href)
  const largest = populations.indexOf(Math.max(...populations))
  assert.equal(heights[largest],Math.max(...heights),x.href+' largest population bar')
  assert.doesNotMatch(figure,/NaN|Infinity|undefined/)
  for (const n of x.area.counts.slice(0,2)) assert.ok(figure.includes(n.toLocaleString('en-US')),x.href)
}
// Approximate sorting years are not display dates for centuries or periods.
const history = db.rows.filter(x => x.type === 'history')
let dated = 0, approximate = 0
for (const x of history) {
  const figure = recordFigure(x,escape)
  if (!x.picture && x.r.year > 0 && String(x.date).includes(String(x.r.year))) {
    assert.ok(figure.includes(String(x.r.year)),x.href)
    dated++
  } else {
    assert.equal(figure,'',x.href)
    if (!x.picture && x.r.year > 0) approximate++
  }
}
assert.ok(dated && approximate,'Need examples of explicit years and approximate dates')
assert.equal(recordFigure(book,escape),'')

// Once the reader and OCR indexes load, incidental word hits in recent
// publications must not widen these structured results.
const texts = await textIndex(db)
const scans = {postings:Object.create(null)}
for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
  const shard = read('data/scan-words-'+letter+'.json')
  scans.editions ??= shard.editions
  Object.assign(scans.postings,shard.postings)
}
assert.ok(texts.length && scans.editions.length && scans.postings.books?.length)
const mapped = db.rows.filter(x => Number.isFinite(x.r?.lat) && Number.isFinite(x.r?.lon))
const early = db.rows.filter(x => x.type === 'books' && x.r?.year > 0 && x.r.year <= 1950)
const services = db.rows.filter(x => x.guide?.topic === 'services')
assert.ok(mapped.length && early.length && services.length)
for (const [phase,books,index] of [['catalogue'],['transcriptions',texts],['full index',texts,scans]]) {
  const query = q => ask(db,q,books,index)
  for (const q of ['old books','historic books','rare books','पुराना किताब','पुराना पुस्तक']) {
    const {found} = query(q)
    coverage(found,new Set(hrefs(early)),q+' with '+phase)
    assert.ok(found.every((x,i) => !i || x.r.year >= found[i-1].r.year),q+' should use publication order')
  }
  for (const q of ['map','map of Nepal','national map','नेपालको नक्सा','नक्सा']) {
    const {answer,found} = query(q)
    assert.equal(answer.x.href,'#atlas',q)
    coverage(found,new Set(hrefs(mapped)),q+' with '+phase)
  }
  for (const q of ['government services','सरकारी सेवा']) {
    const {answer,found} = query(q)
    assert.equal(answer.x.href,'#guide',q)
    coverage(found,new Set(hrefs(services)),q+' with '+phase)
  }
  for (const q of ['history','इतिहास']) {
    const {answer,found} = query(q)
    assert.equal(answer.x.href,'#history',q)
    assert.ok(answer.sections?.length,q+' needs an overview')
    for (const section of [answer,...answer.sections]) {
      assert.ok(section.text && section.sources?.length,q+' needs sourced history')
      for (const citation of section.sources) externalLink(citation.url)
    }
    coverage(found,new Set(hrefs(history)),q+' with '+phase)
  }
}
console.log('Flow passed for',all.size,'destinations,',ids.size,'trails,',stops.size,'stops and',covered.size,'collections.')
console.log('Catalogue and full-index queries passed for',early.length,'old books,',mapped.length,'locations,',
  services.length,'services and',history.length,'events.')

for (const key of ['Reading trails', 'पठन यात्रा']) {
  const results = trailSearch(db,trails,key)
  assert.deepEqual(results.paths,trails)
  coverage(results.found,new Set(trails.flatMap(t => t.hrefs)))
}
for (const trail of trails) for (const name of [trail.title, trail.ne]) {
  assert.deepEqual(trailSearch(db,trails,name).paths,[trail])
  assert.equal(trailSearch(db,trails,'“'+name+'”'),undefined)
}
for (const key of ['Pokhara population','पोखराको जनसंख्या']) {
  const lookup = ask(db,key,texts,scans)
  const {context,related} = answerContext(db,trails,lookup,key,73)
  assert.ok(context.every(x => x.area))
  assert.equal(related[0],lookup.answer.x.parent)
  assert.ok(related.some(x => x.href === '#entry/Q6640'))
}
for (const key of ['102','ambulance','1166','river levels','passport']) {
  const lookup = ask(db,key,texts,scans)
  const {context,related} = answerContext(db,trails,lookup,key,73)
  assert.ok(lookup.answer.x.guide && context.every(x => x.guide) && related.every(x => x.guide),key)
  assert.ok(!related.some(x => x.href === lookup.answer.x.href))
}
for (const key of ['evidence','sources','स्रोत']) {
  const result = ask(db,key,texts,scans)
  assert.equal(result.answer.x.href,'#sources')
  coverage(result.found,new Set(hrefs(db.rows.filter(x => x.source))))
}
console.log('Checked both trail titles, source directories, local context and service recommendations.')
