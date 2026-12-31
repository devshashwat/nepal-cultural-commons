import { playMotion, canMove } from './motion.js?v=1'
import { fromLens, visual, viewParams, viewRoute } from './views.js?v=glide1'
import { sections } from './guide.js'
import { createDock } from './dock.js?v=glide1'
import { createDashboard } from './dashboard.js?v=glide1'
import { citation, ris } from './citations.js'
import { handleToolNavigation } from './dialogs.js?v=glide1'
import { inspectImage } from './viewer.js?v=glide1'
import { shareURL, shareDialog, currentRoute, routeURL, scanURL } from './library.js?v=glide1'
import { getArchive, normalize } from './catalog.js?v=archive2'

const $ = (s) => document.querySelector(s)
const $$ = (s) => Array.from(document.querySelectorAll(s))
const query = $('#query')
const dock = createDock()
const erase = $('#erase')
const player = $('#player')
const github = 'https://github.com/devshashwat/nepal-cultural-commons'

const escape = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icon = (name, size = 19) =>
  `<svg aria-hidden="true" class="icon" width="${size}" height="${size}"><use href="assets/icons.svg?v=thread1#${name}"/></svg>`
const link = (label, url) =>
  `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ${icon('arrow-up-right', 15)}</a>`
const minutes = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const isCulture = (r) =>
  ['community', 'art', 'place', 'language', 'music', 'festival'].includes(r.category)

let archive
let dashboard
let notice
let activeTrack = -1
let booted = false
const saved = new Set()
const recordsById = new Map()
const record = (id) => recordsById.get(id)

const LENS_SET = new Set([
  ...Object.keys(sections),
  'explore',
  'books',
  'artifacts',
  'history',
  'communities',
  'atlas',
  'stories',
  'readings',
  'sounds',
  'research',
  'collections',
  'culture',
  'all',
  'saved',
  'sources',
  'about',
])

const toast = (msg) => {
  clearTimeout(notice)
  $('#toast').textContent = msg
  notice = setTimeout(() => ($('#toast').textContent = ''), 3000)
}

function loadSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem('nepal.archive.saved'))
    if (Array.isArray(ids)) {
      // Legacy record IDs resolve immediately. Other routes need the full catalogue.
      for (const id of ids) {
        if (recordsById.has(id) ||
            (typeof id === 'string' && /^#(?:communities|stories|study|record)\/[a-z0-9_/-]+$/i.test(id)))
          saved.add(id)
      }
    }
  } catch {
    // Bookmarks remain available in memory when storage is blocked.
  }
}

function bookmark(r) {
  return `<button type="button" class="bookmark" data-save="${escape(r.id)}" aria-pressed="${saved.has(r.id)}" aria-label="Save ${escape(r.title)}" title="Save entry">${icon('bookmark', 17)}</button>`
}

function syncSaved() {
  for (const id of saved) {
    if (!record(id) && dashboard?.hasSavedRoute(id) === false) saved.delete(id)
  }
  const sc = $('#savedCount')
  if (sc) sc.textContent = saved.size || ''
  const dot = $('.savedDot')
  if (dot) dot.hidden = !saved.size
  $$('[data-save]').forEach((b) => {
    const on = saved.has(b.dataset.save)
    b.setAttribute('aria-pressed', on)
    b.title = on ? 'Remove from saved' : 'Save entry'
  })
}

function toggleSave(id) {
  if (!record(id) && !dashboard?.hasSavedRoute(id)) return
  if (saved.has(id)) saved.delete(id)
  else saved.add(id)
  try {
    localStorage.setItem('nepal.archive.saved', JSON.stringify([...saved]))
    toast(saved.has(id) ? 'Saved to your reading list' : 'Removed from saved')
  } catch {
    toast('Changes will last for this session only')
  }
  dashboard?.refreshSaved()
  syncSaved()
}

function syncPlayer() {
  $$('[data-play]').forEach((b) => {
    const selected = Number(b.dataset.play) === activeTrack
    const playing = selected && !player.paused
    const circle = b.querySelector('.circle')
    if (circle && b.classList.contains('playing') !== playing) {
      circle.innerHTML = icon(playing ? 'pause' : 'play', 16)
      playMotion(circle, [{scale:.9, opacity:.7},{scale:1,opacity:1}], {duration:180}, 'audio')
    }
    const clip = archive?.clips[b.dataset.play]
    if (clip) b.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + clip.title)
    b.classList.toggle('playing', playing)
  })
}

