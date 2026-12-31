// Exercise the real discovery index and reading templates without a browser or network.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { getArchive } from '../catalog.js?v=archive2'
import { directory } from '../communities.js?v=6'
import { mountTileDetail } from '../tile-detail.js'
import { combine, getCollections, recordPath } from '../collections.js?v=2'
import { discovery, labels, renderReading, searchAll } from '../discovery.js'
import { externalLink } from '../safety.js'

const root = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root))
const json = (path) => JSON.parse(read(path))
let override
globalThis.fetch = async (path) => {
  assert.match(path, /^data\/(?:text\/)?[a-z0-9-]+\.json(?:\?[\w=-]+)?$/)
  const file = path.split('?')[0]
  const result = json(file)
  if (override && file === 'data/features-nepal.json') Object.assign(result[0], override)
  return { ok:true, json:() => result }
}
const archive = await getArchive()
// Failed builds must not poison the next attempt or allow a network image.
override = { sources:[{label:'Invalid',url:'javascript:void(0)'}] }
await assert.rejects(discovery(archive), /Invalid archive link/)
override = { image:'https://example.org/outside.jpg' }
await assert.rejects(discovery(archive), /Invalid story image/)
override = undefined
const db = await discovery(archive)
const data = await directory(archive)
const records = combine(await getCollections())
const holdings = json('data/holdings.json')
const stories = readdirSync(new URL('data/',root)).filter((f) => /^features-.*\.json$/.test(f))
  .flatMap((file) => json('data/' + file))
const studies = data.groups.flatMap((g) => g.studies)
for (const [items,min,name] of [[stories,63,'stories'],[data.groups,153,'profiles'],[studies,268,'studies'],[records,5491,'records']])
  assert.ok(items.length >= min, `Expected at least ${min} ${name}, got ${items.length}`)
assert.equal(db.rows.length, archive.records.length + stories.length + data.groups.length + studies.length +
  records.length + archive.sources.length + archive.clips.length +
  ['areas','guide','open-data'].reduce((n, key) => n + json('data/' + key + '.json').length, 0))
assert.equal(db.essays.length, stories.length)
assert.equal(db.profiles.size, data.groups.length)
assert.equal(db.entries.size, archive.records.length)
assert.equal(db.rows.filter((r) => r.source).length, archive.sources.length)
assert.equal(db.rows.filter((r) => r.audio !== undefined).length, archive.clips.length)
assert.equal(db.rows.filter((r) => r.object).length, Object.keys(holdings).length)
assert.deepEqual(new Set(db.rows.map((r) => r.type)), new Set(Object.keys(labels).filter((k) => k !== 'all')))

const images = new Set()
function checkImage(path) {
  if (images.has(path)) return
  assert.match(path, /^(assets|data)\/[\w-]+\/[\w.-]+\.(jpg|webp)$/)
  const bytes = read(path)
  if (path.endsWith('.jpg')) assert.equal(bytes.readUInt16BE(), 0xffd8, path)
  else {
    assert.equal(bytes.toString('ascii',0,4), 'RIFF', path)
    assert.equal(bytes.toString('ascii',8,12), 'WEBP', path)
  }
  images.add(path)
}

