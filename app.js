import { enhanceDirectory } from "./directory.js?v=1"
import { gallery, objectNav } from './gallery.js?v=1'
import { journey, historyDetail } from './journey.js?v=3'
import { createDashboard } from './dashboard.js?v=4'
import { archiveStories, discovery, renderReading, snippet } from './discovery.js?v=4'
import { renderCommunities, directory, findGroups } from './communities.js?v=6'
import { storyResources, mountProfile } from './community-story.js?v=2'
import { getCollections, renderCollections } from './collections.js?v=2'
import { renderAtlas } from './atlas.js?v=search1'
import { citation, ris } from './citations.js'
import { openTool, handleToolNavigation } from './dialogs.js?v=notes1'
import { inspectImage } from './viewer.js?v=3'
import {
  readVolume,
  readingPosition,
  refreshShelf,
  shareURL,
  shareDialog,
  currentRoute,
  routeURL,
  scanURL,
} from './library.js?v=archive2'
import { getArchive, normalize, searchRecords, topics, chronology } from './catalog.js?v=archive2'

const $ = (s) => document.querySelector(s)
const $$ = (s) => Array.from(document.querySelectorAll(s))
const home = $('#content'),
  entry = $('#entry'),
  detail = $('#detail'),
  filters = $('#filters'),
  player = $('#player'),
  query = $('#query')
// Every chapter of the one-page archive renders into its own section body.
const body = (key) => $('#sec-' + key + ' > .pageBody')
const github = 'https://github.com/devshashwat/nepal-cultural-commons'
const escape = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icon = (name, size = 19) =>
  `<svg aria-hidden="true" class="icon" width="${size}" height="${size}"><use href="assets/icons.svg#${name}"/></svg>`
const link = (label, url) =>
  `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ${icon('arrow-up-right', 15)}</a>`
const minutes = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const waveform = [4, 9, 13, 6, 16, 23, 11, 5, 12, 19, 9, 6, 12, 22, 17, 8, 14, 6, 4]
  .map((h) => `<i class="bar-${h}"></i>`)
  .join('')
