import { playMotion } from './motion.js?v=1'
// Gallery and Timeline use the same catalogue links as Discover. A choice of
// "Shared subjects" is narrower than the general, ranked recommendations.
import { fold, labels } from './discovery.js?v=glide1'
import { recommend, warmIndex } from './recommendations.js?v=glide1'
import { chronology, dateLabel } from './chronology.js?v=1'

const records = /^#(?:(?:entry|stories|record|communities)\/[\w-]+|study\/[\w-]+\/\d+)$/
const picture = /^(?:assets|data)\/[\w-]+\/[\w.-]+\.(?:webp|jpg)$/
const symbols = {
  guide:'globe', areas:'map-pin', datasets:'layers', studies:'library', history:'history',
  sound:'headphones', sources:'globe', people:'users', heritage:'landmark', lineages:'network',
  places:'mountain', languages:'languages', culture:'flower', archive:'file-text', himalaya:'archive',
}
const general = new Set(['nepal','nepali','nepalese','nepalese art','federal democratic republic of nepal','नेपाल','नेपाली'])
const indexes = new WeakMap()

// Only compare whole subject labels. Partner object "tags" mix in accession
// numbers, donors and holding countries. They are not an index of subjects.
function subjects(row) {
  const tags = row.r?.tags || row.story?.tags || row.dataset?.tags || []
  return new Map(tags.map(tag => [fold(tag),tag]).filter(([key]) => key && !general.has(key)))
}

const building = new WeakMap()
export function prepareConnections(db) {
  if (indexes.has(db) || building.has(db)) return
  const work = buildIndex(db)
  building.set(db,work)
  warmIndex(work)
}

function index(db) {
  if (!indexes.has(db)) {
    const work = building.get(db) || buildIndex(db)
    while (!work.next().done) {}
  }
  return indexes.get(db)
}

function* buildIndex(db) {
  let count = 0
  const tags = new Map(), facets = new Map()
  function add(key, value, row) {
    if (!value) return
    const id = key + ':' + value
    if (!facets.has(id)) facets.set(id,[])
    facets.get(id).push(row)
  }
  for (const row of db.byHref.values()) {
    if (++count % 128 === 0) yield
    if (row.original || row.guide) continue
    const terms = subjects(row)
    if (terms.size) tags.set(row,terms)
    add('collection',row.type,row)
    add('region',row.r?.region,row)
    add('place',row.parent?.href,row)
    add('type',row.r?.type,row)
    add('genre',row.r?.genre,row)
    add('profile',row.profile?.href,row)
    add('institution',row.r?.museum || row.object?.source,row)
    add('organization',row.dataset?.organization,row)
  }
  const periods = new Map()
  for (const group of chronology([...db.byHref.values()].filter(row => row.date && !row.original && !row.guide))) {
    if (group.id === 'undated') continue
    for (const row of group.rows) {
      periods.set(row,group.id)
      add('period',group.id,row)
    }
  }
  const idx = {tags,facets,periods}
  indexes.set(db,idx)
  building.delete(db)
}