// Sound clips open their playable catalogue records. Each reading page has its own address.
for (const row of db.rows) {
  assert.ok(row.title && row.label && row.text, row.href)
  if (row.picture) checkImage(row.picture)
  if (row.audio !== undefined) assert.equal(db.byHref.get(row.href)?.r?.audio,archive.clips[row.audio])
  else {
    assert.match(row.href, /^#(?:entry|stories|communities|record)\/[\w-]+$|^#study\/[\w-]+\/\d+$/)
    assert.ok(db.byHref.get(row.href) === row, 'Duplicate or missing route ' + row.href)
  }
}
for (const r of archive.records) assert.equal(db.byHref.get('#entry/' + r.id)?.r.id, r.id)

const escape = (v) => String(v ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c])
const ui = {
  escape, icon:() => '', credit:() => '', bookmark:() => '',
  link(label,url) {
    externalLink(url)
    return `<a href="${escape(url)}">${escape(label)}</a>`
  },
}
globalThis.matchMedia = () => ({ matches:false })
globalThis.history = { state:{}, replaceState(state) { this.state = state } }
const nodes = new Map()
const main = {
  addEventListener() {},
  removeEventListener() {},
  querySelector(key) {
    if (!nodes.has(key)) nodes.set(key, Object.create(main))
    return nodes.get(key)
  },
  querySelectorAll:() => [],
}
function render(href) {
  main.innerHTML = ''
  const profile = href.startsWith('#communities/')
  if (profile) {
    const cleanup = mountTileDetail(main, href, { ...ui, db, archive })
    cleanup()
  } else renderReading(main,href.slice(1),db,ui)
  const html = main.innerHTML
  const heading = profile ? 'h2' : 'h1'
  assert.ok(html.includes(`<${heading}>${escape(db.byHref.get(href).title)}</${heading}>`), href)
  assert.doesNotMatch(html, /<script\b|\b(?:src|href)="(?:javascript:|data:|undefined)|\son(?:load|error)=/i, href)
  for (const [,path] of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)) checkImage(path)
  for (const [,target] of html.matchAll(/href="(#(?:stories|entry|communities|record|study)\/[^"]+)"/g))
    assert.ok(target === '#communities/research' || db.byHref.has(target), href + ' → ' + target)
  return html
}
function citations(text,sources,id) {
  const indices = Array.from(text.matchAll(/\[(\d+)\]/g), (m) => Number(m[1]))
  assert.ok(indices.length && indices.every((n) => n > 0 && n <= sources.length), id)
  return indices
}
for (const source of archive.sources) {
  assert.ok(render('#record/source-'+source.id).includes(escape(source.url)))
}
const titles = new Set(db.rows.map((r) => r.title))
for (const s of stories) {
  const href = '#stories/' + s.id
  assert.deepEqual(db.byHref.get(href)?.story, s, href)
  assert.match(s.ne, /\p{Script=Devanagari}/u, href)
  assert.ok(s.topic && s.summary && s.text.includes('\n\n') && s.sources.length, href)
  for (const name of s.related || []) assert.ok(titles.has(name), href + ' → ' + name)
  for (const id of s.groups || []) assert.ok(db.profiles.has(id), href + ' → ' + id)
  assert.equal(new Set(s.sources.map((r) => externalLink(r.url).href)).size, s.sources.length, href)
  for (const [year,value] of s.series || []) {
    assert.match(year, /^\d{4}(?:\/\d{2})?$/)
    assert.ok(Number.isSafeInteger(value) && value > 0, href)
  }
  const refs = citations(s.text,s.sources,href)
  assert.equal(new Set(refs).size, s.sources.length, 'Unused source in ' + href)
  const html = render(href)
  for (const [i,r] of s.sources.entries()) {
    assert.ok(r.label && html.includes(ui.link(r.label,r.url)), href)
    assert.ok(html.includes('<sup>' + ui.link('[' + (i+1) + ']',r.url) + '</sup>'), href)
  }
  for (const q of [s.title,s.ne]) assert.ok(searchAll(db.essays,q).some((r) => r.href === href), q)
}
for (const g of data.groups) {
  const href = '#communities/' + g.id
  assert.equal(db.profiles.get(g.id)?.href, href)
  const page = render(href)
  citations(g.origins,g.sources,href)
  for (const t of g.timeline)
    assert.ok(t.sources.length && t.sources.every((n) => Number.isInteger(n) && g.sources[n-1]), href)
  for (const [i,study] of g.studies.entries()) {
    const path = '#study/' + g.id + '/' + i
    assert.ok(study.year === null || Number.isSafeInteger(study.year), path)
    const html = render(path)
    assert.deepEqual(db.byHref.get(path).study, study, path)
    assert.ok(page.includes(escape(study.title)) && html.includes(ui.link(study.label,study.url)), path)
    assert.ok(html.includes('href="' + href + '"'), path)
  }
}
for (const item of records) {
  const href = recordPath(item)
  const row = db.byHref.get(href)
  assert.equal(row?.item.url, item.url, href)
  const id = item.url.split('#object=')[1]
  if (id) {
    assert.ok(holdings[id]?.source, href)
    assert.deepEqual(row.object,holdings[id],href)
  }
  const html = render(href)
  for (const url of [item.url,item.original].filter(Boolean))
    assert.ok(html.includes('href="' + escape(url) + '"'), href)
}
{
  const rows = db.rows.filter((r) => r.contents)
  assert.equal(rows.length,1462)
  assert.equal(rows.flatMap((r) => r.contents.articles).length,20999)
  const issue = searchAll(rows,'points of milestones to the west of Kathmandu')[0]
  assert.ok(render(issue.href).includes('Sukra Sagar Shrestha'))
  assert.ok(searchAll(rows,'Sukra Sagar Shrestha').includes(issue))
  const publications = new Set(records.map((r) => r.url))
  for (const [url,issue] of Object.entries(json('data/issue-contents.json'))) {
    assert.ok(publications.has(url),url)
    externalLink(issue.source)
    assert.ok(issue.articles.length && issue.articles.every((r) => r.title?.trim()),url)
  }
}

// Exercise the issue filters through the same handlers used by the page.
renderReading(main,'stories',db,ui)
const cards = () => main.querySelector('.essayCards').innerHTML
const select = main.querySelector('select')
for (const topic of new Set(db.essays.map((r) => r.label))) {
  select.value = topic
  select.onchange()
  const expected = db.essays.filter((r) => r.label === topic).map((r) => r.href)
  assert.deepEqual(Array.from(cards().matchAll(/href="(#stories\/[^"]+)"/g), (m) => m[1]), expected, topic)
}
for (const [q,expected] of [
  ['आचार्य','Acharya'], ['मादल','Madal'], ['Māḍal','Madal'], ['राई','Rai'],
  ['२०१२.४४४.२','Bhairava'], ['“Three records under Rana”','Three records under Rana'],
]) assert.equal(searchAll(db.rows,q)[0]?.title, expected, q)
const paper = archive.records.find((r) => r.doi)
assert.ok(searchAll(db.rows,'https://doi.org/' + paper.doi).some((r) => r.r?.id === paper.id))
assert.deepEqual(searchAll(db.rows,' ?! '), [])
renderReading(main,'stories/unknown',db,ui)
assert.match(main.innerHTML,/Record unavailable/)
console.log(`Checked ${db.rows.length} discovery results, ${stories.length} stories, ${data.groups.length} profiles, ${studies.length} studies, ${records.length} linked records and ${images.size} images.`)
