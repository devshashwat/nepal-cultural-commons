import { fold, labels } from './discovery.js?v=flow1'
import { figures, percent } from './figures.js?v=1'
import { explorer, readingList, sourcePicks } from './explorer.js?v=flow1'
import { scanURL } from './library.js?v=flow1'
const format = (n) => n.toLocaleString('en-US')
const spring = 'cubic-bezier(.22,1.18,.36,1)'

// For a comparison give both communities a voice. Each finding comes from a
// page-checked reading or its own study, never an inference from OCR matches.
function related(lookup, picks) {
  const { people, answer } = lookup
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
    findings.push({ title: x.title, href: x.href, text })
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
  const { people, intent, filtered, terms } = lookup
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

// Lay out the complete answer before revealing it. Never split a Devanagari
// grapheme, shift the controls, or announce a stream of partial words.
function reveal(el, text = '', animate, delay = 0) {
  el.textContent = text
  if (!animate || !text) return
  const parts = text.match(/\S+\s*/gu) || []
  const group = Math.max(1, Math.ceil(parts.length / 18))
  const words = []
  for (let i = 0; i < parts.length; i += group) {
    const span = document.createElement('span')
    span.textContent = parts.slice(i, i + group).join('')
    words.push(span)
  }
  el.replaceChildren(...words)
  words.forEach((part, i) =>
    part.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 165,
      delay: delay + i * 23,
      fill: 'backwards',
    }),
  )
}

