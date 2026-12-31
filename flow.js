// The home feed is a permutation of the catalogue. The smaller ranked sets can
// change what's next, but they never determine whether a record is reachable.
import { recommend } from './recommendations.js?v=glide1'
import { labels, fold } from './discovery.js?v=glide1'

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export function archiveOrder(db, seed, excluded = [], priority = []) {
  let state = seed >>> 0
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const seen = new Set(excluded)
  const tracks = new Map(db.rows.filter(x => x.audio != null).map(x => [x.href, x]))
  const output = []
  const groups = new Map()
  const take = x => {
    if (!x || seen.has(x.href)) return
    seen.add(x.href)
    output.push(tracks.get(x.href) || x)
  }
  for (const x of priority) take(x)
  for (const x of db.rows) {
    if (x.audio != null || seen.has(x.href)) continue
    if (!groups.has(x.type)) groups.set(x.type, [])
    groups.get(x.type).push(x)
  }
  // A large journal index shouldn't drown out smaller collections. Vary
  // both the order inside each collection and the sequence of collections.
  let queues = Array.from(groups.values(), rows => shuffle(rows, random))
  while (queues.length) {
    for (const queue of shuffle(queues, random)) take(queue.pop())
    queues = queues.filter(queue => queue.length)
  }
  return output
}

// Take one item from each of several kinds for the first screen after the
// opening photos. Preserve all remaining ranks and all distinct editions.
export function firstLook(rows) {
  const first = []
  for (const field of ['area', 'guide', 'picture', 'story', 'r', 'dataset']) {
    const item = rows.find(x => x[field] && !first.includes(x) &&
      (field !== 'r' || x.r.cover) && (field !== 'picture' || !x.r?.cover))
    if (item) first.push(item)
  }
  return first.concat(rows.filter(x => !first.includes(x)))
}

export function trailCard(trail, db, {escape:e, icon}, thumb) {
  const stops = trail.hrefs.map(href => db.byHref.get(href)).filter(Boolean)
  const lead = stops.find(x => x.picture)
  return `<div class="trailCard tileCard" data-trail="${e(trail.id || '')}">
    <div class="trailIntro${lead?.r?.cover ? ' trailJacket' : ''}">
      ${lead ? `<img alt="" src="${e(thumb(lead.picture))}" loading="lazy" decoding="async">` : ''}
      <span class="tileTop">${icon('network', 16)} Reading trail · ${stops.length} stops</span>
      <h3>${e(trail.title)}</h3>
      <span lang="ne">${e(trail.ne)}</span>
      <button type="button" data-all-trails>All trails ${icon('arrow-right',15)}</button>
    </div>
    <div class="trailLinks"><p>${e(trail.intro)}</p><ol>${stops.map((x, i) => `<li><a href="${e(x.href)}" title="${e(x.title)}">
      <span aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
      <span>${e(x.title)}</span>${icon('arrow-up-right', 15)}
    </a></li>`).join('')}</ol></div></div>`
}

export function trailProgress(trail, href, db, {escape:e, icon}) {
  const links = trail.hrefs.filter(link => db.byHref.has(link))
  const i = links.indexOf(href)
  if (i < 0) return ''
  const step = (link, label, direction) => {
    const name = e(db.byHref.get(link).title)
    return `<a href="${e(link)}" class="trailStep ${direction}" aria-label="${label} stop, ${name}" title="${name}">
      ${icon('arrow-' + direction,17)}<span>${label}</span>
    </a>`
  }
  return `<nav class="trailProgress" data-trail="${e(trail.id)}" aria-label="Reading trail, ${e(trail.title)}">
    <details><summary>
      <small>${icon('network',15)} Stop ${i + 1} of ${links.length}</small>
      <strong>${e(trail.title)} ${icon('chevron-down',15)}</strong>
    </summary><ol>${links.map((link,n) => `<li><a href="${e(link)}" ${n === i ? 'aria-current="step"' : ''}>
      <span>${n + 1}</span> ${e(db.byHref.get(link).title)}</a></li>`).join('')}</ol></details>
    ${i ? step(links[i-1], 'Previous','left') : ''}
    ${i + 1 < links.length ? step(links[i+1], 'Next','right') :
      `<button type="button" data-all-trails>All trails ${icon('arrow-right',16)}</button>`}
  </nav>`
}

