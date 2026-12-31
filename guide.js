import { externalLink } from './safety.js'
import { areaRows, areaDetail, areaCitation } from './geography.js'
import { load } from './catalog.js?v=archive2'

export const sections = { guide:'Nepal guide', areas:'Local census', datasets:'Open datasets' }
const topics = {
  services:'Citizen services', law:'Law & democracy', work:'Jobs & migration',
  education:'Education', health:'Health', safety:'Weather & safety',
  economy:'Business & money', agriculture:'Agriculture', infrastructure:'Transport & utilities',
  data:'Research & data', history:'History & archives', culture:'Culture & languages',
  travel:'Travel', nature:'Nature', sports:'Sports',
}
const kinds = { government:'Government', public:'Public institutions', community:'Community', international:'International' }
const licenses = { 'cc-by':'CC BY', 'cc-by-sa':'CC BY-SA', 'cc-zero':'CC0', 'odc-by':'ODC BY', 'other-pd':'Public domain (other)' }
const catalogue = 'https://opendatanepal.com/dataset/'
const due = r => Date.now() >= Date.parse(r.checked + 'T00:00:00+05:45') + 86400000 * r.reviewDays
const slug = s => /^[a-z0-9_-]+$/.test(s)
const organization = r => r.organization.replaceAll('-', ' ')

export async function addGuide(add, fold) {
  const [guide, areas, datasets, notes] = await Promise.all(
    ['guide','areas','open-data','dataset-notes'].map(key => load(key)),
  )
  const tasks = new Map()
  for (const g of guide) {
    const host = externalLink(g.url).hostname
    if (!slug(g.id) || !Object.hasOwn(topics, g.topic) || !Object.hasOwn(kinds, g.kind))
      throw new Error('Invalid Nepal guide record')
    const row = add({
      href:'#record/guide-' + g.id, type:'guide', label:topics[g.topic],
      guide:g, title:g.title, ne:g.ne, context:g.source, text:g.summary,
      aliases:[...g.keywords, ...(g.queries || [])].map(fold),
      tags:[...g.keywords, ...(g.queries || [])].join(' '), detail:[g.summary, g.source, kinds[g.kind], host, g.evidence].join(' '),
    })
    for (const phrase of g.queries || []) {
      const key = fold(phrase)
      if (tasks.has(key) && tasks.get(key) !== row) throw new Error('Duplicate task phrase')
      tasks.set(key,row)
    }
  }
  const geography = areaRows(areas, add, fold)
  const byUrl = new Map(notes.map(n => [n.url,n]))
  for (const d of datasets) {
    if (!slug(d.id) || !Object.hasOwn(licenses,d.license)) throw new Error('Invalid open data record')
    const note = byUrl.get(catalogue + d.id)
    const source = organization(d)
    add({
      href:'#record/dataset-' + d.id, type:'datasets', dataset:d, note,
      title:d.title, ne:note?.ne, label:'Open Data Nepal · ' + licenses[d.license],
      text:note?.summary || (source ? 'Listed by Open Data Nepal under ' + source + '. ' : '') +
        'Check the period, units and licence in the dataset record before using the figures.',
      tags:[...(note?.keywords || []), ...d.tags].join(' '),
      detail:[source, note?.title, note?.summary, note?.evidence, 'dataset तथ्याङ्क'].join(' '),
    })
  }
  return { geography, tasks }
}

export function guideAnswer(x) {
  if (x.area) return { x, text:x.text, source:'2021 census', sources:[areaCitation(x)] }
  if (x.dataset) return { x, text:x.text, source:x.label,
    sources:[{label:'Open Data Nepal · ' + x.title, url:catalogue + x.dataset.id}] }
  const g = x.guide
  if (!g) return
  return { x, text:x.text + (g.accessNote ? ' ' + g.accessNote : '') + (due(g) ? ' Review overdue. Check the source for changes.' : ''),
    source:x.label + ' · Checked ' + g.checked, sources:[{label:g.source, url:g.url}] }
}

function details(entries, e) {
  return '<dl>' + entries.filter(([, value]) => value).map(([key, value]) =>
    `<div><dt>${e(key)}</dt><dd>${e(value)}</dd></div>`).join('') + '</dl>'
}