export function createResponse(host, ui, canAnimate, selectType) {
  const { escape: e, icon } = ui
  let signature = ''
  let contextKey = ''
  let detail = ''
  let closeList
  let panelMotion
  let active
  const panel = document.querySelector('#answerPanel')

  function closePanel(restore = false) {
    panelMotion?.cancel()
    panelMotion = null
    closeList?.()
    closeList = undefined
    const trigger = host.querySelector('[data-panel][aria-expanded="true"]')
    detail = ''
    trigger?.setAttribute('aria-expanded', 'false')
    if (restore && trigger) {
      trigger.focus({ preventScroll: true })
      trigger.scrollIntoView({ block: 'nearest', behavior: canAnimate() ? 'smooth' : 'instant' })
    }
    const hide = () => {
      panel.hidden = true
      panel.replaceChildren()
    }
    if (!restore || !canAnimate()) return hide()
    panel.inert = true
    const exit = panel.animate(
      [
        { transform: 'none', opacity: 1, height: panel.offsetHeight + 'px' },
        { transform: 'translateY(-6px) scale(.985)', opacity: 0, height: '0px' },
      ],
      { duration: 175, easing: 'cubic-bezier(.4,0,.7,.25)' },
    )
    panelMotion = exit
    exit.onfinish = exit.oncancel = () => {
      // A fresh query or a different panel can interrupt this exit.
      if (panelMotion === exit) hide()
    }
  }

  function showPanel(key) {
    if (key === detail) return closePanel(true)
    closePanel()
    if (!active) return
    const { q, lookup, data } = active
    detail = key
    panel.inert = false
    panel.hidden = false
    host.querySelector(`[data-panel="${key}"]`).setAttribute('aria-expanded', 'true')
    if (key === 'sources') {
      panel.innerHTML = `<div class="sourcePanel"><h3 class="tileTop">${icon('book-open', 16)} Read across sources</h3><div class="aiControls"></div><div class="sourcePicks"></div></div>`
      closeList = readingList(panel, q, lookup, ui)
    } else {
      panel.innerHTML = '<div class="explorerTileBody"></div>'
      explorer(
        panel.firstElementChild,
        data,
        q,
        lookup,
        { ...ui, saveBrowse: () => {} },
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
          { opacity: 0, transform: 'translateY(-8px) scale(.985)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 300, easing: spring },
      )
    if (panel.getBoundingClientRect().bottom > window.innerHeight - 76)
      panel.scrollIntoView({ block: 'start', behavior: canAnimate() ? 'smooth' : 'instant' })
  }

  panel.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !ev.isComposing && ev.target.tagName !== 'SELECT') {
      ev.stopPropagation()
      closePanel(true)
    }
  })

  host.addEventListener('click', (ev) => {
    const b = ev.target.closest('button')
    if (!b) return
    if (b.dataset.panel) showPanel(b.dataset.panel)
    if (b.dataset.type) selectType(b.dataset.type)
  })

  function bars(rows, maximum) {
    const max = maximum || Math.max(1, ...rows.map((row) => row[1]))
    return rows
      .map(([name, n, label, key]) => {
        const tag = key ? 'button' : 'div'
        const value = n == null ? '—' : label || format(n)
        return `<${tag} class="answerBar" ${key ? `type="button" data-type="${e(key)}"` : ''}>
      <span>${e(name)}</span><svg aria-hidden="true" viewBox="0 0 100 6" preserveAspectRatio="none">
      <rect width="100" height="6" rx="2" opacity=".15"/>
      <rect class="barValue" width="${n ? Math.max(0.5, (100 * n) / max) : 0}" height="6" rx="2"/></svg><b>${e(value)}</b></${tag}>`
      })
      .join('')
  }

  function chart(lookup, data, counts) {
    const { intent, answer, censusYear } = lookup
    const people = censusYear ? lookup.people : []
    if (people.length && censusYear !== 2021) {
      const rows = people.map(({ g }) => [
        g.title,
        g.c.history.find((row) => row.year === censusYear).population,
      ])
      return `<span class="tileTop">${icon('users', 16)} Population · ${censusYear} census</span>${bars(rows)}
        <small>Published labels can change between censuses.</small>`
    }
    if (people.length === 2 && intent !== 'place') {
      const literacy = intent === 'literacy'
      const heading = literacy ? 'Literacy · age 5+' : 'Population'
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
      return `<span class="tileTop">${icon('users', 16)} ${heading} · 2021 census</span>${bars(rows, literacy ? 100 : 0)}`
    }
    const g = people.length === 1 && people[0].g
    if (g) {
      const tables = figures(g, data.directory)
      const metric =
        intent === 'literacy' ? 'literacy' : intent === 'population' ? 'counts' : 'districts'
      const t = tables.find((t) => t.key === metric) || tables[0]
      if (t)
        return `<span class="tileTop">${icon('users', 16)} ${e(g.title)} · ${e(t.heading)}</span>
        <div class="answerMetric"><strong>${e(t.total)}</strong> ${e(t.unit)}</div>
        ${bars(t.rows, t.key === 'literacy' ? 100 : 0)}
        <small>${e(t.note)}</small>`
    }
    const x = answer?.x
    if (x?.picture && !answer.parts && counts.length < 2) {
      return `<a class="answerImage${x.r?.cover ? ' isCover' : ''}" href="${e(x.href)}" aria-label="Open ${e(x.title)}">
        <img src="${e(x.picture)}" alt="">${icon('arrow-up-right', 18)}</a>`
    }
    if (counts.length > 1)
      return `<span class="tileTop">${icon('layers', 16)} Results by type</span>
      ${bars(counts.slice(0, 4).map(([k, n]) => [labels[k], n, '', k]))}`
    return ''
  }

  function citation(c, data) {
    const book = data.entries.get('book-' + c.book).r
    const page = c.page ? 'p. ' + c.page : c.section
    const author = c.by || book.authors[0]
    const label = `${author} ${page} · Scan ${c.scan}, ${book.title}`
    return `<a href="${e(scanURL(book, c.scan))}" data-edition="${e(book.id)}" data-scan="${c.scan}" title="${e(book.title)}" aria-label="${e(label)}">
      <img src="${e(book.cover.file)}" alt="" width="26" height="36" loading="lazy">
      <span>${e(author)} <small>${e(page)} · Scan ${c.scan}</small></span>
    </a>`
  }

  function showContext(q, lookup, data, counts, picks) {
    const ne = /\p{Script=Devanagari}/u.test(q)
    const rows = related(lookup, picks)
    const next = prompts(lookup, q, counts, ne)
    // A late index shard should not restart a reveal or replace a focused link.
    const key = JSON.stringify([rows, next, ne])
    if (contextKey === key) return
    contextKey = key
    host.querySelector('.answerContext')?.remove()
    if (!rows.length && !next.length) return
    const context = document.createElement('div')
    context.className = 'answerContext'
    const lang = ne ? 'ne' : 'en'
    const finding = ({ title, href, citations }) => `<article>
      <h4>${href ? `<a href="${e(href)}">${e(title)} ${icon('arrow-up-right', 16)}</a>` : e(title)}</h4>
      <p></p>
      ${citations ? `<div class="answerCitations">${citations.map((c) => citation(c, data)).join('')}</div>` : ''}
    </article>`
    context.innerHTML = `${
      rows.length
        ? `<h3 class="tileTop" lang="${lang}">${icon('book-open-text', 16)}${ne ? 'सम्बन्धित सामग्री' : 'Related reading'}</h3>
      <div class="answerFindings">${rows.map(finding).join('')}</div>`
        : ''
    }
      ${
        next.length
          ? `<div class="answerPrompts" lang="${lang}"><strong>${ne ? 'थप खोज्नुहोस्' : 'Ask next'}</strong>
      ${next.map((term) => `<button type="button" data-search-term="${e(term)}">${icon('arrow-right', 16)} ${e(term)}</button>`).join('')}</div>`
          : ''
      }`
    host.append(context)
    const animate = canAnimate()
    context.querySelectorAll('article').forEach((article, i) => {
      const { text, citations } = rows[i]
      const delay = 175 + i * 150
      if (animate)
        article.animate(
          [
            { opacity: 0, transform: 'translateY(7px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 260, delay, easing: spring, fill: 'backwards' },
        )
      reveal(article.querySelector('p'), citations ? text : excerpt(text), animate, delay + 40)
    })
  }

  function update(q, lookup, data, counts, ready, failed, searching) {
    const answer = lookup?.answer
    const { x, text, source, parts, isExcerpt } = answer || {}
    const n = lookup?.found.length || 0
    const waiting = (!ready && !failed) || (!n && searching)
    const picks = ready && n > 1 ? sourcePicks(lookup) : []
    const showSources = picks.length > 1
    const key = JSON.stringify([
      x?.href,
      text,
      source,
      showSources,
      waiting,
      failed,
      ready,
      counts.length > 1,
    ])
    if (active && active.q !== q) closePanel()
    active = { q, lookup, data }
    if (!q || (!answer && n) || waiting || !n) {
      closePanel()
      signature = ''
      host.hidden = !q || (!waiting && n > 0)
      host.innerHTML = host.hidden
        ? ''
        : waiting
          ? '<div class="searchNotice">Searching the archive…</div>'
          : `<div class="searchNotice"><h2>No matches for “${e(q)}”</h2><p>${failed ? 'The full index could not load. Try reloading the archive.' : 'Try a name, a place or a shorter phrase in English or Nepali.'}</p><button type="button" data-clear-search>Clear search</button></div>`
      return
    }
    const visual = chart(lookup, data, counts)
    if (signature === key) {
      const current = host.querySelector('.answerVisual')
      if (current?.dataset.kind === 'breakdown' && !current.contains(document.activeElement))
        current.innerHTML = visual
      if (ready) showContext(q, lookup, data, counts, picks)
      return
    }
    signature = key
    contextKey = ''
    closePanel()
    host.hidden = false
    const title = parts ? parts.map((p) => p.x.title).join(' & ') : x.title
    const byline = isExcerpt
      ? ['Top match', source].filter(Boolean).join(' · ')
      : source || 'From the archive'
    const refs = parts || [answer]

    const tool = (key, title, symbol) =>
      `<button type="button" data-panel="${key}" aria-controls="answerPanel" aria-expanded="false">${icon(symbol, 16)}${title}</button>`
    host.innerHTML = `<div class="answerCopy">
      <span class="tileTop">${icon(isExcerpt ? 'search' : 'book-open', 16)} ${e(byline)}</span>
      <h2>${e(title)}${!parts && x.ne ? ` <span lang="ne">${e(x.ne)}</span>` : ''}</h2>
      ${refs.map(() => '<p class="answerText"></p>').join('')}
      <div class="answerTools">
      ${refs.map(({ x: r }) => `<a href="${e(r.href)}">${e(parts ? r.title : r.g ? 'View profile' : r.r?.cover ? 'View book' : 'Open source')} ${icon('arrow-up-right', 16)}</a>`).join('')}
      ${ready ? tool('data', lookup.censusYear === 2021 ? 'Compare data' : 'Explore data', 'layers') : ''}
      ${showSources ? tool('sources', 'Read across sources', 'book-open') : ''}
      </div>
    </div>
    ${visual ? `<div class="answerVisual" data-kind="${visual.includes('data-type') ? 'breakdown' : 'context'}">${visual}</div>` : ''}`
    const animate = canAnimate()
    host.querySelectorAll('.answerText').forEach((p, i) => {
      reveal(p, refs[i].text, animate, i * 115)
      if (parts) {
        const name = document.createElement('strong')
        name.textContent = refs[i].x.title
        p.prepend(name)
      }
    })
    if (ready) showContext(q, lookup, data, counts, picks)
    if (animate) {
      host.querySelector('.answerVisual')?.animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 310, delay: 140, fill: 'backwards' },
      )
      host.querySelectorAll('.barValue').forEach((rect, i) =>
        rect.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
          duration: 390,
          delay: 180 + i * 40,
          fill: 'backwards',
          easing: 'ease-out',
        }),
      )
    }
  }
  return { update, closePanel }
}
