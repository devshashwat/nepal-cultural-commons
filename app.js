import { getArchive, normalize, topics } from './catalog.js'

const $ = (s) => document.querySelector(s)
const $$ = (s) => Array.from(document.querySelectorAll(s))
const main = $('#content'),
  entry = $('#entry'),
  filters = $('#filters'),
  player = $('#player'),
  query = $('#query')
const github = 'https://github.com/devshashwat/nepal-cultural-commons'
const escape = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icon = (name, size = 19) =>
  `<svg aria-hidden="true" class="icon" width="${size}" height="${size}"><use href="assets/icons.svg#${name}"/></svg>`
const link = (label, url) =>
  `<a href="${escape(url)}" target="_blank" rel="noopener">${escape(label)} ${icon('arrow-up-right', 15)}</a>`
const minutes = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const waveform = [4, 9, 13, 6, 16, 23, 11, 5, 12, 19, 9, 6, 12, 22, 17, 8, 14, 6, 4]
  .map((h) => `<i style="height:${h}px"></i>`)
  .join('')
let archive,
  page,
  atlasCleanup,
  notice,
  activeTrack = -1,
  focusFrom,
  modalDepth = 0
let current = 'all',
  view = 'tiles',
  limit = 12
const defaults = () => ({ sort: 'featured', format: 'any', region: '' })
let options = defaults()
let saved = new Set()
try {
  saved = new Set(JSON.parse(localStorage.getItem('nepal.archive.saved') || '[]'))
} catch {}
const record = (id) => archive.records.find((x) => x.id === id)
const stateIsDefault = () => Object.keys(options).every((k) => options[k] === defaults()[k])
const toast = (msg) => {
  clearTimeout(notice)
  $('#toast').textContent = msg
  notice = setTimeout(() => ($('#toast').textContent = ''), 3000)
}
function bookmark(r) {
  return `<button class="bookmark" data-save="${r.id}" aria-pressed="${saved.has(r.id)}" aria-label="Save ${escape(r.title)}" title="Save entry">${icon('bookmark', 17)}</button>`
}
function syncSaved() {
  $('#savedCount').textContent = saved.size || ''
  $$('[data-save]').forEach((b) => {
    const on = saved.has(b.dataset.save)
    b.setAttribute('aria-pressed', on)
    b.title = on ? 'Remove from saved' : 'Save entry'
  })
}
function toggleSave(id) {
  if (saved.has(id)) saved.delete(id)
  else saved.add(id)
  try {
    localStorage.setItem('nepal.archive.saved', JSON.stringify([...saved]))
    toast(saved.has(id) ? 'Entry saved on this device' : 'Removed from saved')
  } catch {
    toast('Changes will last for this session only')
  }
  if (page === 'saved') showResults()
  syncSaved()
}
function renderPreview() {
  const track = archive.clips[0]
  $('#preview').innerHTML =
    `<button class="sampler" data-play="0" aria-label="Play sarangi recording" title="${escape(track.title)}"><span class="circle">${icon('play', 16)}</span><span>Sarangi</span><span class="wave">${waveform}</span><small>${minutes(track.duration)}</small></button>`
}
function syncPlayer() {
  $$('[data-play]').forEach((b) => {
    const selected = Number(b.dataset.play) === activeTrack
    const playing = selected && !player.paused
    b.querySelector('.circle').innerHTML = icon(playing ? 'pause' : 'play', 16)
    const title = archive.clips[b.dataset.play].title
    b.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + title)
    b.classList.toggle('playing', playing)
  })
}
function syncTime() {
  if (activeTrack < 0) return
  $$('.progress').forEach((p) => {
    const c = archive.clips[p.dataset.track]
    const t = Number(p.dataset.track) === activeTrack ? player.currentTime : 0
    p.querySelector('input').value = t
    p.querySelector('time').textContent =
      minutes(t) + ' / ' + minutes(c.duration || c.duration_seconds)
  })
  const label = $('#preview small')
  if (label)
    label.textContent = minutes(
      activeTrack === 0 && !player.ended && player.currentTime > 0
        ? player.currentTime
        : archive.clips[0].duration,
    )
}
function play(i, t) {
  if (i === activeTrack && !player.paused && t === undefined) {
    player.pause()
    return
  }
  if (i !== activeTrack) {
    player.pause()
    activeTrack = i
    player.src = archive.clips[i].file
  }
  if (t !== undefined) player.currentTime = t
  player.play().catch((e) => {
    if (e.name !== 'AbortError')
      toast('Unable to play this recording. Open the source for the original.')
  })
}
function stop() {
  player.pause()
  activeTrack = -1
  player.removeAttribute('src')
  player.load()
  syncPlayer()
}
player.onplaying = player.onpause = player.onended = syncPlayer
player.ontimeupdate = syncTime
function credit(m) {
  return `<span class="credit">${link(m.originalTitle || m.title, m.source)} · ${escape(m.author)} · ${link(m.license, m.licenseUrl)}${m.changes ? ' · ' + escape(m.changes) : ''}</span>`
}
function sound(c) {
  const i = archive.clips.indexOf(c),
    dur = c.duration || c.duration_seconds
  return `<section class="recording"><div class="player"><button class="listen" data-play="${i}" aria-label="Play ${escape(c.title)}"><span class="circle">${icon('play', 16)}</span></button><div><h3>${escape(c.title)}</h3>
 <div class="progress" data-track="${i}"><input type="range" aria-label="Seek in ${escape(c.title)}" min="0" max="${dur}" step=".01" value="0"><time>0:00 / ${minutes(dur)}</time></div></div></div>
 ${c.duration ? `<p>${escape(c.description)}</p>` : ''}${credit(c)}</section>`
}
function heading(title, text) {
  return `<div class="heading"><h1>${title}</h1><p>${text}</p></div>`
}
function sounds() {
  main.innerHTML =
    heading(
      'Sound Library',
      'Five music recordings and two spoken place names. Select a title to explore its cultural context.',
    ) +
    archive.clips
      .map((c, i) => {
        const r = archive.records.find((x) => x.audio === c)
        return (
          (i === 5 ? '<h2 class="sub">Place names</h2>' : '') +
          `<article class="track"><a href="#entry/${r.id}">${artwork(r)}<strong>${escape(r.title)} ${icon('arrow-right', 16)}</strong></a>${sound(c)}</article>`
        )
      })
      .join('')
  syncPlayer()
  syncTime()
}
function artwork(r) {
  const m = r.images[0]
  return m
    ? `<img class="photo" loading="lazy" src="${escape(m.file)}" alt="${escape(m.description)}">`
    : `<span class="typeArt">${icon(topics[r.category][1], 44)}</span>`
}
function card(r) {
  const category = topics[r.category]
  return `<article class="card ${r.category} ${r.images.length ? '' : 'textcard'}" data-key="${r.id}">
 <a href="#entry/${r.id}" class="open">
 <div class="cover">${artwork(r)}${r.audio ? `<span class="cliptag">${icon('headphones', 14)} ${minutes(r.audio.duration || r.audio.duration_seconds)}</span>` : ''}</div>
 <div class="copy"><small class="kicker">${icon(category[1], 16)} ${r.doi ? 'Journal article' : category[2]}</small>
 <h3>${escape(r.title)}</h3>
 ${r.ne ? `<div class="ne" lang="ne">${escape(r.ne)}</div>` : ''}
 <p>${escape(r.description)}</p></div>
 </a>${bookmark(r)}</article>`
}
function db() {
  return archive.records.filter((r) =>
    page === 'research' ? !!r.doi : page === 'saved' ? saved.has(r.id) : true,
  )
}
function controls() {
  const explore = page === 'explore'
  const title = explore
    ? 'Explore the archive'
    : page === 'saved'
      ? 'Saved entries'
      : 'Research library'
  main.innerHTML = `<div class="titlebar"><div><${explore ? 'h2' : 'h1'} id="resultTitle">${title}</${explore ? 'h2' : 'h1'}> <span id="count" aria-live="polite"></span></div>
 <div class="actions"><button id="filter" aria-label="Filters" aria-haspopup="dialog">${icon('filters', 18)} <span>Filters</span></button>
 <div class="layout"><button data-view="tiles" title="Grid view" aria-label="Grid view">${icon('tiles', 18)}</button><button data-view="list" title="List view" aria-label="List view">${icon('list', 20)}</button></div>
 </div></div>
 ${explore ? '' : `<p class="hint">${page === 'saved' ? 'Your reading list is stored in this browser.' : 'Nepal studies from the Dhaulagiri Journal of Sociology and Anthropology. Open a citation to follow its DOI.'}</p><label class="smallsearch">${icon('search')}<input type="search" aria-label="Search within this collection" id="local" placeholder="${page === 'research' ? 'Search papers, authors, years…' : 'Search saved entries…'}"></label>`}
 ${
   page !== 'research'
     ? `<div id="categories" aria-label="Topics">${Object.entries(topics)
         .map(
           ([id, [title, symbol]]) =>
             `<button data-category="${id}">${icon(symbol, 18)}${title}</button>`,
         )
         .join('')}</div>`
     : ''
 }
 <div id="applied"></div><div id="results"></div><div id="more"></div>`
  if (!explore) $('#local').oninput = resetLimit
  $('#filter').onclick = openFilters
  showResults()
}
function resetLimit() {
  limit = 12
  showResults()
}
function clearFilters() {
  options = defaults()
  current = 'all'
  query.value = ''
  if ($('#local')) $('#local').value = ''
  resetLimit()
}
function showResults() {
  const q = normalize(($('#local') || query).value)
  const { format, region, sort } = options
  let rows = db().filter(
    (r) =>
      (current === 'all' || r.category === current) &&
      (!q || q.split(' ').every((word) => r.search.includes(word))) &&
      (!region || r.region === region || r.province === region) &&
      (format === 'any' ||
        (format === 'audio' && r.audio) ||
        (format === 'photo' && r.images.length) ||
        (format === 'guide' && r.guide) ||
        (format === 'paper' && r.doi)),
  )
  if (sort === 'az') rows.sort((a, b) => a.title.localeCompare(b.title))
  else if (sort === 'za') rows.sort((a, b) => b.title.localeCompare(a.title))
  else if (sort === 'year') rows.sort((a, b) => (b.year || 0) - (a.year || 0))
  else if (q) {
    const score = (r) =>
      [r.title, r.ne].some((t) => t && normalize(t) === q)
        ? 0
        : [r.title, r.ne].some((t) => t && normalize(t).includes(q))
          ? 1
          : 2
    rows.sort((a, b) => score(a) - score(b))
  }
  $('#count').textContent = rows.length + (rows.length === 1 ? ' entry' : ' entries')
  $$('[data-category]').forEach((b) =>
    b.setAttribute('aria-pressed', b.dataset.category === current),
  )
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view))
  $('#filter').classList.toggle('set', !stateIsDefault())
  $('#applied').innerHTML =
    stateIsDefault() && !q
      ? ''
      : `<div class="activeFilters"><span>${escape([q ? '“' + q + '”' : '', region, format === 'any' ? '' : formats[format], sort === 'featured' ? '' : sorts[sort]].filter(Boolean).join(' · '))}</span> <button data-reset>Clear all ${icon('x', 15)}</button></div>`
  const empty = page === 'saved' && !saved.size
  $('#results').className = rows.length ? view : 'empty'
  $('#results').innerHTML = rows.length
    ? rows.slice(0, limit).map(card).join('')
    : empty
      ? `${icon('bookmark', 32)}<h2>No saved entries yet</h2><p>Use the bookmark on any entry to keep it here.</p><a href="#explore">Explore the archive →</a>`
      : `<h2>No matching entries</h2><p>Try a different spelling or a broader topic.</p><button data-reset>Clear search and filters</button>`
  $('#more').innerHTML =
    rows.length > limit
      ? `<button id="load">Load more ${icon('chevron-down', 17)}</button><small>Showing ${limit} of ${rows.length}</small>`
      : ''
  syncSaved()
}
const formats = {
  any: 'All formats',
  guide: 'Editorial guides',
  audio: 'With audio',
  photo: 'With photographs',
  paper: 'Journal articles',
}
const sorts = {
  featured: 'Featured first',
  az: 'Title A–Z',
  za: 'Title Z–A',
  year: 'Newest papers first',
}
const closeButton = `<button class="close" aria-label="Close" data-close>${icon('x', 22)}</button>`
function openFilters() {
  function select(name, label, choices) {
    return `<label>${label}<select name="${name}">${Object.entries(choices)
      .map(
        ([v, text]) =>
          `<option value="${escape(v)}" ${options[name] === v ? 'selected' : ''}>${escape(text)}</option>`,
      )
      .join('')}</select></label>`
  }
  const regions = [
    ...new Set(
      db()
        .flatMap((r) => [r.region, r.province])
        .filter(Boolean),
    ),
  ].sort()
  filters.innerHTML = `${closeButton}<form><h2 id="filtertitle">Filters</h2>
 ${select('sort', 'Sort by', sorts)}
 ${page === 'research' ? '' : select('format', 'Entry format', formats)}
 ${regions.length ? select('region', 'Location mentioned', { '': 'All locations', ...Object.fromEntries(regions.map((x) => [x, x])) }) : ''}
 <div><button type="button" id="defaults">Reset filters</button><button class="primary">Apply filters</button></div></form>`
  filters.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    options = { ...defaults(), ...Object.fromEntries(new FormData(e.target)) }
    filters.close()
    resetLimit()
  }
  $('#defaults').onclick = () => {
    options = defaults()
    filters.close()
    resetLimit()
  }
  filters.showModal()
}
function related(r) {
  const candidates = archive.records.filter((a) => a.id !== r.id)
  const key = r.title.replace('Nepalese ', '').toLowerCase()
  function score(a) {
    if (a.title === r.title) return 8
    if (r.links?.includes(a.id) || a.links?.includes(r.id)) return 6
    if (
      r.tags.some((t) => normalize(t) === normalize(a.title)) ||
      a.tags.some((t) => normalize(t) === key)
    )
      return 5
    if (key.length > 3 && key !== 'nepal' && a.search.includes(key)) return 4
    if (a.title.length > 3 && a.title !== 'Nepal' && r.search.includes(normalize(a.title))) return 3
    return 0
  }
  return candidates
    .map((a) => [a, score(a)])
    .filter(([, s]) => s)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(
      ([a]) =>
        `<a href="#entry/${a.id}">${escape(a.title)} <small>${topics[a.category][2]}</small>${icon('arrow-right', 16)}</a>`,
    )
    .join('')
}
function showEntry(r) {
  if (!r) {
    location.hash = 'explore'
    return
  }
  if (!entry.open) focusFrom = document.activeElement
  const [first, ...others] = r.images
  const connections = related(r)
  const details = r.claims
    ?.map((c) => `<li>${link(c.predicate, c.url)} · ${escape(c.value)}</li>`)
    .join('')
  entry.innerHTML = `<div class="dialogtools">${bookmark(r)}${closeButton}</div>
 ${first ? `<a class="leadimage" href="${escape(first.file)}" target="_blank" rel="noopener">${artwork(r)}</a>` : ''}
 <div class="story">
 <small class="kicker">${icon(topics[r.category][1], 17)} ${r.doi ? 'Journal article' : topics[r.category][2]}</small>
 <h2 id="entrytitle">${escape(r.title)}</h2>
 ${r.ne ? `<span class="ne" lang="ne">${escape(r.ne)}</span>` : ''}
 ${r.region ? `<p class="location">${icon('map-pin', 16)} ${escape(r.region)}</p>` : ''}
 <p>${escape(r.description)}</p>
 ${r.descriptionNe ? `<p lang="ne">${escape(r.descriptionNe)}</p>` : ''}
 ${r.audio ? sound(r.audio) : ''}
 ${r.doi ? `<p class="read"> ${link('Open article on the journal website', 'https://doi.org/' + r.doi)}</p>` : ''}
 ${others.map((m) => `<figure><a href="${escape(m.file)}" target="_blank" rel="noopener"><img src="${escape(m.file)}" alt="${escape(m.description)}"></a><figcaption>${escape(m.description)}</figcaption></figure>`).join('')}
 ${connections ? `<h3>Related entries</h3><div class="related">${connections}</div>` : ''}
 <h3>Sources &amp; credits</h3>
 <ul>${r.sources.map((s) => `<li>${link(s.label, s.url)}</li>`).join('')}</ul>
 ${r.images.map(credit).join('')}
 ${details ? `<details><summary>Additional Wikidata fields</summary><ul>${details}</ul></details>` : ''}
 <div class="storyfoot"><button id="copy">${icon('link-2', 17)} Copy link</button>${link('Suggest a correction', github + '/issues/new?title=' + encodeURIComponent('Correction · ' + r.title))}</div></div>`
  if (!entry.open) entry.showModal()
  entry.scrollTop = 0
  entry.querySelector('[data-close]').focus({ preventScroll: true })
  document.title = r.title + ' · Nepal Archive'
  $('#copy').onclick = async (e) => {
    try {
      await navigator.clipboard.writeText(location.href)
      e.target.closest('button').textContent = 'Link copied'
    } catch {
      window.prompt('Copy this address', location.href)
    }
  }
  syncPlayer()
  syncTime()
  syncSaved()
}