function syncTime() {
  if (activeTrack < 0 || !archive) return
  $$('.trackTile').forEach((button) => {
    const i = Number(button.dataset.play)
    const clip = archive.clips[i]
    const duration = clip.duration || clip.duration_seconds
    const elapsed = i === activeTrack && !player.ended ? player.currentTime : 0
    const bars = button.querySelector('.soundWave').children
    const point = Math.round(bars.length * elapsed / duration)
    if (button.dataset.point !== String(point)) {
      button.dataset.point = String(point)
      button.classList.toggle('started', elapsed > 0)
      for (let j = 0; j < bars.length; j++) bars[j].classList.toggle('past', j < point)
    }
    const label = button.querySelector('.trackDur')
    const remaining = minutes(Math.max(0, duration - elapsed))
    if (label.textContent !== remaining) label.textContent = remaining
  })
  $$('.progress').forEach((p) => {
    const c = archive.clips[p.dataset.track]
    if (!c) return
    const t = Number(p.dataset.track) === activeTrack ? player.currentTime : 0
    const input = p.querySelector('input')
    const time = p.querySelector('time')
    if (input) input.value = t
    if (time) time.textContent = minutes(t) + ' / ' + minutes(c.duration || c.duration_seconds)
  })
}

function play(i, t) {
  const clip = archive?.clips[i]
  if (!clip) return
  if (i === activeTrack && !player.paused && t === undefined) {
    player.pause()
    return
  }
  if (i !== activeTrack) {
    player.pause()
    activeTrack = i
    player.src = clip.file
  }
  if (t !== undefined) player.currentTime = t
  player.play().catch((e) => {
    if (e.name !== 'AbortError') {
      toast('Unable to play this recording. Open the source for the original.')
    }
  })
}

player.onplaying = player.onpause = player.onended = () => {
  syncPlayer()
  syncTime()
}
player.ontimeupdate = syncTime

function credit(m) {
  return `<span class="credit">${link(m.originalTitle || m.title, m.source)} · ${escape(m.author)} · ${link(m.license, m.licenseUrl)}${m.changes ? ' · ' + escape(m.changes) : ''}</span>`
}

function sound(c) {
  const i = archive.clips.indexOf(c)
  const dur = c.duration || c.duration_seconds
  return `<section class="recording"><div class="player"><button type="button" class="listen" data-play="${i}" aria-label="Play ${escape(c.title)}"><span class="circle">${icon('play', 16)}</span></button><div><h3>${escape(c.title)}</h3>
 <div class="progress" data-track="${i}"><input type="range" aria-label="Seek in ${escape(c.title)}" min="0" max="${escape(dur)}" step=".01" value="0"><time>0:00 / ${minutes(dur)}</time></div></div></div>
 ${c.duration ? `<p>${escape(c.description)}</p>` : ''}${credit(c)}</section>`
}

function relatedRecords(r) {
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
    if (['book', 'history', 'artifact'].includes(r.category)) {
      const shared = r.tags.filter(
        (t) => t.length > 3 && t !== r.genre && a.tags.some((n) => normalize(n) === normalize(t)),
      )
      if (shared.length) return shared.length > 1 ? 2.5 : 2
      if (a.category === r.category && r.category === 'artifact' && a.type === r.type) return 1
      if (a.category === r.category && r.category === 'book' && a.genre === r.genre) return 1
    }
    return 0
  }
  return candidates
    .map((a) => [a, score(a)])
    .filter(([, s]) => s)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([a]) => a)
}

function readingPath(community) {
  return '#readings/' + community.title.toLowerCase().replaceAll(' ', '-')
}

function readingCard(c) {
  const book = record('book-' + c.book)
  if (!book) return ''
  const locator = c.page ? 'p. ' + c.page : c.section
  return `<div class="passage">
   <a class="passageEdition" href="#entry/${escape(book.id)}">
     <img src="${escape(book.cover.file)}" alt="" loading="lazy">
     <span><strong>${escape(book.title)}</strong>
     <span>${escape(c.by || book.authors.join(', '))} · ${book.year}</span></span>
   </a>
   <p>${escape(c.note)}</p>
   <a class="scanJump" href="${escape(scanURL(book, c.scan))}" data-edition="${escape(book.id)}" data-scan="${c.scan}"
    aria-label="${escape('Open ' + locator + ' · scan ' + c.scan + ' of ' + book.title)}">${icon('book-open', 17)}${escape(locator)} · Scan ${c.scan}${icon('arrow-right', 16)}</a>
   </div>`
}

