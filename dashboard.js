// Unified Infinite Live Bento Tile Engine for Nepal Archive.
// Every nav lens, live search query, data chart, Leaflet map, object study,
// cross-source reading, book reader, PDF scan, and community story lives inside tiles.

import { catalogueRows, discovery, fold, labels, snippet } from './discovery.js?v=4'
import { load } from './catalog.js?v=archive2'
import { ask, textIndex } from './questions.js?v=1'
import { explorer, periodsFor, readingList } from './explorer.js?v=1'
import { figures } from './figures.js?v=1'
import { collections, getCollections, combine, searchIndex } from './collections.js?v=2'
import { renderAtlas } from './atlas.js?v=bento3'
import { selections } from './gallery.js?v=bento3'
import { readingPosition, scanURL } from './library.js?v=bento3'
import { createFlipEngine } from './flip.js?v=bento3'
import { mountTileDetail } from './tile-detail.js?v=bento3'

const number = (n) => n.toLocaleString('en-US')
const BATCH_SIZE = 24
const hash = (str) => {
  let h = 2166136261
  for (const c of String(str)) h = Math.imul(h ^ c.codePointAt(0), 16777619)
  return h >>> 0
}
const clamp01 = (v) => Math.max(0, Math.min(1, v))
// Lightweight thumbnails for compact & medium tiles (up to 6 cols); full-res for large/expanded tiles.
const thumbDirs = /^(?:assets\/(?:objects|photos|history)|data\/media)\/[\w.-]+\.webp$/
function thumbFor(file, span = '') {
  if (!file) return file
  const [w = 12, h = 2] = span.split('x').map(Number)
  if (/^assets\/communities\/[\w.-]+\.webp$/.test(file))
    return w <= 3 && h <= 1 ? file.replace('communities/', 'communities/thumbs/') : file
  if (thumbDirs.test(file) && w <= 6) return 'assets/thumbs/' + file.split('/').pop()
  return file
}

const spotlightBooks = new Set(['book-landor', 'book-lebon', 'book-hamilton', 'book-brown'])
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

// Semantic tile roles mapped strictly onto harmonic 12-column spans (3, 4, 6, 8, 12).
function roleForRow(x, idx, { isSearch = false, isHero = false } = {}) {
  const textLen = (x.text || '').length
  if (isHero) return 'hero'
  if (x.audio != null) return 'wide'
  if (x.scans?.length || x.passage) return isSearch && idx <= 2 ? 'feature' : 'study'
  if (x.story) {
    if (x.picture && (textLen > 140 || (isSearch && idx <= 2))) return 'feature'
    return x.picture ? 'study' : 'wide'
  }
  if (x.r?.category === 'book' && x.picture) {
    if (spotlightBooks.has(x.r.id) && (!isSearch || idx <= 3)) return 'feature'
    return 'edition'
  }
  if (x.g) return x.picture ? (isSearch && idx <= 1 ? 'feature' : 'study') : 'compact'
  if (x.r?.category === 'artifact') return x.picture ? 'edition' : 'compact'
  if (x.r?.category === 'history') return x.picture ? 'study' : 'compact'
  if (x.type === 'lineages' || x.type === 'sources' || x.type === 'studies')
    return x.picture ? 'study' : 'compact'
  if (x.picture) return isSearch && idx <= 1 ? 'feature' : 'edition'
  return textLen > 180 ? 'wide' : 'compact'
}

