import { playMotion } from './motion.js?v=1'
import { revealTiles } from './tile-motion.js?v=motion1'
import { fold, labels } from './discovery.js?v=glide1'
import { figures, percent } from './figures.js?v=1'
import { explorer, readingList, sourcePicks } from './explorer.js?v=glide1'
import { externalLink } from './safety.js'
import { scanURL, routeURL } from './library.js?v=glide1'
const format = (n) => n.toLocaleString('en-US')
const spring = 'cubic-bezier(.22,.88,.28,1)'

// For a comparison give both communities a voice. Each finding comes from a
// page-checked reading or its own study, never an inference from OCR matches.
function related(lookup, picks) {
  const { people, answer } = lookup
  if (lookup.overview || answer.coverage || answer.x.href === '#communities') return []
  if (people.length) {
    const rows = people.map(({ g }) => {
      const notes = g.record?.readings?.filter((note) => note?.finding) || []
      if (notes.length)
        return notes.map((note) => ({
          title: note.title,
          text: note.finding,
          citations: note.citations,
        }))
      return (g.studies || [])
        .slice(0, 2)
        .map(
          (study, i) =>
            study?.text && {
              title: study.title,
              text: study.text,
              href: `#study/${g.id}/${i}`,
            },
        )
        .filter(Boolean)
    })
    return rows.length === 1 ? rows[0].slice(0, 2) : rows.map(([first]) => first).filter(Boolean)
  }
  const seen = new Set([answer.x.title, answer.text])
  const findings = []
  for (const { x, text } of picks) {
    if (
      !text ||
      x.href === answer.x.href ||
      seen.has(x.title) ||
      seen.has(text) ||
      x.title === text
    )
      continue
    seen.add(x.title)
    seen.add(text)
    findings.push({ title: x.title, href: x.href, text, record: x.r, date: x.date })
    if (findings.length === 2) break
  }
  return findings
}

// Prefer a complete sentence to an arbitrary cutoff in a longer excerpt.
function excerpt(text) {
  if (text.length <= 220) return text
  const prefix = text.slice(0, 220)
  const sentence = prefix.match(/^.{60,}[.!?।](?=\s)/su)
  return sentence ? sentence[0] : prefix.replace(/\s+\S*$/u, '') + '…'
}