let dashboard, journeyCleanup, profileCleanup, previousPath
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
const defaults = () => ({ sort: 'featured', format: 'any', region: '', extra: '', host: '' })
const hosts = {
  '': 'All hosts',
  archive: 'Nepal Archive',
  himalaya: 'Digital Himalaya',
  zenodo: 'Zenodo',
  press: 'UC Press',
}
function readingHost(book) {
  if (book.text || book.scan?.url.startsWith('library/')) return 'archive'
  if (book.frame) return 'press'
  if (book.scan) return book.scan.url.startsWith('https://zenodo.org/') ? 'zenodo' : 'himalaya'
  return ''
}
let options = defaults()
const saved = new Set()
const recordsById = new Map()
const record = (id) => recordsById.get(id)
function loadSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem('nepal.archive.saved'))
    if (Array.isArray(ids)) {
      for (const id of ids) if (recordsById.has(id)) saved.add(id)
    }
  } catch {
    // Bookmarks still work for this session when storage is unavailable.
  }
}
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
  $('.savedDot').hidden = !saved.size
  const tabBadge = $('.libraryTabs [data-tab="saved"] small')
  if (tabBadge) tabBadge.textContent = saved.size
  $$('[data-save]').forEach((b) => {
    const on = saved.has(b.dataset.save)
    b.setAttribute('aria-pressed', on)
    b.title = on ? 'Remove from saved' : 'Save entry'
  })
}
function toggleSave(id) {
  if (!record(id)) return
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
 <div class="progress" data-track="${i}"><input type="range" aria-label="Seek in ${escape(c.title)}" min="0" max="${escape(dur)}" step=".01" value="0"><time>0:00 / ${minutes(dur)}</time></div></div></div>
 ${c.duration ? `<p>${escape(c.description)}</p>` : ''}${credit(c)}</section>`
}
function heading(title, text) {
  return `<div class="heading"><h1>${title}</h1><p>${text}</p></div>`
}
function sounds() {
  body('sounds').innerHTML =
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
function readLabel(r) {
  return readingPosition(r) ? 'Continue reading' : 'Read here'
}
function bookCover(r) {
  return `<img class="bookscan" loading="lazy" decoding="async" src="${escape(r.cover.file)}" alt="${escape(r.cover.type)} · ${escape(r.title)}">`
}
function seriesLinks() {
  return `<details class="seriesLinks"><summary>Regmi Research Series · 1969–1989</summary>
 <p>These 21 bound volumes bring together Mahesh Chandra Regmi’s translations and historical research. The links open Digital Himalaya scans for private study. Later volumes restrict public sale, distribution and display.</p>
 ${archive.regmi.map((r) => `<article><h3>${link(r.title + ' · ' + r.year, r.readUrl)}</h3><p>${escape(r.description)}</p></article>`).join('')}</details>`
}
function entryDetails(r) {
  let fields = [],
    actions = ''
  if (r.category === 'book') {
    fields = [
      ['Author', r.authors.join(', ')],
      ['Published', r.year + ' · ' + r.publisher],
      ['Language', r.language],
      ['Edition', r.kind || 'Book'],
      [
        'Access',
        r.frame
          ? 'UC Press · online edition'
          : r.scan
            ? hosts[readingHost(r)] + ' · ' + r.scan.pages + ' pages'
            : r.text
              ? 'Nepal Archive · adjustable text'
              : r.access,
      ],
    ]
    actions = `<div class="readlinks">${r.reader ? `<button class="primary" id="read">${icon('book-open')} <span>${readLabel(r)}</span></button>` : ''}<a class="${r.reader ? '' : 'primary'}" href="${escape(r.readUrl)}" target="_blank" rel="noopener noreferrer">${r.reader ? 'Open source edition' : r.access === 'Free chapters' ? 'Read selected chapters' : r.access === 'Free PDF' ? 'Open PDF' : r.access === 'Free scan' ? 'View digital scan' : 'Read online'} ${icon('arrow-up-right', 16)}</a></div>`
  } else if (r.category === 'artifact') {
    fields = [
      ['Date', r.date],
      ['Material', r.medium],
      ['Dimensions', r.dimensions],
      ['Collection', r.museum],
      ['Accession', r.accession],
    ]
    actions = objectNav(archive.records.filter(a=>a.category==='artifact'), r, {escape,icon}) + `<div class="readlinks">${link('Museum record', r.sources[0].url)}</div>`
  } else if (r.category === 'history') {
    const list = archive.records
      .filter((a) => a.category === 'history')
      .sort(chronology)
    const pos = list.indexOf(r)
    return `<div class="chronology"><strong>${escape(r.date)}</strong><div>${pos ? `<a href="#entry/${list[pos - 1].id}" aria-label="Previous event">${icon('arrow-left')}</a>` : ''}<a href="#history/index">Event index</a>${pos < list.length - 1 ? `<a href="#entry/${list[pos + 1].id}" aria-label="Next event">${icon('arrow-right')}</a>` : ''}</div></div>`
  } else return ''
  return `${actions}<dl>${fields
    .filter((f) => f[1])
    .map(([label, value]) => `<dt>${label}</dt><dd>${escape(value)}</dd>`)
    .join('')}</dl>`
}
function banner(r, first) {
  if (r.category === 'book')
    return `<div class="bookstage">${bookCover(r)}<small>${escape(r.cover.type)}</small></div>`
  if (!first) return ''
  return `<button class="leadimage" data-enlarge="0" aria-label="Zoom in on image">${artwork(r, true)}<span>${icon('focus', 18)} Enlarge</span></button>`
}

function artwork(r, large = false) {
  if (r.category === 'book') return bookCover(r)
  const m = r.images[0]
  return m
    ? `<img class="photo" loading="lazy" decoding="async" src="${escape(!large && m.file.endsWith('.webp') ? 'assets/thumbs/' + m.file.split('/').pop() : m.file)}" alt="${escape(m.description)}">`
    : `<span class="typeArt">${icon(topics[r.category][1], 44)}</span>`
}
function card(r) {
  const category = topics[r.category]
  return `<article class="card ${r.category} ${r.images.length || r.category === 'book' ? '' : 'textcard'}" data-key="${r.id}">
 <a href="#entry/${r.id}" class="open">
 <div class="cover">${artwork(r)}${r.audio ? `<span class="cliptag">${icon('headphones', 14)} ${minutes(r.audio.duration || r.audio.duration_seconds)}</span>` : ''}</div>
 <div class="copy"><small class="kicker">${icon(category[1], 16)} ${escape(r.type || r.genre || (r.doi ? 'Journal article' : category[2]))}</small>
 <h3>${escape(r.title)}</h3>
 ${r.ne ? `<div class="ne" lang="ne">${escape(r.ne)}</div>` : ''}
 <p>${escape(r.category === 'book' ? r.authors.join(', ') + ' · ' + r.year : r.category === 'artifact' ? r.date + ' · ' + r.medium : r.category === 'history' ? r.date : r.description)}</p>
 ${r.category === 'book' ? `<small class="bookMeta">${escape(r.language)}${r.scan ? ' · ' + escape(r.scan.pages) + ' pp.' : ''}</small>` : ''}</div>
 </a>${r.reader ? `<button class="readNow" data-read="${r.id}" aria-label="Read ${escape(r.title)}">${icon('book-open', 16)} <span class="here">${readLabel(r)}</span></button>` : r.category === 'book' ? `<a class="readNow" href="${escape(r.readUrl)}" target="_blank" rel="noopener noreferrer">Publisher site ${icon('arrow-up-right', 16)}</a>` : ''}${bookmark(r)}</article>`
}
const libraryNames = {
  books: ['book', 'Books', 'Search titles or authors…'],
  artifacts: ['artifact', 'Artifacts', 'Search objects or materials…'],
  history: ['history', 'History of Nepal', 'Search the timeline…'],
  research: ['research', 'Research library', 'Search papers or authors…'],
  culture: ['culture', 'Living culture', 'Search living culture…'],
  saved: ['saved', 'Saved entries', 'Search your reading list…'],
  all: ['all', 'All entries', 'Search the entire archive…'],
}
const isCulture = (r) =>
  ['community', 'art', 'place', 'language', 'music', 'festival'].includes(r.category)
function db() {
  const key = libraryNames[page]?.[0]
  return archive.records.filter((r) =>
    key === 'research'
      ? !!r.doi
      : key === 'saved'
        ? saved.has(r.id)
        : key === 'culture'
          ? isCulture(r)
          : !key || key === 'all' || r.category === key,
  )
}
function readingPath(community) {
  return '#readings/' + community.title.toLowerCase().replaceAll(' ', '-')
}
function readingPromo() {
  const count = archive.records.filter((r) => r.category === 'community' && r.readings).length
  const covers = ['newars', 'puma', 'brown']
    .map((slug) => `<img alt="" loading="lazy" src="${escape(record('book-' + slug).cover.file)}">`)
    .join('')
  return `<a class="readingPromo" href="#readings">
    <span class="readingStack">${covers}</span>
    <span><small>From the reading room</small><strong>Community readings</strong>
    <span>Explore ${count} communities through the pages of the archive.</span></span>
    <span class="readingArrow">${icon('arrow-right', 23)}</span></a>`
}
function readingCard(c) {
  const book = record('book-' + c.book)
  const locator = c.page ? 'p. ' + c.page : c.section
  return `<div class="passage">
   <a class="passageEdition" href="#entry/${book.id}">
     <img src="${escape(book.cover.file)}" alt="" loading="lazy">
     <span><strong>${escape(book.title)}</strong>
     <span>${escape(c.by || book.authors.join(', '))} · ${book.year}</span></span>
   </a>
   <p>${escape(c.note)}</p>
   <a class="scanJump" href="${escape(scanURL(book, c.scan))}" data-edition="${book.id}" data-scan="${c.scan}"
    aria-label="${escape('Open ' + locator + ' · scan ' + c.scan + ' of ' + book.title)}">${icon('book-open', 17)}${escape(locator)} · Scan ${c.scan}${icon('arrow-right', 16)}</a>
   <small class="pageSource">${c.copyBytes ? 'Page copy · ' + link('CC BY 4.0', book.licenseUrl) : escape(hosts[readingHost(book)])}</small>
   </div>`
}
function readingNote(note, community) {
  const other = note.communities.filter((id) => id !== community.id)
  return `<article class="readingNote">
    <h3>${escape(note.title)}</h3>
    <p>${escape(note.finding)}</p>
    <div class="passages">${note.citations.map(readingCard).join('')}</div>
    <div class="readingFoot">
    ${other.map((id) => `<a href="#entry/${id}">Also in ${escape(record(id).title)} ${icon('arrow-right', 14)}</a>`).join('')}
    ${link('Suggest a correction', github + '/issues/new?title=' + encodeURIComponent('Reading · ' + note.title) + '&body=' + encodeURIComponent('Reading: ' + routeURL(readingPath(community)) + '\n\nSuggested change:\n\nSource and page:\n'))}</div>
  </article>`
}
function profileReadings(r) {
  if (!r.readings) return ''
  if (r.category === 'book') {
    return `<section class="citedIn"><h3>Community readings citing this edition</h3>
     ${r.readings
       .map((note) => {
         const citation = note.citations.find((c) => 'book-' + c.book === r.id)
         const groups = note.communities.map(record)
         return `<a href="${readingPath(groups[0])}"><span>${escape(groups.map((g) => g.title).join(' & '))} · ${escape(citation.section || 'p. ' + citation.page)}</span>${escape(note.title)} ${icon('arrow-right', 16)}</a>`
       })
       .join('')}</section>`
  }
  return `<section class="profileNotes"><a class="readingMore" href="${readingPath(r)}">${icon('book-open', 17)} Community readings ${icon('arrow-right', 16)}</a>
    <p>Compare the passages below. Each citation opens the scan without changing your saved place.</p>
    ${r.readings.map((n) => readingNote(n, r)).join('')}</section>`
}
function communityReadings(path = '#readings') {
  const communities = archive.records
    .filter((r) => r.category === 'community' && r.readings)
    .sort((a, b) => a.title.localeCompare(b.title, 'en'))
  const group =
    communities.find((r) => readingPath(r) === path) || record('community-rai')
  const citations = archive.readings.flatMap((n) => n.citations)
  const editions = new Set(citations.map((c) => c.book))
  const pages = new Set(citations.map((c) => c.book + '/' + c.scan))
  body('readings').innerHTML = `<div class="readingIntro">
    <small>From the reading room</small>
    <h1>Community readings</h1>
    <p>Choose a community, compare two accounts and open the pages they come from.</p>
    <details><summary>How we compared ${pages.size} pages from ${editions.size} works</summary>
      <p>These ${archive.readings.length} readings cover selected passages. Each compares at least two works. The notes under each title explain which details come from that page. Authors may draw on earlier accounts or disagree. A description of one village or time can’t speak for a whole community.</p>
      <p>Page numbers follow the cited edition. Scan numbers count every image, including covers. Opening a citation leaves your reading place unchanged. You can suggest a correction with a source and page through GitHub.</p>
    </details>
  </div>
  <a class="readingMore" href="#communities">All community histories ${icon('arrow-right', 16)}</a>
  <nav class="readingChoices" aria-label="Community readings">${communities
    .map(
      (r) =>
        `<a href="${readingPath(r)}" ${group === r ? 'aria-current="page"' : ''}>${escape(r.title)}</a>`,
    )
    .join('')}</nav>
  <section class="readingGroup">
    <div class="readingHead"><h2>${escape(group.title)} <span lang="ne">${escape(group.ne)}</span></h2>
      <a href="#entry/${group.id}">View profile ${icon('arrow-right', 16)}</a></div>
    ${group.readings.map((note) => readingNote(note, group)).join('')}
  </section>`
}
function homepage() {
  const collections = [
    ['books', 'Books', 'thumbs/cma-133068.webp', 'book-open'],
    ['artifacts', 'Artifacts', 'thumbs/met-78187.webp', 'landmark'],
    ['history', 'History', 'plates/p1887-037.jpg', 'history'],
    ['culture', 'Living culture', 'thumbs/tharu.webp', 'users'],
  ]
  const count = (p) =>
    archive.records.filter((r) =>
      p === 'culture' ? isCulture(r) : r.category === libraryNames[p][0],
    ).length
  const tiles = collections
    .map(
      ([route, label, file, symbol]) =>
        `<a href="#${route}" class="portal ${route}"><img src="assets/${file}" alt=""><div><strong>${label}</strong><small>${count(route)} ${route === 'history' ? 'events' : route === 'culture' ? 'entries' : route === 'books' ? 'titles' : 'objects'}</small></div><span>${icon('arrow-up-right', 22)}</span></a>`,
    )
    .join('')
  const spotlight = [
    'object-cma-147569',
    'book-brown',
    'object-cma-94681',
    'history-nyatapola',
    'book-kirat-limbu',
    'object-met-25590',
    'Q7423131',
    'object-cma-133068',
    'book-subi-shah',
    'object-met-845857',
    'history-janaki',
    'Q301339',
  ]
    .map(record)
    .filter(Boolean)
  home.innerHTML = `<section id="explorer" hidden aria-label="Explore the data"></section><section id="welcome">
 <div class="shelfTitle"><h2>Explore collections</h2><a href="#all">View all entries ${icon('arrow-right', 18)}</a></div>
 <div class="portals">${tiles}</div>
 <a class="storiesPromo" href="#stories"><span>${icon('book-open-text',26)} Archive stories</span> <span>63 stories about fieldwork, family traditions and museum objects</span> ${icon('arrow-right',20)}</a>
 <a class="peopleFeature" href="#communities">
   <span><small>Community histories</small><strong>Peoples of Nepal</strong>
   <span>Explore 153 illustrated histories, from origin accounts to contemporary anthropology.</span>
   <b>Browse communities ${icon('arrow-right', 17)}</b></span>
   <img alt="" src="assets/photos/ghandruk.webp" loading="lazy">
 </a>
 <a class="indexPromo" href="#collections">
   <span><small>Linked collections</small><strong>Beyond the archive</strong>
   <span>Search family names, museum collections, historical photographs and digitised publications from four catalogues.</span>
   <b>Explore linked collections ${icon('arrow-right',17)}</b></span>
   <span class="indexStrip">${['met-503276','rijks-200630614','met-39362'].map((id) => `<img src="assets/heritage/${id}.jpg" loading="lazy" alt="">`).join('')}</span>
 </a>
 ${readingPromo()}
 <div class="shelfTitle features"><h2>Archive highlights</h2><div class="arrows"><button aria-label="Previous highlights" id="prev">${icon('arrow-left')}</button><button aria-label="Next highlights" id="next">${icon('arrow-right')}</button></div></div>
 <div class="tiles shelf">${spotlight.map(card).join('')}</div>
 <div class="feature"><div><span class="eyebrow"><span></span>Sound library</span><h2>Listen to Nepal</h2><p>Hear Balaram Gandarbha play the sarangi, then follow a flute procession through Lalitpur.</p><div id="preview"></div><a href="#sounds">Explore all recordings ${icon('arrow-right')}</a></div><a class="instrument" href="#entry/Q7423131"><img src="data/media/sarangi.webp" loading="lazy" alt="A Nepali sarangi photographed by Bishwo Ghimire"><span>About the sarangi ${icon('arrow-up-right', 16)}</span></a></div>
 <div class="pathways">${[
   ['atlas', 'map', 'Cultural map', 'Find heritage sites and places by province.'],
   ['research', 'library', 'Research papers', 'Browse 70 studies of society and culture.'],
   ['sources', 'archive', 'Source directory', 'Go to archives, journals and institutions.'],
 ]
   .map(
     ([hash, i, t, d]) =>
       `<a href="#${hash}">${icon(i, 28)}<h3>${t} ${icon('arrow-up-right', 18)}</h3><p>${d}</p></a>`,
   )
   .join('')}</div></section><section id="hits" hidden></section>`
  renderPreview()
  const row = $('.shelf')
  const step = () => row.firstElementChild.offsetWidth + parseFloat(getComputedStyle(row).columnGap)
  const move = (dir) => {
    const max = row.scrollWidth - row.clientWidth
    row.scrollTo({
      left:
        dir < 0 && row.scrollLeft < 4
          ? max
          : dir > 0 && row.scrollLeft >= max - 4
            ? 0
            : row.scrollLeft + dir * step() * Math.max(1, Math.round(row.clientWidth / step())),
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  $('#prev').onclick = () => move(-1)
  $('#next').onclick = () => move(1)
  syncSaved()
}
const period = (y) =>
  y < 880
    ? 'Before 880'
    : y < 1769
      ? '880–1768'
      : y < 1846
        ? '1769–1845'
        : y < 1951
          ? '1846–1950'
          : y < 1990
            ? '1951–1989'
            : y < 2008 ? '1990–2007'
            : y < 2020 ? '2008–2019'
            : y < 2025 ? '2020–2024' : '2025 onward'
const facets = { books: 'genre', artifacts: 'type', history: 'period' }
function controls(back) {
  const explore = page === 'explore'
  const [, title, placeholder] = libraryNames[page] || ['', 'Search results']
  const field = facets[page]
  const available = field
    ? [
        ...new Set(
          db()
            .sort((a, b) => a.year - b.year)
            .map((r) => (field === 'period' ? period(r.year) : r[field]))
            .filter(Boolean),
        ),
      ]
    : []
  if (page !== 'history') available.sort()
  if (page === 'books') {
    const order = [
      'Ethnography',
      'History',
      'Community stories',
      'Society',
      'Language',
      'Music',
      'Journals',
    ]
    const key = (x) => (order.includes(x) ? order.indexOf(x) : 99)
    available.sort((a, b) => key(a) - key(b))
  }
  const chips = field
    ? [
        [
          'all',
          'All ' + (page === 'history' ? 'periods' : page === 'artifacts' ? 'objects' : 'titles'),
        ],
        ...available.map((v) => [v, v]),
      ]
    : Object.entries(topics)
        .filter(([id]) => page !== 'culture' || id === 'all' || isCulture({ category: id }))
        .map(([id, [label, symbol]]) => [id, label, symbol])
  if (!chips.some(([id]) => id === current)) current = 'all'
  const host = explore ? $('#hits') : body('library')
  host.innerHTML = `<div class="titlebar"><div><h2 id="libraryTitle" tabindex="-1">${title}</h2> <span id="count" aria-live="polite"></span></div>
 <div class="actions"><button id="filter" aria-label="Filters" aria-haspopup="dialog">${icon('filters', 18)} <span>Filters</span></button>
 ${page === 'history' ? '' : `<div class="layout"><button data-view="tiles" title="Grid view" aria-label="Grid view">${icon('tiles', 18)}</button><button data-view="list" title="List view" aria-label="List view">${icon('list', 20)}</button></div>`}
 </div></div>
 ${page === 'artifacts' ? '<a class="readingMore" href="#collections?source=heritage">Browse the Nepal Heritage Catalogue selection →</a>' : ''}
 ${page === 'research' || page === 'books' ? '<a class="readingMore" href="#collections?source=archive">Archive Nepal publications →</a> ' : ''}
 ${page === 'culture' ? '<a class="readingMore" href="#communities">Browse community histories →</a> ' : ''}
 ${['books', 'culture'].includes(page) ? `<a href="#readings" class="readingMore">${icon('book-open', 17)} Community readings ${icon('arrow-right', 16)}</a>` : ''}
 ${page === 'books' ? `<div class="shelfNote"><p><b>${db().filter((r) => r.reader).length} titles open here</b>, including ${db().filter((r) => r.kind === 'Community book').length} community books and ${db().filter((r) => r.kind === 'Journal issue').length} journal issues.</p><button data-share="books" aria-label="Share library">${icon('share-2', 17)} Share library</button></div>
 <details id="resumeShelf" open hidden><summary>Continue reading <small></small></summary><div></div></details>` : page === 'research' ? '<a class="readingMore" href="#communities/research">Contemporary community research →</a>' + seriesLinks() : ''}
 ${
   explore
     ? ''
     : `${page === 'saved' ? '<p class="hint">Your reading list is stored in this browser. Exports include all matching entries.</p><div id="bibliography" hidden></div>' : page === 'history' ? '<p class="hint">Selected events from archaeology to the present. Dates before the Common Era are marked BCE.</p>' : ''}
 <div class="localbar"><label class="smallsearch">${icon('search')}<input type="search" aria-label="Search within this collection" id="local" placeholder="${placeholder}"></label>
 ${page === 'books' ? `<label class="check"><input id="onsite" type="checkbox"> Read on this site</label>` : ''}</div>`
 }
 ${page === 'research' ? '' : `<div id="categories" aria-label="Topics">${chips.map(([id, title, symbol]) => `<button data-category="${escape(id)}" data-label="${escape(title)}">${symbol ? icon(symbol, 18) : ''}${escape(title)}<small></small></button>`).join('')}</div>`}
 <div id="applied"></div><div id="communityMatches"></div><div id="indexMatches"></div><div id="results"></div><div id="more"></div>`
  if (!explore) {
    $('#local').value = back?.search || ''
    $('#local').oninput = resetLimit
    $('#local').onkeydown = (e) => {
      if (e.key === 'Enter') e.target.blur()
    }
  }
  if (page === 'books') refreshShelf(db())
  if ($('#onsite')) $('#onsite').checked = !!back?.onsite
  if ($('#onsite')) $('#onsite').onchange = resetLimit
  $('#filter').onclick = openFilters
  showResults()
}
function revealTopic() {
  const row = $('#categories'),
    active = $('#categories [aria-pressed=true]')
  if (row && active && row.scrollWidth > row.clientWidth) {
    row.scrollLeft +=
      active.getBoundingClientRect().left -
      row.getBoundingClientRect().left -
      (row.clientWidth - active.clientWidth) / 2
  }
}
function resetLimit() {
  if (page === 'explore' && !query.value.trim() && current === 'all' && stateIsDefault()) {
    homeSearch()
    return
  }
  limit = 12
  showResults()
}
function clearFilters() {
  options = defaults()
  current = 'all'
  if ($('#categories')) $('#categories').scrollLeft = 0
  if ($('#local')) $('#local').value = ''
  if ($('#onsite')) $('#onsite').checked = false
  resetLimit()
}
function homeSearch() {
  if (!$('#welcome') || !dashboard) return
  const show = !!query.value.trim()
  if (!player.paused) stop()
  $('#welcome').hidden = show
  $('#hits').hidden = !show
  dashboard.update(query.value)
  saveBrowse()
}
function timelineEvent(r) {
  const queryText = $('#local')?.value.trim()
  const passage = snippet({r,text:r.description},queryText || '')
  return `<article class="moment"><div class="date">${escape(r.date)}</div><a href="#entry/${r.id}" class="open">${r.images.length ? artwork(r) : ''}<div><h3>${escape(r.title)}</h3><p>${escape(passage)}</p><small>${r.brief?'Event and sources':'Read story · '+r.historyNote.details.length+' dates in context'} ${icon('arrow-right', 15)}</small></div></a>${bookmark(r)}</article>`
}
function showResults() {
  if (!$('#results')) return
  const raw = ($('#local') || query).value.trim()
  const { format, region, sort, extra, host } = options
  const key = facets[page]
  const selected = (r) => (key === 'period' ? period(r.year) : key ? r[key] : r.category)
  const candidates = db().filter(
    (r) =>
      (!region || r.region === region || r.province === region) &&
      (!extra || r.language === extra || r.museum === extra) &&
      (!host || readingHost(r) === host) &&
      (!$('#onsite')?.checked || r.reader) &&
      (format === 'any' ||
        (format === 'audio' && r.audio) ||
        (format === 'photo' && r.images.length) ||
        (format === 'guide' && r.guide) ||
        (format === 'paper' && r.doi)),
  )
  const matches = searchRecords(candidates, raw, sort === 'featured' && page !== 'history')
  const rows = current === 'all' ? matches : matches.filter((r) => selected(r) === current)
  if (page === 'history') rows.sort(sort==='year' ? (a,b)=>chronology(b,a) : chronology)
  else if (sort === 'az') rows.sort((a, b) => a.title.localeCompare(b.title))
  else if (sort === 'za') rows.sort((a, b) => b.title.localeCompare(a.title))
  else if (sort === 'year') rows.sort((a, b) => (b.year ?? -Infinity) - (a.year ?? -Infinity))
  else if (sort === 'oldest')
    rows.sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity))
  $('#count').textContent =
    rows.length +
    (page === 'books'
      ? rows.length === 1
        ? ' title'
        : ' titles'
      : rows.length === 1
        ? ' entry'
        : ' entries')
  // Count before applying the active topic, so readers can switch to another match.
  const counts = new Map([['all', matches.length]])
  for (const r of matches) counts.set(selected(r), (counts.get(selected(r)) || 0) + 1)
  for (const b of $$('[data-category]')) {
    const id = b.dataset.category
    const count = counts.get(id) || 0
    b.setAttribute('aria-pressed', id === current)
    b.hidden = !!raw && !count && id !== current && id !== 'all'
    b.querySelector('small').textContent = raw ? String(count) : ''
  }
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view))
  $('#filter').classList.toggle('set', !stateIsDefault())
  const chip = $('#categories button[aria-pressed=true]')
  const applied = Object.entries({
    search: raw && '“' + raw + '”',
    topic: current !== 'all' && chip?.dataset.label,
    onsite: $('#onsite')?.checked && 'Read here',
    region,
    extra,
    host: host && hosts[host],
    format: format !== 'any' && formats[format],
    sort: sort !== 'featured' && sorts[sort],
  }).filter(([, label]) => label)
  $('#applied').innerHTML = !applied.length
    ? ''
    : `<div class="activeFilters">${applied.map(([key, label]) =>
        `<button data-remove="${key}" aria-label="Remove ${escape(label)}"><span>${escape(label)}</span>${icon('x', 15)}</button>`
      ).join('')}${applied.length > 1 ? '<button data-reset>Clear all</button>' : ''}</div>`
  if (page === 'saved') savedCitations(rows)
  $('#indexMatches').innerHTML = raw && page !== 'saved'
    ? `<a class="readingMore" href="#collections?q=${encodeURIComponent(raw)}">Search linked collections for “${escape(raw)}” ${icon('arrow-right',16)}</a>` : ''
  const suggestions = $('#communityMatches')
  suggestions.replaceChildren()
  const update = Symbol()
  suggestions.pending = update
  if (raw && ['all', 'explore', 'culture'].includes(page) && ['all', 'community'].includes(current)) {
    const term = raw
    directory(archive)
      .then((data) => {
        if (!suggestions.isConnected || suggestions.pending !== update) return
        const matches = findGroups(data.groups, term)
        if (!matches.length) return
        suggestions.innerHTML = `<div class="historyMatches"><a href="#communities">Community histories</a>
        ${matches.slice(0, 4).map((g) => `<a href="#communities/${g.id}">${escape(g.title)} ${icon('arrow-up-right', 14)}</a>`).join('')}</div>`
      })
      .catch(() => {}) // Keep catalogue search available offline.
  }
  const empty = page === 'saved' && !saved.size
  const timeline = page === 'history'
  $('#results').className = rows.length ? (timeline ? 'timeline' : view) : 'empty'
  $('#results').innerHTML = rows.length
    ? rows
        .slice(0, timeline ? rows.length : limit)
        .map(timeline ? timelineEvent : card)
        .join('')
    : empty
      ? `${icon('bookmark', 32)}<h2>No saved entries yet</h2><p>Use the bookmark on any entry to keep it here.</p><a href="#explore">Explore the archive →</a>`
      : `<h2>No matching catalogue entries</h2><p>Try a different spelling or a broader topic.</p><button data-reset>Clear search and filters</button>`
  $('#more').innerHTML =
    !timeline && rows.length > limit
      ? `<button id="load">Load more ${icon('chevron-down', 17)}</button><small>Showing ${limit} of ${rows.length}</small>`
      : ''
  syncSaved()
  saveBrowse()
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
  year: 'Newest first',
  oldest: 'Oldest first',
}
const closeButton = `<button class="close" aria-label="Close" data-close>${icon('x', 22)}</button>`
function openFilters() {
  function select(name, label, choices) {
    return `<label>${label}<select name="${name}">${Object.entries(choices)
      .map(
        ([v, text]) =>
          `<option value="${escape(v)}" ${(name === 'category' ? current : options[name]) === v ? 'selected' : ''}>${escape(text)}</option>`,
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
  const selectField = page === 'books' ? 'language' : page === 'artifacts' ? 'museum' : null
  const extras = selectField ? [...new Set(db().map((r) => r[selectField]))].sort() : []
  const possible = db()
  const relevant = Object.fromEntries(
    Object.entries(formats).filter(
      ([key]) =>
        key === 'any' ||
        possible.some(
          (r) => ({ paper: r.doi, guide: r.guide, photo: r.images.length, audio: r.audio })[key],
        ),
    ),
  )
  const categories = Object.fromEntries(
    $$('[data-category]').map((b) => [b.dataset.category, b.dataset.label]),
  )
  filters.innerHTML = `${closeButton}<form><h2 id="filtertitle">Filters</h2>
 ${Object.keys(categories).length ? select('category', { books: 'Genre', history: 'Period', artifacts: 'Object type' }[page] || 'Topic', categories) : ''}
 ${select('sort', 'Sort by', page === 'history' ? { featured: 'Chronological', year: 'Most recent first' } : sorts)}
${selectField ? select('extra', page === 'books' ? 'Language' : 'Museum', { '': 'All', ...Object.fromEntries(extras.map((x) => [x, x])) }) : ''}
 ${page === 'books' ? select('host', 'Hosted by', hosts) + '<small>Choose Nepal Archive to read without contacting another library.</small>' : ''}
 ${['culture', 'saved', 'all', 'explore'].includes(page) ? select('format', 'Entry format', relevant) : ''}
 ${regions.length ? select('region', 'Location mentioned', { '': 'All locations', ...Object.fromEntries(regions.map((x) => [x, x])) }) : ''}
 <div><button type="button" id="defaults">Reset filters</button><button class="primary">Apply filters</button></div></form>`
  filters.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const { category, ...values } = Object.fromEntries(new FormData(e.target))
    current = category || 'all'
    options = { ...defaults(), ...values }
    filters.close()
    resetLimit()
    revealTopic()
  }
  $('#defaults').onclick = () => {
    options = defaults()
    current = 'all'
    if ($('#onsite')) $('#onsite').checked = false
    filters.close()
    resetLimit()
    revealTopic()
  }
  saveBrowse()
  openTool(filters)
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
    .slice(0, 5)
    .map(
      ([a]) =>
        `<a href="#entry/${a.id}">${escape(a.title)} <small>${topics[a.category][2]}</small>${icon('arrow-right', 16)}</a>`,
    )
    .join('')
}
function savedCitations(rows) {
  const bar = $('#bibliography')
  bar.hidden = !rows.length
  if (bar.hidden) return
  const label = rows.length === 1 ? '1 citation' : rows.length + ' citations'
  bar.innerHTML = `<button id="copyList">${icon('file-text', 17)} Copy ${label}</button>
    <button id="exportList" title="Import into Zotero or another reference manager">${icon('download', 17)} Download RIS</button>`
  $('#copyList').onclick = async () => {
    const text = rows.map((r) => citation(r, shareURL)).join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      toast('Copied ' + label)
    } catch {
      // A single-line prompt strips line breaks. Offer a file instead.
      download(text, 'txt', 'text/plain')
    }
  }
  $('#exportList').onclick = () =>
    download(rows.map((r) => ris(r, shareURL)).join('\r\n'), 'ris', 'application/x-research-info-systems')
}
function download(text, ext, type) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }))
  a.download = 'nepal-archive.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