function readingNote(note, community) {
  const other = note.communities.filter((id) => id !== community.id)
  return `<article class="readingNote">
    <h3>${escape(note.title)}</h3>
    <p>${escape(note.finding)}</p>
    <div class="passages">${note.citations.map(readingCard).join('')}</div>
    <div class="readingFoot">
    ${other.map((id) => `<a href="#entry/${escape(id)}">Also in ${escape(record(id).title)} ${icon('arrow-right', 14)}</a>`).join('')}
    ${link('Suggest a correction', github + '/issues/new?title=' + encodeURIComponent('Reading · ' + note.title) + '&body=' + encodeURIComponent('Reading: ' + routeURL(readingPath(community)) + '\n\nSuggested change:\n\nSource and page:\n'))}</div>
  </article>`
}

function profileReadings(r) {
  if (!r.readings) return ''
  if (r.category === 'book') {
    return `<section class="citedIn"><h3>Community readings citing this edition</h3>
     <div class="citedInGrid">${r.readings
       .map((note) => {
         const cit = note.citations.find((c) => 'book-' + c.book === r.id)
         const groups = note.communities.map(record).filter(Boolean)
         return `<a class="citedInCard" href="${readingPath(groups[0])}"><span>${escape(groups.map((g) => g.title).join(' & '))} · ${escape(cit.section || 'p. ' + cit.page)}</span><strong>${escape(note.title)}</strong>${icon('arrow-right', 15)}</a>`
       })
       .join('')}</div></section>`
  }
  return `<section class="profileNotes"><h3>Community readings</h3>
    <p>Compare the passages below. Each citation opens the scan directly inside this tile.</p>
    ${r.readings.map((n) => readingNote(n, r)).join('')}</section>`
}

function download(text, ext, type) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }))
  a.download = 'the-nepal-archive.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

async function handleSavedExport(mode, rows) {
  if (!rows.length) return
  const savedURL = (row) => row.href ? routeURL(row.href) : shareURL(row)
  if (mode === 'ris') {
    download(
      rows.map((r) => ris(r, savedURL)).join('\r\n'),
      'ris',
      'application/x-research-info-systems',
    )
    toast(`Exported ${rows.length} RIS citations`)
    return
  }
  const text = rows.map((r) => citation(r, savedURL)).join('\n\n')
  try {
    await navigator.clipboard.writeText(text)
    toast(`Copied ${rows.length} ${rows.length === 1 ? 'citation' : 'citations'}`)
  } catch {
    download(text, 'txt', 'text/plain')
  }
}

function handleAboutAction(kind) {
  if (kind === 'forget') {
    if (
      !window.confirm(
        'Remove The Nepal Archive bookmarks and reading progress from this browser? You cannot undo this.',
      )
    )
      return
    try {
      for (const r of archive.records) if (r.reader) localStorage.removeItem('nepal.read.' + r.id)
      localStorage.removeItem('nepal.archive.saved')
      saved.clear()
      syncSaved()
      dashboard?.refreshSaved()
      toast('Bookmarks and reading progress cleared')
    } catch {
      toast('Browser storage is unavailable')
    }
  } else if (kind === 'download') {
    const data = archive.records.map(({ rank, search, images, audio, ...rest }) => ({
      ...rest,
      photoSources: images.map((m) => m.source),
      recordingSource: audio?.source,
    }))
    download(JSON.stringify(data, null, 2), 'json', 'application/json')
  }
}