export function recordFigure(x, e) {
  if (x.area) {
    const [homes, people] = x.area.counts
    const values = x.area.wards || x.children.map(child => child.area.counts)
    const high = Math.max(1, ...values.map(counts => counts[1]))
    const units = x.area.wards ? 'wards' : x.parent ? 'local levels' : 'districts'
    return `<div class="censusFigure">
      <svg class="miniBars" viewBox="0 0 ${values.length * 10} 100" preserveAspectRatio="none" aria-hidden="true">${values.map(([, n], i) => {
        const height = Math.max(1, Math.round(100 * n / high))
        return `<rect x="${10*i}" y="${100-height}" width="8.5" height="${height}" />`
      }).join('')}</svg>
      <small>Population across ${values.length} ${units}</small>
      <strong>${people.toLocaleString('en-US')}</strong>
      <small>people · ${homes.toLocaleString('en-US')} households</small>
    </div>`
  }
  if (x.r?.category === 'history' && !x.picture && x.r.year > 0 && String(x.date).includes(String(x.r.year)))
    return `<div class="yearFigure">${e(String(x.r.year))}</div>`
  return ''
}

export function nextTiles(rows, {escape:e, icon}, thumb, title, canChange) {
  function tile(x) {
    const label = x.guide || x.area ? x.label : labels[x.type] || x.label
    const note = x.area ? x.area.counts[1].toLocaleString('en-US') + ' people · 2021 census' :
      x.guide?.source || x.ne || x.date
    const theme = x.area ? 'censusChoice' : x.guide ? 'guideChoice' : x.picture ? 'withArt' : ''
    return `<a href="${e(x.href)}" title="${e(x.title)}" class="nextLink ${theme} ${x.r?.cover ? 'withBook' : ''}">
      ${x.picture ? `<img src="${e(thumb(x.picture))}" alt="" loading="lazy" decoding="async">` : ''}
      <small>${e(label)}</small>
      <span class="nextCopy"><strong>${e(x.title)}</strong>
        ${note ? `<span${x.ne && note === x.ne ? ' lang="ne"' : ''}>${e(String(note))}</span>` : ''}
      </span>${icon('arrow-up-right', 16)}
    </a>`
  }
  return `<div class="nextHead"><h3>${e(title)}</h3>
    ${canChange ? `<button type="button" data-draw-next>More suggestions ${icon('arrow-right', 16)}</button>` : ''}
    </div><div class="nextGrid">${rows.map(tile).join('')}</div>`
}

// One route per stop even when two trails cross. Keep the ordinary collection
// search intact for quoted titles, bare words and partial matches.
export function trailSearch(db, trails, query) {
  if (!trails.length || /["“”]/.test(query)) return
  const key = fold(query)
  const paths = /^(?:reading trails?|all trails|पठन यात्रा|पठन यात्राहरू)$/.test(key)
    ? trails : trails.filter(t => fold(t.title) === key || fold(t.ne) === key)
  if (!paths.length) return
  const found = [...new Set(paths.flatMap(t => t.hrefs))].map(h => db.byHref.get(h)).filter(Boolean)
  const answer = {
    x:{title:paths.length === 1 ? paths[0].title : 'Reading trails',
      ne:paths.length === 1 ? paths[0].ne : 'पठन यात्रा', href:'#explore'},
    text:paths.length === 1 ? paths[0].intro :
      'Follow a question across the archive. Start at any numbered stop, then open a connected record or go back to pick another trail.',
    source:paths.length + (paths.length === 1 ? ' trail' : ' trails') + ' · ' + found.length + ' records',
  }
  return {paths, found, answer, people:[], terms:'', filtered:'trails'}
}

// The answer frame is smaller and more selective than the result list.
// A number in a newspaper or a museum accession is not context for a helpline.
export function answerContext(db, trails, lookup, query, seed) {
  const {found, answer, paths} = lookup
  const lead = answer?.x || found[0]
  if (!lead) return {related:[]}
  const anchor = db.byHref.get(lead.href)
  const linked = trails.filter(t => t.hrefs.includes(lead.href)).flatMap(t => t.hrefs)
    .map(h => db.byHref.get(h)).filter(x => x && x.href !== lead.href)
  const rank = (q, seen = []) => recommend(db, {query:q, anchors:anchor ? [anchor] : [], seen, seed, limit:18})
  const unique = rows => [...new Map(rows.filter(Boolean).map(x => [x.href,x])).values()]
  if (paths) return {related:[], context:found, overview:true}
  if (lead.area) {
    const nearby = lead.parent?.children || lead.children || []
    const related = unique([lead.parent,...linked,...nearby.filter(x => x !== anchor)])
    return {related, context:found.filter(x => x.area), overview:true}
  }
  if (lead.guide) {
    const related = unique([...rank('').filter(x => x.guide), ...linked.filter(x => x.guide)])
    return {related, context:found.filter(x => x === anchor || related.includes(x)), overview:true}
  }
  if (lead.href === '#atlas') {
    const related = ['#record/guide-nepal-osm-downloads','#record/source-hdx'].map(h => db.byHref.get(h)).filter(Boolean)
    return {related, context:found, overview:true}
  }
  if (['#guide','#sources'].includes(lead.href)) return {related:found.slice(0,8), context:found, overview:true}
  return {related:rank(query,found.map(x => x.href))}
}