function showEntry(r) {
  if (!entry.open) focusFrom = document.activeElement
  const [first, ...others] = r.images
  const connections = related(r)
  const details = r.claims
    ?.map((c) => `<li>${link(c.predicate, c.url)} · ${escape(c.value)}</li>`)
    .join('')
  entry.className = 'details-' + r.category
  entry.dataset.entryId = r.id
  entry.innerHTML = `<div class="dialogtools">
 ${modalDepth > 1 ? `<button class="previousRecord" aria-label="Back to previous entry">${icon('arrow-left')} Back</button>` : '<span class="recordBrand">Nepal Archive</span>'}
 <button id="sendRecord" aria-label="${navigator.share ? 'Share entry' : 'Copy entry link'}">${icon(navigator.share ? 'share-2' : 'link-2')}</button>
 ${bookmark(r)}${closeButton}</div>
 ${banner(r, first)}
 ${first && r.category === 'history' ? `<figcaption class="caption">${escape(r.id==='chron-power-bangladesh' ? 'Kathmandu during Tihar in 2009, before the cross-border sale.' : r.id==='chron-kurtha-test' ? 'Janaki Mandir, Janakpur. A view of the proposed destination.' : first.description)}</figcaption>` : ''}
 <div class="story">
 <small class="kicker">${icon(topics[r.category][1], 17)} ${r.doi ? 'Journal article' : topics[r.category][2]}</small>
 <h2 id="entrytitle">${escape(r.title)}</h2>${entryDetails(r)}
 ${r.ne ? `<span class="ne" lang="ne">${escape(r.ne)}</span>` : ''}
 ${r.region ? `<p class="location">${icon('map-pin', 16)} ${escape(r.region)}</p>` : ''}
 <p>${escape(r.description)}</p>
 ${historyDetail(r,{escape,link})}
 ${r.descriptionNe ? `<p lang="ne">${escape(r.descriptionNe)}</p>` : ''}
 ${r.category === 'community' ? `<a class="readingMore" href="#communities/${r.title.toLowerCase().replaceAll(' ', '-')}">History and records ${icon('arrow-right', 17)}</a>` : ''}
 ${profileReadings(r)}
 ${r.audio ? sound(r.audio) : ''}
 ${r.doi ? `<p class="read"> ${link('Open article on the journal website', 'https://doi.org/' + r.doi)}</p>` : ''}
 ${others.map((m, i) => `<figure><button data-enlarge="${i + 1}" aria-label="Enlarge ${escape(m.description)}"><img src="${escape(m.file)}" alt="${escape(m.description)}"></button><figcaption>${escape(m.description)}</figcaption></figure>`).join('')}
 ${r.chapters?.length ? `<details class="chapters"><summary>Chapters at the publisher (${r.chapters.length})</summary><ol>${r.chapters.map((x) => `<li>${link(x.title, x.url)}</li>`).join('')}</ol></details>` : ''}
 ${connections ? `<h3>Related entries</h3><div class="related">${connections}</div>` : ''}
 <h3>Sources &amp; credits</h3>
 <ul>${r.sources.map((s) => `<li>${link(s.label, s.url)}</li>`).join('')}</ul>
 ${r.cover ? `<p class="editionNote">${link(r.cover.type, r.cover.source)}${r.cover.page ? ' · scan ' + r.cover.page : ''}. ${escape(r.rights || (r.text ? 'Historical edition in the public domain in the United States.' : 'Rights remain with the authors and publisher. Check the source before reuse.'))} ${r.licenseUrl ? link('License', r.licenseUrl) : ''}</p>` : ''}
 ${r.images.map(credit).join('')}
 ${details ? `<details><summary>Additional Wikidata fields</summary><ul>${details}</ul></details>` : ''}
 <div class="storyfoot">${r.category === 'book' ? '<button id="shareEdition">' + icon('share-2', 17) + ' Share book</button>' : ''}<button id="copy">${icon('link-2', 17)} Copy link</button><button id="cite">${icon('book-open', 17)} Copy citation</button>${link('Suggest a correction', github + '/issues/new?title=' + encodeURIComponent('Correction · ' + r.title))}</div></div>`
  if (r.reader)
    $('#read').onclick = () => {
      $('#reader').addEventListener(
        'close',
        () => {
          if (page === 'books') refreshShelf(db())
          const button = $('#read span')
          if (button && currentRoute() === '#entry/' + r.id) button.textContent = readLabel(r)
          $$('[data-key="' + r.id + '"] .here').forEach((el) => (el.textContent = readLabel(r)))
        },
        { once: true },
      )
      readVolume(r, icon)
    }
  if ($('#shareEdition')) $('#shareEdition').onclick = () => shareDialog(r, icon)
  if ($('.previousRecord')) $('.previousRecord').onclick = () => history.back()
  $('#sendRecord').onclick = async (e) => {
    const button = e.currentTarget
    try {
      if (navigator.share)
        await navigator.share({ url: shareURL(r), title: r.title + ' · Nepal Archive' })
      else {
        await navigator.clipboard.writeText(shareURL(r))
        button.innerHTML = icon('check')
        button.setAttribute('aria-label', 'Link copied')
        setTimeout(() => {
          button.innerHTML = icon('link-2')
          button.setAttribute('aria-label', 'Copy entry link')
        }, 1800)
      }
    } catch (error) {
      if (error.name !== 'AbortError') window.prompt('Copy this address', shareURL(r))
    }
  }
  for (const button of entry.querySelectorAll('[data-enlarge]'))
    button.onclick = () => inspectImage(r.images[+button.dataset.enlarge])
  if (!entry.open) entry.showModal()
  else if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    entry.querySelector('.story').animate([{opacity:.35,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'})
  entry.scrollTop = 0
  entry.querySelector('[data-close]').focus({ preventScroll: true })
  document.title = r.title + ' · Nepal Archive'
  for (const [id, value, label] of [
    ['copy', shareURL(r), 'Link'],
    ['cite', citation(r, shareURL), 'Citation'],
  ]) {
    const btn = entry.querySelector('#' + id)
    btn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(value)
        btn.textContent = label + ' copied'
      } catch {
        window.prompt('Copy ' + label.toLowerCase(), value)
      }
    }
  }
  syncPlayer()
  syncTime()
  syncSaved()
}

function about() {
  body('about').innerHTML =
    heading(
      'About Nepal Archive',
      'An independent, open-source collection about the people and cultural life of Nepal.',
    ) +
    `
 <div class="essay">
 <h2>Reading the collection</h2>
 <p>Start with <a href="#books">books</a>, <a href="#artifacts">museum collections</a>, the <a href="#history">visual history</a>, a <a href="#entry/Q1277626">community</a>, listen to the <a href="#sounds">sound library</a> or follow a place on the <a href="#atlas">map</a>. Try a word in English or Nepali, such as <a href="#entry/Q6726202">मादल</a>. Entries link to sources and to related records.</p>
 <p>The <a href="#history/index">event index</a> includes the sources used for the charts and photographs in History. <a href="#communities">Community profiles</a> distinguish oral traditions, documented travel and census residence. The arcs on the maps link approximate locations.</p>
 <p>The <a href="#communities">community directory</a> covers all 142 named census categories and additional histories. The main catalogue includes ${archive.records.filter((r) => r.category === 'community').length} cultural profiles, ${archive.records.filter((r) => r.category === 'language').length} language and script guides, and ${archive.records.filter((r) => r.doi).length} scholarly citations. Many topics and perspectives are still missing. These editorial introductions await community and specialist review. A location refers to the example discussed. It does not define the boundaries of a community or the reach of a language.</p>
 <p>The <a href="#collections">linked collections</a> index brings together records from Cast in Nepal, Nepal Heritage Catalogue, Digital Himalaya and Archive Nepal. Its source credits and reuse terms apply separately. Museum previews on the home page come from the Metropolitan Museum of Art and Rijksmuseum via Nepal Heritage Catalogue.</p>
 <p>Read our <a href="#stories">archive stories</a>. The mountain photograph is ${link('Mount Everest morning','https://commons.wikimedia.org/wiki/File:Mount_Everest_morning.jpg')} by Ralf Kayser, ${link('CC BY 2.0','https://creativecommons.org/licenses/by/2.0/')}, shown at reduced size. The miniature map uses the same ${link('province boundaries','https://data.humdata.org/dataset/cod-ab-npl')} as the <a href="#atlas">atlas</a>. Population and language figures follow the cited Nepal census reports.</p>
 <h2>Reading privacy</h2>
 <p>This site has no accounts or analytics. Your browser stores saved titles and reading positions on this device. Other people using this browser profile can see them. GitHub Pages serves the site. When you open an externally hosted edition, its host receives your IP address and the request for that edition. Sharing links take you to a separate service.</p>
 <p><button id="forgetReading">Clear saved entries and reading progress</button></p>
 <h2>Sources and reuse</h2>
 <p>Browse the <a href="#sources">source directory</a> or <button id="download">download the catalogue as JSON ${icon('download', 16)}</button>. Selected Wikidata records, geographic data, source descriptions and earlier media come from ${link('Nepal Cultural Commons', github + '/tree/27a03043ab755e48ff20169f6dde1a716baef277')}. Bibliographic metadata comes from ${link('Crossref', 'https://api.crossref.org/journals/1994-2672/works')}.</p>
 <p>Original code uses ${link('Apache 2.0', 'LICENSE')}. Original catalogue text and structured metadata use ${link('CC0', 'https://creativecommons.org/publicdomain/zero/1.0/')}. The homepage shows ${link('Boudhanath Panorama 2016', 'https://commons.wikimedia.org/wiki/File:Boudhanath_Panorama_2016.jpg')} by Bijay Chaurasia Photography, ${link('CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/')}. The collection tiles show <a href="#entry/object-cma-133068">seven leaves of the Gandavyuha Sutra</a>, <a href="#entry/object-met-78187">Bhairava</a>, an engraving from <a href="#entry/book-lebon">Reis in Nepâl</a> and a <a href="#entry/Q1277626">Tharu portrait</a>. The <a href="#entry/Q7423131">sarangi photograph</a> is by Bishwo Ghimire. Images are resized for previews and may be cropped on screen. The library uses reduced images of actual covers, publisher images, bindings or clearly identified pages from the editions. Four historical works are available as reflowed text with adapted section divisions, typography and tables. Every edition links to its source. The catalogue includes historical accounts whose language and interpretations reflect the prejudices of their period. Mother Tongue Pipal Pustak booklets are listed by Digital Himalaya’s English catalogue titles and retain the languages of the originals. The images in individual artifact records are from the Cleveland Museum of Art and The Metropolitan Museum of Art. Dates on objects follow the museum catalogues. The map and timeline use approximate dates or locations where indicated. Photographs and recordings retain the licenses listed below. Reuse of linked articles and websites is governed by their publishers. Ask before reusing material in ways that could misrepresent people or disregard cultural protocols.</p>
 <h2>Contribute or correct an entry</h2><p>Propose a source, another interpretation or a correction on ${link('GitHub', github + '/issues/new')}. To request removal, identify the public entry and ask for it to be withheld. Keep sensitive information, private correspondence and restricted knowledge out of public issues.</p>
 <details><summary>Photograph and recording credits</summary>${[...archive.images, ...archive.clips].map((m) => `<p>${escape(m.description)}</p>${credit(m)}`).join('')}</details>
 <p>${link('Full attribution and licenses', github + '/blob/gh-pages/NOTICE.md')}</p></div>`
  $('#forgetReading').onclick = () => {
    if (
      !window.confirm(
        'Remove Nepal Archive bookmarks and reading progress from this browser? You cannot undo this.',
      )
    )
      return
    try {
      for (const r of archive.records) if (r.reader) localStorage.removeItem('nepal.read.' + r.id)
      localStorage.removeItem('nepal.archive.saved')
      saved.clear()
      syncSaved()
      if (page === 'saved') showResults()
      if (page === 'books') refreshShelf(db())
      toast('Bookmarks and reading progress cleared')
    } catch {
      toast('Browser storage is unavailable')
    }
  }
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
  body('sources').innerHTML =
    heading(
      'Source directory',
      'Collections, publications and research tools for exploring Nepal. Each provider sets its own access and reuse terms.',
    ) +
    `<a href="#collections" class="readingMore">Search all four linked collections ${icon('arrow-right',16)}</a><div class="directory">${archive.sources.map((s) => `<article><h3><a href="#record/source-${escape(s.id)}">${escape(s.name)} ${icon('arrow-right',16)}</a></h3><p>${escape(s.coverage)}</p><small>${escape(s.license)}</small><p>${link('Visit source',s.url)}</p></article>`).join('')}</div>`
}

// Unified one-page chapter registry, lazy mounting, scroll-spy, and overlay routing.
const CHAPTERS = [
  ['explore', '01', 'Discover', '#explore'],
  ['library', '02', 'Library', '#books'],
  ['artifacts', '03', 'Museum Exhibit', '#artifacts'],
  ['history', '04', 'Visual History', '#history'],
  ['communities', '05', 'Communities', '#communities'],
  ['atlas', '06', 'Cultural Map', '#atlas'],
  ['stories', '07', 'Archive Stories', '#stories'],
  ['readings', '08', 'Community Readings', '#readings'],
  ['sounds', '09', 'Sound Library', '#sounds'],
  ['collections', '10', 'Linked Collections', '#collections'],
  ['sources', '11', 'Sources', '#sources'],
  ['about', '12', 'About', '#about'],
]
const LIBRARY_TABS = [
  ['books', '#books', 'Books'],
  ['artifacts', '#artifacts/index', 'Artifacts'],
  ['history', '#history/index', 'Timeline'],
  ['culture', '#culture', 'Living culture'],
  ['research', '#research', 'Research'],
  ['all', '#all', 'All entries'],
  ['saved', '#saved', 'Saved'],
]
const mounted = new Set(['explore'])
const mounting = new Map()
const shelfStates = new Map()
let activeChapter = 'explore',
  activeReadingPath = '#readings',
  activeCollectionsQuery = '',
  recentHistoryMode = false,
  detailFocusFrom = null,
  detailRootDepth = 0,
  entryRootDepth = 0,
  programmaticScrollUntil = 0,
  chapterObserver,
  booted = false

function headerHeight() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 0
}
function tabCount(tab) {
  if (tab === 'saved') return saved.size
  if (tab === 'all') return archive.records.length
  if (tab === 'research') return archive.records.filter((r) => r.doi).length
  if (tab === 'culture') return archive.records.filter(isCulture).length
  const cat = libraryNames[tab]?.[0]
  return archive.records.filter((r) => r.category === cat).length
}
function basePage(r) {
  if (!r) return 'books'
  if (isCulture(r)) return 'culture'
  if (r.doi) return 'research'
  return { book: 'books', artifact: 'artifacts', history: 'history' }[r.category] || 'all'
}
function chapterTitle(ch = activeChapter) {
  if (ch === 'explore') return 'Nepal Archive · Books, artifacts and history of Nepal'
  if (ch === 'library') return (libraryNames[page]?.[1] || 'Library') + ' · Nepal Archive'
  if (ch === 'readings') return 'Community readings · Nepal Archive'
  const label = {
    artifacts: 'Museum exhibit',
    history: 'History of Nepal',
    communities: 'Communities of Nepal',
    atlas: 'Cultural map',
    stories: 'Archive stories',
    sounds: 'Sound library',
    collections: 'Linked collections',
    sources: 'Source directory',
    about: 'About',
  }[ch]
  return label ? label + ' · Nepal Archive' : 'Nepal Archive · Books, artifacts and history of Nepal'
}
function chapterHash(ch = activeChapter) {
  if (ch === 'explore') return '#explore'
  if (ch === 'library') {
    if (page === 'artifacts') return '#artifacts/index'
    if (page === 'history') return recentHistoryMode ? '#history/recent' : '#history/index'
    return '#' + page
  }
  if (ch === 'readings') return activeReadingPath || '#readings'
  if (ch === 'collections') return '#collections' + (activeCollectionsQuery ? '?' + activeCollectionsQuery : '')
  return '#' + ch
}
function navHashForChapter(ch = activeChapter) {
  if (ch === 'library') return '#' + page
  return '#' + ch
}
function saveShelfState() {
  if (!page || !mounted.has('library') || !$('#results')) return
  shelfStates.set(page, {
    current,
    view,
    limit,
    options: { ...options },
    search: $('#local')?.value || '',
    onsite: !!$('#onsite')?.checked,
    topics: $('#categories')?.scrollLeft || 0,
    recent: recentHistoryMode,
  })
}
function saveBrowse() {
  saveShelfState()
}
function setLibraryShelf(nextTab, opts = {}) {
  const tab = Object.hasOwn(libraryNames, nextTab) ? nextTab : 'books'
  const wantRecent = tab === 'history' && !!opts.recent
  if (
    mounted.has('library') &&
    page === tab &&
    $('#results') &&
    (tab !== 'history' || recentHistoryMode === wantRecent) &&
    !opts.force
  ) {
    syncLibraryTabs()
    return
  }
  saveShelfState()
  page = tab
  const prior = opts.recent !== undefined && tab === 'history' ? null : shelfStates.get(tab)
  recentHistoryMode = wantRecent
  current = wantRecent ? '2025 onward' : prior?.current || 'all'
  options = wantRecent ? { ...defaults(), sort: 'year' } : prior?.options ? { ...prior.options } : defaults()
  view = prior?.view || (tab === 'research' ? 'list' : 'tiles')
  limit = prior?.limit || 12
  const host = body('library')
  host.className = 'pageBody wrap ' + tab
  controls(prior)
  if (tab === 'history') {
    host.insertAdjacentHTML(
      'afterbegin',
      `<div class="indexTools"><a href="#history" class="returnJourney">${icon('arrow-left', 17)} Visual history</a>
       <a href="#history/index">All ${db().length} events</a><a href="#history/recent">Recent events ${icon('arrow-right', 15)}</a></div>`,
    )
    const hint = host.querySelector('.hint')
    if (hint)
      hint.textContent =
        'Selected events from the sixth century BCE through 24 December 2026. Dates given as ranges are placed by approximate year.'
  }
  if (prior?.topics && $('#categories')) $('#categories').scrollLeft = prior.topics
  syncLibraryTabs()
}
function syncLibraryTabs() {
  $$('.libraryTabs a[data-tab]').forEach((a) => {
    const on = a.dataset.tab === page
    if (on) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
}
function setupOnePage() {
  page = 'books'
  $('#chapterRail').innerHTML = CHAPTERS.map(
    ([key, no, label, href]) =>
      `<a href="${href}" data-section="${key}"><span>${no}</span><b>${escape(label)}</b></a>`,
  ).join('')
  $('#chapters').innerHTML = CHAPTERS.slice(1)
    .map(
      ([key, no, label]) =>
        `<section class="chapter pending" id="sec-${key}" data-section="${key}" tabindex="-1" aria-labelledby="sec-${key}-label">
          <div class="chapterMark wrap"><span class="chapterNo">${no}</span><h2 class="chapterLabel" id="sec-${key}-label">${escape(label)}</h2><span class="chapterRule"></span></div>
          ${
            key === 'library'
              ? `<nav class="libraryTabs" aria-label="Library shelves">${LIBRARY_TABS.map(
                  ([tab, href, name]) =>
                    `<a href="${href}" data-tab="${tab}">${escape(name)} <small>${tabCount(tab)}</small></a>`,
                ).join('')}</nav>`
              : ''
          }
          <div class="pageBody${key === 'history' ? ' journey' : ' wrap ' + (key === 'library' ? 'books' : key)}"></div>
        </section>`,
    )
    .join('')
  detail.innerHTML = `<div class="detailBar">
    <button type="button" class="detailBack" id="detailBack"></button>
    <span class="detailCrumb" id="detailCrumb"></span>
    <button type="button" class="close" data-close-detail aria-label="Close">${icon('x', 22)}</button>
  </div>
  <div class="pageBody wrap" id="detailBody"></div>`
  homepage()
  dashboard = createDashboard(archive, {
    icon,
    escape,
    link,
    syncPlayer,
    minutes,
    bookmark,
    syncSaved,
    saveBrowse,
  })
  dashboard.attach($('#hits'), query.value, null)
  $('#welcome').hidden = !!query.value.trim()
  $('#hits').hidden = !query.value.trim()
  chapterObserver = new IntersectionObserver(
    (entries) => {
      for (const item of entries) {
        if (!item.isIntersecting) continue
        chapterObserver.unobserve(item.target)
        ensureChapter(item.target.dataset.section)
      }
    },
    { rootMargin: '600px 0px 600px 0px' },
  )
  $$('#chapters > .chapter.pending').forEach((sec) => chapterObserver.observe(sec))
  new ResizeObserver(() => realignAnchor()).observe($('#chapters'))
}

const CHAPTER_ORDER = new Map(CHAPTERS.map(([key], i) => [key, i]))
let anchorLockChapter = null,
  anchorLockUntil = 0
function realignAnchor() {
  if (!anchorLockChapter || anchorLockChapter === 'explore' || performance.now() >= anchorLockUntil)
    return
  const targetSec = $('#sec-' + anchorLockChapter)
  if (!targetSec) return
  const desiredViewTop = headerHeight() + 8
  const delta = targetSec.getBoundingClientRect().top - desiredViewTop
  if (Math.abs(delta) > 3) {
    programmaticScrollUntil = performance.now() + 120
    window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: 'instant' })
  }
}
for (const ev of ['wheel', 'touchstart', 'pointerdown'])
  window.addEventListener(
    ev,
    () => {
      anchorLockUntil = 0
    },
    { passive: true },
  )