function parseTileRoute(rawHash = currentRoute()) {
  const raw = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash
  const qIdx = raw.indexOf('?')
  const pathPart = qIdx >= 0 ? raw.slice(0, qIdx) : raw
  const queryPart = qIdx >= 0 ? raw.slice(qIdx + 1) : ''

  if (pathPart === 'entry' || pathPart.startsWith('entry/')) {
    const item = record(pathPart.slice(6))
    if (!item) return { kind: 'lens', lens: 'explore' }
    const scanParam = new URLSearchParams(location.search).get('scan')
    const scan =
      item?.scan && /^[1-9]\d{0,3}$/.test(scanParam) && Number(scanParam) <= item.scan.pages
        ? Number(scanParam)
        : null
    return {
      kind: 'expand',
      href: '#entry/' + item.id,
      scan,
      lens: item.category === 'book' ? 'books' : undefined,
    }
  }
  if (pathPart.startsWith('communities/') && pathPart.length > 12) {
    const id = pathPart.slice(12)
    if (id === 'research') return { kind: 'lens', lens: 'research' }
    return { kind: 'expand', href: '#communities/' + id, lens: 'communities' }
  }
  if (/^(stories|record|study)\/.+/.test(pathPart)) {
    return {
      kind: 'expand',
      href: '#' + pathPart,
      lens: pathPart.startsWith('record/source-') ? 'sources'
        : pathPart.startsWith('record/guide-') ? 'guide'
        : pathPart.startsWith('record/area-') ? 'areas'
        : pathPart.startsWith('record/dataset-') ? 'datasets' : 'stories',
    }
  }
  if (pathPart === 'artifacts/index') return { kind: 'lens', lens: 'artifacts' }
  if (pathPart === 'history/index') return { kind: 'lens', lens: 'history' }
  if (pathPart === 'history/recent') return { kind: 'lens', lens: 'history-recent' }
  if (pathPart === 'readings' || pathPart.startsWith('readings/')) {
    return { kind: 'lens', lens: 'readings', readingSlug: pathPart.slice(9) || 'all' }
  }
  if (pathPart === 'collections') {
    const params = new URLSearchParams(
      queryPart || (location.pathname.endsWith('/collections/') ? location.search : ''),
    )
    return { kind: 'lens', lens: 'collections', collectionSource: params.get('source') || 'all' }
  }
  if (visual(pathPart)) return {kind:'lens',lens:pathPart,view:viewParams(queryPart)}
  if (LENS_SET.has(pathPart)) return { kind: 'lens', lens: pathPart }
  return { kind: 'lens', lens: 'explore' }
}

function lensHash(activeLens) {
  if (activeLens === 'history-recent') return '#history/recent'
  return '#' + (activeLens || 'explore')
}

function updateActiveNav(activeLens) {
  const target = '#' + (activeLens === 'history-recent' ? 'history' : activeLens)
  $$('.glassDock a[href^="#"]').forEach((a) => {
    if (a.getAttribute('href') === target) a.setAttribute('aria-current', 'true')
    else a.removeAttribute('aria-current')
  })
}

function updateTitle(activeLens, expandedHref) {
  if (expandedHref?.startsWith('#entry/')) {
    const r = record(expandedHref.slice(7))
    if (r) {
      document.title = r.title + ' · The Nepal Archive'
      return
    }
  }
  const names = {
    ...sections,
    gallery: 'Gallery',
    timeline: 'Timeline',
    books: 'Books',
    artifacts: 'Artifacts',
    history: 'History of Nepal',
    'history-recent': 'Recent events',
    communities: 'Communities of Nepal',
    atlas: 'Cultural map',
    stories: 'Archive stories',
    readings: 'Community readings',
    sounds: 'Sound library',
    research: 'Research library',
    collections: 'Linked collections',
    culture: 'Living culture',
    all: 'All entries',
    saved: 'Saved entries',
    sources: 'Source directory',
    about: 'About',
  }
  document.title = names[activeLens]
    ? names[activeLens] + ' · The Nepal Archive'
    : 'The Nepal Archive · Books, artifacts and history of Nepal'
}

function handleRouteChange(change = {}) {
  const st = dashboard.getState()
  if (change.lens) {
    applyLens(change.lens, { push: true, colSource: change.colSource })
    return
  }
  if (change.readingSlug !== undefined) {
    const dest = change.readingSlug ? '#readings/' + change.readingSlug : '#readings'
    history.replaceState({ lens: 'readings', expanded: null }, '', routeURL(dest))
    return
  }
  if (change.colSource !== undefined) {
    const dest = change.colSource ? '#collections?source=' + change.colSource : '#collections'
    history.replaceState({ lens: 'collections', expanded: null }, '', routeURL(dest))
    return
  }
  if (change.expandedHref !== undefined) {
    if (!change.expandedHref && history.state?.fromArchive) {
      if (visual(st.lens) && history.state.depth > 1) history.go(-history.state.depth)
      else history.back()
      return true
    }
    const scanRec =
      change.scan && change.expandedHref?.startsWith('#entry/')
        ? record(change.expandedHref.slice(7))
        : null
    let url = routeURL(change.expandedHref || (visual(st.lens) ? viewRoute(st.lens,st.view) : lensHash(st.lens)))
    try {
      if (scanRec) url = scanURL(scanRec, change.scan)
    } catch {
      // Unknown scan numbers fall back to the edition address.
    }
    if (change.expandedHref) {
      const depth = (history.state?.depth || 0) + (change.replace ? 0 : 1)
      const entry = {lens:st.lens, fromArchive:true, expanded:change.expandedHref,
        trailId:st.trailId, slot:st.slot, depth}
      if (change.replace) history.replaceState(entry, '', url)
      else history.pushState(entry, '', url)
      if (visual(st.lens)) remember()
    } else {
      history.replaceState({ lens: st.lens, expanded: change.expandedHref || null }, '', url)
    }
    updateTitle(st.lens, change.expandedHref)
  }
}