function about() {
  main.innerHTML =
    heading(
      'About Nepal Archive',
      'An independent, open-source collection about the people and cultural life of Nepal.',
    ) +
    `
 <div class="essay">
 <h2>Reading the collection</h2>
 <p>Start with a <a href="#entry/Q1277626">community</a>, listen to the <a href="#sounds">sound library</a> or follow a place on the <a href="#atlas">map</a>. Try a word in English or Nepali, such as <a href="#entry/Q6726202">मादल</a>. Entries link to sources and to related records.</p>
 <p>The collection includes ${archive.records.filter((r) => r.category === 'community').length} community profiles, ${archive.records.filter((r) => r.category === 'language').length} language and script guides, and ${archive.records.filter((r) => r.doi).length} scholarly citations. Many topics and perspectives are still missing. These editorial introductions await community and specialist review. A location refers to the example discussed. It does not define the boundaries of a community or the reach of a language.</p>
 <h2>Sources and reuse</h2>
 <p>Browse the <a href="#sources">source directory</a> or <button id="download">download the catalogue as JSON ${icon('download', 16)}</button>. Selected Wikidata records, geographic data, source descriptions and earlier media come from ${link('Nepal Cultural Commons', github + '/tree/27a03043ab755e48ff20169f6dde1a716baef277')}. Bibliographic metadata comes from ${link('Crossref', 'https://api.crossref.org/journals/1994-2672/works')}.</p>
 <p>Original code uses ${link('Apache 2.0', 'LICENSE')}. Original catalogue text and structured metadata use ${link('CC0', 'https://creativecommons.org/publicdomain/zero/1.0/')}. The header is an AI-generated illustration. Photographs and recordings retain the licenses listed below. Reuse of linked articles and websites is governed by their publishers. Ask before reusing material in ways that could misrepresent people or disregard cultural protocols.</p>
 <h2>Contribute or correct an entry</h2><p>Propose a source, another interpretation or a correction on ${link('GitHub', github + '/issues/new')}. To request removal, identify the public entry and ask for it to be withheld. Keep sensitive information, private correspondence and restricted knowledge out of public issues.</p>
 <details><summary>Photograph and recording credits</summary>${[...archive.images, ...archive.clips].map((m) => `<p>${escape(m.description)}</p>${credit(m)}`).join('')}</details>
 <p>${link('Full attribution and licenses', github + '/blob/gh-pages/NOTICE.md')}</p></div>`
  $('#download').onclick = () => {
    const a = document.createElement('a')
    const data = archive.records.map(({ rank, search, images, audio, ...rest }) => ({
      ...rest,
      photoSources: images.map((m) => m.source),
      recordingSource: audio?.source,
    }))
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    a.download = 'nepal-archive.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
}
function sources() {
  main.innerHTML =
    heading(
      'Source directory',
      'Collections, publications and research tools for exploring Nepal. Each provider sets its own access and reuse terms.',
    ) +
    `<div class="directory">${archive.sources.map((s) => `<article><h3>${link(s.name, s.url)}</h3><p>${escape(s.coverage)}</p><small>${escape(s.license)}</small></article>`).join('')}</div>`
}
async function route() {
  const [target, id] = location.hash.slice(1).split('/')
  if (target === 'entry' && page) {
    stop()
    modalDepth = history.state?.depth || 0
    showEntry(record(id))
    return
  }
  if (entry.open) {
    stop()
    entry.close()
    focusFrom?.focus?.({ preventScroll: true })
    document.title = 'Nepal Archive · Anthropology of Nepal'
    modalDepth = 0
    if (page === (target || 'explore')) {
      syncTime()
      return
    }
  }
  atlasCleanup?.()
  atlasCleanup = null
  page = ['research', 'atlas', 'sounds', 'about', 'saved', 'sources'].includes(target)
    ? target
    : 'explore'
  current = 'all'
  options = defaults()
  view = page === 'research' ? 'list' : 'tiles'
  limit = 12
  query.value = ''
  document.title = 'Nepal Archive · Anthropology of Nepal'
  $('#hero').hidden = page !== 'explore'
  main.className = 'wrap ' + page
  $$('header a').forEach((a) => {
    if (a.hash === '#' + page) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  stop()
  window.scrollTo(0, 0)
  if (page === 'atlas') {
    main.innerHTML = '<p class="loading">Loading the map…</p>'
    const { renderAtlas } = await import('./atlas.js')
    if (page === 'atlas') atlasCleanup = renderAtlas(main, archive.records)
  } else if (page === 'sounds') sounds()
  else if (page === 'about') about()
  else if (page === 'sources') sources()
  else controls()
  if (target === 'entry') {
    modalDepth = history.state?.depth || 0
    showEntry(record(id))
  }
}
function closeEntry() {
  if (modalDepth) history.go(-modalDepth)
  else {
    history.replaceState(null, '', '#' + page)
    route()
  }
}
function menu(open) {
  $('#menu').setAttribute('aria-expanded', open)
  $('#nav').classList.toggle('expanded', open)
  $('#menu').innerHTML = icon(open ? 'x' : 'menu', 24)
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (button?.id === 'menu') {
    menu(!$('#nav').classList.contains('expanded'))
    return
  }
  if ($('#nav').classList.contains('expanded')) menu(false)
  const a = e.target.closest('a')
  if (
    a &&
    a.getAttribute('href')?.startsWith('#entry/') &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.shiftKey
  ) {
    e.preventDefault()
    history.pushState({ depth: modalDepth + 1 }, '', a.hash)
    route()
    return
  }
  if (a && a.hash === '#explore' && page === 'explore' && !entry.open) {
    e.preventDefault()
    clearFilters()
    window.scrollTo(0, 0)
  }
  if (!button) return
  const d = button.dataset
  if (d.category) {
    current = d.category
    resetLimit()
  }
  if (d.view) {
    view = d.view
    showResults()
  }
  if (d.save) toggleSave(d.save)
  if (d.play !== undefined) play(+d.play)
  if ('reset' in d) clearFilters()
  if ('close' in d) entry.open ? closeEntry() : filters.close()
  if (button.id === 'load') {
    const prev = limit
    limit += 12
    showResults()
    $$('.card .open')[prev]?.focus({ preventScroll: true })
  }
})
document.addEventListener('input', (e) => {
  const p = e.target.closest('.progress')
  if (p) play(+p.dataset.track, +e.target.value)
})
entry.oncancel = (e) => {
  e.preventDefault()
  closeEntry()
}
for (const dialog of [entry, filters])
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return
    const b = dialog.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      dialog === entry ? closeEntry() : dialog.close()
  })
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') menu(false)
  if (
    e.key === '/' &&
    !e.metaKey &&
    !e.ctrlKey &&
    !entry.open &&
    !filters.open &&
    e.target.tagName !== 'INPUT'
  ) {
    e.preventDefault()
    if ($('#local')) $('#local').focus()
    else {
      if (page !== 'explore') {
        history.pushState(null, '', '#explore')
        route()
      }
      query.focus()
    }
  }
})
$('#search').onsubmit = (e) => {
  e.preventDefault()
  query.blur()
  main.scrollIntoView({ behavior: 'smooth' })
}
query.oninput = () => {
  if (page === 'explore') resetLimit()
}
$$('[data-icon]').forEach(
  (el) => (el.outerHTML = icon(el.dataset.icon, el.dataset.icon === 'search' ? 22 : 20)),
)
getArchive()
  .then((data) => {
    archive = data
    saved = new Set([...saved].filter((id) => record(id)))
    renderPreview()
    syncSaved()
    window.onpopstate = route
    return route()
  })
  .catch((error) => {
    console.error(error)
    main.innerHTML =
      '<div class="empty"><h2>Unable to open the collection</h2><a href="">Reload this page</a></div>'
  })
