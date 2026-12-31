// In-tile expanded studio for The Nepal Archive.
// Every record, book reader, PDF scan, artifact study, community profile, story,
// and linked-collection item expands directly inside its own tile in #mosaic.

import { renderReading, archiveStories } from './discovery.js?v=glide1'
import { storyResources, renderCommunityMap, movementNotes } from './community-story.js?v=lapis1'
import { figures, showFigures } from './figures.js?v=1'
import { historyDetail } from './journey.js?v=flow1'
import { selections, objectNav } from './gallery.js?v=flow1'
import { readVolume, readingPosition, shareURL, routeURL } from './library.js?v=glide1'
import { citation } from './citations.js'
import { chronology, topics } from './catalog.js?v=archive2'
import { externalLink } from './safety.js'
import { playMotion } from './motion.js?v=1'

const github = 'https://github.com/devshashwat/nepal-cultural-commons'
const fmt = (n) => n.toLocaleString('en-US')
const bookPage = /^books\/([a-z0-9-]+)\/\?scan=([1-9]\d*)$/
const roles = {
  community: 'Community life',
  context: 'Historical context',
  district: 'District landscape',
}

function revealDetail(panel, x = 0, y = 0) {
  playMotion(panel, [
    { opacity: .48, transform: `translate(${x}px,${y}px)` },
    { opacity: 1, transform: 'none' },
  ], { duration: 205 }, 'detail')
}

function readingHostLabel(book) {
  if (book.text || book.scan?.url.startsWith('library/')) return 'The Nepal Archive'
  if (book.frame) return 'UC Press'
  if (book.scan)
    return book.scan.url.startsWith('https://zenodo.org/') ? 'Zenodo' : 'Digital Himalaya'
  return ''
}