function updateViewURL() {
  const {lens,view} = dashboard.getState()
  if (!visual(lens)) return
  history.replaceState({lens},'',routeURL(viewRoute(lens,view)))
  remember()
}

// View switches keep the search local to this tab. A copied link shares
// the collection and period but never includes a reader's question.
function switchView(next) {
  const state = dashboard.getState()
  cancelPendingSearch()
  remember()
  const q = query.value.trim()
  const view = fromLens(state)
  const browsing = visual(next)
  const scope = view.collection
  const category = q && !['objects','saved'].includes(scope) ? scope : 'all'
  restoreSearch(q)
  dashboard.update({lens:next,q,view,category,resetLimit:true,navigate:true,restoreY:0})
  history.pushState({lens:next},'',routeURL(browsing ? viewRoute(next,view) : lensHash(next)))
  updateActiveNav(next)
  updateTitle(next,null)
  remember()
}

function applyLens(nextLens, { push = false, instant = false, colSource, readSlug } = {}) {
  cancelPendingSearch()
  if (push) remember()
  previous = []
  restoreSearch('')
  const patch = {
    lens: nextLens,
    q: '',
    readingSlug: readSlug || 'all',
    collectionSource: colSource || 'all',
    resetLimit: true,
    animate: false,
    navigate: !instant,
    restoreY: instant ? undefined : 0,
  }
  dashboard.update(patch)
  updateActiveNav(nextLens)
  updateTitle(nextLens, null)
  if (push) {
    const dest =
      nextLens === 'collections' && colSource && colSource !== 'all'
        ? '#collections?source=' + colSource
        : nextLens === 'readings' && readSlug && readSlug !== 'all'
          ? '#readings/' + readSlug
          : lensHash(nextLens)
    history.pushState({ lens: nextLens, expanded: null }, '', routeURL(dest))
  }
}

// Keep private search text in the current history entry, never in shared URLs.
function remember() {
  if (!dashboard || history.state?.tool) return
  const view = { ...dashboard.getState(), draft: !dock.committed, previous }
  history.replaceState({ ...history.state, view, y: window.scrollY }, '')
}

function routeFromLocation({ instant = false } = {}) {
  if (handleToolNavigation()) return
  cancelPendingSearch()
  const parsed = parseTileRoute(currentRoute())
  const restored = history.state?.view
  previous = restored?.previous || []
  const state = dashboard.getState()
  if (parsed.kind === 'expand') {
    const next = restored?.lens || history.state?.lens || parsed.lens || state.lens
    if (state.lens !== next || (restored && (state.q !== restored.q || state.mixSeed !== restored.mixSeed))) {
      restoreSearch(restored?.q || '', restored?.draft)
      dashboard.update({
        ...restored,
        lens: next,
        q: restored?.q || '',
        resetLimit: true,
        animate: false,
      })
    }
    dashboard.openExpanded(parsed.href, {
      scan: parsed.scan,
      instant,
      push: false,
      restoreY: history.state?.y,
      slot: restored?.slot ?? history.state?.slot,
      trailId: restored?.trailId ?? history.state?.trailId,
      trailTrigger: restored?.trailTrigger,
      suggestions: restored?.suggestions,
      readerState: restored?.readerState,
    })
    updateActiveNav(next)
    updateTitle(next, parsed.href)
  } else {
    const next = parsed.lens
    // The reader can start typing before the catalogue finishes loading.
    const phoneDraft = instant && dock.phone.matches && !dock.committed && !!query.value
    const text = restored?.q ?? (instant && !phoneDraft ? query.value : '')
    if (!phoneDraft) restoreSearch(text, restored?.draft)
    dashboard.update({
      ...restored,
      lens: next,
      q: text,
      view: restored?.view ?? parsed.view,
      readingSlug: parsed.readingSlug,
      collectionSource: parsed.collectionSource,
      restoreY: instant ? undefined : (history.state?.y ?? 0),
      resetLimit: true,
      animate: false,
    })
    updateActiveNav(next)
    updateTitle(next, null)
  }
}