// Architectural 12-column Bento band composer:
// Every full row uses clean harmonic fractions (8+4, 6+6, 6+3+3, 4+4+4, 3+3+3+3)
// so adjacent tiles share exact horizontal and vertical alignment lines.
function packStream(list) {
  const out = []
  const queue = list.slice()
  const LOOK = 8
  const isFlex = (d) => !!d?.role
  let band = 0

  const pull = (pred) => {
    for (let i = 0; i < Math.min(LOOK, queue.length); i++) {
      if (!isFlex(queue[i])) break
      if (pred(queue[i])) return queue.splice(i, 1)[0]
    }
    return null
  }
  const peekShorts = (limit = 4) => {
    let count = 0
    for (let i = 0; i < Math.min(limit, queue.length); i++) {
      if (!isFlex(queue[i])) break
      if (queue[i].role === 'wide' || queue[i].role === 'compact') count++
    }
    return count
  }

  while (queue.length) {
    const head = queue[0]
    if (!isFlex(head)) {
      out.push(queue.shift())
      continue
    }

    if (head.role === 'hero' || head.role === 'feature') {
      const h = queue.shift()
      // Give the interactive data explorer 8 columns paired with a 4-col neighbor
      if (h.key === 'widget-explorer') {
        const side = pull((d) => d.role === 'study' || d.role === 'edition')
        if (side) {
          h.span = '8x2'
          side.span = '4x2'
          out.push(h, side)
        } else {
          const s1 = pull((d) => d.role === 'wide' || d.role === 'compact')
          const s2 = pull((d) => d.role === 'wide' || d.role === 'compact')
          if (s1 && s2) {
            h.span = '8x2'
            s1.span = '4x1'
            s2.span = '4x1'
            out.push(h, s1, s2)
          } else {
            h.span = '12x2'
            out.push(h)
          }
        }
        band++
        continue
      }

      // Pair hero/feature (6x2) with stacked short smart tiles when searching
      if (peekShorts(4) >= 2) {
        const s1 = pull((d) => d.role === 'wide' || d.role === 'compact')
        const s2 = pull((d) => d.role === 'wide' || d.role === 'compact')
        const s3 = peekShorts(2) >= 1 && s2?.role === 'compact' ? pull((d) => d.role === 'compact') : null
        h.span = '6x2'
        if (s1 && s2 && s3) {
          s1.span = '6x1'
          s2.span = '3x1'
          s3.span = '3x1'
          out.push(h, s1, s2, s3)
        } else {
          s1.span = '6x1'
          s2.span = '6x1'
          out.push(h, s1, s2)
        }
        band++
        continue
      }

      const pairFeature = pull((d) => d.role === 'feature' || d.role === 'hero')
      if (pairFeature && pairFeature.key !== 'widget-explorer') {
        h.span = '6x2'
        pairFeature.span = '6x2'
        out.push(h, pairFeature)
        band++
        continue
      }

      const e1 = pull((d) => d.role === 'edition' || d.role === 'study')
      const e2 = e1 && !e1.kind?.includes('objectStudy') ? pull((d) => (d.role === 'edition' || d.role === 'study') && d.kind !== 'objectStudy') : null
      if (e1 && e2) {
        h.span = '6x2'
        e1.span = '3x2'
        e2.span = '3x2'
        if (band % 2 === 1) out.push(e1, e2, h)
        else out.push(h, e1, e2)
      } else if (e1) {
        h.span = '6x2'
        e1.span = '6x2'
        out.push(h, e1)
      } else {
        h.span = h.key.startsWith('about-') ? '6x2' : '6x2'
        out.push(h)
      }
      band++
      continue
    }

    if (head.role === 'wide' || head.role === 'compact') {
      const a = queue.shift()
      const maxTake = a.role === 'wide' ? 2 : 4
      const row = [a]
      while (row.length < maxTake) {
        const next = pull((d) => d.role === 'wide' || d.role === 'compact')
        if (!next) break
        row.push(next)
      }
      if (row.length === 4) {
        for (const item of row) item.span = '3x1'
      } else if (row.length === 3) {
        for (const item of row) item.span = '4x1'
      } else if (row.length === 2) {
        for (const item of row) item.span = '6x1'
      } else {
        row[0].span = a.role === 'wide' ? '6x1' : '4x1'
      }
      out.push(...row)
      band++
      continue
    }

    // Study & Edition runs: alternate crisp 4+4+4 thirds and 3+3+3+3 quartets.
    const first = queue.shift()
    const canQuartet =
      band % 3 === 1 &&
      first.kind !== 'objectStudy' &&
      first.role === 'edition'
    const want = canQuartet ? 4 : 3
    const row = [first]
    while (row.length < want) {
      const next = pull((d) =>
        (d.role === 'edition' || d.role === 'study') &&
        (!canQuartet || d.kind !== 'objectStudy'),
      )
      if (!next) break
      row.push(next)
    }
    if (row.length === 4) {
      for (const item of row) item.span = '3x2'
    } else if (row.length === 3) {
      for (const item of row) item.span = '4x2'
    } else if (row.length === 2) {
      for (const item of row) item.span = '6x2'
    } else {
      row[0].span = first.role === 'edition' ? '4x2' : '6x2'
    }
    out.push(...row)
    band++
  }
  return out
}
const symbol = {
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
const heroNames = ['peak', 'trend', 'temple', 'script', 'gold', 'audio', 'faces', 'paper', 'map', 'city']
const starters = [
  ['peak', 'assets/photos/everest.jpg', 'Mount Everest', '8,848.86 m · Solukhumbu', '#stories/everest', 'mountain', 'Geography'],
  ['temple', 'data/media/stupa.webp', 'Boudhanath', 'Kathmandu', '#entry/Q889902', 'map-pin', 'Heritage'],
  ['gold', 'assets/objects/met-78187.webp', 'Bhairava', 'Gilded copper · 16th century', '#entry/object-met-78187', 'landmark', 'Artifact'],
  ['faces', 'assets/photos/tamu-lhosar.webp', 'Tamu Lhosar', 'Gurung New Year', '#entry/festival-tamu-lhosar', 'flower', 'Festival'],
  ['paper', 'assets/objects/cma-133068.webp', 'Gandavyuha Sutra', '11th–12th century', '#entry/object-cma-133068', 'book-open', 'Manuscript'],
  ['city', 'data/media/patan-night.webp', 'Patan Durbar Square', 'Lalitpur', '#entry/Q7144236', 'map-pin', 'Place'],
]
const alternatives = [
  ['city', 'data/media/pokhara.webp', 'Pokhara', 'Phewa Lake · 1982', '#entry/Q6640', 'map-pin', 'Place'],
  ['faces', 'assets/photos/devi-nach.webp', 'Indra Jatra', 'Kathmandu', '#entry/Q301339', 'flower', 'Festival'],
  ['paper', 'assets/photos/peacock-window.webp', 'The Peacock Window', 'Newa architecture', '#entry/Q7016535', 'landmark', 'Architecture'],
  ['temple', 'data/media/janakpur.webp', 'Janaki Mandir', 'Janakpur', '#entry/Q3161830', 'map-pin', 'Heritage'],
  ['gold', 'assets/objects/cma-125561.webp', 'Vasudhara', '14th–15th century', '#entry/object-cma-125561', 'landmark', 'Artifact'],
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
  explore: 'Discover',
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
const waveHeights = [9, 14, 21, 13, 26, 37, 21, 10, 15, 24, 30, 16, 39, 49, 26, 31, 17, 14, 28, 36, 18, 11, 23, 18, 29, 43, 30, 54, 41, 31, 15, 9, 23, 19, 12, 30, 47, 25, 32, 20, 11, 21, 18, 13, 9, 6]
const github = 'https://github.com/devshashwat/nepal-cultural-commons'

export function createDashboard(archive, ui) {
  const {
    escape: e,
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
    savedSet,
    onSavedExport,
    onAboutAction,
    onRouteChange,
    toast,
  } = ui

  const $ = (s) => document.querySelector(s)
  const board = $('#discovery')
  const mosaic = $('#mosaic')
  const ghostLayer = $('#tileGhostLayer')
  const facetsBar = $('#tileFacets')
  const match = $('#matchCount')
  const cycle = $('#cycle')
  const sentinel = $('#tileSentinel')
  const loadMoreBtn = $('#loadMoreTiles')
  const instant = $('#instant')
  const chartBtn = $('#openChart')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const corner = icon('arrow-up-right', 18)

  let playing = !reduce.matches
  let round = 0
  let timer = null
  let scanTimer = null
  let data = { rows: catalogueRows(archive) }
  let collectionsVolumes = null
  let collectionsRows = []
  let ready = false
  let failed = false

  // Active unified state
  let lens = 'explore'
  let q = ''
  let category = 'all'
  let onsiteOnly = false
  let bookGenre = ''
  let communityFilter = 'all'
  let collectionSource = 'all'
  let collectionImages = false
  let collectionKind = ''
  let readingSlug = 'all'
  let eraFilter = null
  let atlasVisibleIds = null
  let atlasHasFilter = false
  let desk = {}
  let booksIndex = null
  const scans = { editions: [], postings: Object.create(null) }
  const loadedLetters = new Map()

  let lookup = null
  let found = []
  let stream = []
  let visibleCount = BATCH_SIZE
  let expandedKey = null
  let expandedHref = null
  let expandedScan = null
  let expandedPassage = null
  let expandedOpenReader = false
  let expandedCleanup = null
  let atlasCleanup = null
  let readingListCleanup = null
  let ambientTimer = 0
  let promptIndex = 0
  let prevFocusedBeforeExpand = null

  const tileNodes = new Map()
  const activeWidgets = new Set()
  const canAnimate = () => !reduce.matches && playing
  const flip = createFlipEngine(mosaic, ghostLayer, canAnimate)

  // Quick surprise button
  const shuffle = document.createElement('button')
  shuffle.type = 'button'
  shuffle.className = 'shuffle'
  shuffle.innerHTML = icon('sparkles', 14) + ' Surprise me'
  shuffle.onclick = (event) => {
    event.stopPropagation()
    setSearchText(prompts[promptIndex++ % prompts.length], true)
  }
  board.querySelector('.quick')?.append(shuffle)

  function setSearchText(value, focus = false) {
    const input = $('#query')
    const gInput = $('#glassQuery')
    if (input) input.value = value
    if (gInput) gInput.value = value
    $('#erase').hidden = !value
    if ($('#glassErase')) $('#glassErase').hidden = !value
    $('#glassDock')?.classList.toggle('hasQuery', !!value)
    update({ q: value, resetLimit: true, animate: true })
    if (focus) {
      const target = document.body.classList.contains('scrolledTiles') && gInput ? gInput : input
      target?.focus({ preventScroll: true })
    }
  }

  chartBtn.onclick = () => {
    const explorerTile = mosaic.querySelector('.tile[data-key="widget-explorer"]')
    if (explorerTile) {
      explorerTile.scrollIntoView({ block: 'center', behavior: canAnimate() ? 'smooth' : 'instant' })
      explorerTile.querySelector('h2')?.focus({ preventScroll: true })
    }
  }

  // Lazy scan word shards for inside-book search
  function indexLater() {
    clearTimeout(scanTimer)
    if (!ready || !lookup?.terms || /["“”]/.test(q)) return
    const words = fold(lookup.terms).split(' ').filter(Boolean)
    if (!words.length || words.length > 5 || !words.every((w) => /^[a-z]{3,35}$/.test(w))) return
    const missing = [...new Set(words.map((w) => w[0]))].filter((l) => !loadedLetters.has(l))
    if (missing.length) {
      scanTimer = setTimeout(() => {
        for (const letter of missing) {
          const req = load('scan-words-' + letter)
            .then((shard) => {
              scans.editions = shard.editions
              Object.assign(scans.postings, shard.postings)
              refreshText()
            })
            .catch(() => loadedLetters.delete(letter))
          loadedLetters.set(letter, req)
        }
      }, 80)
    }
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
      ${points.slice(1, -1).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="currentColor"/>`).join('')}</svg>`
  }

  function trackMarkup(i) {
    const clip = archive.clips[i]
    if (!clip) return ''
    const rec = archive.records.find((r) => r.audio === clip)
    const recId = rec?.id
    const desc = clip.description || rec?.region || clip.author || 'Field recording'
    return `<div class="tileCard trackTileWrap">
      <button type="button" class="trackTile" data-play="${i}" aria-label="Play ${e(clip.title)}">
        <div class="tileBody">
          <span class="tileTop">${icon('headphones', 15)} Field recording</span>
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

  function photoMarkup([, image, name, description, href, iconName, kind], extraCls = '', bookmarkRec = null) {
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

  function entryTileMarkup(x, { isHero = false, answerText = '', span = '' } = {}) {
    if (x.audio != null) return trackMarkup(x.audio)
    const isBook = !!x.r?.cover
    const hasMatchChips = !!(x.scans?.length || x.passage)
    const kindIcon = symbol[x.type] || 'layers'
    const kindLabel = x.g
      ? 'Community history'
      : x.r?.category === 'community'
        ? 'Community guide'
        : x.item
          ? x.label
          : labels[x.type] || x.label || 'Entry'
    const meta =
      answerText ||
      x.context ||
      (x.g?.c ? number(x.g.c.population) + ' · 2021 census' : x.ne || x.date || x.label || '')
    const bm = x.r ? bookmark(x.r) : ''
    const readChip =
      x.r?.reader && isBook
        ? `<button type="button" class="tileMiniRead" data-read-inline="${e(x.r.id)}">${icon('book-open', 14)} ${readingPosition(x.r) ? 'Continue' : 'Read'}</button>`
        : ''
    const passageChip = x.passage
      ? `<button type="button" class="tileMiniRead" data-passage-inline="${e(x.r.id)}" data-section="${x.passage.section}" data-block="${x.passage.block}">${icon('book-open', 14)} Passage</button>`
      : ''

    if (isBook && !isHero && !hasMatchChips) {
      const authorLine = [x.r.authors?.[0], x.r.year].filter(Boolean).join(' · ')
      return `<div class="tileCard bookTileWrap">
        <a class="bookTile" href="${e(x.href)}">
          <div class="bookPedestal">
            <img src="${e(thumbFor(x.picture, span))}" data-full="${e(x.picture)}" alt="" loading="lazy" decoding="async">
          </div>
          <div class="bookMetaFoot">
            <span class="tileTop">${icon('book-open', 13)} ${e(x.r.genre || 'Edition')}</span>
            <strong class="bookTitle">${e(x.title)}</strong>
            <span class="bookAuthor">${e(authorLine)}</span>
          </div>
        </a>
        ${bm}
        ${readChip ? `<div class="bookActionBar">${readChip}</div>` : ''}
      </div>`
    }

    if (x.picture) {
      const snip = hasMatchChips || isHero ? snippet(x, lookup?.terms || q).slice(0, isHero ? 210 : 125) : ''
      const subText = answerText || snip || meta
      return `<div class="tileCard boardPhotoWrap ${isHero ? 'heroAnswerPhoto' : ''} ${hasMatchChips ? 'hasScanChips' : ''} ${isBook ? 'bookMatchTile' : ''}">
        <a class="boardPhoto" href="${e(x.href)}">
          <div class="tileBg"><img src="${e(thumbFor(x.picture, span))}" data-full="${e(x.picture)}" alt="" loading="lazy" decoding="async"></div>
          <div class="tileBody">
            <span class="tileTop">${icon(kindIcon, 15)} ${e(kindLabel)}</span>
            <span class="tileCaption"><strong>${e(x.title)}</strong>${x.ne && !answerText ? `<span class="tileNeInline" lang="ne">${e(x.ne)}</span>` : ''}<span>${e(subText)}</span></span>
            <span class="corner">${corner}</span>
          </div>
        </a>
        <div class="tileBottomTools">${scanChips(x)}${passageChip || readChip}</div>
        ${bm}
      </div>`
    }

    const toneCls = `tone-${x.type || 'culture'}`
    const bodyText = answerText || x.ne || snippet(x, lookup?.terms || q).slice(0, 145)
    return `<div class="tileCard textTileWrap ${toneCls} ${isHero ? 'heroAnswerText' : ''}">
      <a class="textTile" href="${e(x.href)}">
        <div class="tileBody">
          <span class="tileTop">${icon(kindIcon, 15)} ${e(kindLabel)}</span>
          <span class="corner">${corner}</span>
          <strong>${e(x.title)}</strong>
          ${bodyText ? `<small>${e(bodyText)}</small>` : ''}
        </div>
      </a>
      ${x.scans?.length ? `<div class="tileBottomTools">${scanChips(x)}</div>` : ''}
      ${bm}
    </div>`
  }

  function meterTileMarkup(title, items, kind, cls = '') {
    const max = Math.max(...items.map((t) => t[1]), 1)
    return `<div class="tileCard"><button type="button" class="barTile ${cls}" data-inspect="${e(kind)}">
      <div class="tileBody">
        <span class="tileTop">${icon(kind === 'history' ? 'history' : 'users', 15)} ${e(title)}</span>
        ${items
          .map(
            ([name, n, lbl]) =>
              `<span class="meterRow"><span>${e(name)}</span><svg viewBox="0 0 100 7" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="7" rx="3" opacity=".18"/><rect class="fillLine" width="${Math.max(1, (100 * n) / max)}" height="7" rx="3"/></svg><b>${e(lbl || number(n))}</b></span>`,
          )
          .join('')}
      </div>
    </button></div>`
  }

  function breakdownTileMarkup(counts) {
    const top = counts.slice(0, 4)
    const max = top[0]?.[1] || 1
    return `<div class="tileCard breakdownWrap"><div class="barTile breakdownTile">
      <div class="tileBody">
        <span class="tileTop">${icon('layers', 15)} Results by type</span>
        <div class="meterLinks">
          ${top
            .map(
              ([k, v]) =>
                `<button type="button" class="meterRow" data-facet="${e(k)}"><span>${e(labels[k])}</span><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect rx="3" width="100" height="8" opacity=".16"/><rect class="fillLine" rx="3" width="${Math.max(2, (100 * v) / max)}" height="8"/></svg><b>${number(v)}</b></button>`,
            )
            .join('')}
        </div>
      </div>
    </div></div>`
  }

  function heroSlotMarkup(name) {
    const starter = starters.find((s) => s[0] === name)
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
      return `<div class="tileCard"><a class="country" href="#atlas">
        <div class="tileBg"><img src="assets/provinces.svg" alt=""></div>
        <div class="tileBody"><span class="tileTop">${icon('map', 16)} Cultural map</span><span class="corner">${corner}</span>
        <strong>7 provinces</strong></div></a></div>`
    }
    if (name === 'audio') return trackMarkup(0)
    return ''
  }

  function objectStudyTileMarkup(entryTuple) {
    const [slug, title, prompt, points] = entryTuple
    const r = record('object-' + slug)
    if (!r) return ''
    return `<div class="tileCard objectStudyCard" data-study-id="${e(r.id)}">
      <div class="tileBg studyStage">
        <img src="${e(thumbFor(r.images[0].file, '4x2'))}" data-full="${e(r.images[0].file)}" alt="${e(r.images[0].description)}" loading="lazy" decoding="async">
        <div class="studyPins">${points
          .map(
            ([, , name], idx) =>
              `<button type="button" class="hotspotPin" data-tile-pin="${idx}" aria-label="Study ${e(name)}">${idx + 1}</button>`,
          )
          .join('')}</div>
      </div>
      <div class="tileBody studyBody">
        <span class="tileTop">${icon('landmark', 15)} Object study · ${e(r.museum)}</span>
        <div class="studyInfo"><strong>${e(title)}</strong><p>${e(prompt)}</p></div>
        <div class="studyFoot">
          <a href="#entry/${e(r.id)}">Expand object ${corner}</a>
          <button type="button" class="studyReset" data-tile-pin-reset hidden>Reset</button>
        </div>
      </div>
      ${bookmark(r)}
    </div>`
  }

  function wireObjectStudyTile(tileEl, entryTuple) {
    const [slug, title, prompt, points] = entryTuple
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
                <a href="#entry/${e(bk.id)}"><img src="${e(bk.cover.file)}" alt="" loading="lazy"><span><b>${e(bk.title)}</b><small>${e(c.note.slice(0, 88))}…</small></span></a>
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
      el.innerHTML = '<div class="tileCard widgetTile"><div class="tileBody"><p class="loading">Loading interactive data…</p></div></div>'
      return
    }
    el.innerHTML = '<div class="tileCard widgetTile"><div class="tileBody explorerTileBody"></div></div>'
    const host = el.querySelector('.explorerTileBody')
    explorer(
      host,
      data,
      q,
      lookup,
      { escape: e, icon, saveBrowse: () => {} },
      desk,
      (kind) => {
        category = kind
        visibleCount = BATCH_SIZE
        renderWall(true)
      },
    )
  }

  function atlasWidgetMount(el) {
    el.innerHTML = '<div class="tileCard widgetTile atlasTileCard"><div class="tileBody atlasTileBody"></div></div>'
    const host = el.querySelector('.atlasTileBody')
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

  function readingListWidgetMount(el) {
    el.innerHTML = `<div class="tileCard widgetTile readingListTile"><div class="tileBody">
      <span class="tileTop">${icon('book-open-text', 15)} Read across sources</span>
      <div class="aiControls"></div><div class="sourcePicks"></div>
    </div></div>`
    readingListCleanup?.()
    readingListCleanup = readingList(el, q, lookup, { escape: e, icon })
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
            const pct = b.events.length ? Math.max(12, Math.round((100 * b.events.length) / max)) : 4
            const selected = lens === 'history' && eraFilter === i
            return `<button type="button" class="eraCol" data-era-filter="${i}" aria-pressed="${selected}" ${b.events.length ? '' : 'disabled'}>
              <span class="eraCount">${b.events.length}</span>
              <span class="eraBarTrack"><span class="eraBarFill" data-era-pct="${Math.round(pct / 5) * 5}"></span></span>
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
        <span class="tileTop">${icon('book-open', 16)} Books &amp; scans · ${books.length} titles · ${onsiteCount} open inside tiles</span>
        <div class="studioInlineTools">
          <label class="tileCheck"><input type="checkbox" data-onsite-toggle ${onsiteOnly ? 'checked' : ''}> Read inside tiles only</label>
          <button type="button" class="tileToolBtn" data-share="books">${icon('share-2', 15)} Share library</button>
        </div>
      </div>
      <div class="chipRow">
        <button type="button" class="chipBtn" data-book-genre="" aria-pressed="${!bookGenre}">All genres</button>
        ${genres.map((g) => `<button type="button" class="chipBtn" data-book-genre="${e(g)}" aria-pressed="${bookGenre === g}">${e(g)}</button>`).join('')}
      </div>
      ${
        positions.length
          ? `<div class="resumeChips"><small>Continue reading:</small>${positions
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

  function savedControlMarkup(count) {
    return `<div class="tileCard widgetTile studioControlTile"><div class="tileBody">
      <div class="widgetHead">
        <span class="tileTop">${icon('bookmark', 16)} Saved reading list · ${count} ${count === 1 ? 'entry' : 'entries'}</span>
        ${
          count
            ? `<div class="studioInlineTools">
                <button type="button" class="tileToolBtn" data-export-cite>${icon('file-text', 15)} Copy citations</button>
                <button type="button" class="tileToolBtn" data-export-ris>${icon('download', 15)} Download RIS</button>
              </div>`
            : ''
        }
      </div>
      <p class="tileHint">${
        count
          ? 'Your saved items stay in this browser. Un-bookmark any tile to remove it smoothly.'
          : 'Tap the bookmark ribbon on any tile across the archive to keep it here.'
      }</p>
    </div></div>`
  }

  function buildAboutTiles() {
    return [
      {
        key: 'about-guide',
        span: '6x2',
        role: 'feature',
        kind: 'html',
        html: `<div class="tileCard aboutCard"><div class="tileBody">
          <span class="tileTop">${icon('info', 16)} About Nepal Archive</span>
          <h2>One living tile canvas for books, artifacts, maps &amp; histories</h2>
          <p>An independent, open-source archive connecting ${number(archive.records.length)} curated records, 153 illustrated community histories, 63 stories, 7 field recordings, and 5,491 entries from four partner catalogues.</p>
          <p>Search in English or Nepali. Tiles resize and morph smoothly based on relevance and intent — and every book scan, map, chart, and essay opens directly inside its tile.</p>
        </div></div>`,
      },
      {
        key: 'about-privacy',
        span: '6x2',
        role: 'feature',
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
        span: '6x2',
        role: 'feature',
        kind: 'html',
        html: `<div class="tileCard aboutCard"><div class="tileBody">
          <span class="tileTop">${icon('download', 16)} Open catalogue</span>
          <h3>Reuse &amp; source code</h3>
          <p>Original code is Apache 2.0. Structured metadata is CC0. Photographs, museum images, and recordings retain their cited licenses.</p>
          <div class="studioInlineTools">
            <button type="button" class="tileActionBtn" data-download-json>${icon('download', 15)} Download catalogue JSON</button>
            <a class="tileToolBtn" href="${github}/tree/gh-pages" target="_blank" rel="noopener noreferrer">GitHub ${icon('arrow-up-right', 14)}</a>
          </div>
        </div></div>`,
      },
      {
        key: 'about-credits',
        span: '6x2',
        role: 'feature',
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

  function assignSpanForRow(x, idx, { isSearch = false, isCompact = false } = {}) {
    if (isCompact) return idx === 0 ? '6x2' : '4x2'
    if (x.audio != null) return '4x1'
    if (x.scans?.length || x.passage) return '4x2'
    if (isSearch && idx === 0) return '6x2'
    if (x.g) return x.picture ? (idx < 6 ? '3x2' : '3x2') : '3x1'
    if (x.story) return x.picture ? (idx % 5 === 0 ? '4x2' : '3x2') : '4x1'
    if (x.r?.category === 'book') return x.picture ? '3x2' : '3x1'
    if (x.r?.category === 'artifact') return idx % 7 === 0 ? '4x2' : '3x2'
    if (x.r?.category === 'history') return x.picture ? '4x2' : '3x1'
    if (x.type === 'lineages' || x.type === 'sources' || x.type === 'studies') return x.picture ? '3x2' : '3x1'
    if (x.picture) return idx % 6 === 0 ? '4x2' : '3x2'
    return '3x1'
  }

  function rowToDescriptor(x, idx, opts = {}) {
    const key = x.audio != null ? `audio-${x.audio}` : x.href
    const isHero = !!opts.isHero
    const role = roleForRow(x, idx, { isSearch: !!q, isHero })
    return {
      key,
      href: x.href,
      row: x,
      span: isHero ? '6x2' : '4x2',
      role,
      kind: 'row',
      isHero,
      answerText: opts.answerText || '',
    }
  }
  const withRole = (desc, role) => ({ ...desc, role })

  function dedupeRows(rows) {
    const seen = new Set()
    const out = []
    for (const x of rows) {
      const key = x.audio != null ? `audio-${x.audio}` : x.href
      if (seen.has(key)) continue
      seen.add(key)
      out.push(x)
    }
    return out
  }

  function buildExploreIdleStream() {
    const heroDescriptors = heroNames.map((name) => ({
      key: `hero-${name}`,
      slot: name,
      span: name,
      kind: 'hero',
      heroName: name,
    }))
    const usedHrefs = new Set(starters.map((s) => s[4]))
    usedHrefs.add('#stories/population')
    usedHrefs.add('#stories/languages')
    usedHrefs.add('#atlas')

    const buckets = {
      stories: [],
      people: [],
      books: [],
      heritage: [],
      history: [],
      culture: [],
      sound: [],
      studies: [],
      archive: [],
      other: [],
    }
    for (const x of data.rows) {
      if (usedHrefs.has(x.href) || x.audio === 0) continue
      if (buckets[x.type]) buckets[x.type].push(x)
      else buckets.other.push(x)
    }
    // Prefer visually rich tiles first in each bucket.
    for (const arr of Object.values(buckets)) {
      arr.sort((a, b) => Number(!!b.picture) - Number(!!a.picture))
    }

    const widgets = []
    if (ready) {
      widgets.push({
        key: 'widget-explorer',
        span: '8x2',
        kind: 'widget',
        widgetType: 'explorer',
        role: 'hero',
      })
    }
    for (const [i, studyTuple] of selections.slice(1, 3).entries()) {
      widgets.push({
        key: `study-card-${studyTuple[0]}`,
        span: '4x2',
        kind: 'objectStudy',
        studyTuple,
        role: 'study',
        order: i,
      })
    }

    const interleaved = []
    const order = ['stories', 'people', 'books', 'heritage', 'history', 'culture', 'studies', 'sound', 'archive', 'other']
    let pos = 0
    let added = true
    while (added) {
      added = false
      for (const k of order) {
        if (pos < buckets[k].length) {
          interleaved.push(buckets[k][pos])
          added = true
        }
      }
      pos++
    }

    const result = [...heroDescriptors, ...widgets]
    interleaved.forEach((x, i) => result.push(rowToDescriptor(x, i + 1)))
    return result
  }

  function buildSearchStream() {
    const out = []
    const rows = found
    const isCompact = rows.length > 0 && rows.length <= 5
    const counts = countFor(rows)
    const eras = periodsFor(rows).filter((b) => b.events.length)

    if (!rows.length) {
      out.push({
        key: 'empty-search',
        span: '6x2',
        role: 'feature',
        kind: 'html',
        html: `<div class="tileCard aboutCard"><div class="tileBody">
          <span class="tileTop">${icon('search', 16)} ${ready ? 'No matches' : 'Searching…'}</span>
          <h2>${ready ? `No tiles matched “${e(q)}”` : 'Searching all 6,810+ records…'}</h2>
          <p>${ready ? 'Try a shorter spelling, Nepali script (e.g. मादल or थारू), or switch to a different lens.' : 'Gathering matching books, artifacts, histories, communities, and scanned pages.'}</p>
          ${ready ? '<button type="button" class="tileActionBtn" data-clear-search>Clear search</button>' : ''}
        </div></div>`,
      })
      return out
    }

    const filteredRows = category === 'all' ? rows : rows.filter(passesCategory)
    const unique = dedupeRows(filteredRows)

    // Rank #1 Hero Answer Tile
    const top = lookup?.answer?.x || unique[0]
    if (top) {
      out.push(
        rowToDescriptor(top, 0, {
          isHero: true,
          isCompact,
          answerText: lookup?.answer?.text || '',
        }),
      )
    }

    // Dynamic smart tiles right beside the top match
    if (counts.length > 1) {
      out.push(withRole({
        key: 'search-breakdown',
        span: '6x1',
        kind: 'html',
        html: breakdownTileMarkup(counts),
      }, 'wide'))
    }

    const g = lookup?.people?.[0]?.g || rows[0]?.g
    if (g?.c && data.directory) {
      const tables = figures(g, data.directory)
      const districts = tables.find((t) => t.key === 'districts')
      const literacy = tables.find((t) => t.key === 'literacy')
      out.push(withRole({
        key: `search-census-${g.id}`,
        span: '3x1',
        kind: 'html',
        html: `<div class="tileCard"><a class="populationTile" href="#communities/${e(g.id)}">
          ${g.c.history?.length ? `<div class="tileBg">${graph([...g.c.history.map((h) => h.population), g.c.population], 'wash-g-' + g.id)}</div>` : ''}
          <div class="tileBody"><span class="tileTop">${icon('users', 15)} Census · 2021</span>
          <strong>${number(g.c.population)}</strong><small>${e(g.title)}</small></div></a></div>`,
      }, 'compact'))
      if (districts?.rows?.length) {
        out.push(withRole({
          key: `search-districts-${g.id}`,
          span: '6x1',
          kind: 'html',
          html: meterTileMarkup('Districts · 2021', districts.rows, 'communities', 'localTile'),
        }, 'wide'))
      }
      if (literacy?.rows?.length) {
        out.push(withRole({
          key: `search-literacy-${g.id}`,
          span: '6x1',
          kind: 'html',
          html: meterTileMarkup('Literacy · 5+', literacy.rows, 'literacy', 'readingTile'),
        }, 'wide'))
      }
      if (g.route) {
        out.push(withRole({
          key: `search-route-${g.id}`,
          span: '6x1',
          kind: 'html',
          html: `<div class="tileCard"><a class="textTile routeTile" href="#communities/${e(g.id)}"><div class="tileBody">
            <span class="tileTop">${icon('map', 16)} ${e(g.route[4])}</span>
            <strong>${e(g.route[0])} → ${e(g.route[1])}</strong><small>Open mapped account</small></div></a></div>`,
        }, 'wide'))
      }
      out.push({
        key: 'widget-explorer',
        span: '8x2',
        kind: 'widget',
        widgetType: 'explorer',
        role: 'hero',
      })
    } else if (eras.length && (lookup?.intent === 'history' || counts[0]?.[0] === 'history')) {
      out.push(withRole({
        key: 'search-eras',
        span: '6x1',
        kind: 'html',
        html: meterTileMarkup(
          'Events by period',
          eras.slice(-4).map((b) => [b.title, b.events.length]),
          'history',
          'localTile',
        ),
      }, 'wide'))
    }

    if (unique.length > 2 && lookup?.answer && !isCompact) {
      out.push({
        key: 'widget-readinglist',
        span: '6x1',
        kind: 'widget',
        widgetType: 'readingList',
        role: 'wide',
      })
    }

    // Remaining ranked result tiles (all streamable infinitely!)
    const topKey = top ? (top.audio != null ? `audio-${top.audio}` : top.href) : ''
    let idx = 1
    for (const x of unique) {
      const k = x.audio != null ? `audio-${x.audio}` : x.href
      if (k === topKey) continue
      out.push(rowToDescriptor(x, idx++, { isCompact }))
    }
    return out
  }

  function buildLensStream() {
    if (q) return buildSearchStream()
    if (lens === 'explore') return buildExploreIdleStream()

    if (lens === 'books') {
      const allBooks = data.rows.filter((x) => x.r?.category === 'book')
      const filtered = allBooks.filter(
        (x) => (!onsiteOnly || x.r.reader) && (!bookGenre || x.r.genre === bookGenre),
      )
      return [
        {
          key: 'ctrl-books',
          span: '12x1',
          kind: 'html',
          html: libraryStudioTileMarkup(allBooks.map((x) => x.r)),
        },
        ...filtered.map((x, i) => rowToDescriptor(x, i)),
      ]
    }

    if (lens === 'artifacts') {
      const items = data.rows.filter((x) => x.r?.category === 'artifact')
      const studies = selections.map((studyTuple) => ({
        key: `study-card-${studyTuple[0]}`,
        span: '4x2',
        kind: 'objectStudy',
        studyTuple,
        role: 'study',
      }))
      const studyIds = new Set(selections.map(([slug]) => 'object-' + slug))
      return [
        ...studies,
        ...items.filter((x) => !studyIds.has(x.r.id)).map((x, i) => rowToDescriptor(x, i + 1)),
      ]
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
          span: '12x1',
          kind: 'html',
          html: eraTimelineWidgetMarkup(allHist),
        },
        ...list.map((x, i) => rowToDescriptor(x, i)),
      ]
    }

    if (lens === 'communities') {
      const profiles = data.rows.filter((x) => x.g)
      const studies = data.rows.filter((x) => x.study)
      if (communityFilter === 'research') {
        return [
          { key: 'ctrl-communities', span: '12x1', kind: 'html', html: communitiesControlMarkup() },
          ...studies.map((x, i) => rowToDescriptor(x, i)),
        ]
      }
      const filtered =
        communityFilter === 'all'
          ? profiles
          : profiles.filter((x) => (x.g.images[0]?.role || 'context') === communityFilter)
      return [
        { key: 'ctrl-communities', span: '12x1', kind: 'html', html: communitiesControlMarkup() },
        ...(ready ? [{ key: 'widget-explorer', span: '8x2', kind: 'widget', widgetType: 'explorer', role: 'hero' }] : []),
        ...filtered.map((x, i) => rowToDescriptor(x, i)),
      ]
    }

    if (lens === 'atlas') {
      const places = data.rows.filter((x) => x.r && Number.isFinite(x.r.lat) && Number.isFinite(x.r.lon))
      const shown =
        atlasHasFilter && atlasVisibleIds
          ? places.filter((x) => atlasVisibleIds.has(x.r.id))
          : places
      return [
        {
          key: 'widget-atlas',
          span: '12x3',
          kind: 'widget',
          widgetType: 'atlas',
        },
        ...shown.map((x, i) => rowToDescriptor(x, i)),
      ]
    }

    if (lens === 'stories') {
      return data.rows.filter((x) => x.story).map((x, i) => rowToDescriptor(x, i))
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
        { key: 'ctrl-readings', span: '12x1', kind: 'html', html: readingsControlMarkup() },
        ...list.map((note) => ({
          key: `reading-${note.id}`,
          span: '6x2',
          kind: 'html',
          html: readingNoteTileMarkup(note),
          role: 'feature',
        })),
      ]
    }

    if (lens === 'sounds') {
      return [
        { key: 'ctrl-sounds', span: '12x1', kind: 'html', html: soundsControlMarkup(archive.clips.length) },
        ...archive.clips.map((_, i) => ({
          key: `audio-${i}`,
          href: '#entry/' + archive.records.find((r) => r.audio === archive.clips[i])?.id,
          span: i === 0 ? '12x1' : '6x1',
          kind: 'html',
          html: trackMarkup(i),
          ...(i === 0 ? {} : { role: 'wide' }),
        })),
      ]
    }

    if (lens === 'research') {
      const papers = data.rows.filter((x) => x.r?.doi)
      const notes = data.rows.filter((x) => x.study)
      return [...papers, ...notes].map((x, i) => rowToDescriptor(x, i))
    }

    if (lens === 'collections') {
      const base = collectionSource === 'all'
        ? collectionsRows
        : collectionsRows.filter((x) => x.key === collectionSource)
      const filtered = collectionImages ? base.filter((x) => x.image) : base
      const mapped = filtered
        .map((it) => data.byHref?.get('#record/' + it.key + '-' + hashStr(it.url + '|' + it.title)) || {
          href: '#record/' + it.key + '-' + hashStr(it.url + '|' + it.title),
          type: it.key,
          label: it.kind,
          title: it.title,
          ne: it.ne,
          picture: it.image,
          date: it.date,
          text: it.description,
          item: it,
        })
      return [
        { key: 'ctrl-collections', span: '12x1', kind: 'html', html: collectionsControlMarkup(mapped.length) },
        ...mapped.map((x, i) => rowToDescriptor(x, i)),
      ]
    }

    if (lens === 'culture') {
      return data.rows.filter((x) => x.r && isCulture(x.r)).map((x, i) => rowToDescriptor(x, i))
    }

    if (lens === 'all') {
      return data.rows.filter((x) => x.r).map((x, i) => rowToDescriptor(x, i))
    }

    if (lens === 'saved') {
      const items = data.rows.filter((x) => x.r && savedSet.has(x.r.id))
      return [
        { key: 'ctrl-saved', span: '12x1', kind: 'html', html: savedControlMarkup(items.length) },
        ...items.map((x, i) => rowToDescriptor(x, i)),
      ]
    }

    if (lens === 'sources') {
      return data.rows.filter((x) => x.source).map((x, i) => rowToDescriptor(x, i))
    }

    if (lens === 'about') {
      return buildAboutTiles()
    }

    return buildExploreIdleStream()
  }

  function hashStr(str) {
    let id = 5381
    for (const c of str) id = (Math.imul(id, 33) ^ c.codePointAt(0)) >>> 0
    return id.toString(36)
  }

  function countFor(items) {
    const counts = new Map()
    for (const x of items) counts.set(x.type, (counts.get(x.type) || 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1])
  }
  const inside = (x) => !!(x.passage || x.scans?.length)
  const passesCategory = (x) =>
    category === 'all' || (category === 'inside' ? inside(x) : x.type === category)

  function createOrUpdateTile(desc, isExpanded) {
    let el = tileNodes.get(desc.key)
    const isNew = !el
    if (!el) {
      el = document.createElement('article')
      el.className = 'tile'
      el.dataset.key = desc.key
      tileNodes.set(desc.key, el)
    }

    el.dataset.span = isExpanded ? '12x1' : desc.span
    if (desc.kind === 'hero') el.classList.add(desc.heroName)
    else {
      for (const h of heroNames) el.classList.remove(h)
    }
    el.classList.toggle('is-expanded', isExpanded)
    el.classList.toggle('is-widget', desc.kind === 'widget' || desc.key.startsWith('ctrl-'))
    el.classList.toggle('is-hero-answer', !!desc.isHero)
    el.classList.toggle('is-study', desc.kind === 'objectStudy')

    if (isExpanded) {
      if (el.dataset.expandedHref !== expandedHref) {
        expandedCleanup?.()
        expandedCleanup = null
        el.dataset.markup = ''
        el.dataset.expandedHref = expandedHref
        el.innerHTML = ''
        expandedCleanup = mountTileDetail(el, expandedHref, {
          archive,
          db: data,
          escape: e,
          icon,
          link,
          credit,
          bookmark,
          sound,
          inspectImage,
          syncPlayer,
          syncTime,
          syncSaved,
          record,
          relatedRecords,
          profileReadings,
          onCollapse: () => collapseExpanded(),
          onOpenHref: (href) => openExpanded(href),
          onSwitchLens: (nextLens) => onRouteChange?.({ lens: nextLens }),
          onRefreshShelf: () => {
            if (lens === 'books') renderWall(false)
          },
          initialScan: expandedScan,
          initialPassage: expandedPassage,
          initialOpenReader: expandedOpenReader,
          toast,
        })
      }
      return { el, isNew }
    }

    if (el.dataset.expandedHref) {
      el.dataset.expandedHref = ''
      el.dataset.markup = ''
    }

    if (desc.kind === 'widget') {
      const stateKey =
        desc.widgetType === 'atlas'
          ? 'atlas'
          : desc.widgetType === 'explorer'
            ? `${q}|${desk.tab || ''}|${desk.metric || ''}|${ready}`
            : `${q}|${lookup?.terms || ''}|${found.length}`
      if (el.dataset.widget !== desc.widgetType || el.dataset.widgetState !== stateKey || !el.firstElementChild) {
        el.dataset.widget = desc.widgetType
        el.dataset.widgetState = stateKey
        activeWidgets.add(desc.widgetType)
        if (desc.widgetType === 'explorer') explorerWidgetMount(el)
        else if (desc.widgetType === 'atlas') atlasWidgetMount(el)
        else if (desc.widgetType === 'readingList') readingListWidgetMount(el)
      }
      return { el, isNew }
    }

    if (desc.kind === 'objectStudy') {
      if (el.dataset.studyMounted !== desc.studyTuple[0]) {
        el.dataset.studyMounted = desc.studyTuple[0]
        el.innerHTML = objectStudyTileMarkup(desc.studyTuple)
        wireObjectStudyTile(el, desc.studyTuple)
      }
      return { el, isNew }
    }

    const html =
      desc.kind === 'hero'
        ? heroSlotMarkup(desc.heroName)
        : desc.kind === 'html'
          ? desc.html
          : entryTileMarkup(desc.row, { isHero: desc.isHero, answerText: desc.answerText, span: desc.span })

    if (el.dataset.markup !== html) {
      el.dataset.markup = html
      el.innerHTML = html
    }
    return { el, isNew }
  }

  function renderFacets() {
    if (!q) {
      facetsBar.hidden = true
      facetsBar.replaceChildren()
      return
    }
    const counts = countFor(found)
    const inBooks = found.filter(inside).length
    const list = [['all', found.length], ...(inBooks ? [['inside', inBooks]] : []), ...counts]
    facetsBar.hidden = !found.length
    facetsBar.innerHTML = list
      .map(
        ([k, n]) =>
          `<button type="button" data-facet="${e(k)}" aria-pressed="${k === category}">${
            k === 'inside' ? 'Inside books' : e(labels[k] || k)
          } <span>${number(n)}</span></button>`,
      )
      .join('')
  }

  function updateStatusFooter() {
    const remaining = Math.max(0, stream.length - visibleCount)
    loadMoreBtn.hidden = remaining <= 0
    if (remaining > 0) {
      loadMoreBtn.innerHTML = `Load ${Math.min(BATCH_SIZE, remaining)} more live tiles ${icon('chevron-down', 16)} <small>${number(visibleCount)} of ${number(stream.length)}</small>`
    }
  }

  function renderWall(animate = true) {
    const before = animate ? flip.capture() : null
    stream = packStream(buildLensStream())

    // Ensure the expanded tile descriptor exists in the rendered slice so it never disappears.
    let expandedDesc = null
    if (expandedHref) {
      const idx = stream.findIndex((d) => d.href === expandedHref && d.key !== 'ctrl-readings')
      if (idx >= 0) {
        expandedDesc = stream[idx]
        expandedKey = expandedDesc.key
        if (idx >= visibleCount) visibleCount = idx + 12
      } else {
        const synthesized = data.byHref?.get(expandedHref)
        expandedKey = 'expanded-inline'
        expandedDesc = {
          key: expandedKey,
          href: expandedHref,
          row: synthesized,
          span: '12x1',
          kind: 'row',
        }
      }
    }

    const activeExploreIdle = !q && lens === 'explore'
    const compact = stream.length < 6 && !expandedHref
    board.classList.toggle('hasQuery', !!q)
    board.classList.toggle('hasLens', lens !== 'explore')
    board.classList.toggle('compactWall', compact)
    board.classList.toggle('exploreIdle', activeExploreIdle)
    board.classList.toggle('hasExpanded', !!expandedHref)
    board.dataset.lens = lens

    const slice = stream.slice(0, visibleCount)
    if (expandedDesc && !slice.some((d) => d.key === expandedDesc.key)) {
      slice.unshift(expandedDesc)
    }

    const keepKeys = new Set(slice.map((d) => d.key))
    const enteredKeys = new Set()

    // Stage exiting tiles as floating ghosts before DOM removal.
    for (const child of [...mosaic.children]) {
      const k = child.dataset.key
      if (!keepKeys.has(k)) {
        if (child.dataset.widget === 'atlas') {
          atlasCleanup?.()
          atlasCleanup = null
        }
        if (child.dataset.widget === 'readingList') {
          readingListCleanup?.()
          readingListCleanup = null
        }
        if (child.dataset.expandedHref) {
          expandedCleanup?.()
          expandedCleanup = null
        }
        const rect = before?.get(k)
        flip.stageExit(child, rect)
        if (!child.dataset.widget) tileNodes.delete(k)
      }
    }

    // Reconcile persistent nodes in order.
    const fragNodes = []
    for (const desc of slice) {
      const isExp = !!expandedHref && desc.key === expandedKey
      const { el, isNew } = createOrUpdateTile(desc, isExp)
      if (isNew) enteredKeys.add(desc.key)
      fragNodes.push(el)
    }
    fragNodes.forEach((node, idx) => {
      if (mosaic.children[idx] !== node) mosaic.insertBefore(node, mosaic.children[idx] || null)
    })

    // Sync subtle specular pointer glow variables not needed per-frame; just play FLIP.
    if (animate && before) flip.play(before, enteredKeys)
    renderFacets()
    updateStatusFooter()
    syncSaved()
    syncPlayer()
    syncTime()
    clock()
  }

  function appendNextBatch(size = BATCH_SIZE) {
    if (visibleCount >= stream.length) return
    const start = visibleCount
    visibleCount = Math.min(stream.length, visibleCount + size)
    const added = []
    for (let i = start; i < visibleCount; i++) {
      const desc = stream[i]
      if (mosaic.querySelector(`:scope > .tile[data-key="${CSS.escape(desc.key)}"]`)) continue
      const { el } = createOrUpdateTile(desc, !!expandedHref && desc.key === expandedKey)
      mosaic.append(el)
      added.push(el)
    }
    if (added.length) flip.animateEntries(added)
    updateStatusFooter()
    syncSaved()
    syncPlayer()
  }

  // Infinite scroll sentinel
  const sentinelObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) appendNextBatch(BATCH_SIZE)
    },
    { rootMargin: '900px 0px' },
  )
  sentinelObserver.observe(sentinel)
  loadMoreBtn.onclick = () => appendNextBatch(BATCH_SIZE)

  function openExpanded(href, opts = {}) {
    if (!href) return
    if (expandedHref === href && !opts.scan && !opts.passage && !opts.openReader) {
      const expEl = mosaic.querySelector('.tile.is-expanded')
      expEl?.scrollIntoView({ block: 'start', behavior: canAnimate() ? 'smooth' : 'instant' })
      return
    }
    if (!expandedHref) prevFocusedBeforeExpand = document.activeElement
    expandedCleanup?.()
    expandedCleanup = null
    expandedHref = href
    expandedScan = opts.scan || null
    expandedPassage = opts.passage || null
    expandedOpenReader = !!opts.openReader
    renderWall(true)
    const expEl = mosaic.querySelector('.tile.is-expanded')
    if (expEl) {
      const targetTop = Math.max(0, expEl.getBoundingClientRect().top + window.scrollY - 16)
      window.scrollTo({ top: targetTop, behavior: opts.instant || !canAnimate() ? 'instant' : 'smooth' })
      expEl.querySelector('.tileExpanded')?.focus({ preventScroll: true })
    }
    onRouteChange?.({ expandedHref: href, push: opts.push !== false, scan: opts.scan || null })
  }

  function collapseExpanded(opts = {}) {
    if (!expandedHref) return
    expandedCleanup?.()
    expandedCleanup = null
    const oldHref = expandedHref
    expandedHref = null
    expandedKey = null
    expandedScan = null
    expandedPassage = null
    expandedOpenReader = false
    renderWall(true)
    const cardLink = mosaic.querySelector(`.tile a[href="${CSS.escape(oldHref)}"]`)
    if (cardLink) cardLink.focus({ preventScroll: true })
    else prevFocusedBeforeExpand?.focus?.({ preventScroll: true })
    prevFocusedBeforeExpand = null
    onRouteChange?.({ expandedHref: null, push: opts.push !== false })
  }

  function clock() {
    clearInterval(timer)
    cycle.hidden = false
    board.classList.toggle('motionOn', canAnimate())
    cycle.disabled = reduce.matches
    const action = playing ? 'Pause' : 'Resume'
    const label = cycle.disabled ? 'Motion off by device preference' : action + ' live tiles'
    cycle.setAttribute('aria-label', label)
    cycle.title = label
    cycle.innerHTML = '<span class="liveDot"></span><span class="glassLabel">Live</span>' + icon(playing ? 'pause' : 'play', 13)
    cycle.classList.toggle('running', playing && !cycle.disabled)
    if (canAnimate() && !expandedHref) {
      timer = setInterval(() => {
        if (document.hidden || $('dialog[open]') || expandedHref || q || lens !== 'explore' || scrollY > 420) return
        const alt = alternatives[round % alternatives.length]
        const tileEl = tileNodes.get(`hero-${alt[0]}`)
        if (!tileEl || tileEl.matches(':hover, :focus-within')) return
        const markup = round < alternatives.length ? photoMarkup(alt, 'heroStarter') : heroSlotMarkup(alt[0])
        if (tileEl.dataset.markup !== markup) {
          tileEl.dataset.markup = markup
          const wrap = document.createElement('div')
          wrap.innerHTML = markup
          const next = wrap.firstElementChild
          const prev = tileEl.firstElementChild
          if (prev) {
            tileEl.append(next)
            const anim = next.animate(
              [{ opacity: 0 }, { opacity: 1 }],
              { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            )
            anim.onfinish = anim.oncancel = () => prev.remove()
          } else {
            tileEl.replaceChildren(next)
          }
        }
        round = (round + 1) % (alternatives.length * 2)
      }, 7200)
    }
  }
  cycle.onclick = () => {
    playing = !playing
    clock()
  }
  reduce.onchange = () => {
    if (reduce.matches) {
      playing = false
      flip.cancelAll()
    }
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
    if (d.facet) {
      category = d.facet
      visibleCount = BATCH_SIZE
      renderWall(true)
      facetsBar.querySelector(`[data-facet="${category}"]`)?.focus({ preventScroll: true })
    } else if (d.inspect) {
      desk.tab = d.inspect === 'history' ? 'history' : 'communities'
      desk.metric = d.inspect === 'literacy' ? 'literacy' : 'population'
      renderWall(true)
      const ex = mosaic.querySelector('.tile[data-key="widget-explorer"]')
      ex?.scrollIntoView({ block: 'center', behavior: canAnimate() ? 'smooth' : 'instant' })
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
      lens = next
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (d.eraFilter !== undefined) {
      const idx = Number(d.eraFilter)
      lens = 'history'
      eraFilter = eraFilter === idx ? null : idx
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (b.hasAttribute('data-era-clear')) {
      lens = 'history'
      eraFilter = null
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (b.hasAttribute('data-clear-search')) {
      setSearchText('', true)
    } else if (d.readInline) {
      ev.stopPropagation()
      openExpanded('#entry/' + d.readInline, { scan: null, passage: null, openReader: true })
    } else if (d.passageInline) {
      ev.stopPropagation()
      openExpanded('#entry/' + d.passageInline, {
        passage: [Number(d.section), Number(d.block)],
      })
    } else if (b.hasAttribute('data-export-cite')) {
      const rows = archive.records.filter((r) => savedSet.has(r.id))
      onSavedExport?.('cite', rows)
    } else if (b.hasAttribute('data-export-ris')) {
      const rows = archive.records.filter((r) => savedSet.has(r.id))
      onSavedExport?.('ris', rows)
    } else if (b.hasAttribute('data-forget-reading')) {
      onAboutAction?.('forget')
    } else if (b.hasAttribute('data-download-json')) {
      onAboutAction?.('download')
    }
  }
  mosaic.addEventListener('click', handleControlsClick)
  facetsBar.addEventListener('click', handleControlsClick)

  mosaic.addEventListener('change', (ev) => {
    const t = ev.target
    if (t.hasAttribute('data-onsite-toggle')) {
      onsiteOnly = t.checked
      visibleCount = BATCH_SIZE
      renderWall(true)
    } else if (t.hasAttribute('data-col-images')) {
      collectionImages = t.checked
      visibleCount = BATCH_SIZE
      renderWall(true)
    }
  })

  function update(patch = {}) {
    if (patch.lens !== undefined && patch.lens !== lens) {
      lens = patch.lens
      if (lens === 'collections' && !collectionsRows.length) loadCollectionsData()
      if (lens !== 'atlas') {
        atlasVisibleIds = null
        atlasHasFilter = false
      }
      if (patch.keepExpanded !== true && expandedHref) {
        expandedCleanup?.()
        expandedCleanup = null
        expandedHref = null
        expandedKey = null
        expandedOpenReader = false
      }
    }
    if (patch.q !== undefined) q = patch.q.trim()
    if (patch.category !== undefined) category = patch.category
    if (patch.collectionSource !== undefined) collectionSource = patch.collectionSource || 'all'
    if (patch.readingSlug !== undefined) readingSlug = patch.readingSlug || 'all'
    if (patch.resetLimit) visibleCount = BATCH_SIZE

    if (patch.q !== undefined || patch.lens !== undefined) {
      lookup = q ? ask(data, q, booksIndex, scans) : null
      indexLater()
      found = lookup?.found || []
      if (ready && category !== 'all' && category !== 'inside' && !found.some(passesCategory)) {
        category = 'all'
      }
      chartBtn.hidden = !q || !ready || !found.length
      instant.hidden = !q || !lookup?.answer
      if (instant.hidden) {
        instant.replaceChildren()
      } else {
        const { x, text, source } = lookup.answer
        const title = x.g ? x.title + ' · ' + source : x.title
        instant.innerHTML = `<a href="${e(x.href)}"><strong>${e(title)} ${icon('arrow-up-right', 14)}</strong><span>${e(text)}</span></a>`
      }
      if (!chartBtn.hidden) {
        chartBtn.textContent = lookup.people.some((p) => p.g.c) ? 'Compare data' : 'Explore data'
      }
      match.hidden = !q
      if (q) {
        const caption = !ready && !failed
          ? 'Searching all collections…'
          : found.length
            ? `${number(found.length)} matching ${found.length === 1 ? 'tile' : 'tiles'}`
            : 'No matches · Clear search'
        match.innerHTML = e(caption) + (found.length ? icon('arrow-right', 17) : '')
        $('#announce').textContent = caption
      } else {
        $('#announce').textContent = ''
      }
    }

    renderWall(patch.animate !== false)
  }

  function refreshText() {
    if (!q || expandedHref) return
    const latest = ask(data, q, booksIndex, scans)
    const scanTotal = (arr) =>
      arr.reduce((n, x) => n + (x.scans?.length || 0) + (x.passage ? 1 : 0), 0)
    if (latest.found.length !== found.length || scanTotal(latest.found) !== scanTotal(found)) {
      lookup = latest
      found = latest.found
      const caption = found.length
        ? `${number(found.length)} matching ${found.length === 1 ? 'tile' : 'tiles'}`
        : 'No matches · Clear search'
      match.innerHTML = e(caption) + (found.length ? icon('arrow-right', 17) : '')
      $('#announce').textContent = caption
      renderWall(true)
    }
  }

  function loadCollectionsData() {
    if (collectionsVolumes) return
    getCollections()
      .then((vols) => {
        collectionsVolumes = vols
        collectionsRows = combine(vols)
        if (lens === 'collections') renderWall(true)
      })
      .catch(() => {})
  }

  function hydrate() {
    failed = false
    discovery(archive)
      .then((db) => {
        data = db
        ready = true
        if (!collectionsRows.length) {
          getCollections()
            .then((vols) => {
              collectionsVolumes = vols
              collectionsRows = combine(vols)
              if (lens === 'collections') renderWall(false)
            })
            .catch(() => {})
        }
        if (q) {
          lookup = ask(data, q, booksIndex, scans)
          found = lookup?.found || []
        }
        if (expandedHref && !expandedHref.startsWith('#entry/')) {
          // Communities, stories and records need discovery data; entries (and any
          // open inline reader) are complete at boot and stay mounted.
          const el = mosaic.querySelector('.tile.is-expanded')
          if (el) el.dataset.expandedHref = ''
        }
        renderWall(false)
        textIndex(db)
          .then((idx) => {
            booksIndex = idx
            refreshText()
          })
          .catch(() => {})
      })
      .catch((err) => {
        console.error(err)
        failed = true
        renderWall(false)
      })
  }

  // Initial mount
  renderWall(false)
  hydrate()

  return {
    update,
    openExpanded,
    collapseExpanded,
    setSearchText,
    refreshSaved() {
      if (lens === 'saved') renderWall(true)
      else syncSaved()
    },
    getState: () => ({ lens, q, expandedHref, readingSlug, collectionSource }),
    getDb: () => data,
    isReady: () => ready,
    hasResults: () => !ready || found.length > 0,
    focusFirstTile() {
      mosaic.querySelector('.tile a, .tile button')?.focus({ preventScroll: true })
    },
    revealTop() {
      window.scrollTo({ top: 0, behavior: canAnimate() ? 'smooth' : 'instant' })
    },
  }
}