async function mountChapter(key, opts = {}) {
  const sec = $('#sec-' + key)
  const el = body(key)
  if (!sec || !el) return
  try {
    if (key === 'library') {
      setLibraryShelf(opts.tab || page || 'books', { ...opts, force: true })
    } else if (key === 'artifacts') {
      const items = archive.records.filter((r) => r.category === 'artifact')
      el.innerHTML = `<div class="exhibitLinks"><a class="readingMore" href="#artifacts/index">Browse &amp; filter all ${items.length} museum objects in the Library ${icon('arrow-right', 16)}</a> <a class="readingMore" href="#collections?source=heritage">Browse the Nepal Heritage Catalogue selection ${icon('arrow-right', 16)}</a></div>`
      gallery(el, items, { escape, icon, inspectImage })
    } else if (key === 'history') {
      const events = archive.records.filter((r) => r.category === 'history')
      journeyCleanup?.()
      journeyCleanup = journey(el, events, { escape, icon, inspectImage, record })
    } else if (key === 'communities') {
      el.innerHTML = '<p class="loading" role="status">Opening community histories…</p>'
      const data = await directory(archive)
      const ui = { escape, icon, inspectImage, credit, routeURL, toast, link }
      renderCommunities(el, undefined, data, ui)
      enhanceDirectory(el, data, ui)
    } else if (key === 'atlas') {
      el.innerHTML = '<p class="loading">Loading the map…</p>'
      atlasCleanup?.()
      atlasCleanup = renderAtlas(el, archive.records)
    } else if (key === 'stories') {
      el.innerHTML = '<p class="loading" role="status">Opening archive stories…</p>'
      const data = await discovery(archive)
      renderReading(el, 'stories', data, { escape, icon, link, inspectImage })
    } else if (key === 'readings') {
      activeReadingPath = opts.readingPath || activeReadingPath || '#readings'
      communityReadings(activeReadingPath)
    } else if (key === 'sounds') {
      sounds()
    } else if (key === 'collections') {
      el.innerHTML = '<p class="loading" role="status">Opening linked collections…</p>'
      const volumes = await getCollections()
      if (opts.collectionsParams !== undefined && opts.collectionsParams !== null)
        activeCollectionsQuery = opts.collectionsParams.toString()
      renderCollections(
        el,
        volumes,
        { escape, icon, link, inspectImage, routeURL },
        {
          params: opts.collectionsParams || new URLSearchParams(activeCollectionsQuery),
          syncURL: () => activeChapter === 'collections' && !entry.open && !detail.open,
        },
      )
    } else if (key === 'sources') {
      sources()
    } else if (key === 'about') {
      about()
    }
    mounted.add(key)
    sec.classList.remove('pending')
    chapterObserver?.unobserve(sec)
    syncSaved()
    if (
      anchorLockChapter &&
      anchorLockChapter !== 'explore' &&
      performance.now() < anchorLockUntil &&
      CHAPTER_ORDER.get(key) < CHAPTER_ORDER.get(anchorLockChapter)
    ) {
      const targetSec = $('#sec-' + anchorLockChapter)
      if (targetSec) {
        const pinnedTop = Math.max(
          0,
          targetSec.getBoundingClientRect().top + window.scrollY - headerHeight() - 2,
        )
        programmaticScrollUntil = performance.now() + 120
        window.scrollTo({ top: pinnedTop, behavior: 'instant' })
      }
    }
  } catch (error) {
    console.error(error)
    sec.classList.remove('pending')
    el.innerHTML = `<div class="empty"><h2>Unable to load this section</h2><button type="button" data-retry="${escape(key)}">Try again</button></div>`
  }
}