const schemeQuery = matchMedia('(prefers-color-scheme: dark)')
const themeMeta = document.querySelector('meta[name="theme-color"]')
const schemeMeta = document.querySelector('meta[name="color-scheme"]')
function isDarkRendered() {
  const explicit = document.documentElement.dataset.theme
  if (explicit === 'dark') return true
  if (explicit === 'light') return false
  return schemeQuery.matches
}
function syncThemeUI() {
  const dark = isDarkRendered()
  document.documentElement.dataset.resolvedTheme = dark ? 'dark' : 'light'
  if (themeMeta) themeMeta.content = dark ? '#09142a' : '#f4f7fc'
  const btn = $('#themeToggle')
  if (btn) {
    const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
    btn.setAttribute('aria-label', label)
    btn.title = label
    $('#themeLabel').textContent = label
  }
}
let themeTimer
function toggleTheme() {
  if (canMove()) {
    const root = document.documentElement
    root.classList.add('changingTheme')
    clearTimeout(themeTimer)
    themeTimer = setTimeout(() => root.classList.remove('changingTheme'), 300)
  }
  const sysDark = schemeQuery.matches
  const target = isDarkRendered() ? 'light' : 'dark'
  const matchesSys = (target === 'dark') === sysDark
  if (matchesSys) {
    delete document.documentElement.dataset.theme
    if (schemeMeta) schemeMeta.content = 'light dark'
    try {
      localStorage.removeItem('nepal.archive.theme')
    } catch {}
  } else {
    document.documentElement.dataset.theme = target
    if (schemeMeta) schemeMeta.content = target
    try {
      localStorage.setItem('nepal.archive.theme', target)
    } catch {}
  }
  syncThemeUI()
}
schemeQuery.addEventListener?.('change', syncThemeUI)
window.addEventListener('storage', (ev) => {
  if (ev.key !== 'nepal.archive.theme') return
  const v = ev.newValue
  if (v === 'dark' || v === 'light') {
    document.documentElement.dataset.theme = v
    if (schemeMeta) schemeMeta.content = v
  } else {
    delete document.documentElement.dataset.theme
    if (schemeMeta) schemeMeta.content = 'light dark'
  }
  syncThemeUI()
})
syncThemeUI()

const suggestions = $('#searchSuggestions')
const suggestionStatus = $('#suggestionStatus')
let inputTimer
let composing = false
let previous = []
function restoreSearch(value, draft = false) {
  dock.prepare(!!value.trim() && !draft)
  if (query.value !== value) query.value = value
  erase.hidden = !value
}