export function mountTileDetail(hostEl, targetHref, ctx) {
  const {
    archive,
    db,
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
    onCollapse,
    onOpenHref,
    onSwitchLens,
    onRefreshShelf,
    canAnimate,
    initialScan = null,
    initialPassage = null,
    initialOpenReader = false,
    toast,
  } = ctx

  const cleanups = []
  let activeReaderPane = null
  let disposed = false

  async function copyText(value, label) {
    try {
      await navigator.clipboard.writeText(value)
      // The phone toolbar shows icons only. Announce success in either layout.
      toast?.(label === 'link' ? 'Link copied' : 'Citation copied')
    } catch {
      window.prompt('Copy ' + label, value)
    }
  }

  function closeInlineReader() {
    if (!activeReaderPane) return
    const pane = activeReaderPane
    activeReaderPane = null
    pane.dispatchEvent(new Event('close'))
    hostEl.querySelector('.tileDetailGrid')?.classList.remove('readerOpen')
    if (!disposed) onRefreshShelf?.()
  }

  function cleanup() {
    disposed = true
    closeInlineReader()
    for (const fn of cleanups.splice(0)) fn()
  }

  function sourceLink(s, text = s.label) {
    const scan = bookPage.exec(s.url)
    if (scan) {
      return `<a href="${e(s.url)}" data-edition="book-${e(scan[1])}" data-scan="${e(scan[2])}" title="${e(s.label)}">${e(text)}</a>`
    }
    return `<a href="${e(externalLink(s.url).href)}" target="_blank" rel="noopener noreferrer" title="${e(s.label)}">${e(text)}</a>`
  }

  function renderCitationsHtml(text, sources) {
    return e(text).replace(/\[(\d+)\]/g, (_, n) => {
      const src = sources[Number(n) - 1]
      if (!src) return '[' + n + ']'
      return `<sup>${sourceLink(src, '[' + n + ']')}</sup>`
    })
  }

  function wireImageHotspots(stageEl, r) {
    const match = selections.find(([slug]) => 'object-' + slug === r.id)
    if (!match) return
    const [, , prompt, points] = match
    const frame = stageEl.querySelector('.tileImageBounds')
    const img = frame?.querySelector('img')
    const caption = stageEl.querySelector('.tileHotspotCaption')
    if (!frame || !img || !caption) return

    let zoom = -1
    const pinsWrap = document.createElement('div')
    pinsWrap.className = 'tileHotspotPins'
    pinsWrap.innerHTML = points
      .map(
        ([, , name], idx) =>
          `<button type="button" class="hotspotPin" data-pin="${idx}" aria-label="Inspect ${e(name)}">${idx + 1}</button>`,
      )
      .join('')
    frame.append(pinsWrap)

    const pinBtns = [...pinsWrap.querySelectorAll('button')]
    pinBtns.forEach((btn, idx) => {
      btn.style.left = points[idx][0] + '%'
      btn.style.top = points[idx][1] + '%'
    })

    const applyZoom = (initial = false) => {
      const detail = points[zoom]
      img.style.transform = detail
        ? `translate(${(50 - detail[0]) * 2.15}%, ${(50 - detail[1]) * 2.15}%) scale(2.15)`
        : 'none'
      pinBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === zoom)))
      if (detail) {
        caption.innerHTML = `<strong>${e(detail[2])}</strong><p>${e(detail[3])}</p><button type="button" class="miniReset" data-reset-pin>Full object</button>`
      } else {
        caption.innerHTML = `<p>${e(prompt)}</p>`
      }
      if (!initial) revealDetail(caption, 0, 4)
      caption.querySelector('[data-reset-pin]')?.addEventListener('click', () => {
        const trigger = pinBtns[zoom]
        zoom = -1
        applyZoom()
        trigger.focus({ preventScroll: true })
      })
    }

    pinsWrap.onclick = (ev) => {
      const b = ev.target.closest('[data-pin]')
      if (!b) return
      const idx = Number(b.dataset.pin)
      zoom = zoom === idx ? -1 : idx
      applyZoom()
    }
    applyZoom(true)
  }

  function renderEntry(r) {
    const [first, ...others] = r.images || []
    const isBook = r.category === 'book'
    const isArtifact = r.category === 'artifact'
    const isHistory = r.category === 'history'
    const catMeta = topics[r.category] || ['all', 'layers', 'Entry']
    const related = relatedRecords(r)

    let metaHtml = ''
    let stageExtra = ''
    if (isBook) {
      const fields = [
        ['Author', r.authors.join(', ')],
        ['Published', r.year + ' · ' + r.publisher],
        ['Language', r.language],
        ['Edition', r.kind || 'Book'],
        [
          'Access',
          r.frame
            ? 'UC Press · online edition'
            : r.scan
              ? readingHostLabel(r) + ' · ' + r.scan.pages + ' pages'
              : r.text
                ? 'The Nepal Archive · adjustable text'
                : r.access,
        ],
      ].filter(([, v]) => v)
      metaHtml = `<dl class="tileMeta">${fields.map(([k, v]) => `<dt>${e(k)}</dt><dd>${e(v)}</dd>`).join('')}</dl>`
    } else if (isArtifact) {
      const fields = [
        ['Date', r.date],
        ['Material', r.medium],
        ['Dimensions', r.dimensions],
        ['Collection', r.museum],
        ['Accession', r.accession],
      ].filter(([, v]) => v)
      metaHtml = `<dl class="tileMeta">${fields.map(([k, v]) => `<dt>${e(k)}</dt><dd>${e(v)}</dd>`).join('')}</dl>`
      stageExtra = objectNav(
        archive.records.filter((a) => a.category === 'artifact'),
        r,
        { escape: e, icon },
      )
    } else if (isHistory) {
      const list = archive.records.filter((a) => a.category === 'history').sort(chronology)
      const pos = list.indexOf(r)
      stageExtra = `<div class="chronology"><strong>${e(r.date)}</strong><div>${
        pos > 0
          ? `<a href="#entry/${list[pos - 1].id}" aria-label="Previous event">${icon('arrow-left')}</a>`
          : ''
      }<a href="#history/index">All ${list.length} events</a>${
        pos < list.length - 1
          ? `<a href="#entry/${list[pos + 1].id}" aria-label="Next event">${icon('arrow-right')}</a>`
          : ''
      }</div></div>`
    }

    const mediaStage = isBook
      ? `<div class="tileBookStage"><img class="bookscan" src="${e(r.cover.file)}" alt="${e(r.cover.type)} · ${e(r.title)}"><small>${e(r.cover.type)}</small></div>`
      : first
        ? `<div class="tileArtifactFrame">
            <div class="tileImageBounds"><img src="${e(first.file)}" alt="${e(first.description)}"></div>
            <button type="button" class="tileZoomBtn" data-enlarge="0" aria-label="Enlarge photograph">${icon('focus', 17)}</button>
          </div>
          ${isArtifact ? '<div class="tileHotspotCaption" aria-live="polite"></div>' : `<div class="tileCaptionLine">${e(first.description)}</div>`}`
        : ''

    const readBtnLabel = readingPosition(r) ? 'Continue reading' : 'Read book'
    const actionRow = isBook
      ? `<div class="readlinks">
          ${r.reader ? `<button type="button" class="primary" data-inline-read>${icon('book-open', 17)} <span>${readBtnLabel}</span></button>` : ''}
          <a class="${r.reader ? '' : 'primary'}" href="${e(externalLink(r.readUrl).href)}" target="_blank" rel="noopener noreferrer">${
            r.reader
              ? 'Open source edition'
              : r.access === 'Free chapters'
                ? 'Read selected chapters'
                : r.access === 'Free PDF'
                  ? 'Open PDF'
                  : r.access === 'Free scan'
                    ? 'View digital scan'
                    : 'Read online'
          } ${icon('arrow-up-right', 16)}</a>
        </div>`
      : isArtifact
        ? `<div class="readlinks">${link('Museum record', r.sources[0].url)}</div>`
        : ''

    const extraThumbs = others.length
      ? `<div class="tileThumbs">${others
          .map(
            (m, i) =>
              `<button type="button" data-enlarge="${i + 1}" aria-label="Enlarge ${e(m.description)}"><img src="${e(m.file)}" alt="${e(m.description)}" loading="lazy"></button>`,
          )
          .join('')}</div>`
      : ''

    hostEl.innerHTML = `<div class="tileExpanded tileEntryExpanded" role="region" aria-labelledby="expanded-title" tabindex="-1">
      <div class="tileDetailBar">
        <span class="tileDetailKicker">${icon(catMeta[1], 16)} ${e(r.doi ? 'Journal article' : catMeta[2])}</span>
        <div class="tileDetailTools">
          ${bookmark(r)}
          <button type="button" class="tileToolBtn" data-copy-link aria-label="Copy link">${icon('link-2', 16)} <span>Copy link</span></button>
          <button type="button" class="tileToolBtn" data-copy-cite aria-label="Copy citation">${icon('file-text', 16)} <span>Cite</span></button>
          ${isBook ? `<button type="button" class="tileToolBtn" data-share="${e(r.id)}" aria-label="Share book">${icon('share-2', 16)}</button>` : ''}
          <button type="button" class="tileCollapseBtn" data-collapse-tile aria-label="Collapse tile">${icon('x', 19)} <span>Close</span></button>
        </div>
      </div>
      <div class="tileDetailGrid${mediaStage ? '' : ' textEntry'}">
        <header class="tileEntryHeading">
          <h2>${e(r.title)}</h2>
          ${r.ne ? `<div class="tileNe" lang="ne">${e(r.ne)}</div>` : ''}
          ${r.region ? `<p class="location">${icon('map-pin', 16)} ${e(r.region)}</p>` : ''}
          ${!mediaStage ? stageExtra : ''}
          ${isBook ? actionRow : ''}
        </header>
        ${mediaStage ? `<div class="tileDetailStage">
          ${mediaStage}
          ${extraThumbs}
          ${stageExtra}
          ${metaHtml}
          ${!isBook ? actionRow : ''}
        </div>` : ''}
        <div class="tileDetailCopy">
          <p class="tileLeadDesc">${e(r.description)}</p>
          ${r.descriptionNe ? `<p lang="ne" class="tileDescNe">${e(r.descriptionNe)}</p>` : ''}
          ${historyDetail(r, { escape: e, link })}
          ${r.category === 'community' ? `<a class="readingMore" href="#communities/${e(r.title.toLowerCase().replaceAll(' ', '-'))}">Open full community history tile ${icon('arrow-right', 16)}</a>` : ''}
          ${r.audio ? sound(r.audio) : ''}
          ${r.doi ? `<p class="read">${link('Open article on the journal website', 'https://doi.org/' + r.doi)}</p>` : ''}
          ${profileReadings(r)}
          ${r.chapters?.length ? `<details class="chapters"><summary>Chapters at the publisher (${r.chapters.length})</summary><ol>${r.chapters.map((x) => `<li>${link(x.title, x.url)}</li>`).join('')}</ol></details>` : ''}
          ${
            related.length
              ? `<section class="tileRelatedSection"><h3>Related in the archive</h3><div class="tileRelatedGrid">${related
                  .map((a) => {
                    const thumb = a.cover?.file || a.images?.[0]?.file || ''
                    const catIcon = topics[a.category]?.[1] || 'layers'
                    return `<a class="tileRelatedCard" href="#entry/${e(a.id)}">
                      ${thumb ? `<img src="${e(thumb)}" alt="" loading="lazy" decoding="async">` : `<span class="tileRelatedIcon">${icon(catIcon, 20)}</span>`}
                      <span class="tileRelatedMeta"><small>${e(topics[a.category]?.[2] || 'Entry')}</small><strong>${e(a.title)}</strong></span>
                      ${icon('arrow-right', 15)}
                    </a>`
                  })
                  .join('')}</div></section>`
              : ''
          }
          <details class="tileSources"><summary>Sources &amp; credits (${r.sources.length})</summary>
            <ul>${r.sources.map((s) => `<li>${link(s.label, s.url)}</li>`).join('')}</ul>
            ${r.cover ? `<p class="editionNote">${link(r.cover.type, r.cover.source)}${r.cover.page ? ' · scan ' + r.cover.page : ''}. ${e(r.rights || (r.text ? 'Historical edition in the public domain in the United States.' : 'Rights remain with the authors and publisher. Check the source before reuse.'))} ${r.licenseUrl ? link('License', r.licenseUrl) : ''}</p>` : ''}
            ${r.images.map(credit).join('')}
          </details>
          <div class="tileFootMeta">${link('Suggest a correction', github + '/issues/new?title=' + encodeURIComponent('Correction · ' + r.title))}</div>
        </div>
        <div class="tileReader" hidden></div>
      </div>
    </div>`

    const stage = hostEl.querySelector('.tileDetailStage')
    if (isArtifact && stage) wireImageHotspots(stage, r)

    for (const btn of hostEl.querySelectorAll('[data-enlarge]')) {
      btn.onclick = () => inspectImage(r.images[Number(btn.dataset.enlarge)])
    }
    hostEl.querySelector('[data-copy-link]')?.addEventListener('click', () => {
      copyText(shareURL(r), 'link')
    })
    hostEl.querySelector('[data-copy-cite]')?.addEventListener('click', () => {
      copyText(citation(r, shareURL), 'citation')
    })

    const openReader = (scan = null, passage = null, initial = false) => {
      if (!r.reader) return
      const grid = hostEl.querySelector('.tileDetailGrid')
      const pane = hostEl.querySelector('.tileReader')
      if (!pane || !grid) return
      if (activeReaderPane) closeInlineReader()
      const read = hostEl.querySelector('[data-inline-read]')
      const origin = !initial && read?.getBoundingClientRect()
      pane.hidden = false
      activeReaderPane = pane
      pane.onCloseReader = () => {
        closeInlineReader()
        pane.hidden = true
        if (read) {
          read.querySelector('span').textContent = readingPosition(r) ? 'Continue reading' : 'Read book'
          // Saving the first reading position can insert a shelf above this
          // record. Restore the button's position and stop any opening scroll.
          if (origin && origin.top >= 0 && origin.bottom <= innerHeight) {
            const scroller = hostEl.closest('dialog') || document.scrollingElement
            const shift = read.getBoundingClientRect().top - origin.top
            scroller.scrollTo({ top: scroller.scrollTop + shift, behavior: 'instant' })
            read.focus({ preventScroll: true })
          } else read.focus()
        }
        revealDetail(grid, -7)
      }
      grid.classList.add('readerOpen')
      readVolume(r, icon, scan, passage, pane)
      // The dashboard positions and focuses a newly opened record once.
      if (initial) return
      pane.querySelector('.closeReader')?.focus({ preventScroll: true })
      pane.scrollIntoView({
        block: 'nearest',
        behavior: canAnimate() ? 'smooth' : 'instant',
      })
      revealDetail(pane, 7)
    }

    // Let the reader handle its find shortcut and leave search results first.
    // Otherwise the document listener also opens search or closes the record.
    hostEl.querySelector('.tileDetailGrid').addEventListener('keydown', (event) => {
      const pane = activeReaderPane
      if (!pane?.contains(event.target) || event.isComposing) return
      if (event.key === '/' && event.defaultPrevented) event.stopPropagation()
      if (event.key !== 'Escape') return
      event.stopPropagation()
      if (!event.defaultPrevented && !event.repeat) {
        event.preventDefault()
        pane.onCloseReader()
      }
    })
    hostEl
      .querySelector('[data-inline-read]')
      ?.addEventListener('click', () => openReader(null, null))
    const onScan = (ev) => {
      const scanLink = ev.target.closest('a[data-scan]')
      if (!scanLink || scanLink.dataset.edition !== r.id || ev.metaKey || ev.ctrlKey || ev.shiftKey)
        return
      ev.preventDefault()
      ev.stopPropagation()
      openReader(Number(scanLink.dataset.scan), null)
    }
    hostEl.addEventListener('click', onScan)
    cleanups.push(() => hostEl.removeEventListener('click', onScan))
    hostEl
      .querySelector('.tileDetailBar [data-collapse-tile]')
      ?.addEventListener('click', () => onCollapse?.())

    if (r.reader && (initialOpenReader || initialScan || initialPassage))
      openReader(initialScan, initialPassage, true)
    syncPlayer?.()
    syncTime?.()
    syncSaved?.()
  }

  function renderCommunity(id) {
    const data = db.directory
    const g = data?.byId.get(id)
    if (!g) {
      hostEl.innerHTML = `<div class="tileExpanded" tabindex="-1"><div class="tileDetailBar"><span class="tileDetailKicker">Community history</span><button type="button" class="tileCollapseBtn" data-collapse-tile>${icon('x', 19)} <span>Close</span></button></div><div class="tileArticleBody"><h2>Profile unavailable</h2><p>Select another community tile from the grid.</p></div></div>`
      hostEl.querySelector('[data-collapse-tile]')?.addEventListener('click', () => onCollapse?.())
      return
    }

    const hero = g.images[0]
    const tables = figures(g, data)
    const index = data.groups.indexOf(g)
    const nextGroup = data.groups[(index + 1) % data.groups.length]
    const label = (m) =>
      m.crossBorder
        ? e(m.crossBorder) + ' · Regional context'
        : m.role === 'district'
          ? e(m.district) + ' district · view'
          : roles[m.role] || 'Archive image'

    const tabs = [
      ['origins', 'Origins'],
      ['figures', 'Census & Literacy'],
      ['map', 'Migration & Map'],
      ['timeline', 'Timeline'],
      ['research', 'Research & Sources'],
    ]

    hostEl.innerHTML = `<div class="tileExpanded tileCommunityStudio" role="region" aria-labelledby="expanded-title" tabindex="-1">
      <div class="tileDetailBar">
        <span class="tileDetailKicker">${icon('users', 16)} Community history</span>
        <div class="tileDetailTools">
          ${bookmark({ id: '#communities/' + g.id, title: g.title })}
          <button type="button" class="tileToolBtn" data-copy-link aria-label="Copy link">${icon('link-2', 16)} <span>Copy link</span></button>
          <a class="tileToolBtn" href="#communities/${e(nextGroup.id)}" aria-label="Next community, ${e(nextGroup.title)}" title="${e(nextGroup.title)}">Next<span> · ${e(nextGroup.title)}</span>${icon('arrow-right', 14)}</a>
          <button type="button" class="tileCollapseBtn" data-collapse-tile aria-label="Collapse tile">${icon('x', 19)} <span>Close</span></button>
        </div>
      </div>
      <div class="tileCommunityHero">
        <button type="button" class="tileCommunityPhoto" data-enlarge-hero aria-label="Enlarge photograph">
          <img src="${e(hero.file)}" alt="${e(hero.description)}">
          <span class="tilePhotoCredit">${label(hero)} · ${e(hero.author)}</span>
        </button>
        <div class="tileCommunityIntro">
          <h2>${e(g.title)}</h2>
          ${g.ne ? `<div class="tileNe" lang="ne">${e(g.ne)}</div>` : ''}
          <p>${e(g.intro || g.note?.origins || '')}</p>
          <div class="tileStatRow">
            ${g.c ? `<span class="tileStat"><b>${fmt(g.c.population)}</b><small>2021 census</small></span>` : '<span class="tileStat"><b>Profile</b><small>Historical / umbrella</small></span>'}
            ${g.migrants ? `<span class="tileStat"><b>${fmt(g.migrants[0] + g.migrants[1])}</b><small>Internal migrants</small></span>` : ''}
            <span class="tileStat"><b>${g.timeline.length}</b><small>Timeline entries</small></span>
            <span class="tileStat"><b>${g.studies.length}</b><small>Research notes</small></span>
          </div>
        </div>
      </div>
      <div class="tileStudioTabs" role="tablist" aria-label="Community profile sections">
        ${tabs.map(([key, name], i) => `<button type="button" role="tab" id="studio-tab-${key}" aria-controls="studio-panel-${key}" tabindex="${i ? -1 : 0}" data-studio-tab="${key}" aria-selected="${i === 0}">${e(name)}</button>`).join('')}
      </div>
      <div class="tileStudioPanel" data-panel="origins">
        <div class="tileProse">
          ${(g.origins || '')
            .split(/\n\n+/)
            .filter(Boolean)
            .map((p) => `<p>${renderCitationsHtml(p, g.sources)}</p>`)
            .join('')}
          ${g.note?.origins ? `<h3>Settlement &amp; ethnographic note</h3><p>${e(g.note.origins)}</p>` : ''}
          ${g.context?.text ? `<h3>Historical context</h3><p>${e(g.context.text)}</p>` : ''}
          ${g.route ? `<p class="tileRouteBadge">${icon('map', 16)} <strong>${e(g.route[4])}:</strong> ${e(g.route[0])} → ${e(g.route[1])} — ${e(g.route[5])}</p>` : ''}
        </div>
      </div>
      <div class="tileStudioPanel" data-panel="figures" hidden>
        <div class="tileFiguresMount"></div>
        ${!tables.length ? '<p class="tileHint">No separate census row is assigned to this profile. Check the Origins and Research tabs for related published categories.</p>' : ''}
      </div>
      <div class="tileStudioPanel" data-panel="map" hidden>
        <div class="tileMapGrid">
          <div class="tileMapCanvas csMap"><p class="loading" role="status">Loading map…</p></div>
          <div class="tileMapNotes"><p class="loading" role="status">Loading movement notes…</p></div>
        </div>
      </div>
      <div class="tileStudioPanel" data-panel="timeline" hidden>
        <ol class="tileTimelineList">
          ${g.timeline
            .map(
              (t) =>
                `<li><strong>${e(t.date)}</strong><p>${e(t.text)}</p><small>${t.sources
                  .map((n) => (g.sources[n - 1] ? sourceLink(g.sources[n - 1], '[' + n + ']') : ''))
                  .join(' ')}</small></li>`,
            )
            .join('')}
        </ol>
      </div>
      <div class="tileStudioPanel" data-panel="research" hidden>
        <div class="tileStudiesGrid">
          ${g.studies
            .map(
              (s, i) =>
                `<article class="tileMiniCard"><small>${s.year ? 'Published ' + s.year : 'Undated'} · ${e(s.topic)}</small><h3>${e(s.title)}</h3><p>${e(s.text)}</p><div class="tileMiniActions"><a href="#study/${e(g.id)}/${i}">Expand note ${icon('arrow-right', 14)}</a>${sourceLink(s, 'Source')}</div></article>`,
            )
            .join('')}
        </div>
        <div class="tileLinkedStories"></div>
        ${
          g.images.length > 1
            ? `<h3>Photographs &amp; context</h3><div class="tilePhotoGrid">${g.images
                .map(
                  (m, i) =>
                    `<button type="button" data-photo="${i}"><img src="${e(m.file)}" loading="lazy" alt="${e(m.description)}"><span>${label(m)}</span></button>`,
                )
                .join('')}</div>`
            : ''
        }
        <h3>Sources</h3>
        <ol class="peopleSources">${g.sources.map((s) => `<li>${sourceLink(s)}</li>`).join('')}</ol>
      </div>
    </div>`

    const figuresMount = hostEl.querySelector('.tileFiguresMount')
    if (tables.length) {
      showFigures(figuresMount, tables, 'counts', { escape: e, icon, link, credit, toast })
    }

    let mapLoaded = false
    const loadMapTab = () => {
      if (mapLoaded) return
      mapLoaded = true
      storyResources()
        .then(([geo, counts]) => {
          if (disposed) return
          const mapBox = hostEl.querySelector('.tileMapCanvas')
          const notesBox = hostEl.querySelector('.tileMapNotes')
          if (!mapBox || !notesBox) return
          renderCommunityMap(mapBox, g, data, geo.areas, counts, e)
          notesBox.innerHTML = movementNotes(g, data, counts, { escape: e, link })
        })
        .catch(() => {
          if (disposed) return
          const mapBox = hostEl.querySelector('.tileMapCanvas')
          if (mapBox) mapBox.innerHTML = '<p>Map data could not load right now.</p>'
        })
    }

    archiveStories()
      .then((stories) => {
        if (disposed) return
        const box = hostEl.querySelector('.tileLinkedStories')
        const hits = stories.filter((s) => s.groups?.includes(g.id))
        if (box && hits.length) {
          box.innerHTML = `<h3>Archive stories</h3><div class="tileRelatedPills">${hits
            .map(
              (s) =>
                `<a href="#stories/${e(s.id)}"><strong>${e(s.title)}</strong>${icon('arrow-right', 14)}</a>`,
            )
            .join('')}</div>`
        }
      })
      .catch(() => {})

    const tabBtns = [...hostEl.querySelectorAll('[data-studio-tab]')]
    const panels = [...hostEl.querySelectorAll('.tileStudioPanel')]
    for (const panel of panels) {
      panel.id = 'studio-panel-' + panel.dataset.panel
      panel.setAttribute('role', 'tabpanel')
      panel.setAttribute('aria-labelledby', 'studio-tab-' + panel.dataset.panel)
      panel.tabIndex = 0
    }
    tabBtns.forEach((btn, i) => {
      btn.onclick = () => {
        const key = btn.dataset.studioTab
        const from = tabBtns.findIndex((b) => b.getAttribute('aria-selected') === 'true')
        tabBtns.forEach((b) => {
          b.setAttribute('aria-selected', String(b === btn))
          b.tabIndex = b === btn ? 0 : -1
        })
        panels.forEach((p) => {
          p.hidden = p.dataset.panel !== key
          if (!p.hidden && from !== i) revealDetail(p, 9 * Math.sign(i - from))
        })
        if (key === 'map') loadMapTab()
      }
      btn.onkeydown = (event) => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return
        const count = tabBtns.length
        const next = {ArrowLeft:(i + count - 1) % count, ArrowRight:(i + 1) % count,
          Home:0, End:count - 1}[event.key]
        if (!Number.isInteger(next)) return
        event.preventDefault()
        tabBtns[next].click()
        tabBtns[next].focus()
      }
    })

    hostEl.querySelector('[data-enlarge-hero]')?.addEventListener('click', () => inspectImage(hero))
    for (const b of hostEl.querySelectorAll('[data-photo]')) {
      b.onclick = () => inspectImage(g.images[Number(b.dataset.photo)])
    }
    hostEl.querySelector('[data-copy-link]')?.addEventListener('click', () => {
      copyText(routeURL('#communities/' + g.id), 'link')
    })
    hostEl.querySelector('[data-collapse-tile]')?.addEventListener('click', () => onCollapse?.())
    syncSaved?.()
  }

  function renderArticle(path) {
    const row = db.byHref?.get('#' + path)
    const label = path.startsWith('study/')
      ? 'Research note'
      : path.startsWith('record/')
        ? 'Linked record'
        : 'Archive story'
    hostEl.innerHTML = `<div class="tileExpanded tileArticleExpanded" role="region" aria-labelledby="expanded-title" tabindex="-1">
      <div class="tileDetailBar">
        <span class="tileDetailKicker">${icon('book-open-text', 16)} ${e(label)}</span>
        <div class="tileDetailTools">
          ${row ? bookmark({ id: row.href, title: row.title }) : ''}
          <button type="button" class="tileToolBtn" data-copy-link aria-label="Copy link">${icon('link-2', 16)} <span>Copy link</span></button>
          <button type="button" class="tileCollapseBtn" data-collapse-tile aria-label="Collapse tile">${icon('x', 19)} <span>Close</span></button>
        </div>
      </div>
      <div class="tileArticleBody"></div>
    </div>`
    const bodyEl = hostEl.querySelector('.tileArticleBody')
    if (db.byHref) renderReading(bodyEl, path, db, { escape: e, icon, link, inspectImage })
    else bodyEl.textContent = 'The complete index is unavailable. Please reload the archive.'
    hostEl.querySelector('[data-copy-link]')?.addEventListener('click', () => {
      copyText(routeURL('#' + path), 'link')
    })
    hostEl.querySelector('[data-collapse-tile]')?.addEventListener('click', () => onCollapse?.())
  }

  const raw = targetHref.startsWith('#') ? targetHref.slice(1) : targetHref
  if (raw.startsWith('entry/')) {
    const r = record(raw.slice(6))
    if (r) renderEntry(r)
    else {
      hostEl.innerHTML = `<div class="tileExpanded" tabindex="-1"><div class="tileDetailBar"><span class="tileDetailKicker">Archive entry</span><button type="button" class="tileCollapseBtn" data-collapse-tile>${icon('x', 19)} <span>Close</span></button></div><div class="tileArticleBody"><h2>Entry not found</h2></div></div>`
      hostEl.querySelector('[data-collapse-tile]')?.addEventListener('click', () => onCollapse?.())
    }
  } else if (raw.startsWith('communities/')) {
    const id = raw.slice(12)
    if (id === 'research') onSwitchLens?.('research')
    else renderCommunity(id)
  } else {
    renderArticle(raw)
  }

  const heading = hostEl.querySelector('.tileExpanded h1, .tileExpanded h2')
  if (heading) heading.id = 'expanded-title'
  // Give numbered references an accessible name from the full source list.
  const citations = hostEl.querySelectorAll('sup a')
  if (citations.length) {
    const names = new Map()
    for (const a of hostEl.querySelectorAll('ol a[href]')) {
      if (!a.closest('sup')) names.set(a.href, a.textContent.trim())
    }
    for (const a of citations) {
      const label = a.title || names.get(a.href)
      if (!label) continue
      a.title = label
      a.setAttribute('aria-label', 'Source ' + a.textContent.trim() + ' · ' + label)
    }
  }

  // Forward scan links to inline book viewer if present on another record.
  const onLinkClick = (ev) => {
    const a = ev.target.closest('a[href^="#"]')
    if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return
    const href = a.getAttribute('href')
    if (href === '#history/index') {
      ev.stopPropagation()
      ev.preventDefault()
      onSwitchLens?.('history')
    } else if (href && /^(#entry\/|#communities\/|#stories\/|#record\/|#study\/)/.test(href)) {
      ev.preventDefault()
      ev.stopPropagation()
      onOpenHref?.(href, a)
    }
  }
  hostEl.addEventListener('click', onLinkClick)
  cleanups.push(() => hostEl.removeEventListener('click', onLinkClick))

  return cleanup
}
