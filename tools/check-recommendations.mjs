// Run from the repository root. Use the real bundled archive, entirely offline.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getArchive } from '../catalog.js?v=archive2'
import { discovery, fold } from '../discovery.js?v=guide1'
import { ask } from '../questions.js?v=guide1'
import { recommend } from '../recommendations.js'

globalThis.fetch = async path => ({ok:true,json:() => JSON.parse(readFileSync(path.split('?')[0],'utf8'))})
const db = await discovery(await getArchive())
globalThis.fetch = () => assert.fail('Recommendations must work offline')
const get = href => {
  const row = db.byHref.get(href)
  assert.ok(row,href)
  return row
}
const hrefs = rows => rows.map(r => r.href)
function distinct(rows) {
  for (const x of rows) {
    assert.equal(get(x.href),x)
    assert.ok(!x.original)
    assert.equal(x.audio,undefined)
  }
  for (const keys of [hrefs(rows),rows.map(x => fold(x.title)),rows.map(x => x.picture).filter(Boolean)])
    assert.equal(new Set(keys).size,keys.length,'Repeated work or image')
}
const cold = recommend(db)
assert.equal(cold.length,12)
distinct(cold)
assert.deepEqual(hrefs(cold),hrefs(recommend(db)))
assert.notDeepEqual(hrefs(cold),hrefs(recommend(db,{seed:1})))
assert.deepEqual(recommend(db,{limit:0}),[])
const types = new Set(cold.map(r => r.type))
for (const t of ['books','history','areas','datasets','guide','stories','heritage']) assert.ok(types.has(t),t)
for (const seed of [1,10,47,802]) {
  const page = recommend(db,{seed,seen:new Set(hrefs(cold)),limit:24})
  distinct([...cold,...page])
  assert.equal(page.length,24)
  assert.ok(new Set(page.slice(0,12).map(r => r.type)).size >= 10)
  assert.ok(page.every(x => !['safety','health'].includes(x.guide?.topic)))
}
assert.deepEqual(recommend(db,{seen:db.byHref.keys()}),[])

// Known relationships exercise links, transliteration, and administrative hierarchy.
const everest = get('#stories/everest')
const madal = get('#entry/Q6726202')
const bhairava = get('#entry/object-met-78187')
const city = get('#record/area-kathmandu-8')
const related = x => recommend(db,{anchors:[x]})
const references = [
  [everest,'#entry/history-summit'],[everest,'#communities/sherpa'],
  [madal,'#entry/book-subi-shah'],[bhairava,'#entry/Q301339'],
  [city,'#record/area-kathmandu'],
]
for (const [x,target] of references) {
  const rows = related(x)
  assert.ok(hrefs(rows.slice(0,5)).includes(target),target)
  distinct([x,...rows])
}
assert.ok(related(everest).every(x => !/his mount/i.test(x.title)))
const tamang = get('#communities/tamang')
assert.equal(recommend(db,{query:'तामाङ'})[0],tamang)
assert.ok(new Set(related(tamang).map(x => x.type)).size >= 5)
const hidden = recommend(db,{query:'Tamang',seen:['#entry/Q1144444']})
assert.ok(!hidden.includes(tamang))
const alias = db.rows.find(x => x.original === bhairava)
assert.ok(alias)
assert.ok(!recommend(db,{query:'Bhairava',seen:[alias.href]}).includes(bhairava))
const neighbors = related(madal)
assert.deepEqual(hrefs(recommend(db,{anchors:[madal,madal],limit:3})),hrefs(neighbors.slice(0,3)))
assert.deepEqual(recommend(db,{anchors:[madal],seen:hrefs(neighbors)}),[])

// Never pad thin topics or infer advice from part of a word.
for (const query of ['panchaiunknown','Kathmandu unknownservice','therap','xxyyzz'])
  assert.deepEqual(recommend(db,{query}),[],query)
for (const [query,id] of [
  ['पासपोर्ट','passport-steps'],['rahdani','passport-steps'],['PAN','ird-pan-forms'],
  ['SEE','see-exam-notices'],['grade 12 results','grade-12-exams'],['११६६','suicide-prevention-helpline'],
  ['weather','dhm-weather-and-floods'],['ambulance','ambulance-nepal'],
]) {
  const rows = recommend(db,{query})
  assert.equal(rows[0]?.guide?.id,id,query)
  assert.ok(rows.every(x => x.guide),query)
  distinct(rows)
}
const passport = get('#record/guide-passport-steps')
const documents = get('#record/guide-passport-documents')
assert.deepEqual(hrefs(related(passport)),[documents.href])
assert.deepEqual(recommend(db,{query:'राहदानी',anchors:[passport],seen:[documents.href]}),[])
assert.ok(recommend(db,{query:'PAN'}).every(x => x.guide.topic === 'economy'))
const crisis = get('#record/guide-suicide-prevention-helpline')
assert.deepEqual(hrefs(recommend(db,{anchors:[crisis,everest]})),['#record/guide-mental-health-policy'])
assert.ok(recommend(db,{query:'ambulance'}).every(x => /ambulance/i.test(x.title)))
assert.ok(recommend(db,{query:'king'}).every(x => /\bking\b/.test(fold(x.title+' '+x.tags))))

// Match the dashboard's call after search. The visible hits are all excluded.
for (const query of ['Bhairava','school','Nepali Times','Madal','nrb exchange rate']) {
  const {answer,found} = ask(db,query)
  const seen = new Set(hrefs(found))
  const rows = recommend(db,{query,anchors:[answer?.x || found[0]],seen})
  distinct(rows)
  assert.ok(rows.every(x => !seen.has(x.href)))
  if (query === 'Bhairava') assert.ok(hrefs(rows).includes('#entry/Q301339'))
  if (query === 'school') assert.ok(rows.every(x => !/fish|vegetable|park entry/i.test(x.title)))
  if (query === 'Nepali Times') assert.ok(rows.every(x => /Nepali Times/i.test(x.title)))
  if (query === 'nrb exchange rate') assert.ok(rows.every(x => x.guide?.id.startsWith('nrb-')))
}

// Timings are informational, avoiding a device-specific release threshold.
const start = performance.now()
for (let i = 0; i < 100; i++) recommend(db,{anchors:[everest,madal,bhairava],seed:i})
console.log('Recommendations passed for',db.rows.length,'rows and',types.size,'cold-start collections.',
  '100 warm rankings took',Math.round(performance.now()-start),'ms.')

// Small reproducible comparison against literal title overlap. These authored
// pairs are a regression set, not a population estimate of reader interest.
const tokens = x => new Set(fold(x.title+' '+(x.ne || '')).split(' ').filter(Boolean))
const candidates = db.rows.filter(x => !x.original && x.audio == null).map(x => [x,tokens(x)])
let byTitle = 0, byContext = 0
for (const [x,target] of references) {
  const terms = tokens(x)
  const scores = candidates.filter(([y]) => y !== x).map(([y,words]) => {
    const common = [...terms].filter(t => words.has(t)).length
    return [y.href,common / (terms.size + words.size - common)]
  }).filter(([,score]) => score > 0).sort((a,b) => b[1]-a[1])
  byTitle += Number(scores.slice(0,5).some(([h]) => h === target))
  byContext += Number(hrefs(related(x).slice(0,5)).includes(target))
}
console.log('Expected links in the top five over',references.length,'authored pairs.',
  'Title overlap',byTitle,'and catalogue ranking',byContext)