function runSearch(value, submit = false, followup = false) {
  cancelPendingSearch()
  if (dashboard?.getState().expandedHref) remember()
  const text = value.trim()
  const committed = !!text && (submit || dock.committed || dock.floating)
  const moved = committed !== dock.committed
  dock.prepare(committed)
  if (query.value !== value) query.value = value
  erase.hidden = !value
  if (!dashboard) return
  if (submit) dashboard.setEditingSearch(false)
  const state = dashboard.getState()
  if ((committed || !text) && window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' })
  if (state.q !== text || state.expandedHref) {
    if (!followup) previous = []
    if (state.expandedHref)
      history.pushState({ lens: state.lens }, '', routeURL(lensHash(state.lens)))
    else if (history.state?.view && history.state.view.q !== text) {
      // Forget the previous query if a restored answer is edited or cleared.
      const { view, y, ...current } = history.state
      history.replaceState(current, '')
    }
    dashboard.update({
      q: value,
      resetLimit: true,
      ...(state.expandedHref && {lens:state.lens, view:{...state.view,period:''}}),
    })
    if (visual(state.lens)) updateViewURL()
    updateTitle(state.lens, null)
  } else if (moved) {
    dashboard.update({ layoutOnly: true })
  } else dock.place()
  if (submit) dashboard.focusResult()
}

function searchFor(value, followup = false) {
  // One Back step for an explicit follow-up, never one for each keystroke.
  if (followup) {
    const { lens, q } = dashboard.getState()
    remember()
    const text = $$('#instant .answerText .prose')
      .map((el) => el.textContent)
      .join(' ')
    previous = [...previous, { q, text }].filter((turn) => turn.q && turn.q !== value).slice(-6)
    history.pushState({ lens }, '')
  }
  runSearch(value, !!value, followup)
  if (followup) remember()
  if (!value) dock.focus()
}

function cancelPendingSearch() {
  clearTimeout(inputTimer)
  if (suggestions.hidden) return
  suggestions.hidden = true
  suggestions.replaceChildren()
  suggestionStatus.textContent = ''
}

function showSuggestions() {
  if (!dashboard || document.activeElement !== query || !dock.phone.matches) return
  const choices = dashboard.suggest(query.value)
  if (!choices.length) return cancelPendingSearch()
  suggestions.innerHTML = choices
    .map(({ title, ne, topic }) => {
      const preferNe = topic && ne && /[\u0900-\u097F]/.test(query.value)
      const nepali = ne ? `<small lang="ne">${escape(ne)}</small>` : ''
      return `<button type="button" value="${escape(preferNe ? ne : title)}">
        <span><strong>${escape(title)}</strong>${nepali}</span>${icon('arrow-up-right', 17)}
      </button>`
    })
    .join('')
  const opening = suggestions.hidden
  suggestions.scrollTop = 0
  suggestions.hidden = false
  dock.placeSuggestions()
  if (opening) {
    const y = suggestions.classList.contains('above') ? 5 : -5
    playMotion(suggestions, [{ opacity: .25, translate: '0 ' + y + 'px' },
      { opacity: 1, translate: 'none' }], {duration:170}, 'suggestions')
  }
  suggestionStatus.textContent = choices.length === 1 ? '1 suggestion' : choices.length + ' suggestions'
}

function hasSearchResults() {
  return dock.committed || !!dashboard?.getState().q
}
function queueSearch() {
  clearTimeout(inputTimer)
  if (dock.phone.matches) {
    erase.hidden = !query.value && !hasSearchResults()
    // Replace the list in place after a pause so it doesn't blink between keys.
    if (query.value.trim()) inputTimer = setTimeout(showSuggestions, 350)
    else cancelPendingSearch()
    return
  }
  erase.hidden = !query.value
  if (!query.value.trim()) runSearch('')
  else inputTimer = setTimeout(() => runSearch(query.value), 130)
}
function syncSearchFocus() {
  const editing = dock.phone.matches && query.form.contains(document.activeElement)
  dashboard?.setEditingSearch(editing)
  if (editing && !composing && query.value.trim() !== dashboard?.getState().q) queueSearch()
}
query.addEventListener('focus', syncSearchFocus)
query.form.addEventListener('focusout', (event) => {
  if (!dock.phone.matches || query.form.contains(event.relatedTarget)) return
  cancelPendingSearch()
  dashboard?.setEditingSearch(false)
})
dock.phone.addEventListener('change', () => {
  cancelPendingSearch()
  syncSearchFocus()
})
// Keep focus until click. Cancelling pointerdown also cancels the tap in WebKit.
suggestions.onmousedown = (event) => event.preventDefault()
// Arrow keys follow the actual visual order, including above the floating dock.
// Enter still submits the typed text until the reader explicitly selects a row.
query.form.addEventListener('keydown', event => {
  if (suggestions.hidden || event.isComposing || composing ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      !['ArrowUp','ArrowDown'].includes(event.key)) return
  const items = Array.from(suggestions.querySelectorAll('button'))
  if (event.target !== query && !items.includes(event.target)) return
  if (suggestions.classList.contains('above')) items.push(query)
  else items.unshift(query)
  const delta = event.key === 'ArrowDown' ? 1 : -1
  const target = items[(items.indexOf(event.target) + items.length + delta) % items.length]
  event.preventDefault()
  target.focus({preventScroll:true})
  if (target !== query) target.scrollIntoView({block:'nearest',behavior:'instant'})
})
suggestions.onclick = (event) => {
  const choice = event.target.closest('button')
  if (choice) searchFor(choice.value)
}
query.addEventListener('compositionstart', () => {
  composing = true
  cancelPendingSearch()
})
query.addEventListener('compositionend', () => {
  composing = false
  queueSearch()
})
query.addEventListener('input', (event) => {
  if (!composing && !event.isComposing) queueSearch()
})
query.form.onsubmit = (event) => {
  event.preventDefault()
  if (composing) return
  if (query.value.trim()) runSearch(query.value, true)
  else if (dock.phone.matches && hasSearchResults()) clearSearch()
  else dock.focus()
}
function clearSearch() {
  if (!dock.phone.matches || hasSearchResults()) return searchFor('')
  cancelPendingSearch()
  query.value = ''
  erase.hidden = true
  dock.focus()
}
query.form.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.isComposing || composing) return
  if (!dock.phone.matches && event.target !== query) return
  if (!query.value && erase.hidden) return
  event.preventDefault()
  event.stopPropagation()
  if (suggestions.hidden) return clearSearch()
  dock.focus()
  cancelPendingSearch()
})
erase.onclick = clearSearch

