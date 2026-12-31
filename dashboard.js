import { createViews, visual } from './views.js?v=glide1'
import { exhibitTile } from './exhibit.js?v=1'
import { archiveOrder, firstLook, trailCard, nextTiles, recordFigure, trailSearch, answerContext, trailProgress } from './flow.js?v=glide1'
import { recommend, prepareRecommendations } from './recommendations.js?v=glide1'
import { sections, directoryTiles } from './guide.js'
import { playMotion } from './motion.js?v=1'
import { captureTiles, revealTiles, enterWall, enterRoute } from './tile-motion.js?v=motion1'
import { catalogueRows, discovery, fold, labels, snippet } from './discovery.js?v=glide1'
import { load } from './catalog.js?v=archive2'
import { ask, textIndex } from './questions.js?v=glide1'
import { explorer, periodsFor } from './explorer.js?v=glide1'
import { createResponse } from './response.js?v=glide1'
import { collections } from './collections.js?v=flow1'
import { renderAtlas } from './atlas.js?v=glide1'
import { selections } from './gallery.js?v=flow1'
import { readingPosition, scanURL } from './library.js?v=glide1'
import { mountTileDetail } from './tile-detail.js?v=glide1'

const number = (n) => n.toLocaleString('en-US')
const BATCH_SIZE = 24
const thumbDirs = /^(?:assets\/(?:objects|photos|history)|data\/media)\/[\w.-]+\.webp$/
function thumbFor(file) {
  if (!file) return file
  if (thumbDirs.test(file)) return 'assets/thumbs/' + file.split('/').pop()
  return file
}

const eraNames = [
  'Ancient & Licchavi',
  'Early Medieval',
  'Malla Kingdoms',
  'Unification & Shah',
  'Rana Rule & 1951',
  'Panchayat & Multiparty',
  'Republic & Constitution',
  'Contemporary',
]

const symbol = {
  guide: 'globe', areas: 'map-pin', datasets: 'layers',
  books: 'book-open',
  heritage: 'landmark',
  places: 'map-pin',
  people: 'users',
  culture: 'flower',
  sound: 'headphones',
  languages: 'languages',
  history: 'history',
  stories: 'book-open-text',
  lineages: 'network',
  archive: 'file-text',
  studies: 'library',
  himalaya: 'archive',
  sources: 'globe',
}
const heroNames = [
  'peak',
  'trend',
  'temple',
  'script',
  'gold',
  'audio',
  'faces',
  'paper',
  'map',
  'city',
]
const starters = [
  [
    'peak',
    'assets/photos/everest.jpg',
    'Mount Everest',
    '8,848.86 m · Solukhumbu',
    '#stories/everest',
    'mountain',
    'Geography',
  ],
  [
    'temple',
    'data/media/stupa.webp',
    'Boudhanath',
    'Kathmandu',
    '#entry/Q889902',
    'map-pin',
    'Heritage',
  ],
  [
    'gold',
    'assets/objects/met-78187.webp',
    'Bhairava',
    'Gilded copper · 16th century',
    '#entry/object-met-78187',
    'landmark',
    'Artifact',
  ],
  [
    'faces',
    'assets/photos/tamu-lhosar.webp',
    'Tamu Lhosar',
    'Gurung New Year',
    '#entry/festival-tamu-lhosar',
    'flower',
    'Festival',
  ],
  [
    'paper',
    'assets/covers/brown.webp',
    'Picturesque Nepal',
    'Percy Brown · 1912',
    '#entry/book-brown',
    'book-open',
    'Book',
  ],
  [
    'city',
    'data/media/patan-night.webp',
    'Patan Durbar Square',
    'Lalitpur',
    '#entry/Q7144236',
    'map-pin',
    'Place',
  ],
]
const alternatives = [
  [
    'city',
    'data/media/pokhara.webp',
    'Pokhara',
    'Phewa Lake · 1982',
    '#entry/Q6640',
    'map-pin',
    'Place',
  ],
  [
    'faces',
    'assets/photos/devi-nach.webp',
    'Indra Jatra',
    'Kathmandu',
    '#entry/Q301339',
    'flower',
    'Festival',
  ],
  [
    'paper',
    'assets/photos/peacock-window.webp',
    'The Peacock Window',
    'Newa architecture',
    '#entry/Q7016535',
    'landmark',
    'Architecture',
  ],
  [
    'temple',
    'data/media/janakpur.webp',
    'Janaki Mandir',
    'Janakpur',
    '#entry/Q3161830',
    'map-pin',
    'Heritage',
  ],
  [
    'gold',
    'assets/objects/cma-125561.webp',
    'Vasudhara',
    '14th–15th century',
    '#entry/object-cma-125561',
    'landmark',
    'Artifact',
  ],
]
const prompts = [
  'Gurung vs Magar',
  'Recent events',
  'Where do the Tharu live?',
  'How tall is Everest?',
  'Sherpa migration',
  'Kathmandu',
  'Khas Arya',
  'Newar',
  'Dashain',
  'Books on Nepal',
  'Patan',
  'Tamang',
  'glacier',
  'मादल',
]
const lensLabels = {
  ...sections,
  explore: 'Discover',
  gallery: 'Gallery',
  timeline: 'Timeline',
  books: 'Books',
  artifacts: 'Artifacts',
  history: 'History',
  'history-recent': 'Recent events',
  communities: 'Communities',
  atlas: 'Cultural map',
  stories: 'Stories',
  readings: 'Readings',
  sounds: 'Sound library',
  research: 'Research',
  collections: 'Linked collections',
  culture: 'Living culture',
  all: 'All entries',
  saved: 'Saved',
  sources: 'Sources',
  about: 'About',
}
const waveHeights = [
  9, 14, 21, 13, 26, 37, 21, 10, 15, 24, 30, 16, 39, 49, 26, 31, 17, 14, 28, 36, 18, 11, 23, 18, 29,
  43, 30, 54, 41, 31, 15, 9, 23, 19, 12, 30, 47, 25, 32, 20, 11, 21, 18, 13, 9, 6,
]
const github = 'https://github.com/devshashwat/nepal-cultural-commons'