async function ensureChapter(key, opts = {}) {
  if (!key || key === 'explore') return
  if (mounted.has(key)) {
    if (key === 'library' && opts.tab) setLibraryShelf(opts.tab, opts)
    else if (key === 'readings' && opts.readingPath && opts.readingPath !== activeReadingPath) {
      activeReadingPath = opts.readingPath
      communityReadings(activeReadingPath)
      syncSaved()
    } else if (key === 'collections' && opts.collectionsParams) {
      const nextQuery = opts.collectionsParams.toString()
      if (nextQuery !== activeCollectionsQuery) {
        activeCollectionsQuery = nextQuery
        const volumes = await getCollections()
        renderCollections(
          body('collections'),
          volumes,
          { escape, icon, link, inspectImage, routeURL },
          {
            params: opts.collectionsParams,
            syncURL: () => activeChapter === 'collections' && !entry.open && !detail.open,
          },
        )
      }
    }
    return
  }
  if (mounting.has(key)) {
    await mounting.get(key)
    return ensureChapter(key, opts)
  }
  const job = mountChapter(key, opts).finally(() => mounting.delete(key))
  mounting.set(key, job)
  return job
}

function parseRoute(rawHash = currentRoute()) {
  const raw = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash
  const qIndex = raw.indexOf('?')
  const pathPart = qIndex >= 0 ? raw.slice(0, qIndex) : raw
  const queryPart = qIndex >= 0 ? raw.slice(qIndex + 1) : ''
  if (pathPart === 'entry' || pathPart.startsWith('entry/')) {
    const item = record(pathPart.slice(6))
    if (!item) return { kind: 'section', chapter: 'explore', invalidEntry: true }
    const baseChapter =
      item.category === 'book'
        ? 'library'
        : item.category === 'artifact'
          ? 'artifacts'
          : item.category === 'history'
            ? 'history'
            : 'library'
    return { kind: 'entry', item, baseChapter, tab: basePage(item) }
  }
  if (pathPart.startsWith('communities/') && pathPart.length > 12) {
    return {
      kind: 'detail',
      detailKind: 'community',
      id: pathPart.slice(12),
      path: pathPart,
      baseChapter: 'communities',
    }
  }
  if (/^(stories|record|study)\/.+/.test(pathPart)) {
    return {
      kind: 'detail',
      detailKind: 'reading',
      path: pathPart,
      baseChapter: pathPart.startsWith('record/source-') ? 'sources' : 'stories',
    }
  }
  if (pathPart === 'books') return { kind: 'section', chapter: 'library', tab: 'books' }
  if (pathPart === 'artifacts/index') return { kind: 'section', chapter: 'library', tab: 'artifacts' }
  if (pathPart === 'history/index')
    return { kind: 'section', chapter: 'library', tab: 'history', recent: false }
  if (pathPart === 'history/recent')
    return { kind: 'section', chapter: 'library', tab: 'history', recent: true }
  if (['culture', 'research', 'all', 'saved'].includes(pathPart))
    return { kind: 'section', chapter: 'library', tab: pathPart }
  if (pathPart === 'readings' || pathPart.startsWith('readings/'))
    return { kind: 'section', chapter: 'readings', readingPath: '#' + pathPart }
  if (pathPart === 'collections') {
    const fromLocation =
      !queryPart && location.pathname.endsWith('/collections/') && location.search
        ? location.search.slice(1)
        : queryPart
    return {
      kind: 'section',
      chapter: 'collections',
      collectionsParams: fromLocation ? new URLSearchParams(fromLocation) : null,
    }
  }
  if (
    [
      'explore',
      'library',
      'artifacts',
      'history',
      'communities',
      'atlas',
      'stories',
      'sounds',
      'sources',
      'about',
    ].includes(pathPart)
  ) {
    return { kind: 'section', chapter: pathPart, tab: pathPart === 'library' ? page || 'books' : undefined }
  }
  return { kind: 'section', chapter: 'explore' }
}