$('.quick').onclick = (ev) => {
  const b = ev.target.closest('button')
  if (b) searchFor(b.dataset.query || b.textContent)
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (e.target.closest('a.skip')) {
    e.preventDefault()
    $('#main').focus()
    return
  }
  if (button?.id === 'themeToggle') {
    toggleTheme()
    return
  }
  if (button?.dataset.share) {
    shareDialog(record(button.dataset.share) || button.dataset.share, icon)
    return
  }
  if (button?.dataset.save) {
    e.preventDefault()
    e.stopPropagation()
    toggleSave(button.dataset.save)
    playMotion(button.querySelector('.icon'), [
      {scale:.78}, {scale:1.14, offset:.55}, {scale:1},
    ], {duration:265}, 'save')
    return
  }
  if (button?.dataset.play !== undefined) {
    e.preventDefault()
    e.stopPropagation()
    play(Number(button.dataset.play))
    return
  }

  const a = e.target.closest('a')
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return

  if (a.dataset.scan && a.dataset.edition) {
    e.preventDefault()
    e.stopPropagation()
    dashboard?.openExpanded('#entry/' + a.dataset.edition, {
      scan: Number(a.dataset.scan),
      trigger: a,
    })
    return
  }

  const dest = a.getAttribute('href')
  if (!dest?.startsWith('#') || !booted) return
  e.preventDefault()
  const parsed = parseTileRoute(dest)
  if (visual(parsed.lens) || (parsed.lens === 'explore' && visual(dashboard.getState().lens) &&
      a.closest('#glassDock'))) {
    switchView(parsed.lens)
    return
  }
  if (parsed.kind === 'expand') {
    dashboard?.openExpanded(parsed.href, { scan: parsed.scan, push: true, trigger: a })
    return
  }
  if (
    parsed.lens === 'explore' &&
    dashboard.getState().lens === 'explore' &&
    !dashboard.getState().expandedHref
  ) {
    if (query.value || hasSearchResults()) runSearch('')
    dashboard.revealTop()
    return
  }
  applyLens(parsed.lens, {
    push: true,
    colSource: parsed.collectionSource,
    readSlug: parsed.readingSlug,
  })
})

document.addEventListener('input', (e) => {
  const p = e.target.closest('.progress')
  if (p) play(Number(p.dataset.track), Number(e.target.value))
})

document.addEventListener('keydown', (e) => {
  if (e.isComposing) return
  if (e.key === 'Escape') {
    if (!$('dialog[open]') && dashboard?.getState().expandedHref) {
      dashboard.collapseExpanded()
      return
    }
  }
  if (
    booted &&
    e.key === '/' &&
    !e.metaKey &&
    !e.ctrlKey &&
    !$('dialog[open]') &&
    !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)
  ) {
    e.preventDefault()
    dock.focus()
  }
})

$$('[data-icon]').forEach((el) => {
  const svg = icon(el.dataset.icon, el.dataset.icon === 'search' ? 22 : 20)
  if (el.className) {
    el.innerHTML = svg
    el.removeAttribute('data-icon')
  } else {
    el.outerHTML = svg
  }
})

getArchive()
  .then((data) => {
    archive = data
    for (const item of data.records) recordsById.set(item.id, item)
    loadSaved()
    syncSaved()
    $('#bootLoading')?.remove()
    dashboard = createDashboard(archive, {
      escape,
      icon,
      link,
      credit,
      minutes,
      bookmark,
      sound,
      inspectImage,
      syncSaved,
      syncPlayer,
      syncTime,
      record,
      relatedRecords,
      profileReadings,
      isCulture,
      savedSet: saved,
      onSavedExport: handleSavedExport,
      onAboutAction: handleAboutAction,
      onRouteChange: handleRouteChange,
      phone: dock.phone,
      placeSearch: dock.place,
      isDraft: () => !dock.committed,
      searchFor,
      editQuery: () => {
        dock.focus()
        query.select()
      },
      download,
      previous: () => previous,
      remember,
      updateViewURL,
      toast,
    })
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    booted = true
    document.body.classList.remove('openingRoute')
    routeFromLocation({ instant: true })
    syncSearchFocus()
    window.addEventListener('popstate', () => routeFromLocation())
  })
  .catch((error) => {
    document.body.classList.remove('openingRoute')
    console.error(error)
    $('#bootLoading')?.remove()
    const status = $('#content')
    if (status) {
      status.innerHTML =
        '<div class="empty"><h2>Unable to open the collection</h2><a href="">Reload this page</a></div>'
    }
  })