export function guidePage(item, db, ui) {
  const { escape:e, link, icon } = ui
  const { guide:g, dataset:d, note } = item
  let body, related = []
  if (g) {
    const host = externalLink(g.url).hostname
    body = `<p class="readLinked">${link('Open ' + host, g.url)}</p>
      ${details([['Publisher',g.source], ['Source type',kinds[g.kind]], ['Look for',g.evidence], ['Access',g.accessNote],
        ['Page checked',g.checked + (due(g) ? ' · Review overdue' : '')]], e)}
      <p>Check the publisher’s latest notices before acting. Only enter personal details on the intended official website.</p>`
    related = db.rows.filter(x => x.guide && x !== item && x.guide.topic === g.topic)
      .sort((a,b) => Number(b.guide.source === g.source) - Number(a.guide.source === g.source))
  } else if (d) {
    body = `<p>${link('Open dataset on Open Data Nepal', catalogue + d.id)}</p>
      ${details([['Listed organisation',organization(d)], ['Licence label',licenses[d.license]],
        ['Metadata updated',d.modified], ['Keywords',d.tags.join(', ')], ['Source check',note?.evidence]], e)}
      <p>Open Data Nepal is a community catalogue. Its update date refers to the listing. Check the original report and the terms of each file.</p>
      <p>${link('View source metadata (JSON)', 'https://api.opendatanepal.com/api/3/action/package_show?id=' + d.id)}</p>`
    related = db.rows.filter(x => x.dataset && x !== item && x.dataset.organization === d.organization && d.organization)
  } else body = areaDetail(item, ui)
  return `<div class="peopleBack"><a href="#${item.type}">${icon('arrow-left',16)} ${sections[item.type]}</a></div>
    <article class="longRead">
      <div class="eyebrow">${e(item.label)}</div><h1>${e(item.title)}</h1>
      ${item.ne ? `<div lang="ne">${e(item.ne)}</div>` : ''}
      <p class="readIntro">${e(item.text)}</p>${body}
      ${related.length ? '<section><h2>Related records</h2><ul>' + related.slice(0,5).map(x =>
        `<li><a href="${e(x.href)}">${e(x.title)}</a></li>`).join('') + '</ul></section>' : ''}
      <p>${link('Suggest a correction', 'https://github.com/devshashwat/nepal-cultural-commons/issues/new?title=' +
        encodeURIComponent('Correction for ' + item.href))}</p>
    </article>`
}

// The main search stays global. These controls narrow a particular directory.
export function directoryTiles(lens, rows, filters, e, rowToDescriptor) {
  const all = rows.filter(x => x.type === lens)
  const selects = []
  let shown = all
  function filter(key, label, options, value) {
    const selected = filters[key] || ''
    selects.push(`<label>${label}<select data-directory="${key}">
      <option value="">All</option>
      ${Object.entries(options).map(([id, title]) =>
        `<option value="${e(id)}" ${selected === id ? 'selected' : ''}>${e(title)}</option>`).join('')}
    </select></label>`)
    if (selected) shown = shown.filter(x => value(x) === selected)
  }
  let hint
  if (lens === 'guide') {
    filter('topic','Topic',topics,x => x.guide.topic)
    filter('kind','Publisher',kinds,x => x.guide.kind)
    hint = 'Check current requirements at the source. Search by task, agency or Nepali name.'
  } else if (lens === 'areas') {
    const provinces = all.filter(x => x.level === 'province')
    filter('province','Province',Object.fromEntries(provinces.map(x => [x.area.province,x.area.name])),
      x => String(x.area.province))
    filter('level','Level',{province:'Provinces',district:'Districts',local:'Municipalities & rural municipalities'},x => x.level)
    shown = [...shown].sort((a,b) => Number(!!a.parent) - Number(!!b.parent) || Number(!!a.area.wards) - Number(!!b.area.wards))
    hint = 'Open a local level for its wards. Try “Pokhara ward 6” or “पोखराको जनसंख्या” in search.'
  } else {
    filter('license','Licence',licenses,x => x.dataset.license)
    const names = [...new Set(all.map(x => organization(x.dataset)).filter(Boolean))].sort()
    filter('org','Listed organisation',Object.fromEntries(names.map(name => [name,name])),x => organization(x.dataset))
    shown = [...shown].sort((a,b) => Number(!!b.note) - Number(!!a.note) || b.dataset.modified.localeCompare(a.dataset.modified))
    hint = 'Metadata from Open Data Nepal. Verify the reporting year and terms of each file.'
  }
  const nav = Object.entries(sections).filter(([key]) => key !== lens)
    .map(([key, label]) => `<a href="#${key}">${label}</a>`).join('')
  const html = `<div class="tileCard widgetTile studioControlTile"><div class="tileBody guideControls">
    <div class="widgetHead"><p class="tileHint">${hint}</p><nav aria-label="More directories">${nav}</nav></div>
    <div class="guideFilters">${selects.join('')}
      <span role="status">${shown.length} of ${all.length}</span>
      <a download href="data/${lens === 'datasets' ? 'open-data' : lens}.json">Download all (JSON)</a>
    </div>
    ${shown.length ? '' : '<p>No records match this combination. Set a filter to All.</p>'}
  </div></div>`
  return [{ key:'ctrl-' + lens, kind:'html', html }, ...shown.map(rowToDescriptor)]
}