function updateActiveNav(ch = activeChapter) {
  activeChapter = ch
  const target = navHashForChapter(ch)
  $$('header a, .dock a').forEach((a) => {
    if (a.getAttribute('href') === target) a.setAttribute('aria-current', 'true')
    else a.removeAttribute('aria-current')
  })
  $$('#chapterRail a[data-section]').forEach((a) => {
    if (a.dataset.section === ch) a.setAttribute('aria-current', 'true')
    else a.removeAttribute('aria-current')
  })
  if (!entry.open && !detail.open) document.title = chapterTitle(ch)
}

function scrollToChapter(ch, { instant = false, focus = false } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let top = 0
  if (ch !== 'explore') {
    const sec = $('#sec-' + ch)
    if (sec) top = Math.max(0, sec.getBoundingClientRect().top + window.scrollY - headerHeight() - 8)
  }
  const fromIdx = CHAPTER_ORDER.get(activeChapter) ?? 0
  const toIdx = CHAPTER_ORDER.get(ch) ?? 0
  const [lo, hi] = fromIdx < toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx]
  let crossesPending = false
  for (let i = Math.max(1, lo); i < hi; i++) {
    if (!mounted.has(CHAPTERS[i][0])) crossesPending = true
  }
  const far = Math.abs(window.scrollY - top) > window.innerHeight * 2.2
  const useInstant = instant || calm || far || crossesPending
  const behavior = useInstant ? 'instant' : 'smooth'
  programmaticScrollUntil = performance.now() + (behavior === 'smooth' ? 850 : 120)
  anchorLockChapter = useInstant ? ch : null
  anchorLockUntil = useInstant ? performance.now() + 1400 : 0
  updateActiveNav(ch)
  window.scrollTo({ top, behavior })
  if (focus && ch !== 'explore') $('#sec-' + ch)?.focus({ preventScroll: true })
}