export function createDashboard(archive, ui) {
  const {
    escape: e,
    icon,
    link,
    minutes,
    bookmark,
    syncSaved,
    syncPlayer,
    syncTime,
    record,
    isCulture,
    savedSet,
    onSavedExport,
    onAboutAction,
    onRouteChange,
  } = ui

  const $ = (s) => document.querySelector(s)
  const board = $('#discovery')
  const mosaic = $('#mosaic')
  const facetsBar = $('#tileFacets')
  const cycle = $('#cycle')
  const sentinel = $('#tileSentinel')
  const loadMoreBtn = $('#loadMoreTiles')
  const autoLoad = $('#autoLoadTiles')
  const instant = $('#instant')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const corner = icon('arrow-up-right', 18)

  // The system preference can change without changing the reader’s own choice.
  let playing = true
  let round = 0
  let timer = null
  let scanTimer = null
  let data = { rows: catalogueRows(archive) }
  let ready = false
  let failed = false

  // Active unified state
  let lens = 'explore'
  let q = ''
  let category = 'all'
  let onsiteOnly = false
  let bookGenre = ''
  let directoryFilters = {}
  let communityFilter = 'all'
  let collectionSource = 'all'
  let collectionImages = false
  let readingSlug = 'all'
  let eraFilter = null
  let atlasVisibleIds = null
  let atlasHasFilter = false
  let desk = {}
  let booksIndex = null
  const scans = { editions: [], postings: Object.create(null) }
  const loadedLetters = new Set()
  const requests = new Map()

  let lookup = null
  let found = []
  let stream = []
  let visibleCount = BATCH_SIZE
  let expandedHref = null
  let expandedScan = null
  let expandedPassage = null
  let expandedOpenReader = false
  let expandedCleanup = null
  let closingRecord = false
  let initialRecordY = null
  let atlasCleanup = null
  let promptIndex = 0
  let prevFocusedBeforeExpand = null

  const tileNodes = new Map()
  let editingSearch = false
  const canAnimate = () => !reduce.matches && playing && !editingSearch
  const response = createResponse(instant, ui, canAnimate, selectType, starters)

  // Quick surprise button
  const shuffle = board.querySelector('.quick .shuffle')
  shuffle.disabled = false
  shuffle.onclick = (event) => {
    event.stopPropagation()
    ui.searchFor(prompts[promptIndex++ % prompts.length])
  }

  function graph(values, gradId = 'wash') {
    const max = Math.max(...values, 1)
    const points = values.map((v, i) => [
      Math.round((320 * i) / Math.max(1, values.length - 1)),
      68 - Math.round((61 * v) / max),
    ])
    const d = 'M' + points.map((p) => p.join(',')).join(' L')
    return `<svg class="sparkline" viewBox="0 0 320 74" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${e(gradId)}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity=".03"/></linearGradient></defs>
      <path d="${d}L320,74H0Z" fill="url(#${e(gradId)})"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.1"/>
      ${points
        .slice(1, -1)
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="currentColor"/>`)
        .join('')}</svg>`
  }

  function trackMarkup(i) {
    const clip = archive.clips[i]
    if (!clip) return ''
    const rec = archive.records.find((r) => r.audio === clip)
    const recId = rec?.id
    const desc = i === 0 ? 'Balaram Gandarbha · 2012' :
      clip.description || rec?.region || clip.author || 'Field recording'
    const image = rec?.images[0]?.file
    return `<div class="tileCard trackTileWrap${image ? ' hasPortrait' : ''}">
      <button type="button" class="trackTile" data-play="${i}" aria-label="Play ${e(clip.title)}">
        <div class="tileBody">
          <span class="tileTop">${icon('headphones', 15)} Field recording</span>
          ${image ? `<img class="trackPortrait" src="${e(thumbFor(image))}" alt="" loading="lazy" decoding="async">` : ''}
          <span class="trackHeading">
            <strong>${e(i ? clip.title : 'Sarangi')}</strong>
            <small>${e(desc)}</small>
          </span>
          <span class="listen"><span class="circle">${icon('play', 16)}</span>
          <svg class="soundWave" viewBox="0 0 230 60" preserveAspectRatio="none" aria-hidden="true">
          ${waveHeights.map((v, n) => `<rect x="${n * 5}" y="${30 - v / 2}" width="2.6" rx="1.3" height="${v}" fill="currentColor"/>`).join('')}</svg>
          <span class="trackDur">${minutes(clip.duration || clip.duration_seconds)}</span></span>
        </div>
      </button>
      ${recId ? `<a class="tileContextLink" href="#entry/${e(recId)}" aria-label="Open details for ${e(clip.title)}" title="Open recording notes">${corner}</a>` : ''}
    </div>`
  }

  function photoMarkup(
    [, image, name, description, href, iconName, kind],
    extraCls = '',
    bookmarkRec = null,
  ) {
    return `<div class="tileCard boardPhotoWrap ${extraCls}">
      <a class="boardPhoto" href="${e(href)}">
        <div class="tileBg"><img src="${e(image)}" alt="" loading="lazy" decoding="async"></div>
        <div class="tileBody">
          <span class="tileTop">${icon(iconName, 16)} ${e(kind)}</span>
          <span class="tileCaption"><strong>${e(name)}</strong><span>${e(description)}</span></span>
          <span class="corner">${corner}</span>
        </div>
      </a>
      ${bookmarkRec ? bookmark(bookmarkRec) : ''}
    </div>`
  }

  function scanChips(x) {
    if (!x.scans?.length) return ''
    const btns = x.scans
      .slice(0, 3)
      .map(
        (pg) =>
          `<a class="scanMatch" href="${e(scanURL(x.r, pg))}" data-edition="${e(x.r.id)}" data-scan="${pg}">Scan ${pg}</a>`,
      )
      .join('')
    return `<div class="tileScanRow">${btns}${x.scans.length > 3 ? `<span class="scanMore">+${x.scans.length - 3}</span>` : ''}</div>`
  }

  function entryTileMarkup(x) {
    if (x.audio != null) return trackMarkup(x.audio)
    const figure = recordFigure(x, e)
    const wideYear = x.r?.category === 'history' && figure
    const book = x.r?.cover
    // A community guide and a profile can share a lead photo. Keep the
    // profile illustrated and give the guide its distinct story excerpt.
    const illustration =
      q && x.r?.category === 'community' && lookup.people.some((p) => p.picture === x.picture)
        ? null
        : x.picture
    const label = book
      ? x.r.genre
      : x.g
        ? 'Community history'
        : x.r?.category === 'community'
          ? 'Community guide'
          : x.item
            ? x.label
            : x.label || labels[x.type]
    const byline = book
      ? [x.r.authors[0], x.r.year].filter(Boolean).join(' · ')
      : [x.ne, x.guide || x.area || (wideYear && String(x.date) === String(x.r.year)) ? '' : x.context || x.date].filter(Boolean).join(' · ')
    const summary = !book && !x.area && (!illustration || !byline) ? snippet(x, lookup?.terms || '') : ''
    const citation = x.guide ? x.guide.source : x.dataset ? 'Open Data Nepal · ' + x.dataset.modified :
      x.area ? '2021 census' : x.r?.sources?.[0]?.label
    const sourceLine = citation ? `<small class="tileSource">${icon('link-2',14)} <span title="${e(citation)}">${e(citation)}</span></small>` : ''
    const read =
      book && x.r.reader
        ? `<button type="button" class="tileMiniRead" data-read-inline="${e(x.r.id)}">${icon('book-open', 16)} ${readingPosition(x.r) ? 'Continue reading' : 'Read'}</button>`
        : ''
    const passage = x.passage
      ? `<button type="button" class="tileMiniRead" data-passage-inline="${e(x.r.id)}" data-section="${x.passage.section}" data-block="${x.passage.block}">Read passage ${corner}</button>`
      : ''
    return `<div class="tileCard recordCard ${illustration ? 'illustrated' : 'textOnly'}">
       <a class="recordLink" href="${e(x.href)}">
        ${illustration ? `<div class="recordMedia ${book ? 'bookPedestal' : x.type === 'heritage' ? 'objectMedia' : ''}"><img src="${e(x.type === 'stories' ? illustration : thumbFor(illustration))}" data-full="${e(illustration)}" alt="" loading="lazy" decoding="async"></div>` : ''}
        <div class="recordCopy">
          <span class="tileTop">${icon(symbol[x.type] || 'layers', 16)}<span>${e(label || 'Entry')}</span></span>
          ${x.r?.category === 'history' ? figure : ''}
          <h3 title="${e(x.title)}">${e(x.title)}</h3>
          ${byline ? `<p class="recordMeta">${e(byline)}</p>` : ''}
          ${x.area ? figure : ''}
          ${summary ? `<p class="recordSummary">${e(summary)}</p>` : ''}
        </div>
        ${sourceLine}
       </a>
       ${bookmark(x.r || {id:x.href, title:x.title})}
       ${read || x.scans?.length || passage ? `<div class="recordActions">${passage || (!x.scans?.length ? read : '')}${scanChips(x)}</div>` : ''}
      </div>`
  }

  function openingPhoto(name, alternate = edition % 2) {
    return (alternate && alternatives.find(s => s[0] === name)) || starters.find(s => s[0] === name)
  }

  function heroSlotMarkup(name, alternate) {
    const starter = openingPhoto(name, alternate)
    if (starter) {
      const rec = starter[4].startsWith('#entry/') ? record(starter[4].slice(7)) : null
      return photoMarkup(starter, 'heroStarter', rec)
    }
    if (name === 'trend') {
      return `<div class="tileCard"><a href="#stories/population" class="populationTile">
        <div class="tileBg">${graph([5638749, 5573788, 5532574, 6283649, 8256625, 9412996, 11555983, 15022839, 18491097, 23151423, 26494504, 29164578], 'wash-pop')}</div>
        <div class="tileBody"><span class="tileTop">${icon('users', 16)} Population</span><span class="corner">${corner}</span>
        <strong>29.16<span>M</span></strong><small>2021 census</small></div></a></div>`
    }
    if (name === 'script') {
      return `<div class="tileCard"><a class="lingua" href="#stories/languages">
        <div class="tileBg"><span class="backLetter" lang="ne" aria-hidden="true">अ</span></div>
        <div class="tileBody"><span class="tileTop">${icon('languages', 18)} Languages</span><span class="corner">${corner}</span>
        <strong>124</strong><small>Mother tongues</small></div></a></div>`
    }
    if (name === 'map') {
      return `<div class="tileCard"><a class="country" href="#atlas" data-show-map aria-expanded="false">
        <div class="tileBg"><img src="assets/provinces.svg?v=lapis1" alt=""></div>
        <div class="tileBody"><span class="tileTop">${icon('map', 16)} Cultural map</span><span class="corner">${corner}</span>
        <strong>7 provinces</strong></div></a></div>`
    }
    if (name === 'audio') return trackMarkup(0)
    return ''
  }

  function objectStudyTileMarkup(entryTuple) {
    const [slug, , , points] = entryTuple
    const r = record('object-' + slug)
    if (!r) return ''
    return `<div class="tileCard objectStudyCard" data-study-id="${e(r.id)}">
      <div class="tileBg studyStage">
        <img src="${e(thumbFor(r.images[0].file))}" data-full="${e(r.images[0].file)}" alt="${e(r.images[0].description)}" loading="lazy" decoding="async">
        <div class="studyPins">${points
          .map(
            ([, , name], idx) =>
              `<button type="button" class="hotspotPin" data-tile-pin="${idx}" aria-label="Study ${e(name)}">${idx + 1}</button>`,
          )
          .join('')}</div>
      </div>
      <div class="tileBody studyBody">
        <span class="tileTop">${icon('landmark', 15)} Object study</span>
        <div class="studyInfo"></div><small>${e(r.museum)}</small>
        <div class="studyFoot">
          <a href="#entry/${e(r.id)}">Expand object ${corner}</a>
          <button type="button" class="studyReset" data-tile-pin-reset hidden>Reset</button>
        </div>
      </div>
      ${bookmark(r)}
    </div>`
  }

  function wireObjectStudyTile(tileEl, entryTuple) {
    const [, title, prompt, points] = entryTuple
    const img = tileEl.querySelector('.studyStage img')
    const pins = [...tileEl.querySelectorAll('[data-tile-pin]')]
    const info = tileEl.querySelector('.studyInfo')
    const resetBtn = tileEl.querySelector('[data-tile-pin-reset]')
    if (!img || !pins.length || !info) return
    let activePin = -1
    pins.forEach((btn, idx) => {
      btn.style.left = points[idx][0] + '%'
      btn.style.top = points[idx][1] + '%'
    })
    const apply = () => {
      const pt = points[activePin]
      img.style.transform = pt
        ? `translate(${(50 - pt[0]) * 2.1}%, ${(50 - pt[1]) * 2.1}%) scale(2.1)`
        : 'none'
      pins.forEach((b, i) => b.setAttribute('aria-pressed', String(i === activePin)))
      if (pt) {
        info.innerHTML = `<strong>${e(pt[2])}</strong><p>${e(pt[3])}</p>`
        if (resetBtn) resetBtn.hidden = false
      } else {
        info.innerHTML = `<strong>${e(title)}</strong><p>${e(prompt)}</p>`
        if (resetBtn) resetBtn.hidden = true
      }
    }
    tileEl.addEventListener('click', (ev) => {
      const pinBtn = ev.target.closest('[data-tile-pin]')
      if (pinBtn) {
        ev.stopPropagation()
        const idx = Number(pinBtn.dataset.tilePin)
        activePin = activePin === idx ? -1 : idx
        apply()
        return
      }
      if (ev.target.closest('[data-tile-pin-reset]')) {
        ev.stopPropagation()
        activePin = -1
        apply()
      }
    })
    apply()
  }

  function readingNoteTileMarkup(note) {
    const groups = note.communities.map(record).filter(Boolean)
    return `<div class="tileCard readingCompCard">
      <div class="tileBody">
        <span class="tileTop">${icon('book-open', 15)} Comparative reading · ${e(groups.map((g) => g.title).join(' & '))}</span>
        <strong>${e(note.title)}</strong>
        <p>${e(note.finding)}</p>
        <div class="readingTileCitations">
          ${note.citations
            .map((c) => {
              const bk = record('book-' + c.book)
              if (!bk) return ''
              const loc = c.page ? 'p. ' + c.page : c.section
              return `<div class="readingCiteRow">
                <a href="#entry/${e(bk.id)}"><img src="${e(bk.cover.file)}" alt="" loading="lazy"><span><b>${e(bk.title)}</b><small>${e(c.by || bk.authors.join(', '))} · ${bk.year}</small></span></a>
                <a class="scanChipBtn" href="${e(scanURL(bk, c.scan))}" data-edition="${e(bk.id)}" data-scan="${c.scan}">${e(loc)} · Scan ${c.scan}</a>
              </div>`
            })
            .join('')}
        </div>
      </div>
    </div>`
  }

  function explorerWidgetMount(el) {
    if (!ready) {
      el.innerHTML =
        '<div class="tileCard widgetTile"><div class="tileBody"><p class="loading">Loading interactive data…</p></div></div>'
      return
    }
    el.innerHTML =
      '<div class="tileCard widgetTile"><div class="tileBody explorerTileBody"></div></div>'
    const host = el.querySelector('.explorerTileBody')
    explorer(
      host,
      data,
      q,
      lookup,
      { escape: e, icon, canAnimate, saveBrowse: () => {} },
      desk,
      selectType,
    )
  }

  function atlasWidgetMount(el) {
    el.innerHTML =
      '<div class="tileCard widgetTile atlasTileCard"><div class="tileBody atlasTileBody"></div></div>'
    const host = el.querySelector('.atlasTileBody')
    if (mapOpen && !q) host.insertAdjacentHTML('beforebegin',
      `<button class="closeMap" type="button" data-close-map>${icon('x',16)} Close map</button>`)
    atlasCleanup?.()
    atlasCleanup = renderAtlas(host, archive.records, {
      onVisibleRecords: (ids, hasFilter) => {
        const same =
          atlasHasFilter === hasFilter &&
          atlasVisibleIds?.size === ids.size &&
          [...ids].every((id) => atlasVisibleIds?.has(id))
        if (same) return
        atlasVisibleIds = ids
        atlasHasFilter = hasFilter
        if (lens === 'atlas') renderWall(true)
      },
    })
  }

  function eraTimelineWidgetMarkup(rows) {
    const bins = periodsFor(rows)
    const max = Math.max(...bins.map((b) => b.events.length), 1)
    const recentCount = rows.filter((x) => x.r.year >= 2025).length
    const activeBin = lens === 'history' && eraFilter !== null ? bins[eraFilter] : null
    return `<div class="tileCard widgetTile eraTileCard"><div class="tileBody">
      <div class="eraHeader">
        <div>
          <span class="tileTop">${icon('history', 15)} History timeline</span>
          <h2>Events through time</h2>
        </div>
        <div class="eraModePills" role="group" aria-label="Timeline mode">
          <button type="button" class="chipBtn" data-history-mode="all" aria-pressed="${lens === 'history' && eraFilter === null}">All eras <span>${number(rows.length)}</span></button>
          <button type="button" class="chipBtn" data-history-mode="recent" aria-pressed="${lens === 'history-recent'}">Recent 2025–26 <span>${number(recentCount)}</span></button>
        </div>
      </div>
      <div class="eraTimeline" role="group" aria-label="Filter history tiles by historical era">
        ${bins
          .map((b, i) => {
            const selected = lens === 'history' && eraFilter === i
            return `<button type="button" class="eraCol" data-era-filter="${i}" aria-pressed="${selected}" ${b.events.length ? '' : 'disabled'}>
              <span class="eraCount">${b.events.length}</span>
              <span class="eraBarTrack" aria-hidden="true">
                <svg viewBox="0 0 100 ${max}" preserveAspectRatio="none">
                  <rect class="eraBarFill" y="${max - b.events.length}" width="100" height="${b.events.length}"/>
                </svg>
                <svg viewBox="0 0 ${max} 100" preserveAspectRatio="none">
                  <rect class="eraBarFill" width="${b.events.length}" height="100"/>
                </svg>
              </span>
              <span class="eraNode" aria-hidden="true"></span>
              <strong class="eraYears">${e(b.title)}</strong>
              <span class="eraName">${e(eraNames[i] || '')}</span>
            </button>`
          })
          .join('')}
      </div>
      ${
        activeBin
          ? `<div class="eraActiveBar"><span>Showing <strong>${e(activeBin.title)} · ${e(eraNames[eraFilter] || '')}</strong> (${activeBin.events.length} dated events)</span><button type="button" class="miniReset" data-era-clear>Show all eras</button></div>`
          : lens === 'history-recent'
            ? `<div class="eraActiveBar"><span>Showing <strong>Recent events (2025–2026)</strong> (${recentCount} entries)</span><button type="button" class="miniReset" data-history-mode="all">Show all eras</button></div>`
            : ''
      }
    </div></div>`
  }

  function soundsControlMarkup(count) {
    return `<div class="tileCard widgetTile studioControlTile soundStudioHead"><div class="tileBody">
      <div class="widgetHead">
        <span class="tileTop">${icon('headphones', 16)} Sound library · ${count} field recordings &amp; instruments</span>
      </div>
      <p class="tileHint">Listen directly inside each tile or open the corner arrow for recording notes, instrument context, and license credits.</p>
    </div></div>`
  }

  function libraryStudioTileMarkup(books) {
    const onsiteCount = books.filter((b) => b.reader).length
    const positions = books
      .map((b) => ({ book: b, pos: readingPosition(b) }))
      .filter((x) => x.pos)
      .sort((a, b) => b.pos.time - a.pos.time)
      .slice(0, 6)
    const genres = [...new Set(books.map((b) => b.genre).filter(Boolean))].sort()
    return `<div class="tileCard widgetTile studioControlTile"><div class="tileBody">
      <div class="widgetHead">
        <span class="tileTop">${icon('book-open', 16)} Books &amp; scans · ${books.length} titles · ${onsiteCount} readable here</span>
        <div class="studioInlineTools">
          <label class="tileCheck"><input type="checkbox" data-onsite-toggle ${onsiteOnly ? 'checked' : ''}> Available to read here</label>
          <button type="button" class="tileToolBtn" data-share="books" aria-label="Share library">${icon('share-2', 15)} <span>Share library</span></button>
        </div>
      </div>
      <div class="chipRow">
        <button type="button" class="chipBtn" data-book-genre="" aria-pressed="${!bookGenre}">All genres</button>
        ${genres.map((g) => `<button type="button" class="chipBtn" data-book-genre="${e(g)}" aria-pressed="${bookGenre === g}">${e(g)}</button>`).join('')}
      </div>
      ${
        positions.length
          ? `<div class="resumeChips"><small>Continue reading</small>${positions
              .map(
                ({ book, pos }) =>
                  `<button type="button" class="resumeChip" data-read-inline="${e(book.id)}"><b>${e(book.title)}</b><span>${e(pos.label)}</span></button>`,
              )
              .join('')}</div>`
          : ''
      }
    </div></div>`
  }

  function readingsControlMarkup() {
    const communities = archive.records
      .filter((r) => r.category === 'community' && r.readings)
      .sort((a, b) => a.title.localeCompare(b.title, 'en'))
    return `<div class="tileCard widgetTile studioControlTile"><div class="tileBody">
      <span class="tileTop">${icon('book-open', 16)} Reading room · Compare primary accounts &amp; open scans inline</span>
      <div class="chipRow">
        <button type="button" class="chipBtn" data-reading-slug="all" aria-pressed="${readingSlug === 'all'}">All (${archive.readings.length})</button>
        ${communities
          .map((c) => {
            const slug = c.title.toLowerCase().replaceAll(' ', '-')
            return `<button type="button" class="chipBtn" data-reading-slug="${e(slug)}" aria-pressed="${readingSlug === slug}">${e(c.title)}</button>`
          })
          .join('')}
      </div>
    </div></div>`
  }

  function collectionsControlMarkup(total) {
    const keys = Object.keys(collections)
    return `<div class="tileCard widgetTile studioControlTile"><div class="tileBody">
      <div class="widgetHead">
        <span class="tileTop">${icon('layers', 16)} Linked collections · ${number(total)} matching entries across four catalogues</span>
        <label class="tileCheck"><input type="checkbox" data-col-images ${collectionImages ? 'checked' : ''}> With images</label>
      </div>
      <div class="chipRow">
        <button type="button" class="chipBtn" data-col-source="all" aria-pressed="${collectionSource === 'all'}">All sources</button>
        ${keys
          .map(
            (k) =>
              `<button type="button" class="chipBtn" data-col-source="${e(k)}" aria-pressed="${collectionSource === k}">${e(collections[k].name)}</button>`,
          )
          .join('')}
      </div>
    </div></div>`
  }

  function communitiesControlMarkup() {
    const opts = [
      ['all', 'All 153 profiles'],
      ['community', 'Community life'],
      ['context', 'Historical context'],
      ['district', 'District views'],
      ['research', 'Contemporary research'],
    ]
    return `<div class="tileCard widgetTile studioControlTile"><div class="tileBody">
      <span class="tileTop">${icon('users', 16)} Peoples of Nepal · 142 census categories &amp; 11 additional histories</span>
      <div class="chipRow">
        ${opts
          .map(
            ([k, lbl]) =>
              `<button type="button" class="chipBtn" data-community-filter="${e(k)}" aria-pressed="${communityFilter === k}">${e(lbl)}</button>`,
          )
          .join('')}
      </div>
    </div></div>`
  }

  function savedRows() {
    // Audio tiles point at the same entry as their recording notes.
    return data.rows.filter((x) => x.audio == null && savedSet.has(x.r?.id || x.href))
  }

  function savedControlMarkup(count) {
    const waiting = !ready && count < savedSet.size
    return `<div class="tileCard widgetTile studioControlTile"><div class="tileBody">
      <div class="widgetHead">
        <span class="tileTop">${icon('bookmark', 16)} Saved reading list · ${count} ${count === 1 ? 'entry' : 'entries'}</span>
        ${
          count && !waiting
            ? `<div class="studioInlineTools">
                <button type="button" class="tileToolBtn" data-export-cite>${icon('file-text', 15)} Copy citations</button>
                <button type="button" class="tileToolBtn" data-export-ris>${icon('download', 15)} Download RIS</button>
              </div>`
            : ''
        }
      </div>
      <p class="tileHint">${
        waiting
          ? (failed ? 'Some saved entries could not load. Reload to try again.' : 'Loading your saved entries…')
          : count
            ? 'Select the bookmark again to remove an entry from this device.'
            : 'Use the bookmark on a record to save it here.'
      }</p>
    </div></div>`
  }

  function buildAboutTiles() {
    return [
      {
        key: 'about-guide',
        kind: 'html',
        html: `<div class="tileCard aboutCard"><div class="tileBody">
          <span class="tileTop">${icon('info', 16)} About The Nepal Archive</span>
          <h2>About the collection</h2>
          <p>An independent, open-source archive connecting ${number(archive.records.length)} curated records, a <a href="#guide">Nepal guide</a>, the <a href="#areas">2021 local census</a>, <a href="#datasets">open datasets</a>, 153 illustrated community histories, 63 stories, 7 field recordings, and 5,491 entries from four partner catalogues.</p>
          <p>Search in English or Nepali. Search results include passages, scanned pages and interactive charts. Follow the links to check each source.</p>
        </div></div>`,
      },
      {
        key: 'about-privacy',
        kind: 'html',
        html: `<div class="tileCard aboutCard"><div class="tileBody">
          <span class="tileTop">${icon('archive', 16)} Reading privacy</span>
          <h3>No accounts, no analytics</h3>
          <p>Saved tiles and reading positions live only in this browser. Opening externally hosted editions sends a request directly to that library or museum.</p>
          <button type="button" class="tileActionBtn" data-forget-reading>Clear saved entries &amp; reading progress</button>
        </div></div>`,
      },
      {
        key: 'about-data',
        kind: 'html',
        html: `<div class="tileCard aboutCard"><div class="tileBody">
          <span class="tileTop">${icon('download', 16)} Open catalogue</span>
          <h3>Reuse &amp; source code</h3>
          <p>Original code is Apache 2.0. Original catalogue metadata is CC0. Check each linked dataset for its own terms. Photographs, museum images, and recordings retain their cited licenses.</p>
          <div class="studioInlineTools">
            <button type="button" class="tileActionBtn" data-download-json>${icon('download', 15)} Download catalogue JSON</button>
            <a class="tileToolBtn" href="${github}/tree/gh-pages" target="_blank" rel="noopener noreferrer">GitHub ${icon('arrow-up-right', 14)}</a>
          </div>
        </div></div>`,
      },
      {
        key: 'about-credits',
        kind: 'html',
        html: `<div class="tileCard aboutCard"><div class="tileBody">
          <span class="tileTop">${icon('sparkles', 16)} Credits &amp; contributions</span>
          <h3>Community review &amp; corrections</h3>
          <p>Partner catalogues include Nepal Heritage Catalogue, Cast in Nepal, Digital Himalaya, and Archive Nepal. Suggest a source or correction on GitHub.</p>
          <div class="studioInlineTools">
            <a class="tileToolBtn" href="${github}/issues/new" target="_blank" rel="noopener noreferrer">Suggest a correction ${icon('arrow-up-right', 14)}</a>
            <a class="tileToolBtn" href="${github}/blob/gh-pages/NOTICE.md" target="_blank" rel="noopener noreferrer">Full attribution ${icon('arrow-up-right', 14)}</a>
          </div>
        </div></div>`,
      },
    ]
  }

  function rowToDescriptor(x) {
    return { key: x.audio != null ? 'audio-' + x.audio : x.href, href: x.href, row: x, kind: 'row' }
  }

  // The seed lives in this history entry. We never send interest or search
  // signals to a ranking service, or write them to the saved reading list.
  let mixSeed = Math.floor(Math.random() * 0x100000000)
  let edition = 0
  let recent = []
  let trails = []
  let homeDeck, searchDeck, discoveryDeck
  let resultCount = 0
  let mapOpen = false
  let slot = null
  let trailId = null
  let trailTrigger = false
  let nextSet = [], nextOffset = 0, nextCaption = ''
  let readerState = {}
  const views = createViews(ui, thumbFor, {
    refresh(direction) {
      visibleCount = BATCH_SIZE
      renderWall(false)
      if (canAnimate()) enterWall(board, direction)
    },
    close: () => collapseExpanded(),
    navigate: href => openExpanded(href,{replace:true}),
  })
  const mapTile = { key:'widget-atlas', kind:'widget', widgetType:'atlas' }
  const recentRows = () => recent.map(href => data.byHref?.get(href)).filter(Boolean)

  function openingTiles() {
    return heroNames.map(name => ({key:'hero-' + name, kind:'hero', heroName:name}))
  }

  function trailDescriptor(trail) {
    return {key:'trail-' + trail.id, kind:'trail', html:trailCard(trail, data, ui, file => file)}
  }

  function mixHome() {
    const hero = openingTiles()
    if (!ready) return hero
    const used = new Set(starters.map(([name]) => openingPhoto(name)[4]))
    used.add('#stories/population')
    used.add('#stories/languages')
    used.add(data.rows.find(x => x.audio === 0)?.href)
    const studies = selections.map(studyTuple => ({
      key:'study-card-' + studyTuple[0], kind:'objectStudy', studyTuple,
      href:'#entry/object-' + studyTuple[0],
    }))
    for (const study of studies) used.add(study.href)
    const events = data.rows.filter(x => x.r?.category === 'history')
    const readings = archive.readings
    const ranked = recommend(data, {seed:mixSeed, seen:used, limit:36})
    // Keep a practical government source in the opening mix without implying
    // a reader needs a particular emergency, health or financial service.
    const guides = data.rows.filter(x => x.guide && ['services','education','infrastructure'].includes(x.guide.topic))
    if (guides.length) ranked.unshift(guides[mixSeed % guides.length])
    const order = firstLook(archiveOrder(data, mixSeed, used, ranked))
    const items = []
    const stop = Math.min(trails.length, Math.floor(order.length / 18))
    for (let i = 0; i < order.length; i++) {
      if (i % 18 === 0 && i / 18 < stop) {
        const trail = trails[(mixSeed + i / 18) % trails.length]
        items.push(trailDescriptor(trail))
      }
      if (i === 6) items.push({key:'widget-explorer', kind:'widget', widgetType:'explorer'})
      // Space the interactive material between ordinary records. A bookmark,
      // an object study and a cited scan all open the same inline reader.
      if (i === 10) items.push(...studies.slice(1,3))
      if (i === 14) items.push({key:'ctrl-eras', kind:'html', html:eraTimelineWidgetMarkup(events)})
      if (i === 35) items.push(...studies.slice(3,5))
      if (i === 60) items.push(studies[5], studies[0])
      if (i % 20 === 12 && Math.floor(i / 20) < readings.length) {
        const note = readings[(mixSeed + Math.floor(i / 20)) % readings.length]
        items.push({key:'reading-' + note.id, kind:'html', html:readingNoteTileMarkup(note)})
      }
      items.push(rowToDescriptor(order[i]))
    }
    return [...hero, ...items]
  }

  function buildExploreIdleStream() {
    if (!ready) return openingTiles()
    homeDeck ??= mixHome()
    if (!mapOpen) return homeDeck
    const n = heroNames.length
    return [...homeDeck.slice(0,n), mapTile, ...homeDeck.slice(n)]
  }

  function shuffleFeed() {
    if (q || lens !== 'explore' || expandedHref) onRouteChange({lens:'explore'})
    // Advance the seed so consecutive shuffles always change the lead trail.
    mixSeed = (mixSeed + 1) >>> 0
    edition++
    round = 0
    recent = []
    mapOpen = false
    homeDeck = discoveryDeck = null
    promptIndex = mixSeed % prompts.length
    visibleCount = BATCH_SIZE
    refreshPrompts()
    window.scrollTo({top:0,behavior:'instant'})
    renderWall(false)
    if (canAnimate()) enterWall(board)
    ui.toast('New mix of archive tiles')
  }
  $('#newMix').onclick = shuffleFeed

  function refreshPrompts() {
    const picks = board.querySelectorAll('.quick button:not(.shuffle)')
    const sets = [['Constitution','Old books','जन्म दर्ता'],['Tihar','River levels','राहदानी'],
      ['Tamang','Everest','मादल'], ['Visa','Pokhara ward 6','भूकम्प']]
    picks.forEach((b,i) => { b.textContent = sets[edition % sets.length][i] })
  }

  function searchStream() {
    if (category !== 'all') {
      const matches = found.filter(passesCategory).map(rowToDescriptor)
      resultCount = matches.length
      return matches
    }
    if (searchDeck) return searchDeck
    const matches = found.filter(x => x.audio != null || x.r?.reader || inside(x) ||
      !response.featured.has(x.href)).map(rowToDescriptor)
    resultCount = matches.length
    if (lookup.paths) matches.unshift(...lookup.paths.map(trailDescriptor))
    const showMap = ready && lookup.answer?.x.href === '#atlas'
    if (showMap) matches.unshift(mapTile)
    if (!ready) return matches
    const used = new Set([...found.map(x => x.href), ...response.featured])
    // Reuse the shuffled order as the reader types. Only the short prefix
    // depends on the current question, and no featured answer repeats here.
    discoveryDeck ??= archiveOrder(data, mixSeed).map(rowToDescriptor)
    const more = []
    for (const x of lookup.related) {
      if (used.has(x.href)) continue
      used.add(x.href)
      more.push(rowToDescriptor(x))
    }
    for (const desc of discoveryDeck) if (!used.has(desc.href)) more.push(desc)
    const start = {key:'continue-feed',kind:'continuation',
      html:`<span>${icon('sparkles', 16)} Explore more of Nepal</span>
        <button type="button" data-clear-search>Clear search ${icon('x',15)}</button>`}
    searchDeck = [...matches, start, ...more]
    return searchDeck
  }

  function relatedTo(href) {
    const row = data.byHref?.get(href)
    if (!row) return []
    const linked = trails.filter(t => t.hrefs.includes(href)).flatMap(t => t.hrefs)
    const seen = new Set([href, ...recent])
    const chosen = []
    for (const link of linked) {
      if (seen.has(link) || !data.byHref.has(link)) continue
      seen.add(link)
      chosen.push(data.byHref.get(link))
    }
    const matches = recommend(data, {anchors:[row], seen, limit:16, seed:mixSeed})
    nextCaption = 'Related records'
    if (!matches.length && !chosen.length) {
      nextCaption = 'Explore the archive'
      return recommend(data, {seen, seed:mixSeed, limit:12})
    }
    return [...chosen, ...matches]
  }

  function relatedDescriptor() {
    if (!nextSet.length) return null
    const choices = nextSet.slice(nextOffset, nextOffset + 4)
    const path = trails.find(t => t.hrefs.includes(expandedHref) && choices.every(x => t.hrefs.includes(x.href)))
    const caption = path ? 'More from “' + path.title + '”' : nextCaption
    return {key:'next-tiles', kind:'related',
      html:nextTiles(choices, ui, thumbFor, caption, nextSet.length > 4)}
  }

  // Only promote recommendations into the unseen part. Already displayed
  // tiles and their scroll positions stay fixed when a reader returns.
  function personalizeBatch() {
    if (q || lens !== 'explore' || !recent.length || !ready) return
    const seen = stream.slice(0, visibleCount).map(x => x.href).filter(Boolean)
    const ranked = recommend(data, {anchors:recentRows(), seen, limit:6, seed:mixSeed})
    let slot = visibleCount
    for (const row of ranked) {
      const index = stream.findIndex((d, i) => i >= slot && d.href === row.href)
      if (index < 0) continue
      while (stream[slot]?.kind !== 'row' && slot < index) slot++
      if (slot > index) continue
      const other = stream[slot]
      stream[slot] = stream[index]
      stream[index] = other
      slot += 3
    }
    if (mapOpen) homeDeck = stream.filter(d => d !== mapTile)
  }

  function buildLensStream() {
    if (q) return searchStream()
    if (lens === 'explore') return buildExploreIdleStream()
    if (Object.hasOwn(sections, lens)) {
      if (!ready) return [{ key:'ctrl-wait', kind:'html',
        html: failed ? 'Unable to load this directory. Please reload.' : 'Loading directory…' }]
      return directoryTiles(lens, data.rows, directoryFilters, e, rowToDescriptor)
    }

    if (lens === 'books') {
      const allBooks = data.rows.filter((x) => x.r?.category === 'book')
      const filtered = allBooks.filter(
        (x) => (!onsiteOnly || x.r.reader) && (!bookGenre || x.r.genre === bookGenre),
      )
      return [
        {
          key: 'ctrl-books',
          kind: 'html',
          html: libraryStudioTileMarkup(allBooks.map((x) => x.r)),
        },
        ...filtered.map(rowToDescriptor),
      ]
    }

    if (lens === 'artifacts') {
      const items = data.rows.filter((x) => x.r?.category === 'artifact')
      const studies = selections.map((studyTuple) => ({
        key: `study-card-${studyTuple[0]}`,
        kind: 'objectStudy',
        studyTuple,
      }))
      const studyIds = new Set(selections.map(([slug]) => 'object-' + slug))
      return [...studies, ...items.filter((x) => !studyIds.has(x.r.id)).map(rowToDescriptor)]
    }

    if (lens === 'history' || lens === 'history-recent') {
      const allHist = data.rows
        .filter((x) => x.r?.category === 'history')
        .sort((a, b) => (lens === 'history-recent' ? b.r.year - a.r.year : a.r.year - b.r.year))
      const bins = periodsFor(allHist)
      const list =
        lens === 'history-recent'
          ? allHist.filter((x) => x.r.year >= 2025)
          : eraFilter !== null && bins[eraFilter]
            ? bins[eraFilter].events
            : allHist
      return [
        {
          key: 'ctrl-eras',
          kind: 'html',
          html: eraTimelineWidgetMarkup(allHist),
        },
        ...list.map(rowToDescriptor),
      ]
    }

    if (lens === 'communities') {
      const profiles = data.rows.filter((x) => x.g)
      const studies = data.rows.filter((x) => x.study)
      if (communityFilter === 'research') {
        return [
          { key: 'ctrl-communities', kind: 'html', html: communitiesControlMarkup() },
          ...studies.map(rowToDescriptor),
        ]
      }
      const filtered =
        communityFilter === 'all'
          ? profiles
          : profiles.filter((x) => (x.g.images[0]?.role || 'context') === communityFilter)
      return [
        { key: 'ctrl-communities', kind: 'html', html: communitiesControlMarkup() },
        ...(ready ? [{ key: 'widget-explorer', kind: 'widget', widgetType: 'explorer' }] : []),
        ...filtered.map(rowToDescriptor),
      ]
    }

    if (lens === 'atlas') {
      const places = data.rows.filter(
        (x) => x.r && Number.isFinite(x.r.lat) && Number.isFinite(x.r.lon),
      )
      const shown =
        atlasHasFilter && atlasVisibleIds
          ? places.filter((x) => atlasVisibleIds.has(x.r.id))
          : places
      return [
        {
          key: 'widget-atlas',
          kind: 'widget',
          widgetType: 'atlas',
        },
        ...shown.map(rowToDescriptor),
      ]
    }

    if (lens === 'stories') {
      return data.rows.filter((x) => x.story).map(rowToDescriptor)
    }

    if (lens === 'readings') {
      const list = archive.readings.filter((n) => {
        if (readingSlug === 'all') return true
        return n.communities.some((id) => {
          const r = record(id)
          return r && r.title.toLowerCase().replaceAll(' ', '-') === readingSlug
        })
      })
      return [
        { key: 'ctrl-readings', kind: 'html', html: readingsControlMarkup() },
        ...list.map((note) => ({
          key: `reading-${note.id}`,
          kind: 'html',
          html: readingNoteTileMarkup(note),
        })),
      ]
    }

    if (lens === 'sounds') {
      return [
        { key: 'ctrl-sounds', kind: 'html', html: soundsControlMarkup(archive.clips.length) },
        ...archive.clips.map((_, i) => ({
          key: `audio-${i}`,
          href: '#entry/' + archive.records.find((r) => r.audio === archive.clips[i])?.id,
          kind: 'html',
          html: trackMarkup(i),
        })),
      ]
    }

    if (lens === 'research') {
      const papers = data.rows.filter((x) => x.r?.doi)
      const notes = data.rows.filter((x) => x.study)
      return [...papers, ...notes].map(rowToDescriptor)
    }

    if (lens === 'collections') {
      const mapped = data.rows.filter(
        (x) =>
          x.item &&
          (collectionSource === 'all' ||
            x.item.key === collectionSource ||
            (collectionSource === 'archive' && x.item.shared)) &&
          (!collectionImages || x.picture),
      )
      return [
        { key: 'ctrl-collections', kind: 'html', html: collectionsControlMarkup(mapped.length) },
        ...mapped.map(rowToDescriptor),
      ]
    }

    if (lens === 'culture') {
      return data.rows.filter((x) => x.r && isCulture(x.r)).map(rowToDescriptor)
    }

    if (lens === 'all') {
      return data.rows.filter((x) => x.r).map(rowToDescriptor)
    }

    if (lens === 'saved') {
      const items = savedRows()
      return [
        { key: 'ctrl-saved', kind: 'html', html: savedControlMarkup(items.length) },
        ...items.map(rowToDescriptor),
      ]
    }

    if (lens === 'sources') {
      return data.rows.filter((x) => x.source).map(rowToDescriptor)
    }

    if (lens === 'about') {
      return buildAboutTiles()
    }

    return buildExploreIdleStream()
  }

  function countFor(items) {
    const counts = new Map()
    for (const x of items) counts.set(x.type, (counts.get(x.type) || 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1])
  }
  const inside = (x) => !!(x.passage || x.scans?.length)
  const passesCategory = (x) =>
    category === 'all' || (category === 'inside' ? inside(x) : x.type === category)

  const rendered = new WeakMap()
  function mount(desc, el) {
    if (desc.kind === 'widget') {
      if (el.firstElementChild) return
      if (desc.widgetType === 'atlas') atlasWidgetMount(el)
      else explorerWidgetMount(el)
    } else if (desc.kind === 'exhibit') {
      const previous = rendered.get(el)
      if (previous?.row === desc.row && previous.date === desc.date) return
      el.innerHTML = exhibitTile(desc.row,ui,thumbFor,desc.date)
      rendered.set(el,desc)
    } else if (desc.kind === 'objectStudy') {
      if (el.firstElementChild) return
      el.innerHTML = objectStudyTileMarkup(desc.studyTuple)
      wireObjectStudyTile(el, desc.studyTuple)
    } else {
      if (desc.kind === 'hero') {
        if (el.firstElementChild && el.dataset.edition === String(edition)) return
        el.dataset.edition = String(edition)
      }
      const html =
        desc.kind === 'hero'
          ? heroSlotMarkup(desc.heroName)
          : desc.html !== undefined
            ? desc.html
            : entryTileMarkup(desc.row)
      if (rendered.get(el) !== html) {
        const control = el.contains(document.activeElement) ? document.activeElement : null
        const key = control && [...control.attributes].find((attr) => attr.name.startsWith('data-'))
        const left = el.querySelector('.chipRow')?.scrollLeft
        el.innerHTML = html
        rendered.set(el, html)
        if (left) el.querySelector('.chipRow').scrollLeft = left
        if (key)
          el.querySelector(`[${key.name}="${CSS.escape(key.value)}"]`)?.focus({
            preventScroll: true,
          })
      }
    }
  }

  function createOrUpdateTile(desc) {
    let el = tileNodes.get(desc.key)
    const isNew = !el
    if (isNew) {
      el = document.createElement(desc.kind === 'types' ? 'aside' : 'article')
      el.className = 'tile'
      el.dataset.key = desc.key
      el.dataset.kind = desc.kind
      if (desc.kind === 'hero') el.classList.add(desc.heroName)
      if (desc.kind === 'exhibit') el.classList.add('exhibit')
      if (desc.row) {
        el.dataset.type = desc.row.type
        if (desc.row.guide) el.dataset.topic = desc.row.guide.topic
      }
      if (desc.kind === 'objectStudy') el.classList.add('is-study')
      if (desc.kind === 'widget' || desc.key.startsWith('ctrl-')) el.classList.add('is-widget')
      tileNodes.set(desc.key, el)
    }
    if (desc.kind === 'expanded') {
      el.classList.add('is-expanded')
      if (el.dataset.expandedHref !== expandedHref) {
        expandedCleanup?.()
        expandedCleanup = null
        el.dataset.expandedHref = expandedHref
        if (failed && !ready && !expandedHref.startsWith('#entry/')) {
          el.innerHTML =
            '<p class="empty" role="status">The record could not load. <a href="#explore">Browse the archive</a></p>'
          return { el, isNew }
        }
        if (!ready && !expandedHref.startsWith('#entry/')) {
          el.innerHTML = '<p class="loading" role="status">Opening the record…</p>'
          return { el, isNew }
        }
        expandedCleanup = mountTileDetail(el, expandedHref, {
          ...ui,
          canAnimate,
          archive,
          db: data,
          onCollapse: () => collapseExpanded(),
          onOpenHref: (href, trigger) => openExpanded(href, {trigger}),
          onSwitchLens: (nextLens) => onRouteChange({ lens: nextLens }),
          onRefreshShelf: () => {
            if (lens === 'books') renderWall(false)
          },
          initialScan: expandedScan,
          initialPassage: expandedPassage,
          initialOpenReader: expandedOpenReader,
        })
      }
      if (ready && trailId && !el.querySelector('.trailProgress')) {
        const trail = trails.find(t => t.id === trailId)
        if (trail) {
          el.insertAdjacentHTML('afterbegin', trailProgress(trail, expandedHref, data, ui))
          // Restore the disclosure before the first layout. A link inside an
          // opening details transition cannot receive focus on that frame.
          if (trailTrigger === 'list') el.querySelector('.trailProgress details').open = true
        }
      }
    } else mount(desc, el)
    return { el, isNew }
  }

  function selectType(key, reveal = true) {
    if (visual(lens)) {
      views.chooseCollection(key)
      return
    }
    if (!q) {
      const dest = {
        people: 'communities',
        heritage: 'artifacts',
        studies: 'research',
        sound: 'sounds',
        places: 'atlas',
        languages: 'culture',
      }
      onRouteChange({
        lens: dest[key] || (collections[key] ? 'collections' : key),
        colSource: collections[key] ? key : undefined,
      })
      return
    }
    category = key
    searchDeck = null
    visibleCount = BATCH_SIZE
    renderWall(true)
    if (reveal) {
      focusFacet()
      facetsBar.scrollIntoView({ block: 'start', behavior: canAnimate() ? 'smooth' : 'instant' })
    }
  }

  // The chart lives with the tiles. Its totals describe the full search,
  // so the same bars remain available when a reader filters the grid.
  function typeTile() {
    const top = counts.slice(0, 5)
    const max = top[0][1]
    return `<div class="tileCard tileBody typeChart">
      <div class="typeHeading">
        <h3>Results by type</h3>
        <button type="button" data-facet="all" aria-label="Show all ${number(found.length)} results">All ${number(found.length)}</button>
      </div>
      <div class="typeRows">${top
        .map(
          ([key, n]) =>
            `<button type="button" data-facet="${e(key)}">
          ${icon(symbol[key] || 'layers', 16)}
          <span>${e(labels[key])}</span><b>${number(n)}</b>
          <svg aria-hidden="true" viewBox="0 0 100 4" preserveAspectRatio="none">
            <rect width="100" height="4" opacity=".12"/>
            <rect width="${(100 * n) / max}" height="4"/>
          </svg>
        </button>`,
        )
        .join('')}
      </div>
      ${counts.length > top.length ? `<small>Top ${top.length} of ${counts.length} types</small>` : ''}
    </div>`
  }

  function focusFacet() {
    facetsBar.querySelector('select')?.focus({ preventScroll: true })
  }

  function renderFacets() {
    facetsBar.hidden = visual(lens) || !q || (!resultCount && counts.length < 2)
    if (facetsBar.hidden) {
      facetsBar.replaceChildren()
      return
    }
    const inBooks = found.filter(inside).length
    const list = [['all', found.length], ...(inBooks ? [['inside', inBooks]] : []), ...counts]
    const title = (k) => (k === 'inside' ? 'Inside books' : labels[k] || k)
    const chart = tileNodes.get('types')
    if (chart) {
      for (const b of chart.querySelectorAll('[data-facet]'))
        b.setAttribute('aria-pressed', String(b.dataset.facet === category))
    }
    if (!facetsBar.firstElementChild)
      facetsBar.innerHTML = `<h2></h2>
        <label class="facetMenu">${icon('filters', 16)}
          <select aria-label="Filter search results"></select>
          <span></span>${icon('chevron-down', 16)}
        </label>`
    const more = category === 'all' && resultCount < found.length
    const count = resultCount || found.length
    facetsBar.querySelector('h2').textContent =
      number(count) + (more && resultCount ? ' more' : '') + (count === 1 ? ' result' : ' results')
    const menu = facetsBar.querySelector('select')
    const options = list
      .map(([k, n]) => `<option value="${e(k)}">${e(title(k))} (${number(n)})</option>`)
      .join('')
    if (rendered.get(menu) !== options) {
      menu.innerHTML = options
      rendered.set(menu, options)
    }
    menu.value = category
    facetsBar.querySelector('.facetMenu span').textContent =
      category === 'all' ? 'All filters' : title(category)
  }

  function updateStatusFooter() {
    const remaining = Math.max(0, stream.length - visibleCount)
    loadMoreBtn.hidden = remaining <= 0
    if (remaining > 0) {
      loadMoreBtn.innerHTML = `Load ${Math.min(BATCH_SIZE, remaining)} more tiles ${icon('chevron-down', 16)} <small>${number(visibleCount)} of ${number(stream.length)}</small>`
    } else if (ready && !q && lens === 'explore') {
      loadMoreBtn.hidden = false
      loadMoreBtn.innerHTML = `Shuffle and start again ${icon('shapes',16)}`
    }
  }

  function renderWall(animate = true) {
    const moving = animate && canAnimate() && !expandedHref
    const positions =
      moving && board.dataset.lens === lens ? captureTiles(tileNodes.values()) : undefined
    const browsing = visual(lens)
    stream = views.build(lens, data, q ? found : null, ready, failed) ?? buildLensStream()
    // Keep the same grid tracks and input while typing and after Enter.
    const draft = !!q && ui.isDraft()
    const centered = !!q && !browsing && (!draft || lens === 'explore')
    const idle = !centered && lens === 'explore'
    board.classList.toggle('draft', draft)
    board.classList.toggle('centeredSearch', centered)
    board.classList.toggle('hasQuery', !!q)
    board.classList.toggle('exploreIdle', idle)
    board.classList.toggle('hasExpanded', !!expandedHref)
    board.dataset.lens = lens
    const name = q && !idle && !browsing ? 'Search' : lensLabels[lens]
    const heading = board.querySelector('h1')
    if (heading.dataset.name !== name) {
      heading.dataset.name = name
      heading.innerHTML = browsing ? '<img src="assets/mark.svg?v=original1" width="30" height="30" alt="">' + e(name)
        : idle ? 'Discover <em>Nepal</em>' : q ? 'The Nepal <em>Archive</em>' : e(name)
    }

    // Results follow their ranking, including across batch boundaries. Expanding
    // a deep link never requires mounting all records between here and its rank.
    const slice = stream.slice(0, visibleCount)
    // A chart never consumes a record slot or changes the result count.
    if (!browsing && q && counts.length > 1) slice.unshift({ key: 'types', kind: 'types', html: typeTile() })
    if (expandedHref && !browsing) {
      const index = slot == null ? slice.findIndex((d) => d.href === expandedHref) : slot
      const expanded = { key: 'expanded-inline', kind: 'expanded' }
      const insert = index >= 0 && index < slice.length ? index : 0
      const details = [expanded]
      const more = relatedDescriptor()
      if (more) details.push(more)
      const duplicate = slice.findIndex(d => d.href === expandedHref)
      if (duplicate >= 0) slice.splice(duplicate, 1)
      slice.splice(insert, 0, ...details)
    }
    const keep = new Set(slice.map((d) => d.key))
    if (browsing && expandedHref) keep.add('expanded-inline')
    else if (views.dialog.open) views.close()
    for (const [key, node] of tileNodes) {
      if (keep.has(key)) continue
      if (key === 'widget-atlas') {
        atlasCleanup?.()
        atlasCleanup = null
      }
      node.remove()
      tileNodes.delete(key)
    }
    const entering = []
    slice.forEach((desc, i) => {
      const { el, isNew } = createOrUpdateTile(desc)
      if (mosaic.children[i] !== el) mosaic.insertBefore(el, mosaic.children[i] || null)
      // A retained card can also arrive from several screens below the fold.
      if (isNew || (positions && desc.kind === 'row' && !positions.has(el))) entering.push(el)
    })
    if (browsing && expandedHref) {
      const {el} = createOrUpdateTile({key:'expanded-inline',kind:'expanded'})
      views.open(el,data.byHref?.get(expandedHref),data,nextCaption === 'Explore the archive' ? [] : nextSet,{...readerState,trigger:prevFocusedBeforeExpand})
      if (ready || failed) readerState = {}
    }
    tileNodes.get('hero-map')?.querySelector('a')?.setAttribute('aria-expanded',String(mapOpen))
    renderFacets()
    updateStatusFooter()
    syncSaved()
    syncPlayer()
    syncTime()
    clock()
    ui.placeSearch()
    if (moving) revealTiles(entering, positions)
  }

  function appendNextBatch(size = BATCH_SIZE) {
    if (visibleCount >= stream.length || views.dialog.open) return
    personalizeBatch()
    const start = visibleCount
    visibleCount = Math.min(stream.length, visibleCount + size)
    const added = []
    for (let i = start; i < visibleCount; i++) {
      const desc = stream[i]
      if (tileNodes.has(desc.key) || desc.href === expandedHref) continue
      const { el } = createOrUpdateTile(desc)
      mosaic.append(el)
      added.push(el)
    }
    if (added.length && canAnimate()) revealTiles(added)
    $('#tileAnnouncement').textContent = added.length + ' more tiles loaded. ' + number(visibleCount) + ' shown.'
    updateStatusFooter()
    syncSaved()
    syncPlayer()
    return added
  }

  // The manual button remains keyboard accessible when automatic loading is off.
  const sentinelObserver = new IntersectionObserver(
    (entries) => {
      if (autoLoad.checked && entries.some((e) => e.isIntersecting)) appendNextBatch(BATCH_SIZE)
    },
    { rootMargin: '900px 0px' },
  )
  autoLoad.onchange = () => {
    if (autoLoad.checked) sentinelObserver.observe(sentinel)
    else sentinelObserver.unobserve(sentinel)
  }
  autoLoad.onchange()
  loadMoreBtn.onclick = () => {
    if (visibleCount >= stream.length) return shuffleFeed()
    const added = appendNextBatch()
    const target = added?.[0]?.querySelector('a,button')
    target?.focus({preventScroll:true})
    target?.scrollIntoView({block:'nearest', behavior:'instant'})
  }

  // Opening a record changes its URL and focus immediately, so Escape and
  // Back work even in the first frame. Only closing needs an old snapshot.
  let exit
  let spring
  function moveRecord(closing, render) {
    spring?.cancel()
    spring = null
    exit?.skipTransition()
    exit = null
    const root = document.documentElement
    delete root.dataset.recordMotion
    if (!closing || !canAnimate() || !document.startViewTransition) {
      render()
      return
    }
    closingRecord = true
    root.dataset.recordMotion = 'close'
    const transition = document.startViewTransition(() => {
      if (exit === transition) render()
    })
    exit = transition
    // Skipping an interrupted snapshot rejects ready, even when the DOM
    // update completes successfully. Render failures still surface on finished.
    transition.ready.catch(() => {})
    transition.finished.finally(() => {
      if (transition !== exit) return
      exit = null
      delete root.dataset.recordMotion
    })
  }

  // Move just the first few pixels of a long page. Scaling an entire record
  // would move its lower edge by hundreds of pixels and blur the text.
  function settleRecord(tile, opening, returning = false) {
    if (!canAnimate()) return
    const offset = opening ? (returning ? -9 : 12) : 5
    spring = playMotion(tile, [
      { opacity: opening ? .3 : .74, transform: 'translateY(' + offset + 'px)' },
      { opacity: 1, transform: 'none' },
    ], {duration:opening ? 280 : 215}, 'record')
  }

  function openExpanded(href, opts = {}) {
    if (!href) return
    if (
      opts.push !== false &&
      href === expandedHref &&
      (opts.scan || null) === expandedScan &&
      !opts.passage &&
      !opts.openReader
    )
      return
    moveRecord(false, () => showRecord(href, opts))
  }

  function showRecord(href, opts) {
    closingRecord = false
    const previousHref = expandedHref
    const previousScan = expandedScan
    readerState = opts.readerState || {scroll:0}
    if (opts.push !== false && !opts.replace) {
      trailTrigger = opts.trigger?.closest('.trailProgress ol') ? 'list' : !!opts.trigger?.closest('.trailProgress')
      ui.remember()
    }
    if (!expandedHref) prevFocusedBeforeExpand = opts.trigger || document.activeElement
    expandedCleanup?.()
    expandedCleanup = null
    // Nested recommendations open at the same position, even when the
    // destination is a long way down the queue.
    const parent = opts.trigger?.closest('#mosaic > .tile')
    const nested = parent?.dataset.kind === 'related' || parent?.dataset.kind === 'expanded'
    if (opts.slot !== undefined) slot = opts.slot
    else if (!nested && (!previousHref || parent)) {
      slot = parent ? [...mosaic.children].indexOf(parent) : null
      if (parent?.dataset.kind === 'hero') slot = 0
    }
    // Carry a trail only through its own stops. Opening an unrelated record
    // returns the reader to the ordinary catalogue controls.
    const path = opts.trailId ?? opts.trigger?.closest('[data-trail]')?.dataset.trail ??
      (nested ? trailId : null)
    trailId = ready ? trails.find(t => t.id === path && t.hrefs.includes(href))?.id : path
    trailTrigger = opts.trailTrigger || false
    expandedHref = href
    nextOffset = 0
    if (ready && opts.suggestions) {
      nextSet = opts.suggestions.hrefs.map(link => data.byHref.get(link)).filter(Boolean)
      nextOffset = opts.suggestions.offset < nextSet.length ? opts.suggestions.offset : 0
      nextCaption = opts.suggestions.caption
    } else nextSet = ready ? relatedTo(href) : []
    if (ready && data.byHref.has(href)) recent = [href, ...recent.filter(h => h !== href)].slice(0,12)
    expandedScan = opts.scan || null
    expandedPassage = opts.passage || null
    expandedOpenReader = !!opts.openReader
    const old = tileNodes.get('expanded-inline')
    if (old) old.dataset.expandedHref = ''
    renderWall(false)
    const exp = tileNodes.get('expanded-inline')
    if (opts.restoreY != null) window.scrollTo({ top: opts.restoreY, behavior: 'instant' })
    else if (!visual(lens)) exp.scrollIntoView({ block: 'start', behavior: 'instant' })
    initialRecordY = ready || opts.restoreY != null ? null : window.scrollY
    let previousLink
    if (opts.restoreY != null && previousHref) {
      const anchor = `a[href="${CSS.escape(previousHref)}"]`
      if (previousScan && previousHref.startsWith('#entry/')) {
        const scan = `a[data-edition="${CSS.escape(previousHref.slice(7))}"][data-scan="${CSS.escape(String(previousScan))}"]`
        previousLink = exp.querySelector('[data-panel]:not([hidden]) ' + scan) || exp.querySelector(scan)
      }
      if (trailTrigger) {
        previousLink = (trailTrigger !== 'list' && exp.querySelector('.trailProgress > ' + anchor)) ||
          exp.querySelector('.trailProgress ol ' + anchor)
        if (previousLink?.closest('details')) previousLink.closest('details').open = true
      }
      previousLink ||= tileNodes.get('next-tiles')?.querySelector(anchor) ||
        exp.querySelector('[data-panel]:not([hidden]) ' + anchor) ||
        exp.querySelector('.connections ' + anchor) ||
        exp.querySelector('.tileExpanded ' + anchor)
    }
    const focus =
      previousLink ||
      exp.querySelector('.tileReader:not([hidden]) .closeReader') ||
      exp.querySelector('.tileExpanded')
    focus?.focus({ preventScroll: true })
    if (!opts.instant && !visual(lens)) settleRecord(exp, true, opts.restoreY != null)
    if (opts.push !== false) onRouteChange({ expandedHref: href, scan: expandedScan, replace:opts.replace })
  }

  function clearExpansion() {
    closingRecord = false
    initialRecordY = null
    expandedCleanup?.()
    expandedCleanup = null
    expandedHref = null
    nextSet = []
    trailId = null
    trailTrigger = false
    slot = null
    expandedScan = null
    expandedPassage = null
    expandedOpenReader = false
  }

  function returnToRecord(href) {
    const source = prevFocusedBeforeExpand
    prevFocusedBeforeExpand = null
    // Escape followed immediately by / can focus search before popstate.
    // Preserve a new keyboard destination through the closing frame.
    if (document.activeElement?.closest('#search, #glassDock, dialog[open]')) return
    // A result can share a URL with the answer above it. Find its own
    // replacement first, including a Read button or an exact scan link.
    const key = source?.closest('.tile')?.dataset.key
    const host = tileNodes.get(key) || board
    const attr = ['href', 'data-read-inline', 'data-passage-inline'].find((name) =>
      source?.hasAttribute(name),
    )
    const target =
      (source?.isConnected && source !== document.body && source) ||
      (attr && host.querySelector(`[${attr}="${CSS.escape(source.getAttribute(attr))}"]`)) ||
      host.querySelector(`a[href="${CSS.escape(href)}"]`)
    if (!target) {
      $('#main').focus({ preventScroll: true })
      return
    }
    target.focus({ preventScroll: true })
    const tile = target.closest('.tile') || target
    const bounds = tile.getBoundingClientRect()
    if (bounds.bottom < 0 || bounds.top > innerHeight)
      tile.scrollIntoView({ block: 'center', behavior: 'instant' })
    settleRecord(tile, false)
  }

  function collapseExpanded() {
    if (!expandedHref || closingRecord) return
    // Repeated key events can arrive before the browser fires popstate.
    closingRecord = true
    // Back and Close share one render, including nested links between records.
    if (onRouteChange({ expandedHref: null })) return
    moveRecord(true, () => {
      const oldHref = expandedHref
      clearExpansion()
      if (q) search(false)
      else renderWall(false)
      returnToRecord(oldHref)
    })
  }

  // Keep the current photograph and its link usable until the replacement
  // has pixels. A slow decode can finish after a search or a Live toggle.
  let photoRevision = 0
  let photoFade
  async function rotatePhoto() {
    const revision = ++photoRevision
    const alt = alternatives[round % alternatives.length]
    const tile = tileNodes.get(`hero-${alt[0]}`)
    const available = () =>
      revision === photoRevision &&
      !document.hidden &&
      !$('#query').value &&
      !$('dialog[open]') &&
      scrollY <= 420 &&
      !tile.matches(':hover, :focus-within') &&
      tile.getBoundingClientRect().top < innerHeight
    const original = round >= alternatives.length
    round = (round + 1) % (alternatives.length * 2)
    if (!tile || !available()) return
    const markup = heroSlotMarkup(alt[0], original ? edition % 2 : !(edition % 2))
    if (rendered.get(tile) === markup) return
    const wrap = document.createElement('div')
    wrap.innerHTML = markup
    const next = wrap.firstElementChild
    const img = next.querySelector('img')
    img.loading = 'eager'
    try {
      await img.decode()
    } catch {
      return
    }
    if (!available()) return
    const prev = tile.firstElementChild
    prev.inert = true
    tile.append(next)
    rendered.set(tile, markup)
    const fade = next.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 480,
      easing: 'ease-in-out',
    })
    photoFade = fade
    fade.onfinish = fade.oncancel = () => {
      prev.remove()
      if (photoFade === fade) photoFade = null
    }
  }

  function clock() {
    clearInterval(timer)
    photoRevision++
    photoFade?.cancel()
    cycle.hidden = false
    cycle.disabled = reduce.matches
    const action = playing ? 'Pause' : 'Resume'
    const label = cycle.disabled ? 'Motion off by device preference' : action + ' live tiles'
    cycle.setAttribute('aria-label', label)
    cycle.title = label
    cycle.innerHTML = icon(playing ? 'pause' : 'play', 18) + '<span>' + label + '</span>'
    cycle.classList.toggle('running', playing && !cycle.disabled)
    if (canAnimate() && !document.hidden && !expandedHref && !q && lens === 'explore')
      timer = setInterval(rotatePhoto, 7200)
  }
  document.addEventListener('visibilitychange', clock)
  cycle.onclick = () => {
    playing = !playing
    if (!playing) stopMotion()
    clock()
  }
  function stopMotion() {
    exit?.skipTransition()
    for (const el of [mosaic, instant]) {
      el.getAnimations({ subtree: true }).forEach((animation) => animation.cancel())
    }
  }
  function setEditingSearch(editing) {
    if (editing === editingSearch) return
    editingSearch = editing
    if (editing) stopMotion()
    clock()
  }
  reduce.onchange = () => {
    if (reduce.matches) stopMotion()
    clock()
  }

  // Fall back to the original file if a thumbnail is missing.
  mosaic.addEventListener(
    'error',
    (ev) => {
      const img = ev.target
      if (img?.tagName === 'IMG' && img.dataset.full && !img.src.endsWith(img.dataset.full)) {
        img.src = img.dataset.full
      }
    },
    true,
  )

  // Event delegation inside mosaic & facetsBar
  const handleControlsClick = (ev) => {
    const b = ev.target.closest('button')
    if (!b) return
    const d = b.dataset
    if (b.hasAttribute('data-all-trails')) {
      if (expandedHref) ui.remember()
      ui.searchFor('Reading trails', !expandedHref)
    } else if (b.hasAttribute('data-draw-next')) {
      nextOffset = nextOffset + 4 >= nextSet.length ? 0 : nextOffset + 4
      const {el} = createOrUpdateTile(relatedDescriptor())
      if (canAnimate()) revealTiles([...el.querySelectorAll('.nextLink')])
      el.querySelector('button')?.focus({preventScroll:true})
    } else if (b.hasAttribute('data-close-map')) {
      mapOpen = false
      renderWall(false)
      settleRecord(tileNodes.get('hero-map'), false)
      tileNodes.get('hero-map')?.querySelector('a')?.focus()
    } else if (d.facet) {
      selectType(d.facet === category ? 'all' : d.facet, false)
    } else if (d.bookGenre !== undefined) {
      bookGenre = d.bookGenre
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (d.readingSlug) {
      readingSlug = d.readingSlug
      visibleCount = BATCH_SIZE
      renderWall(true)
      onRouteChange?.({ readingSlug: readingSlug === 'all' ? null : readingSlug })
    } else if (d.colSource) {
      collectionSource = d.colSource
      visibleCount = BATCH_SIZE
      renderWall(true)
      onRouteChange?.({ colSource: collectionSource === 'all' ? null : collectionSource })
    } else if (d.communityFilter) {
      communityFilter = d.communityFilter
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (d.historyMode) {
      eraFilter = null
      const next = d.historyMode === 'recent' ? 'history-recent' : 'history'
      onRouteChange({ lens: next })
    } else if (d.eraFilter !== undefined) {
      const idx = Number(d.eraFilter)
      if (lens === 'explore') {
        onRouteChange({lens:'history'})
        eraFilter = null
      }
      lens = 'history'
      eraFilter = eraFilter === idx ? null : idx
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (b.hasAttribute('data-era-clear')) {
      lens = 'history'
      eraFilter = null
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (b.hasAttribute('data-clear-search') || d.searchTerm) {
      ui.searchFor(d.searchTerm || '', !!b.closest('.answerPrompts'))
    } else if (d.readInline) {
      ev.stopPropagation()
      openExpanded('#entry/' + d.readInline, { openReader: true, trigger: b })
    } else if (d.passageInline) {
      ev.stopPropagation()
      openExpanded('#entry/' + d.passageInline, {
        trigger: b,
        passage: [Number(d.section), Number(d.block)],
      })
    } else if (b.hasAttribute('data-export-cite') || b.hasAttribute('data-export-ris')) {
      const rows = savedRows().map((x) => x.r || { title: x.title, href: x.href })
      onSavedExport?.(b.hasAttribute('data-export-ris') ? 'ris' : 'cite', rows)
    } else if (b.hasAttribute('data-forget-reading')) {
      onAboutAction?.('forget')
    } else if (b.hasAttribute('data-download-json')) {
      onAboutAction?.('download')
    }
  }
  mosaic.addEventListener('click', event => {
    if (!event.target.closest('[data-show-map]') || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    event.stopPropagation()
    mapOpen = !mapOpen
    renderWall(false)
    const tile = tileNodes.get('widget-atlas')
    tile?.scrollIntoView({block:'start',behavior:'instant'})
    if (tile) settleRecord(tile, true)
    tile?.querySelector('[data-close-map]')?.focus({preventScroll:true})
  })
  mosaic.addEventListener('click', handleControlsClick)
  views.dialog.addEventListener('click', handleControlsClick)
  facetsBar.addEventListener('click', handleControlsClick)
  facetsBar.addEventListener('change', (ev) => selectType(ev.target.value, false))
  instant.addEventListener('click', handleControlsClick)

  mosaic.addEventListener('change', (ev) => {
    const t = ev.target
    if (t.dataset.directory) {
      directoryFilters = { ...directoryFilters, [t.dataset.directory]:t.value }
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (t.hasAttribute('data-onsite-toggle')) {
      onsiteOnly = t.checked
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (t.hasAttribute('data-col-images')) {
      collectionImages = t.checked
      visibleCount = BATCH_SIZE
      renderWall(true)
    }
  })

  function focusResult() {
    const answer = instant.querySelector('.answerLead') || $('#tileFacets:not([hidden])')
    answer?.focus({ preventScroll: true })
  }

  // Only refresh the current query. Late word-index requests can fill the
  // cache but must never replace a newer answer or move an open reader.
  let counts = []
  let revision = 0
  function search(animate, loadWords = true) {
    const turn = ++revision
    clearTimeout(scanTimer)
    const path = q ? trailSearch(data, trails, q) : null
    lookup = q ? path || ask(data, q, booksIndex, scans) : null
    // A trail title can also be a factual question. Preserve a direct
    // sourced answer (e.g. Everest's elevation) and show the trail below it.
    if (path?.paths.length === 1) {
      const direct = ask(data, q, booksIndex, scans)
      if (direct.answer?.sources?.length && !direct.answer.isExcerpt)
        lookup = {...direct, paths:path.paths}
    }
    found = lookup?.found || []
    counts = countFor(found)
    resultCount = 0
    searchDeck = null
    if (q && ready) Object.assign(lookup, answerContext(data, trails, lookup, q, mixSeed))
    if (category !== 'all' && !found.some(passesCategory)) category = 'all'
    const words =
      loadWords && ready && lookup?.terms && !/["“”]/.test(q)
        ? fold(lookup.terms).split(' ').filter(Boolean)
        : []
    const missing =
      words.length <= 5 && words.every((w) => /^[a-z]{3,35}$/.test(w))
        ? [...new Set(words.map((w) => w[0]))].filter((l) => !loadedLetters.has(l))
        : []
    const pending = missing.length > 0
    if (pending)
      scanTimer = setTimeout(async () => {
        await Promise.all(
          missing.map((letter) => {
            if (!requests.has(letter)) {
              const task = load('scan-words-' + letter)
                .then((shard) => {
                  scans.editions = shard.editions
                  Object.assign(scans.postings, shard.postings)
                  loadedLetters.add(letter)
                })
                .catch(() => {})
                .finally(() => requests.delete(letter))
              requests.set(letter, task)
            }
            return requests.get(letter)
          }),
        )
        if (turn === revision && !expandedHref) search(false, false)
      }, 100)
    // An immediate submission can focus the lead before the scan
    // index finishes. Keep focus if that lead is replaced, never while editing.
    const focused = document.activeElement
    const keepFocus = focused?.matches('#instant .answerLead')
    const revealAnswer = response.update(q, lookup, data, counts, ready, failed, pending)
    $('#announce').textContent = !q
      ? ''
      : (!ready && !failed) || (!found.length && pending)
        ? 'Searching the archive…'
        : `${number(found.length)} results for ${q}`
    renderWall(animate)
    revealAnswer?.()
    if (keepFocus && !focused.isConnected) focusResult()
  }

  function update(patch = {}) {
    if (patch.layoutOnly) return renderWall(false)
    const closing = expandedHref && patch.restoreY != null
    const previousLens = lens
    const navigating = patch.navigate || (patch.lens && patch.lens !== lens && patch.restoreY != null)
    moveRecord(closing && !navigating, () => {
      const oldHref = expandedHref
      applyUpdate(patch)
      if (patch.restoreY != null) window.scrollTo({ top: patch.restoreY, behavior: 'instant' })
      if (navigating) {
        ui.placeSearch(true)
        if (canAnimate()) enterRoute(board, previousLens, lens)
      } else if (closing) returnToRecord(oldHref)
    })
  }

  function applyUpdate(patch) {
    const nextQ = patch.q === undefined ? q : patch.q.trim()
    const changed = nextQ !== q
    if (changed || patch.lens !== undefined) {
      if (expandedHref) clearExpansion()
      category = 'all'
      desk = {}
    }
    if (changed) views.resetPeriod()
    if (patch.lens !== undefined) {
      lens = patch.lens
      if (visual(lens)) views.restore(patch.view)
      mapOpen = !!patch.mapOpen
      if (patch.mixSeed != null && patch.mixSeed !== mixSeed) {
        mixSeed = patch.mixSeed
        edition = patch.edition || 0
        refreshPrompts()
        homeDeck = discoveryDeck = null
      }
      if (patch.bookGenre !== undefined) bookGenre = patch.bookGenre
      if (patch.onsiteOnly !== undefined) onsiteOnly = patch.onsiteOnly
      if (patch.communityFilter !== undefined) communityFilter = patch.communityFilter
      if (patch.collectionImages !== undefined) collectionImages = patch.collectionImages
      if (patch.eraFilter !== undefined) eraFilter = patch.eraFilter
      directoryFilters = patch.directoryFilters || {}
      if (lens !== 'atlas') {
        atlasVisibleIds = null
        atlasHasFilter = false
      }
    }
    q = nextQ
    if (patch.category !== undefined) category = patch.category
    if (patch.collectionSource !== undefined) collectionSource = patch.collectionSource || 'all'
    if (patch.readingSlug !== undefined) readingSlug = patch.readingSlug || 'all'
    if (patch.resetLimit) visibleCount = BATCH_SIZE
    if (patch.limit) visibleCount = Math.max(BATCH_SIZE, Math.min(100000, patch.limit))
    search(patch.animate !== false && !patch.navigate)
  }

  async function hydrate() {
    try {
      const [db, paths] = await Promise.all([discovery(archive, data.rows), load('trails').catch(() => [])])
      data = db
      trails = paths
      prepareRecommendations(data)
      ready = true
      if (expandedHref) nextSet = relatedTo(expandedHref)
      // Don't pull the reader back to the heading if they have already
      // scrolled away while the rest of the archive was loading.
      const atHeading = initialRecordY != null && Math.abs(window.scrollY - initialRecordY) < 2
      initialRecordY = null
      if (expandedHref && !expandedHref.startsWith('#entry/')) {
        const el = tileNodes.get('expanded-inline')
        if (el) el.dataset.expandedHref = ''
      }
      search(false)
      if (expandedHref && atHeading && !visual(lens))
        mosaic
          .querySelector('.is-expanded')
          ?.scrollIntoView({ block: 'start', behavior: 'instant' })
    } catch (err) {
      console.error(err)
      failed = true
      const detail = tileNodes.get('expanded-inline')
      if (detail && !expandedHref.startsWith('#entry/')) detail.dataset.expandedHref = ''
      search(false)
      return
    }
    try {
      booksIndex = await textIndex(data)
      if (q && !expandedHref) search(false)
    } catch {
      // Catalogue results remain available without the full-text index.
    }
  }

  // Scan pre-folded titles and service aliases for phone suggestions. Full answers,
  // filtering and the book index stay tied to the submitted search.
  function suggest(value) {
    const term = fold(value)
    if (!term) return []
    const topics = [
      ['Old books','पुराना पुस्तक'], ['Reading trails','पठन यात्रा'],
      ['Government services','सरकारी सेवा'], ['History','इतिहास'],
      ['Sources','स्रोत'], ['Map of Nepal','नेपालको नक्सा'],
    ].map(([title,ne]) => ({title, ne, names:[fold(title),fold(ne)], topic:true}))
    const options = [...topics, ...trails.map(t => ({title:t.title, ne:t.ne, names:[fold(t.title),fold(t.ne)]}))]
    const matches = [...options,...data.rows].filter((row) => row.names.some((name) => name.includes(term))
      || (term.length >= 3 && row.aliases?.some(name => name.startsWith(term))))
    function rank(row) {
      if (data.tasks?.get(term) === row) return -1
      if (row.names.includes(term)) return 0
      if (row.topic && row.names.some(name => name.startsWith(term))) return 0.5
      if (row.names.some((name) => name.startsWith(term))) return 1
      return 2
    }
    // Prefer concise archive entries and profiles to secondary catalogue captions.
    matches.sort((a, b) =>
      rank(a) - rank(b) || Boolean(a.item) - Boolean(b.item) || a.title.length - b.title.length,
    )
    const choices = []
    for (const row of matches) {
      if (!choices.some((choice) => choice.names[0] === row.names[0])) choices.push(row)
      if (choices.length === 3) break
    }
    return choices
  }

  // Initial mount
  renderWall(false)
  hydrate()

  return {
    update,
    focusResult,
    suggest,
    setEditingSearch,
    openExpanded,
    collapseExpanded,

    refreshSaved() {
      if (visual(lens)) views.invalidate()
      if (lens === 'saved' || (visual(lens) && !expandedHref)) renderWall(false)
      else syncSaved()
    },
    hasSavedRoute: (href) => data.byHref?.has(href),
    getState: () => ({
      lens,
      view: visual(lens) ? views.snapshot() : undefined,
      readerState: views.dialog.open ? views.readerState : null,
      q,
      category,
      expandedHref,
      readingSlug,
      directoryFilters,
      collectionSource,
      limit: visibleCount,
      suggestions: nextSet.length ? {hrefs:nextSet.map(x => x.href), caption:nextCaption, offset:nextOffset} : null,
      slot, trailId, trailTrigger, mixSeed, edition, mapOpen, bookGenre, onsiteOnly, communityFilter, collectionImages, eraFilter,
    }),
    revealTop() {
      window.scrollTo({ top: 0, behavior: canAnimate() ? 'smooth' : 'instant' })
    },
  }
}