// Resolve every destination against the live catalogue. Skip duplicate record
// descriptions, audio variants and aliases of the currently open work.
export function connectionGroups(x, db, recommended = []) {
  const anchor = x.original || x
  // On safety and health pages only follow explicitly linked services. A
  // cold-start or a neighbouring trail stop isn't evidence for a hotline.
  if (['safety','health'].includes(anchor.guide?.topic)) {
    const permitted = new Set(recommend(db,{anchors:[anchor],limit:16}))
    recommended = recommended.filter(row => permitted.has(row))
  } else if (anchor.guide) {
    recommended = recommended.filter(row => row.guide?.topic === anchor.guide.topic)
  }
  const {tags,facets,periods} = index(db)
  const groups = []
  const own = tags.get(anchor)
  const shared = y => own && tags.has(y) ? [...own].filter(([key]) => tags.get(y).has(key)).map(([,tag]) => tag) : []
  function add(key, label, rows, describe) {
    const seen = new Set([x.href, anchor.href, anchor.picture, fold(anchor.title)].filter(Boolean))
    const items = []
    for (const row of rows) {
      const y = db.byHref.get(row?.href)
      if (!y || !records.test(y.href) || y.original || seen.has(y.href) ||
          seen.has(y.picture) || seen.has(fold(y.title))) continue
      items.push({row:y, note:describe(y)})
      seen.add(y.href)
      if (y.picture) seen.add(y.picture)
      seen.add(fold(y.title))
      if (items.length === 4) break
    }
    if (items.length && !groups.some(g => g.items.length === items.length &&
        g.items.every(({row}) => seen.has(row.href)))) groups.push({key,label,items})
  }
  const reason = y => shared(y).slice(0,2).join(' · ') || y.label || labels[y.type]
  add('suggested','Suggested',recommended,reason)
  // Especially for hotlines and health services, never pad the subject links
  // with arbitrary guide entries just because they share a collection.
  if (x.guide) return groups
  if (own?.size) {
    const candidates = []
    for (const row of tags.keys()) {
      const score = shared(row).length
      if (score) candidates.push({row,score})
    }
    candidates.sort((a,b) => b.score - a.score || Number(!!b.row.picture) - Number(!!a.row.picture))
    add('subjects','Shared subjects',candidates.map(c => c.row),reason)
  }
  function facet(key, label, value, note = value) {
    if (!value) return
    const rows = facets.get(key + ':' + value)
    if (!rows) return
    // Start with the next entry, so every book or photograph isn't followed
    // by the very same four catalogue items.
    const i = rows.indexOf(anchor) + 1
    add(key,label,rows.slice(i).concat(rows.slice(0,i)),typeof note === 'function' ? note : () => note)
  }
  // Give visual records an illustrated first set while retaining the
  // recommender's complete ordering under Suggested.
  const visual = groups.findIndex(g => g.key === 'subjects' && g.items.length === 4 && g.items.every(item => item.row.picture))
  if (anchor.picture && visual > 0) groups.unshift(groups.splice(visual,1)[0])
  const {r, parent, profile} = anchor
  if (r?.region && !['Nepal','Across Nepal'].includes(r.region)) facet('region','Same region',r.region)
  if (parent) facet('place',parent.level === 'district' ? 'Same district' : 'Same province',parent.href,parent.title)
  if (profile) facet('profile','Same community',profile.href,profile.title)
  facet('period','Same period',periods.get(anchor),dateLabel)
  facet('type','Same type',r?.type)
  facet('genre','Same genre',r?.genre)
  facet('institution','Same institution',r?.museum || anchor.object?.source)
  facet('organization','Same organisation',anchor.dataset?.organization,anchor.dataset?.organization.replaceAll('-',' '))
  facet('collection','Same collection',anchor.type,labels[anchor.type])
  return groups
}

function tiles({items}, {escape:e,icon}, thumbFor) {
  return items.map(({row:y, note}) => {
    const thumb = y.picture && picture.test(y.picture) && thumbFor(y.picture)
    const art = thumb && picture.test(thumb)
      ? `<img alt="" src="${e(thumb)}" loading="lazy" decoding="async">`
      : icon(symbols[y.type] || 'book-open-text',24)
    return `<a href="${e(y.href)}" class="connectionLink" title="${e(y.title)}">
      <span class="connectionArt">${art}</span><strong>${e(y.title)}</strong>
      <small>${e(note)}</small></a>`
  }).join('')
}

export function mountConnections(host, x, db, recommended, ui, thumbFor, initialKey = '') {
  const groups = x ? connectionGroups(x,db,recommended) : []
  host.hidden = !groups.length
  if (host.hidden) {
    host.replaceChildren()
    delete host.dataset.connection
    return
  }
  const {escape:e} = ui
  const initial = groups.find(g => g.key === initialKey) || groups[0]
  const choose = groups.length > 1
    ? `<select aria-label="Choose related records">${groups.map(g =>
      `<option value="${e(g.key)}"${g === initial ? ' selected' : ''}>${e(g.label)}</option>`).join('')}</select>`
    : `<span>${e(initial.label)}</span>`
  host.innerHTML = `<div class="connectionBar"><h3>Explore more</h3>${choose}</div>
    <nav class="connectionRail" aria-label="Explore more">${tiles(initial,ui,thumbFor)}</nav>`
  host.dataset.connection = initial.key
  const select = host.querySelector('select')
  if (select) select.onchange = () => {
    const group = groups.find(g => g.key === select.value)
    if (!group) return
    const rail = host.querySelector('.connectionRail')
    rail.innerHTML = tiles(group,ui,thumbFor)
    playMotion(rail, [{opacity:.45, transform:'translateY(5px)'}, {opacity:1, transform:'none'}],
      {duration:190}, 'connections')
    host.dataset.connection = group.key
  }
}
