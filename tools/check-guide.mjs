// Offline release checks for the public directories and their local search routes.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getArchive } from '../catalog.js?v=archive2'
import { discovery, fold, renderReading } from '../discovery.js?v=guide1'
import { areaQuestion } from '../geography.js'
import { ask } from '../questions.js?v=guide1'
import { externalLink } from '../safety.js'

const read = name => JSON.parse(readFileSync(name, 'utf8'))
globalThis.fetch = async path => ({ok:true, json:() => read(path.split('?')[0])})
const db = await discovery(await getArchive())
const rows = type => db.rows.filter(row => row.type === type)
const guides = rows('guide')
const datasets = rows('datasets')
const areas = rows('areas')
const notes = read('data/dataset-notes.json')
const seen = new Set()
const escape = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const ui = { escape, icon:() => '', link(label, url) {
  externalLink(url)
  return `<a href="${escape(url)}">${escape(label)}</a>`
}}
for (const row of [...guides,...datasets,...areas]) {
  assert.equal(db.byHref.get(row.href), row)
  const host = {}
  renderReading(host, row.href.slice(1), db, ui)
  const html = host.innerHTML
  assert.ok(html.includes('<h1>' + escape(row.title) + '</h1>'), row.href)
  assert.doesNotMatch(html, /<script\b|javascript:|href="undefined"/i)
  for (const [, href] of html.matchAll(/href="(#record\/[^"]+)"/g))
    assert.ok(db.byHref.has(href), href)
  if (row.guide) {
    const g = row.guide
    assert.ok(html.includes(escape(g.url)))
    assert.ok(g.keywords.length && g.evidence && g.source)
    assert.match(g.ne, /\p{Script=Devanagari}/u)
    assert.equal(new Date(g.checked).toISOString().slice(0,10), g.checked)
    assert.ok(Number.isInteger(g.reviewDays) && g.reviewDays > 0 && g.reviewDays <= 365)
    const url = externalLink(g.url).href
    assert.ok(!seen.has(url), url)
    seen.add(url)
  }
  if (row.dataset) {
    assert.ok(html.includes('https://opendatanepal.com/dataset/' + row.dataset.id))
    assert.match(row.dataset.modified, /^\d{4}-\d\d-\d\d$/)
  }
}
assert.equal(new Set(guides.map(x => x.guide.topic)).size, 15)
assert.equal(datasets.filter(x => x.note).length, notes.length, 'Unmatched dataset note')
assert.equal(new Set(notes.map(x => x.url)).size, notes.length)
assert.equal(areas.length, 837)
assert.equal(areas.filter(x => x.level === 'district').length, 77)
assert.equal(areas.filter(x => x.area.wards).length, 753)
assert.equal(areas.reduce((n,x) => n + (x.area.wards?.length || 0), 0), 6743)
const sum = list => [0,1,2,3].map(i => list.reduce((n,counts) => n + counts[i], 0))
assert.deepEqual(sum(areas.filter(x => !x.parent).map(x => x.area.counts)), [6666937,29164578,14253551,14911027])
for (const x of areas) {
  const parts = x.area.wards || x.children.map(c => c.area.counts)
  if (x.area.institutional) parts.push(x.area.institutional)
  assert.deepEqual(sum(parts), x.area.counts, x.href)
  const [homes, total, male, female] = x.area.counts
  assert.ok(homes > 0 && total === male + female, x.href)
  for (const q of [x.ne + 'को जनसंख्या कति हो?', x.title + ' population',
    ...(x.area.wards ? [x.ne + ' वडा १ जनसंख्या'] : [])])
    assert.ok(areaQuestion(db.geography, fold(q))?.found.includes(x), q)
}

