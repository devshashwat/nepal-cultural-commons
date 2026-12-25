import { load, normalize } from './catalog.js?v=live1'
import { externalLink } from './safety.js'

// Derive a stable, local catalogue address from the source and its title.
// The release checks reject collisions so changes to sort order never move a record.
export function recordPath(x) {
  let id = 5381
  for (const c of x.url+'|'+x.title) id = (Math.imul(id,33) ^ c.codePointAt(0)) >>> 0
  return '#record/'+x.key+'-'+id.toString(36)
}

export const collections = {
  heritage: {
    name: 'Nepal Heritage Catalogue', label: 'Heritage abroad', url: 'https://prazg.github.io/Nepal_Heritage_Catalogue/',
    scope: 'Museum objects, archival guides and reported returns',
    note: 'The object index uses CC0 metadata selected from the 24 December 2026 catalogue. A passing mention of Nepal can also appear here. Check the holding institution’s record for attribution and rights. Reported return dates can differ from dates of reinstallation.',
  },
  lineages: {
    name: 'Cast in Nepal', label: 'Names & lineages', url: 'https://github.com/rishav-dahal/cast-in-Nepal/blob/main/README.md',
    scope: 'Names, gotras and clan terms in English and Nepali',
    note: 'Rishav Dahal’s community catalogue records traditions that may differ between families. Names can be shared across communities. A surname alone cannot establish anyone’s caste, ancestry or kinship.',
  },
  himalaya: {
    name: 'Digital Himalaya', label: 'Field collections', url: 'https://www.digitalhimalaya.com/',
    scope: 'Films, field notes, language resources and journals',
    note: 'Explore collection guides from the original Digital Himalaya project. Some older media players and downloads no longer work. Historical descriptions reflect the terminology and viewpoints of their authors.',
  },
  archive: {
    name: 'Archive Nepal', label: 'Digital archive', url: 'https://www.archivenepal.org/digitalhimalaya',
    scope: 'Digital Himalaya publications hosted by Archive Nepal',
    note: 'Archive Nepal took on stewardship of Digital Himalaya in 2024. These links open individual resources on the host’s servers. Dates follow the catalogue and may differ from the year of filming. Some scans are large. Rights remain with the creators and publishers.',
  },
}
const fold = (s) => normalize(s).replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim()
const number = (n) => n.toLocaleString('en-US')
let pending
export function getCollections() {
  if (!pending) pending = Promise.all(Object.entries(collections).map(async ([key, info]) => {
    const items = await load('index-' + key)
    const result = []
    for (const x of items) {
      // Yield regularly while folding large catalogues so search stays interactive.
      if (result.length % 250 === 0 && globalThis.scheduler?.yield) await scheduler.yield()
      externalLink(x.url)
      if (x.original) externalLink(x.original)
      if (x.image && !/^assets\/heritage\/[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.jpg$/.test(x.image)) throw new Error('Invalid thumbnail')
      result.push({ ...x, key, terms: fold([x.title, x.ne, x.date, x.description, x.kind, info.name,
        ...x.tags || [], ...x.groups || []].join(' ')), titleKey: fold(x.title), neKey: fold(x.ne || '') })
    }
    return result
  })).catch((err) => {
    pending = null
    throw err
  })
  return pending
}

// Mix the four catalogues so smaller collections appear on the first page.
export function combine(volumes) {
  const rows = []
  const shared = new Map(volumes.flat().filter((x) => x.key === 'archive').map((x) => [x.url,x]))
  const guides = new Set(volumes.flat().filter((x) => x.key === 'himalaya').map((x) => x.url))
  for (let i = 0; i < Math.max(...volumes.map((v) => v.length)); i++) {
    for (const v of volumes) {
      const x = v[i]
      if (!x || (x.key === 'archive' && guides.has(x.url))) continue
      const item = x.key === 'himalaya' && shared.get(x.url)
      rows.push(item ? { ...x, shared:true, series:item.tags[0], terms:x.terms + ' ' + item.terms } : x)
    }
  }
  return rows
}
export function searchIndex(rows, { q, source, kind, pictures }) {
  const phrase = fold(q)
  const words = phrase ? phrase.split(' ') : []
  const matches = rows.filter((x) => (!source || x.key === source || (source === 'archive' && x.shared)) && (!kind || x.kind === kind)
    && (!pictures || x.image) && words.every((w) => w.length < 4 ? (' ' + x.terms + ' ').includes(' ' + w + ' ') : x.terms.includes(w)))
  if (!phrase) return matches
  const rank = (x) => x.titleKey === phrase || x.neKey === phrase ? 0
    : x.titleKey.startsWith(phrase) || x.neKey.startsWith(phrase) ? 1
    : x.titleKey.includes(phrase) ? 2 : 3
  return matches.sort((a,b) => rank(a) - rank(b))
}

export function renderCollections(main, volumes, { escape: e, icon, link, inspectImage, routeURL }, opts = {}) {
  const { params = new URLSearchParams(location.search), syncURL = () => true } = opts
  const rows = combine(volumes)
  const keys = Object.keys(collections)
  const pageSize = 24
  const cards = keys.map((key,i) => {
    const c = collections[key]
    return `<button data-collection="${key}" aria-pressed="false"><strong>${e(c.label)}</strong>
      <span>${e(c.name)} · ${number(volumes[i].length)}</span></button>`
  }).join('')
  main.innerHTML = `<div class="peopleHead">
    <div class="eyebrow"><span></span>Nepal Archive</div>
    <h1>Linked collections</h1>
    <p>Trace a name, browse a museum album or open a scanned journal. Search ${number(rows.length)} entries from four catalogues.</p></div>
    <div class="collectionChoices" role="group" aria-label="Choose a source">
      <button data-collection="" aria-pressed="true"><strong>All sources</strong><span>${number(rows.length)} entries</span></button>${cards}
    </div>
    <div id="collectionNote"></div>
    <div class="peopleTools indexTools">
      <label class="smallsearch">${icon('search')}<input type="search" id="indexSearch" autocomplete="off" aria-label="Search linked collections in English or Nepali" placeholder="Search names, titles, dates…"></label>
      <select id="indexKind" aria-label="Filter by type"></select>
      <select id="indexSeries" aria-label="Filter by collection or institution" hidden></select>
      <label class="studyScope"><input type="checkbox" id="indexImages"> With images</label>
      <button id="indexClear">Clear filters</button>
    </div>
    <div class="peopleCount"><h2>Catalogue entries</h2><span role="status"></span></div>
    <div class="indexList"></div>
    <div class="indexPages"><button id="indexPrev">${icon('arrow-left',16)} Previous</button><span></span><button id="indexNext">Next ${icon('arrow-right',16)}</button></div>
    <details class="scopeNote"><summary>Sources, credits and access</summary>
      ${keys.map((key) => {
        const c = collections[key]
        return `<p>${link(c.name,c.url)} · ${e(c.scope)}. ${e(c.note)}</p>`
      }).join('')}
      <p>These catalogues overlap. A collection guide may describe many separately indexed issues. Five shared guides appear once in the combined results. An entry can also appear in Nepal Archive’s main catalogue. ${link('Cast in Nepal terms and attribution','data/lineages-LICENSE.txt')}</p></details>`
  const el = (selector) => main.querySelector(selector)
  const input = el('#indexSearch')
  const kind = el('#indexKind')
  const series = el('#indexSeries')
  const seriesName = (x) => x.key === 'heritage' ? x.description.split(' · ')[0] : x.series || x.tags?.[0]
  const images = el('#indexImages')
  const list = el('.indexList')
  let source = keys.includes(params.get('source')) ? params.get('source') : ''
  input.value = params.get('q') || ''
  images.checked = params.get('images') === '1'
  function choose(key, type = '') {
    source = key
    const data = key ? rows.filter((x) => x.key === key || (key === 'archive' && x.shared)) : rows
    const kinds = [...new Set(data.map((x) => x.kind))].sort()
    kind.innerHTML = '<option value="">All types</option>' + kinds.map((k) => `<option>${e(k)}</option>`).join('')
    if (kinds.includes(type)) kind.value = type
    series.hidden = !['archive','heritage'].includes(key)
    series.replaceChildren()
    if (!series.hidden) {
      const names = data.filter((x) => !['Reported return','Collection guide'].includes(x.kind)).map(seriesName).filter(Boolean)
      series.innerHTML = '<option value="">' + (key === 'heritage' ? 'All institutions' : 'All collections') + '</option>' +
        [...new Set(names)].sort().map((v) => `<option>${e(v)}</option>`).join('')
    }
    if (source && source !== 'heritage') images.checked = false
    images.closest('label').hidden = !!source && source !== 'heritage'
    for (const b of main.querySelectorAll('[data-collection]')) b.setAttribute('aria-pressed',String(b.dataset.collection === key))
    const info = collections[key]
    el('#collectionNote').innerHTML = info
      ? `<p>${link(info.name,info.url)} · ${e(info.note)}</p>`
      : '<p>Names can be shared across communities. Historical labels follow the catalogues. Digital Himalaya guides and Archive Nepal documents can cover the same material.</p>'
  }
  function card(x, i) {
    const c = collections[x.key]
    const original = x.kind === 'Reported return' ? 'Read report' : x.kind === 'Collection guide' ? 'Finding aid' : 'Institution'
    const open = {lineages:'Source record', heritage:'Heritage catalogue', himalaya:'Visit collection', archive:x.url.endsWith('.pdf') ? 'Open PDF' : 'Open source'}
    return `<article class="indexEntry">
      ${x.image ? `<button class="indexImage" data-preview="${i}" aria-label="Enlarge ${e(x.title)}">
        <img loading="lazy" src="${e(x.image)}" alt="${e(x.title)}">${icon('focus',18)}</button>` : ''}
      <div class="indexBody">
      <small>${e(c.name)}${x.shared ? ' / Archive Nepal' : ''} · ${e(x.kind)}</small>
      <h3><a href="${recordPath(x)}">${e(x.title)}</a></h3>
      ${x.ne ? `<div lang="ne">${e(x.ne)}</div>` : ''}
      ${x.date ? `<b>${e(x.date)}</b>` : ''}
      <p>${e(x.description)}</p>
      ${x.image ? `<small>Image · ${e(x.rights)}</small>` : ''}
      ${x.weak ? '<p class="indexCaution">Possible connection to Nepal. Check the institution’s notes.</p>' : ''}
      ${x.album ? '<p class="indexCaution">Historical catalogue label. The sitters’ own descriptions are unknown.</p>' : ''}
      ${x.notice ? '<p class="indexCaution">See the catalogue for a repatriation notice.</p>' : ''}
      <div class="indexLinks"><a href="${recordPath(x)}">Explore record ${icon('arrow-right',15)}</a>${link(x.lookup ? 'Find in catalogue' : open[x.key],x.url)}
      ${x.original ? link(original,x.original) : ''}
      ${(x.groups || []).map((id) => `<a href="#communities/${e(id)}">${e(id[0].toUpperCase() + id.slice(1).replaceAll('-',' '))} history ${icon('arrow-right',15)}</a>`).join('')}</div>
      </div></article>`
  }
  let page = 1
  function update(requested = 1, sync = true) {
    const q = input.value.trim()
    const matches = searchIndex(series.value ? rows.filter((x) => seriesName(x) === series.value) : rows, { source, q, kind:kind.value, pictures:images.checked })
    const pages = Math.max(1, Math.ceil(matches.length / pageSize))
    page = Number.isSafeInteger(requested) ? Math.max(1, Math.min(pages, requested)) : 1
    const start = (page-1) * pageSize
    const visible = matches.slice(start,start+pageSize)
    el('[role=status]').textContent = matches.length ? (start+1) + '–' + number(start+visible.length) + ' of ' + number(matches.length) : 'No entries'
    list.innerHTML = visible.map(card).join('') || '<p>No entries match. Try a different spelling or clear the filters.</p>'
    for (const b of list.querySelectorAll('[data-preview]')) b.onclick = () => {
      const x = visible[+b.dataset.preview]
      inspectImage({title:x.title,description:x.title,file:x.image})
    }
    el('.indexPages').hidden = pages === 1
    el('.indexPages span').textContent = page + ' / ' + pages
    el('#indexNext').disabled = page === pages
    el('#indexPrev').disabled = page === 1
    if (sync && syncURL()) {
      const url = new URL(routeURL('#collections'))
      if (source) url.searchParams.set('source',source)
      if (q) url.searchParams.set('q',q)
      if (kind.value) url.searchParams.set('type',kind.value)
      if (series.value) url.searchParams.set('series',series.value)
      if (images.checked) url.searchParams.set('images','1')
      if (page > 1) url.searchParams.set('page',page)
      try { history.replaceState(history.state,'',url) } catch { /* Rapid typing can throttle history writes. */ }
    }
  }
  for (const b of main.querySelectorAll('[data-collection]')) b.onclick = () => {
    choose(b.dataset.collection)
    update()
  }
  input.oninput = kind.onchange = series.onchange = images.onchange = () => update()
  el('#indexClear').onclick = () => {
    input.value = ''
    images.checked = false
    choose('')
    update()
    input.focus()
  }
  function turn(step) {
    update(page + step)
    const heading = el('.peopleCount h2')
    heading.tabIndex = -1
    heading.focus({preventScroll:true})
    heading.scrollIntoView({block:'start'})
  }
  el('#indexPrev').onclick = () => turn(-1)
  el('#indexNext').onclick = () => turn(1)
  choose(source,params.get('type'))
  if ([...series.options].some((o) => o.value === params.get('series'))) series.value = params.get('series')
  update(Number(params.get('page')), false)
}