// Suggest only supported local searches. Use the same community names as the
// question index, including Nepali names when the visitor used Devanagari.
function prompts(lookup, q, counts, ne) {
  const { people, intent, filtered, terms, answer } = lookup
  if (answer.x.guide || answer.x.area || lookup.paths) return []
  if (answer.coverage) {
    const name = answer.profiles.map((x) => (ne && x.ne) || x.title).join(ne ? ' र ' : ' vs ')
    if (answer.profiles.some((x) => !x.g.c)) return []
    const choices = ne
      ? { population: 'को जनसंख्या', literacy: 'को साक्षरता दर', place: 'को बसोबास' }
      : {
          population: ' population in 2021',
          literacy: ' literacy in 2021',
          place: ' by district in 2021',
        }
    return [...new Set([...answer.topics, 'population', 'place'])]
      .slice(0, 2)
      .map((k) => name + choices[k])
  }
  if (people.length) {
    const names = people
      .map((x) => (ne && x.ne) || x.title.split(' (')[0])
      .join(ne ? ' र ' : ' vs ')
    const choices = []
    const single = people.length === 1
    if (people.every((x) => x.g.c)) {
      if (intent !== 'place')
        choices.push(
          ne
            ? names + 'को बसोबास कहाँ छ?'
            : single
              ? `Where do ${names} people live?`
              : names + ' by district',
        )
      if (intent !== 'population' && (intent || single))
        choices.push(
          ne
            ? names + 'को जनसंख्या कति छ?'
            : single
              ? `How many ${names} people live in Nepal?`
              : names + ' population',
        )
      if (intent !== 'literacy')
        choices.push(
          ne
            ? names + 'को साक्षरता दर कति छ?'
            : single
              ? `What is the ${names} literacy rate?`
              : names + ' literacy',
        )
    }
    if (intent !== 'history') choices.push(ne ? names + 'को इतिहास' : names + ' history')
    if (intent !== 'origin' && intent) choices.push(ne ? names + 'को उत्पत्ति' : names + ' origins')
    return choices.slice(0, 2)
  }
  if (!ne) {
    const population = 'What is the population of Nepal?'
    const language = 'How many languages are spoken in Nepal?'
    const history = 'Show me the history of Nepal'
    const country = 'How many ethnic groups are there in Nepal?'
    const next = {
      '#communities': [language, history],
      '#history': ['Who unified Nepal?', 'Books on Nepal'],
      '#entry/history-valley': [history, 'Books on Nepal'],
      '#stories/population': [country, language],
      '#stories/languages': [country, population],
      '#stories/everest': ['History of Everest', 'Books on Everest'],
    }[answer.x.href]
    if (next) return next
  }
  if (filtered || !terms || terms.length > 44 || fold(terms) !== fold(q) || /["“”]/.test(q))
    return []
  const topics = ne
    ? { books: 'पुस्तक', history: 'इतिहास', studies: 'अनुसन्धान', heritage: 'पुरावस्तु' }
    : {
        books: 'Books on',
        history: 'History of',
        studies: 'Research on',
        heritage: 'Artifacts from',
      }
  return Object.keys(topics)
    .filter((type) => counts.some(([key]) => key === type))
    .slice(0, 2)
    .map((type) => topics[type] + ' ' + terms)
}

export function createResponse(host, ui, canAnimate, selectType, starters) {
  const { escape: e, icon, bookmark } = ui
  const featured = new Set()
  function formattedText(text) {
    return e(text).replace(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?%/g, '<strong>$&</strong>')
  }

  let signature = ''
  let detail = ''
  let closeList
  let panelMotion
  let active
  let copyObserver
  const panel = document.querySelector('#answerPanel')

  function closePanel(restore = false) {
    panelMotion?.cancel()
    panelMotion = null
    closeList?.()
    closeList = undefined
    const trigger = host.querySelector('[data-panel][aria-expanded="true"]')
    detail = ''
    trigger?.setAttribute('aria-expanded', 'false')
    const hide = () => {
      panel.hidden = true
      panel.replaceChildren()
    }
    if (!restore || !trigger) return hide()
    // Keep the controls above the panel in view. Don't run a smooth scroll
    // against a collapsing height, especially with tall tables or a keyboard.
    trigger.focus({ preventScroll: true })
    trigger.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    if (!canAnimate()) return hide()
    panel.inert = true
    const exit = panel.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(-5px) scale(.992)' },
      ],
      { duration: 145, easing: 'ease-out' },
    )
    panelMotion = exit
    exit.onfinish = exit.oncancel = () => {
      if (panelMotion !== exit) return
      hide()
      panelMotion = null
    }
  }

  function showPanel(key) {
    if (key === detail) return closePanel(true)
    closePanel()
    if (!active) return
    const { q, lookup, data } = active
    detail = key
    panel.inert = false
    panel.setAttribute('role', 'region')
    panel.setAttribute('aria-label', key === 'sources' ? 'Read across sources' : 'Explore the data')
    panel.hidden = false
    const trigger = host.querySelector(`[data-panel="${key}"]`)
    trigger.setAttribute('aria-expanded', 'true')
    if (key === 'sources') {
      panel.innerHTML = `<div class="sourcePanel"><h3 class="tileTop">${icon('book-open', 16)} Read across sources</h3><div class="aiControls"></div><div class="sourcePicks"></div></div>`
      closeList = readingList(panel, q, contextFor(lookup), ui)
    } else {
      panel.innerHTML = '<div class="explorerTileBody"></div>'
      explorer(
        panel.firstElementChild,
        data,
        q,
        lookup,
        { ...ui, canAnimate, saveBrowse: () => {} },
        lookup.censusYear !== 2021 && lookup.people.length ? { tab: 'collections' } : {},
        selectType,
      )
    }
    const dismiss = document.createElement('button')
    dismiss.type = 'button'
    dismiss.className = 'dismissPanel'
    dismiss.setAttribute('aria-label', 'Close ' + (key === 'sources' ? 'sources' : 'data'))
    dismiss.innerHTML = icon('x', 18)
    dismiss.onclick = () => closePanel(true)
    panel.prepend(dismiss)
    dismiss.focus({ preventScroll: true })
    if (canAnimate())
      panelMotion = panel.animate(
        [
          { opacity: 0, transform: 'translateY(-6px) scale(.99)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 240, easing: spring },
      )
    if (panel.getBoundingClientRect().bottom > innerHeight - 85) {
      panel.scrollIntoView({ block: 'start', behavior: canAnimate() ? 'smooth' : 'instant' })
    }
  }
  panel.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !ev.isComposing && ev.target.tagName !== 'SELECT') {
      ev.stopPropagation()
      closePanel(true)
    }
  })

  // Keep the search field stationary until the reader explicitly asks for the
  // full answer. Observe wrapping changes as fonts load and the device rotates.
  function watchLength(expanded) {
    const lead = host.querySelector('.answerLead')
    const copy = lead.querySelector('.answerCopy')
    const toggle = lead.querySelector('[data-read-answer]')
    let resize
    function measure() {
      if (resize || lead.classList.contains('fullAnswer')) return
      toggle.hidden = copy.scrollHeight <= copy.clientHeight + 2
    }
    function expand(open) {
      lead.classList.toggle('fullAnswer',open)
      toggle.hidden = false
      toggle.setAttribute('aria-expanded',String(open))
      const ne = toggle.lang === 'ne'
      toggle.querySelector('span').textContent = open
        ? (ne ? 'छोट्याउनुहोस्' : 'Show less')
        : (ne ? 'पूरा पढ्नुहोस्' : 'Read full answer')
      copy.scrollTop = 0
    }
    toggle.onclick = () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true'
      const from = lead.offsetHeight
      resize?.cancel()
      resize = null
      lead.classList.remove('resizingAnswer')
      expand(open)
      if (!canAnimate()) return
      const to = lead.offsetHeight
      if (from === to) return
      // Keep the same flexible grid tracks while closing as while opening.
      // A second tap starts at the currently drawn height.
      const motion = playMotion(lead, [from, to].map(height => ({
        height: height + 'px', minHeight: '0px', overflow: 'clip',
      })), {duration: 235}, 'answer')
      if (!motion) return
      resize = motion
      lead.classList.add('resizingAnswer')
      motion.oncancel = motion.onfinish = () => {
        if (motion !== resize) return
        resize = null
        lead.classList.remove('resizingAnswer')
        measure()
      }
    }
    if (expanded) expand(true)
    copyObserver = new ResizeObserver(measure)
    copyObserver.observe(copy)
    for (const child of copy.children) copyObserver.observe(child)
  }

  function answerText() {
    const lines = [active.q]
    for (const row of host.querySelectorAll(
      '.answerCopy :is(h2, h3, h4), .answerText, .answerFindings article',
    )) {
      const title = row.querySelector('h3')?.textContent
      if (title) lines.push(title.trim())
      lines.push((row.querySelector('.prose, p') || row).textContent.trim())
      for (const link of row.querySelectorAll('a')) {
        const href = link.getAttribute('href')
        lines.push(
          (link.getAttribute('aria-label') || link.textContent).trim() +
            ' — ' +
            (href.startsWith('#') ? routeURL(href) : link.href),
        )
      }
    }
    for (const link of host.querySelectorAll('.answerTools a')) {
      const href = link.getAttribute('href')
      lines.push(href.startsWith('#')
        ? 'The Nepal Archive · ' + (link.getAttribute('aria-label') || link.textContent.trim()) + ' — ' + routeURL(href)
        : link.title + ' — ' + link.href)
    }
    return lines.join('\n\n')
  }

  host.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button')
    if (!b || panel.contains(b)) return
    if (b.hasAttribute('data-browse-matches')) selectType('all')
    if (b.dataset.panel) showPanel(b.dataset.panel)
    if (b.hasAttribute('data-edit-query')) ui.editQuery()
    if (b.dataset.resume !== undefined) {
      const turn = ui.previous()[Number(b.dataset.resume)]
      if (turn) ui.searchFor(turn.q, true)
    }
    if (!b.hasAttribute('data-copy-answer')) return
    const text = answerText()
    try {
      await navigator.clipboard.writeText(text)
      ui.toast('Copied answer and references')
      b.innerHTML = icon('check', 17)
      setTimeout(() => {
        if (b.isConnected) b.innerHTML = icon('copy', 17)
      }, 1600)
    } catch {
      ui.download(text, 'txt', 'text/plain')
      ui.toast('Saved answer and references as text')
    }
  })

  function bars(rows, maximum) {
    const max = maximum || Math.max(1, ...rows.map((row) => row[1]))
    return rows
      .map(
        ([name, n, label]) => `<div class="answerBar">
      <span>${e(name)}</span><svg aria-hidden="true" viewBox="0 0 100 6" preserveAspectRatio="none">
      <rect width="100" height="6" rx="2" opacity=".12"/>
      <rect class="barValue" width="${n ? Math.max(0.5, (100 * n) / max) : 0}" height="6" rx="2"/></svg>
      <b>${e(n == null ? '—' : label || format(n))}</b></div>`,
      )
      .join('')
  }
  function chart({ intent, censusYear, people, answer, ward }, data) {
    const place = answer?.x.area
    if (place && ward == null && !answer.parts) {
      const children = place.wards
        ? place.wards.map((counts, i) => ['Ward ' + (i + 1), counts[1]])
        : answer.x.children.map(x => [x.area.name.replace(/ (?:Gaunpalika|Municipality|(?:Sub-)?Metropolitian City)$/, ''), x.area.counts[1]])
      const group = place.wards ? 'wards' : place.institutional ? 'local levels' : 'districts'
      const top = children.sort((a,b) => b[1] - a[1]).slice(0, 5)
      return `<figcaption>Population · 2021 census</figcaption>${bars(top)}
        <small>Largest ${group} by population · ${top.length} of ${children.length}</small>`
    }
    if (!censusYear || !people.length) return ''
    if (censusYear !== 2021) {
      const rows = people.map(({ g }) => [
        g.title,
        g.c.history.find((row) => row.year === censusYear)?.population,
      ])
      if (rows.some(([, n]) => n == null)) return ''
      return `<figcaption>Population · ${censusYear} census</figcaption>${bars(rows)}<small>Published labels can change between censuses.</small>`
    }
    if (people.length === 2 && intent !== 'place') {
      const literacy = intent === 'literacy'
      const rows = people.map(({ g }) => {
        const lit = data.directory.literacy.counts[g.c.name]
        return literacy
          ? [
              g.title,
              lit.total ? (lit.readWrite * 100) / lit.total : null,
              percent(lit.readWrite, lit.total),
            ]
          : [g.title, g.c.population]
      })
      return `<figcaption>${literacy ? 'Literacy · age 5+' : 'Population'} · 2021 census</figcaption>${bars(rows, literacy ? 100 : 0)}`
    }
    if (people.length !== 1 || !['population', 'place', 'literacy'].includes(intent)) return ''
    const tables = figures(people[0].g, data.directory)
    const metric = { literacy: 'literacy', population: 'counts', place: 'districts' }[intent]
    const t = tables.find((t) => t.key === metric)
    if (!t) return ''
    return `<figcaption>${e(t.heading)} · ${e(people[0].title)}</figcaption>
        <div class="answerMetric"><strong>${e(t.total)}</strong> ${e(t.unit)}</div>
        ${bars(t.rows, t.key === 'literacy' ? 100 : 0)}<small>${e(t.note)}</small>`
  }

  function citation(c, data) {
    const book = data.entries.get('book-' + c.book)?.r
    if (!book?.scan) return ''
    const page = c.page ? 'p. ' + c.page : c.section
    const author = c.by || book.authors[0]
    const label = `${author}, ${page} · Scan ${c.scan}, ${book.title}`
    return `<a href="${e(scanURL(book, c.scan))}" data-edition="${e(book.id)}" data-scan="${c.scan}" title="${e(label)}" aria-label="${e(label)}">
      <img src="${e(book.cover.file)}" alt="" width="20" height="28" loading="lazy"><span>${e(author)} <small>${e(page)} · Scan ${c.scan}</small></span></a>`
  }

  function sources(list = [], action = '') {
    return list
      .map(({ label, url }) => {
        const local = /^books\/([a-z0-9-]+)\/\?scan=(\d+)$/.exec(url)
        if (!local) {
          try {
            externalLink(url)
          } catch {
            return ''
          }
        }
        const attrs = local
          ? `data-edition="book-${local[1]}" data-scan="${local[2]}"`
          : 'target="_blank" rel="noopener noreferrer"'
        const name = label || url
        // Keep the publisher visible on narrow screens and the full reference
        // in the accessible name, title and copied answer.
        const [publisher] = name.split(' · ')
        let short = publisher
          .replace(/^National Foundation for Development of Indigenous Nationalities$/, 'NFDIN')
          .replace(/^UNESCO World Heritage Centre$/, 'UNESCO')
          .replace(/^Encyclopaedia Britannica$/, 'Britannica')
        const office = /^(National Statistics Office|Central Bureau of Statistics)/.exec(name)
        if (office) {
          const org = office[1].startsWith('National') ? 'NSO' : 'CBS'
          const year = name.match(/\b(?:19|20)\d\d\b/)?.[0]
          const ref = name.match(/\b(?:table \d+|pp?\. [\d–-]+)/i)?.[0]
          short = [org, year, ref].filter(Boolean).join(' · ')
        } else if (publisher === 'Wikipedia') short = name.split(' · ')[1] || name
        return ` <a class="inlineSource" href="${e(url)}" ${attrs} title="${e(name)}" aria-label="${e(action ? action+' · '+name : name)}"><span>${e(action || short)}</span>${icon('arrow-up-right', 13)}</a>`
      })
      .join('')
  }

  function header({ copy = true, record } = {}) {
    const turns = ui.previous()
    const prior = turns.length
      ? `<details class="prior"><summary>${icon('history', 16)} Earlier searches (${turns.length}) ${icon('chevron-down', 14)}</summary>
      ${turns.map(({ q, text }, i) => `<div><button type="button" data-resume="${i}">${e(q)} ${icon('arrow-up-right', 14)}</button><p>${e(text)}</p></div>`).join('')}</details>`
      : ''
    const ne = /\p{Script=Devanagari}/u.test(active.q)
    return `${prior}<div class="answerHeader">
      ${copy ? `<button type="button" data-read-answer hidden lang="${ne ? 'ne' : 'en'}" aria-expanded="false" aria-controls="answerCopy"><span>${ne ? 'पूरा पढ्नुहोस्' : 'Read full answer'}</span>${icon('chevron-down',16)}</button>` : ''}
      <span class="tileTop"><img alt="" src="assets/mark.svg?v=original1" width="18" height="18">The Nepal Archive</span>
      <button type="button" data-edit-query aria-label="Edit search" title="Edit search">${icon('pencil', 16)}</button>
      ${record ? bookmark(record) : ''}
      ${copy ? `<button type="button" data-copy-answer aria-label="Copy answer with references" title="Copy answer with references">${icon('copy', 17)}</button>` : ''}
    </div>`
  }

  // Use distinct illustrations from this search. Sparse queries can still
  // offer a way back into the collection, explicitly labelled as exploration.
  const contextFor = lookup => lookup.context ? {...lookup, found:lookup.context} : lookup

  function surround(found, leads, chart, notes, target = host) {
    const used = new Set()
    const images = []
    const slots = (chart ? 2 : 3) + Math.max(0, 2 - notes)
    for (const x of [...leads, ...(active.lookup?.context || found)]) {
      if (!x.picture || used.has(x.picture) || (!leads.includes(x) && featured.has(x.href))) continue
      used.add(x.picture)
      images.push(x)
      if (images.length === slots) break
    }
    // Use actual locality, publication and service links in the answer frame.
    // Never count a suggestion as a match or attach it as evidence.
    const alternatives = []
    const reserved = new Set([...featured, ...images.map(x => x.href)])
    for (const x of active.lookup?.related || []) {
      if (reserved.has(x.href) || (x.picture && used.has(x.picture))) continue
      if (x.picture) used.add(x.picture)
      reserved.add(x.href)
      alternatives.push(x)
      if (alternatives.length === slots) break
    }
    // If a specific task has few neighbours, offer clearly labelled tools
    // instead of filling the same slots with arbitrary photos or claims.
    const tools = [
      ['#guide','Nepal guide','globe'], ['#sources','Source directory','archive'],
      ['#areas','Local census','map-pin'], ['#datasets','Open datasets','layers'],
      ['#atlas','Cultural map','map'], ['#books','Books','book-open'],
    ].filter(([href]) => !reserved.has(href))
    const choices = starters
      .filter(([, image, , , href]) => !used.has(image) && !reserved.has(href))
      .map(([, picture, title, , href]) => ({ picture, title, href, label: 'Explore the archive' }))
    function picture(slot) {
      const match = images.shift()
      const suggestion = !match && alternatives.shift()
      if (!match && !suggestion && active.lookup?.overview && tools.length) {
        const [href, title, symbol] = tools.shift()
        return `<a class="tile resultArt resultLink ${slot}" href="${href}">
          <span class="tileTop">Explore ${icon('arrow-up-right',16)}</span>
          <span class="suggestedValue">${icon(symbol,34)}</span><strong>${e(title)}</strong></a>`
      }
      const x = match || suggestion || choices.shift()
      if (!x) return ''
      if (!match) featured.add(x.href)
      if (suggestion && !x.picture) {
        const value = x.area ? format(x.area.counts[1]) : x.r?.year > 0 && String(x.date).includes(String(x.r.year)) ? x.r.year : ''
        const note = x.area ? '2021 census' : x.guide?.source || x.ne || x.date
        return `<a class="tile resultArt resultLink ${slot}" href="${e(x.href)}" title="${e(x.title)}">
          <span class="tileTop">Related · ${e(labels[x.type] || x.label)} ${icon('arrow-up-right',16)}</span>
          ${value ? `<span class="suggestedValue">${e(String(value))}</span>` : ''}
          <strong>${e(x.title)}</strong>
          ${note ? `<small>${e(String(note))}</small>` : ''}
        </a>`
      }
      const { picture: src, title, href } = x
      if (match) featured.add(href)
      const book = x.r?.cover
      const kind = suggestion ? 'Related · ' + labels[x.type] : book ? 'Book' : x.label || labels[x.type] || 'Archive'
      const style = book ? ' jacket' : x.type === 'heritage' ? ' object' : ''
      return `<a class="tile resultArt ${slot}${style}" href="${e(href)}" title="${e(title)}">
        <img src="${e(src)}" alt="" decoding="async">
        <span class="tileTop">${e(kind)} ${icon('arrow-up-right', 18)}</span>
        <strong>${e(title)}</strong>
      </a>`
    }
    const tiles = [picture('portrait'), picture('panorama')]
    if (!notes) tiles.push(picture('east'))
    if (notes < 2) tiles.push(picture('west'))
    if (!chart) {
      const count = found.length
      tiles.push(found.some((x) => !featured.has(x.href))
        ? `<button type="button" class="tile browseMatches" data-browse-matches>
            <span class="tileTop">In the archive ${icon('chevron-down', 18)}</span>
            <strong>${format(count)}</strong><span>Browse ${count === 1 ? 'match' : 'all matches'}</span>
          </button>`
        : picture('south'))
    }
    target.insertAdjacentHTML('beforeend', tiles.join(''))
  }

  function showContext(q, lookup, data, counts, picks, records, visual, target = host) {
    const ne = /\p{Script=Devanagari}/u.test(q)
    const rows = related(lookup, picks)
    const next = prompts(lookup, q, counts, ne)
    const lang = ne ? 'ne' : 'en'
    const finding = ({ title, href, citations, text, record, date }) => `<article class="tile tileBody readingTile">
      <div class="findingHeader"><span class="tileTop" lang="${lang}">${icon('book-open', 16)}${ne ? 'सम्बन्धित सामग्री' : citations ? 'From the books' : 'Related reading'}${date ? ' · ' + e(date) : ''}</span>${record ? bookmark(record) : ''}</div>
      <h3>${href ? `<a href="${e(href)}">${e(title)} ${icon('arrow-up-right', 16)}</a>` : e(title)}</h3>
      <p>${formattedText(citations ? text : excerpt(text))}</p>
      ${citations ? `<div class="answerCitations">${citations.map((c) => citation(c, data)).join('')}</div>` : ''}
    </article>`
    for (const row of rows) if (row.href) featured.add(row.href)
    if (rows.length)
      target.insertAdjacentHTML(
        'beforeend',
        `<div class="answerFindings">${rows.map(finding).join('')}</div>`,
      )
    surround(lookup.found, records, visual, rows.length, target)
    if (next.length)
      target.insertAdjacentHTML(
        'beforeend',
        `<div class="answerPrompts" lang="${lang}"><h3 class="tileTop">${ne ? 'थप खोज्नुहोस्' : 'Related searches'}</h3>
      ${next.map((term) => `<button type="button" data-search-term="${e(term)}">${e(term)} ${icon('arrow-right', 17)}</button>`).join('')}</div>`,
      )
  }

  function update(q, lookup, data, counts, ready, failed, searching) {
    const answer = lookup?.answer
    const { x, source, parts, isExcerpt } = answer || {}
    const n = lookup?.found.length || 0
    const waiting = (!ready && !failed) || (!n && searching)
    const picks = ready && n > 1 && !answer?.coverage ? sourcePicks(contextFor(lookup)) : []
    const previousCount = active?.lookup?.found.length
    const changed = active?.q !== q
    if (changed) closePanel()
    active = { q, lookup, data }
    if (!q || (!answer && n) || waiting || !n) {
      copyObserver?.disconnect()
      for (const motion of host.getAnimations()) motion.cancel()
      closePanel()
      signature = ''
      featured.clear()
      host.hidden = !q || (!waiting && n > 0)
      if (host.hidden) {
        host.replaceChildren()
        return
      }
      const ne = /\p{Script=Devanagari}/u.test(q)
      const query = Array.from(q)
      const short = e(query.length > 40 ? query.slice(0, 39).join('') + '…' : q)
      const help = failed
        ? ne ? 'सबै सामग्री लोड भएन। पृष्ठ फेरि खोल्नुहोस्।' : 'The full index could not load. Try reloading the archive.'
        : ne ? 'नाम, ठाउँ वा छोटो वाक्यांश लेखेर खोज्नुहोस्।' : 'Try a name, a place or a shorter phrase in English or Nepali.'
      const notice = `<div class="searchNotice" role="status" lang="${ne ? 'ne' : 'en'}">
        ${waiting ? (ne ? 'खोजिँदै छ…' : 'Searching the archive…') : `
          <h2 title="${e(q)}">${ne ? `“${short}” भेटिएन` : `No matches for “${short}”`}</h2>
          <p>${help}</p>
          <button type="button" data-clear-search>${ne ? 'खोज हटाउनुहोस्' : 'Clear search'}</button>`}
      </div>`
      host.innerHTML = `<div class="tile tileBody answerLead" tabindex="-1">${header({ copy: false })}${notice}</div>`
      if (!waiting) surround([], [], false, 0)
      return
    }
    const refs = parts || [answer]
    const visual = chart(lookup, data)
    const key = JSON.stringify([
      refs.map((r) => [
        r.x.href,
        r.coverage || r.text,
        r.sections?.map(({ title, text, sources }) => [title, text, sources]),
        r.sources,
      ]),
      source,
      visual,
      isExcerpt,
      picks.length > 1,
      ready,
    ])
    const sameAnswer = signature === key
    if (!changed && sameAnswer) {
      if (ready && n !== previousCount) {
        // A late scan can add matches without changing the answer. Keep the
        // reader's selection, open tools and in-flight expansion intact.
        const records = answer.profiles || refs.map(r => r.x)
        featured.clear()
        for (const record of records) featured.add(record.href)
        const context = document.createElement('div')
        showContext(q, lookup, data, counts, picks, records, visual, context)
        const old = [...host.children].filter(node => !node.matches('.answerLead,.answerVisual,#answerPanel,.answerPrompts'))
        const prompts = context.querySelector('.answerPrompts')
        prompts?.remove()
        const fresh = [...context.children]
        for (let i = 0; i < Math.max(old.length, fresh.length); i++) {
          if (!old[i]) host.insertBefore(fresh[i], panel)
          else if (!fresh[i]) old[i].remove()
          else if (!old[i].isEqualNode(fresh[i])) old[i].replaceWith(fresh[i])
        }
        const previous = host.querySelector('.answerPrompts')
        if (!prompts) previous?.remove()
        else if (!previous) host.append(prompts)
        else if (!previous.isEqualNode(prompts)) previous.replaceWith(prompts)
      }
      return
    }
    // Scan matches can change the count after a reader has opened or just
    // closed a panel. Preserve that reader's place across a same-query redraw.
    const reopen = !changed && detail
    const expanded = !changed && !!host.querySelector('.fullAnswer')
    copyObserver?.disconnect()
    const focusedTool = !changed && host.contains(document.activeElement) &&
      document.activeElement.dataset.panel
    signature = key
    closePanel()
    host.hidden = false
    const records = answer.profiles || refs.map((r) => r.x)
    featured.clear()
    for (const record of records) featured.add(record.href)
    const title = records.map((r) => r.title).join(' & ')
    const service = x.guide && !parts && answer.sources?.length === 1
    const byline = service
      ? externalLink(x.guide.url).hostname.replace(/^www\./, '') + ' · Checked ' + x.guide.checked
      : answer.coverage
        ? 'Census coverage'
        : isExcerpt
          ? ['Top match', source].filter(Boolean).join(' · ')
          : source === title
            ? ''
            : source
    const ne = /\p{Script=Devanagari}/u.test(q)
    const action = x.guide?.kind === 'government'
      ? (ne ? 'सरकारी साइट' : 'Official site')
      : (ne ? 'स्रोत' : 'Publisher')
    const bilingual = records.length === 1 && x.ne
    const heading = bilingual && ne
      ? `<span class="nativeTitle" lang="ne">${e(x.ne)}</span> <span class="otherTitle" lang="en">${e(title)}</span>`
      : e(title) + (bilingual ? ` <span class="otherTitle" lang="ne">${e(x.ne)}</span>` : '')
    function paragraph(item) {
      return `<p class="answerText"><span class="prose">${formattedText(item.coverage || item.text || '')}</span>${service && item === answer ? '' : sources(item.sources)}</p>`
    }
    const lead = refs
      .map(
        (r) => `${parts ? `<h3>${e(r.x.title)}</h3>` : ''}
        ${paragraph(r)}
        ${(r.sections || []).map((s) => `<h${parts ? 4 : 3}>${e(s.title)}</h${parts ? 4 : 3}>${paragraph(s)}`).join('')}`,
      )
      .join('')
    const split = visual && refs.length === 2 && refs.every((r) => !r.sections?.length)
    // Keep identically prefixed links such as Kathmandu District and
    // Kathmandu Metropolitan City distinguishable even on narrow phones.
    const differentLevels = records.length === 2 && records.every(r => r.area) &&
      records[0].level !== records[1].level
    function recordLabel(r) {
      if (differentLevels) {
        if (r.level === 'local') return / City$/.test(r.title) ? 'City' : 'Local level'
        return r.level === 'district' ? 'District' : 'Province'
      }
      if (records.length > 1) return r.title
      if (r.g) return 'Profile'
      if (r.area) return 'Census table'
      if (r.guide) return 'Guide'
      if (r.dataset) return 'Dataset'
      if (r.r?.cover) return 'Book'
      return ({'#atlas':'Map','#explore':'Explore','#guide':'Guide','#sources':'Directory','#history':'History'})[r.href] || 'Entry'
    }
    const tool = (key, title, symbol) =>
      `<button type="button" data-panel="${key}" aria-controls="answerPanel" aria-expanded="false">${icon(symbol, 16)}${title}</button>`
    host.innerHTML = `<article class="tile tileBody answerLead" tabindex="-1">
      ${header({ record: records.length === 1 && x.r })}
      <div class="answerCopy" id="answerCopy">
      <h2>${heading}</h2>
      ${byline ? `<div class="byline">${e(byline)}</div>` : ''}
      ${split ? `<div class="comparison">${lead}</div>` : lead}</div>
      <div class="answerTools">
        ${service ? sources(answer.sources, action) : ''}
        ${records.map((r) => `<a href="${e(r.href)}" title="${e(r.title)}"${differentLevels ? ` aria-label="${e(r.title)}"` : ''}>
          ${icon('arrow-up-right', 16)}<span>${e(recordLabel(r))}</span></a>`).join('')}
        ${ready ? tool('data', 'Data', 'layers') : ''}
        ${picks.length > 1 ? tool('sources', 'Sources', 'book-open') : ''}
      </div>
    </article>
    ${visual ? `<figure class="tile tileBody answerVisual">${visual}</figure>` : ''}`
    watchLength(expanded)
    if (ready) showContext(q, lookup, data, counts, picks, records, visual)
    host.insertBefore(panel, host.querySelector('.answerPrompts'))
    if (reopen && host.querySelector(`[data-panel="${reopen}"]`)) showPanel(reopen)
    else if (focusedTool) host.querySelector(`[data-panel="${focusedTool}"]`)?.focus({ preventScroll:true })
    // Measure after the results and the shared search field have their final
    // grid tracks. Measuring an answer in the previous layout forces a reflow.
    if (!sameAnswer && canAnimate()) return () => {
      revealTiles([...host.querySelectorAll('.tile')])
      host.querySelectorAll('.barValue').forEach((rect, i) =>
        rect.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], {
          duration: 350,
          delay: 60 + Math.min(i, 6) * 18,
          fill: 'backwards',
          easing: 'ease-out',
        }),
      )
    }
  }
  return { update, closePanel, featured }
}