// An alias can be unique in the guide but still lose to an unrelated record.
// Exercise the same question parser readers use, across all collections.
for (const [query, target] of db.tasks) {
  const { answer } = ask(db, query)
  assert.equal(answer?.x.href, target.href, query)
  assert.equal(answer.sources[0].url, target.guide.url, query)
}
for (const [q, id] of Object.entries({
  'How do I apply for a passport in Nepal?':'passport-steps', 'राहदानी कसरी बनाउने':'passport-steps',
  'janma darta':'ward-registration', 'जन्म दर्ता':'ward-registration', 'birth abroad':'consular-registration',
  'SEE results':'see-exam-notices', 'NEB result':'grade-12-exams', 'health insurance':'health-insurance',
  'weather':'dhm-weather-and-floods', 'मौसम':'dhm-weather-and-floods', 'exchange rate':'nrb-exchange-rates',
  '24 hour rainfall':'dhm-rainfall-watch', 'नदीको जलसतह':'dhm-stream-flow',
  'Koshi jobs':'jobs-koshi', 'company registration':'company-registration-nepal',
  'emergency':'police-emergency-help', 'ambulance':'ambulance-nepal', 'visa':'nepal-tourist-visa',
  'ambulance in Kathmandu':'kathmandu-emergency-contacts', 'ambulance number in Kirtipur':'kirtipur-emergency-contacts',
  'विराटनगरमा एम्बुलेन्स':'ambulance-nepal', 'ambulance in Pokhara':'ambulance-nepal',
  'जन्मदर्ता':'ward-registration', 'राहदानी बनाउने तरिका':'passport-steps',
  'How do I apply for a social security allowance?':'social-allowance-application',
  'how to get citizenship in Kaski':'kaski-citizenship-documents',
  'SEE 2083 results':'see-exam-notices', 'एसईई नतिजा २०८२':'see-exam-notices',
  'कक्षा १२ रिजल्ट २०८३':'grade-12-exams', 'NEB result 2082':'grade-12-exams',
  'काठमाडौंको मौसम':'dhm-weather-and-floods', 'Koshi weather today':'dhm-weather-and-floods',
  'Nepal embassy in Qatar':'nepali-embassy-directory', 'Online Tax':'taxpayer-portal',
})) {
  const { answer } = ask(db,q)
  assert.equal(answer?.x.guide?.id, id, q)
  assert.equal(answer.sources[0].url, answer.x.guide.url, q)
}
for (const [q, expected] of [
  ['पोखरा महानगरपालिका वडा ६', /14,455 people in 3,984 households/],
  ['पोखराको जनसंख्या कति हो?', /513,504/],
  ['How many wards are there in Pokhara?', /33 wards/],
  ['नेपालमा कति जिल्ला छन्?', /77 districts/],
  ['Chitwan district population', /719,859/],
  ['Kathmandu city population', /862,400/],
  ['Pokhara population in 2011', /Only the 2021/],
  ['Kirtipur ward 99', /Check the ward number/],
  ['नेपालको जनसंख्या २०७८', /29,164,578/],
  ['How many households in Nepal?', /6,666,937/],
  ['Kathmandu Newar population', /391,262/],
  ['Newar population in Kathmandu ward 1', /no separate count/],
]) assert.match(ask(db, q).answer?.text, expected, q)
assert.equal(ask(db,'Kathmandu population').answer.parts.length, 2)
for (const [q, field] of [['datasets on tourism','dataset'],['travel Nepal','guide']]) {
  const { found } = ask(db,q)
  assert.ok(found.length > 1 && found.every(x => x[field]),q)
}
assert.equal(ask(db, 'Nepal travel guide').answer.x.href, '#guide')
assert.equal(ask(db, 'National Archives of Nepal').answer.x.href, '#record/source-national-archives')
assert.notEqual(ask(db, 'Kathmandu today').answer?.x.guide?.id, 'dhm-weather-and-floods')
console.log(`Checked ${guides.length} guides, ${db.tasks.size} service searches, ${datasets.length} datasets, ${areas.length} census areas and 6,743 wards.`)