let spyFrame = 0,
  urlSyncTimer = 0
function measureScrollSpy() {
  spyFrame = 0
  const hdr = headerHeight()
  const heroRect = $('#discovery').getBoundingClientRect()
  const onHome = heroRect.bottom > hdr + 36
  document.body.classList.toggle('onHome', onHome)
  if ($('#cycle')) $('#cycle').hidden = !onHome
  if (performance.now() < programmaticScrollUntil || entry.open || detail.open) return
  const probe = hdr + Math.min(220, window.innerHeight * 0.28)
  let found = 'explore'
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 10) {
    found = CHAPTERS.at(-1)[0]
  } else {
    for (const [key] of CHAPTERS.slice(1)) {
      const sec = $('#sec-' + key)
      if (sec && sec.getBoundingClientRect().top <= probe) found = key
    }
  }
  if (found !== activeChapter) updateActiveNav(found)
  clearTimeout(urlSyncTimer)
  urlSyncTimer = setTimeout(() => {
    if (entry.open || detail.open || $('dialog[open]') || performance.now() < programmaticScrollUntil)
      return
    const desired = routeURL(chapterHash(activeChapter))
    if (location.href !== desired) {
      try {
        history.replaceState({ ...history.state, depth: 0 }, '', desired)
      } catch {
        // Ignore browser history throttling during rapid scroll.
      }
    }
  }, 220)
}
function onWindowScroll() {
  if (!spyFrame) spyFrame = requestAnimationFrame(measureScrollSpy)
}

async function showDetail(parsed) {
  const detailBody = $('#detailBody')
  const crumb = $('#detailCrumb')
  const backBtn = $('#detailBack')
  const depth = Number.isSafeInteger(history.state?.depth) ? history.state.depth : 0
  if (!detail.open) {
    detailFocusFrom = document.activeElement
    detailRootDepth = depth
    detail.showModal()
  }
  const stepsInDetail = detailRootDepth > 0 && depth >= detailRootDepth ? depth - detailRootDepth + 1 : 1
  profileCleanup?.()
  profileCleanup = null
  detail.dataset.detailPath = parsed.path
  detail.dataset.baseChapter = parsed.baseChapter
  detailBody.className = 'pageBody wrap ' + (parsed.detailKind === 'community' ? 'communities' : 'stories')
  detailBody.innerHTML = '<p class="loading" role="status">Opening the archive…</p>'
  backBtn.innerHTML =
    icon('arrow-left', 18) +
    ' ' +
    (stepsInDetail > 1
      ? 'Back'
      : parsed.detailKind === 'community'
        ? 'Communities'
        : parsed.baseChapter === 'sources'
          ? 'Sources'
          : 'Stories')
  backBtn.onclick = () => (stepsInDetail > 1 ? history.back() : closeDetail())
  crumb.textContent =
    parsed.detailKind === 'community'
      ? parsed.id === 'research'
        ? 'Contemporary research'
        : 'Community history'
      : parsed.path.startsWith('study/')
        ? 'Research note'
        : parsed.path.startsWith('record/')
          ? 'Linked record'
          : 'Archive story'
  detail.scrollTop = 0
  detail.querySelector('[data-close-detail]')?.focus({ preventScroll: true })
  try {
    if (parsed.detailKind === 'community') {
      const data = await directory(archive)
      if (detail.dataset.detailPath !== parsed.path) return
      const ui = { escape, icon, inspectImage, credit, routeURL, toast, link, scrollRoot: detail }
      const group = data.byId.get(parsed.id)
      const material = group && (await storyResources().catch(() => null))
      if (detail.dataset.detailPath !== parsed.path) return
      renderCommunities(detailBody, parsed.id, data, ui)
      if (material) profileCleanup = mountProfile(detailBody, group, data, material, ui)
      const research = detailBody.querySelector('.profileStudies')
      if (research) {
        archiveStories()
          .then((all) => {
            if (!research.isConnected) return
            const matches = all.filter((s) => s.groups?.includes(parsed.id))
            if (matches.length)
              research.insertAdjacentHTML(
                'beforeend',
                `<section><h2>Archive stories</h2>${matches
                  .map(
                    (s) =>
                      `<p><a href="#stories/${escape(s.id)}">${escape(s.title)} ${icon('arrow-right', 16)}</a></p>`,
                  )
                  .join('')}</section>`,
              )
          })
          .catch(() => {})
      }
    } else {
      const data = await discovery(archive)
      if (detail.dataset.detailPath !== parsed.path) return
      renderReading(detailBody, parsed.path, data, { escape, icon, link, inspectImage })
    }
    const title = detailBody.querySelector('h1')?.textContent?.trim()
    if (title) {
      crumb.textContent = title
      if (!entry.open) document.title = title + ' · Nepal Archive'
    }
    syncSaved()
  } catch (error) {
    console.error(error)
    if (detail.dataset.detailPath === parsed.path) {
      detailBody.innerHTML =
        '<div class="empty"><h2>Unable to open this record</h2><button type="button" data-close-detail>Return to archive</button></div>'
    }
  }
}

function closeDetailOverlayDOM() {
  if (!detail.open) return
  profileCleanup?.()
  profileCleanup = null
  detail.removeAttribute('data-detail-path')
  detail.close()
  detailRootDepth = 0
  detailFocusFrom?.focus?.({ preventScroll: true })
  detailFocusFrom = null
}

function closeEntryOverlayDOM() {
  if (!entry.open) return
  entry.close()
  entryRootDepth = 0
  if (!detail.open) focusFrom?.focus?.({ preventScroll: true })
}

function closeDetail() {
  const depth = Number.isSafeInteger(history.state?.depth) ? history.state.depth : 0
  if (detailRootDepth > 0 && depth >= detailRootDepth) {
    history.go(-(depth - detailRootDepth + 1))
  } else {
    const baseCh = detail.dataset.baseChapter || 'communities'
    closeDetailOverlayDOM()
    history.pushState({ depth: 0 }, '', routeURL(chapterHash(baseCh)))
    route({ scroll: false })
  }
}

function closeEntry() {
  const depth = Number.isSafeInteger(history.state?.depth) ? history.state.depth : 0
  if (entryRootDepth > 0 && depth >= entryRootDepth) {
    history.go(-(depth - entryRootDepth + 1))
  } else if (modalDepth > 0) {
    history.go(-modalDepth)
  } else {
    const item = record(entry.dataset.entryId)
    const fallbackHash = detail.open
      ? '#' + detail.dataset.detailPath
      : item?.category === 'book'
        ? '#books'
        : chapterHash(activeChapter)
    closeEntryOverlayDOM()
    history.pushState({ depth: detail.open ? depth : 0 }, '', routeURL(fallbackHash))
    route({ scroll: false })
  }
}

