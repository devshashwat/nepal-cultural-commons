import { labels } from './discovery.js?v=flow1'
import { figures, percent } from './figures.js?v=1'
import { explorer, readingList, sourcePicks } from './explorer.js?v=flow1'
const format = (n) => n.toLocaleString('en-US')

// Lay out the complete answer before revealing it. Never split a Devanagari
// grapheme, shift the controls, or announce a stream of partial words.
function reveal(el, text, animate) {
  el.textContent = text
  if (!animate || !text) return
  const parts = text.match(/\S+\s*/gu) || []
  const group = Math.max(1, Math.ceil(parts.length / 26))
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
      delay: i * 27,
      fill: 'backwards',
    }),
  )
}

export function createResponse(host, ui, canAnimate, selectType) {
  const { escape: e, icon } = ui
  let signature = ''
  let detail = ''
  let closeList
  let active
  const panel = document.querySelector('#answerPanel')

  function closePanel() {
    closeList?.()
    closeList = undefined
    panel.hidden = true
    panel.replaceChildren()
    detail = ''
    for (const el of host.querySelectorAll('[aria-controls="answerPanel"]'))
      el.setAttribute('aria-expanded', 'false')
  }

  function showPanel(key) {
    const repeat = key === detail
    closePanel()
    if (repeat || !active) return
    const { q, lookup, data } = active
    detail = key
    panel.hidden = false
    host.querySelector(`[data-panel="${key}"]`).setAttribute('aria-expanded', 'true')
    if (key === 'sources') {
      panel.innerHTML = `<div class="sourcePanel"><div class="aiControls"></div><div class="sourcePicks"></div></div>`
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
    if (canAnimate())
      panel.animate(
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 220 },
      )
    if (panel.getBoundingClientRect().bottom > window.innerHeight - 76)
      panel.scrollIntoView({ block: 'start', behavior: canAnimate() ? 'smooth' : 'instant' })
  }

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

  function update(q, lookup, data, counts, ready, failed, searching) {
    const answer = lookup?.answer
    const { x, text, source, parts, isExcerpt } = answer || {}
    const n = lookup?.found.length || 0
    const waiting = (!ready && !failed) || (!n && searching)
    const showSources = ready && n > 1 && sourcePicks(lookup).length > 1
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
      return
    }
    signature = key
    closePanel()
    host.hidden = false
    const title = parts ? parts.map((p) => p.x.title).join(' & ') : x.title
    const byline = isExcerpt ? 'Top match' : source || 'From the archive'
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
      reveal(p, refs[i].text, animate)
      if (parts) {
        const name = document.createElement('strong')
        name.textContent = refs[i].x.title
        p.prepend(name)
      }
    })
    if (animate) {
      host.querySelector('.answerVisual')?.animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 310, delay: 140, fill: 'backwards' },
      )
      host
        .querySelectorAll('.barValue')
        .forEach((rect, i) =>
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