async function route(navOpts = {}) {
  const rawHash =
    location.hash.startsWith('#collections?') ? location.hash : currentRoute()
  if (
    handleToolNavigation() &&
    (!entry.open || rawHash === '#entry/' + entry.dataset.entryId) &&
    (!detail.open || entry.open || rawHash === '#' + detail.dataset.detailPath)
  ) {
    saveBrowse()
    return
  }
  toggleLinks(false)
  menu(false)
  if (location.hash === '#collections' || location.hash.startsWith('#collections?'))
    history.replaceState(history.state, '', routeURL(location.hash))
  const parsed = parseRoute(rawHash)
  const item = parsed.kind === 'entry' ? parsed.item : undefined
  const scanParam = new URLSearchParams(location.search).get('scan')
  const scan =
    !location.hash &&
    item?.scan &&
    /^[1-9]\d{0,3}$/.test(scanParam) &&
    Number(scanParam) <= item.scan.pages
      ? Number(scanParam)
      : null
  if (scan && booted && history.state?.citationFrom) {
    readVolume(item, icon, scan)
    return
  }
  if (item && scanParam !== null && !history.state?.citationFrom)
    history.replaceState(history.state, '', shareURL(item))
  if (location.hash && (parsed.tab === 'books' || item?.category === 'book'))
    history.replaceState(history.state, '', routeURL(location.hash))
  else if (parsed.invalidEntry)
    history.replaceState({ depth: 0 }, '', routeURL('#explore'))

  const depth = Number.isSafeInteger(history.state?.depth) ? history.state.depth : 0

  if (parsed.kind === 'entry') {
    if (!booted) {
      await ensureChapter(parsed.baseChapter, { tab: parsed.tab })
      if (parsed.baseChapter !== 'explore')
        scrollToChapter(parsed.baseChapter, { instant: true })
    }
    if (!entry.open) entryRootDepth = depth
    modalDepth =
      entryRootDepth > 0 && depth >= entryRootDepth
        ? depth - entryRootDepth + 1
        : depth > 0
          ? depth
          : 0
    showEntry(item)
    if (scan) readVolume(item, icon, scan)
    return
  }

  if (entry.open) closeEntryOverlayDOM()

  if (parsed.kind === 'detail') {
    if (!booted) {
      await ensureChapter(parsed.baseChapter)
      scrollToChapter(parsed.baseChapter, { instant: true })
    }
    if (detail.open && detail.dataset.detailPath === parsed.path) {
      const title = $('#detailBody h1')?.textContent?.trim()
      if (title) document.title = title + ' · Nepal Archive'
      return
    }
    await showDetail(parsed)
    return
  }

  if (detail.open) closeDetailOverlayDOM()

  const targetChapter = parsed.chapter || 'explore'
  const wasMounted = targetChapter === 'explore' || mounted.has(targetChapter)
  const stayInPlace =
    navOpts.scroll === false ||
    (booted &&
      targetChapter === 'readings' &&
      activeChapter === 'readings' &&
      parsed.readingPath)
  await ensureChapter(targetChapter, parsed)
  updateActiveNav(targetChapter)
  if (!stayInPlace) {
    scrollToChapter(targetChapter, {
      instant: !booted || !wasMounted || !!navOpts.instant,
      focus: !!navOpts.focus,
    })
  }
}

function toggleLinks(open) {
  $('#links').hidden = !open
  $('#subnav').setAttribute('aria-expanded', open)
}
function menu(open) {
  $('#menu').setAttribute('aria-expanded', open)
  $('#nav').classList.toggle('expanded', open)
  $('#menu').innerHTML = icon(open ? 'x' : 'menu', 24)
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (button?.id === 'subnav') {
    toggleLinks($('#links').hidden)
    return
  }
  toggleLinks(false)
  if (button?.id !== 'menu' && $('#nav').classList.contains('expanded')) menu(false)
  if (e.target.closest('a.skip')) {
    e.preventDefault()
    $('#main').focus()
    return
  }
  if (button?.hasAttribute('data-close-detail')) {
    closeDetail()
    return
  }
  if (button?.dataset.retry) {
    const key = button.dataset.retry
    mounted.delete(key)
    ensureChapter(key)
    return
  }
  const a = e.target.closest('a')
  const destination = a?.getAttribute('href')
  if (destination?.startsWith('#') || button?.id === 'find') saveBrowse()
  if (button?.id === 'find') {
    if (detail.open) closeDetailOverlayDOM()
    if (entry.open) closeEntryOverlayDOM()
    history.pushState({ depth: 0 }, '', routeURL('#explore'))
    scrollToChapter('explore')
    query.focus({ preventScroll: true })
    return
  }
  if (button?.id === 'menu') {
    const open = !$('#nav').classList.contains('expanded')
    menu(open)
    if (open && !e.detail) $('#nav a').focus()
    return
  }
  if (a?.dataset.scan && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault()
    saveBrowse()
    readVolume(record(a.dataset.edition), icon, Number(a.dataset.scan))
    return
  }
  if (a && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return
  if (destination?.startsWith('#') && booted) {
    // Allow internal anchors inside journey chapters or community profiles if not an app route.
    if (destination.startsWith('#journey-chapter-')) return
    e.preventDefault()
    const next = parseRoute(destination)
    const curDepth = Number.isSafeInteger(history.state?.depth) ? history.state.depth : 0
    if (next.kind === 'entry' || next.kind === 'detail') {
      history.pushState({ depth: curDepth + 1 }, '', routeURL(destination))
      route()
      return
    }
    const inLibraryTabs = !!a.closest('.libraryTabs')
    if (
      next.chapter === 'explore' &&
      activeChapter === 'explore' &&
      !entry.open &&
      !detail.open &&
      window.scrollY < 40
    ) {
      if (query.value) {
        query.value = ''
        homeSearch()
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    history.pushState({ depth: 0 }, '', routeURL(destination))
    route({ scroll: !inLibraryTabs })
    return
  }
  if (!button) return
  const d = button.dataset
  if (d.remove) {
    const key = d.remove
    const field = $('#local')
    if (key === 'search' && field) {
      field.value = ''
      resetLimit()
      field.focus()
      return
    }
    if (key === 'topic') current = 'all'
    else if (key === 'onsite' && $('#onsite')) $('#onsite').checked = false
    else options[key] = defaults()[key]
    resetLimit()
    if (key === 'topic') revealTopic()
    const focus = $('#applied button') || $('#filter') || field || query
    focus.focus({ preventScroll: true })
  }
  if (d.category) {
    current = d.category
    resetLimit()
    revealTopic()
  }
  if (d.view) {
    view = d.view
    showResults()
  }
  if (d.passage && record(d.passage)?.text) {
    saveBrowse()
    readVolume(record(d.passage), icon, undefined, [Number(d.section), Number(d.block)])
    return
  }
  if (d.read && record(d.read)?.reader) {
    saveBrowse()
    const curDepth = Number.isSafeInteger(history.state?.depth) ? history.state.depth : 0
    history.pushState({ depth: curDepth + 1 }, '', routeURL('#entry/' + d.read))
    route()
    $('#read')?.click()
    return
  }
  if (d.share) shareDialog(d.share, icon)
  if (d.save) toggleSave(d.save)
  if (d.play !== undefined) play(+d.play)
  if ('reset' in d) clearFilters()
  if ('close' in d) entry.open ? closeEntry() : filters.close()
  if (button.id === 'load') {
    const prev = limit
    limit += 12
    showResults()
    body('library')?.querySelectorAll('.card .open')[prev]?.focus({ preventScroll: true })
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
detail.oncancel = (e) => {
  e.preventDefault()
  closeDetail()
}
for (const dialog of [entry, filters])
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return
    const b = dialog.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      dialog === entry ? closeEntry() : dialog.close()
  })
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#nav').classList.contains('expanded')) $('#menu').focus()
  if (e.key === 'Escape') {
    toggleLinks(false)
    menu(false)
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
    const scopedInput =
      activeChapter === 'library'
        ? $('#local')
        : activeChapter !== 'explore'
          ? $('#sec-' + activeChapter + ' input[type="search"]')
          : query
    if (scopedInput) {
      scopedInput.focus()
    } else {
      scrollToChapter('explore')
      query.focus({ preventScroll: true })
    }
  }
})
$('#search').onsubmit = (e) => {
  e.preventDefault()
  if (!query.value.trim()) {
    history.pushState({ depth: 0 }, '', routeURL('#all'))
    route()
    return
  }
  query.blur()
  dashboard?.reveal()
}
query.oninput = homeSearch
query.onkeydown = (event) => {
  if (event.key === 'Escape' && !event.isComposing && query.value) {
    event.preventDefault()
    $('#erase').click()
  }
}
$('#erase').onclick = () => {
  query.value = ''
  homeSearch()
  query.focus({ preventScroll: true })
}
$('#matchCount').onclick = () => {
  if (dashboard?.hasResults()) dashboard.reveal()
  else $('#erase').click()
}
$('.quick').onclick = (e) => {
  if (!e.target.matches('button')) return
  query.value = e.target.textContent
  homeSearch()
  query.focus({ preventScroll: true })
}
$$('[data-icon]').forEach(
  (el) => (el.outerHTML = icon(el.dataset.icon, el.dataset.icon === 'search' ? 22 : 20)),
)
const mobileIcons = ['layers', 'book-open', 'landmark', 'history', 'users', 'map']
$$('#nav > a').forEach((a, i) =>
  a.insertAdjacentHTML(
    'afterbegin',
    icon(mobileIcons[i]).replace('class="icon"', 'class="icon navIcon"'),
  ),
)
window.addEventListener('pagehide', saveBrowse)
getArchive()
  .then(async (data) => {
    archive = data
    for (const item of data.records) recordsById.set(item.id, item)
    loadSaved()
    syncSaved()
    history.scrollRestoration = 'manual'
    if (!history.state || typeof history.state.depth !== 'number')
      history.replaceState({ ...history.state, depth: 0 }, '')
    setupOnePage()
    await route({ instant: true })
    booted = true
    document.body.classList.remove('openingRoute')
    measureScrollSpy()
    window.addEventListener('scroll', onWindowScroll, { passive: true })
    window.addEventListener('resize', onWindowScroll, { passive: true })
    window.onpopstate = () => route()
  })
  .catch((error) => {
    document.body.classList.remove('openingRoute')
    console.error(error)
    home.innerHTML =
      '<div class="empty"><h2>Unable to open the collection</h2><a href="">Reload this page</a></div>'
  })
