// A small opening selection gives the wall varied scales and materials.
// Links, not image files, identify these records. The remaining collection
// rotates automatically as photographs, editions and transcripts are added.
const opening = [
  '#entry/object-met-78187', '#entry/festival-tamu-lhosar', '#entry/book-brown',
  '#entry/object-cma-133068', '#entry/Q889902', '#entry/Q7423131',
  '#entry/object-cma-455813', '#stories/everest', '#entry/object-cma-140439',
  '#entry/Q301339', '#entry/history-photo', '#entry/object-cma-94681',
]

// Interleave different collections without sorting or consuming the input.
function weave(rows) {
  const groups = new Map()
  for (const x of rows) {
    if (!groups.has(x.type)) groups.set(x.type, [])
    groups.get(x.type).push(x)
  }
  const result = []
  for (let i = 0; result.length < rows.length; i++) {
    for (const group of groups.values()) if (group[i]) result.push(group[i])
  }
  return result
}

export function galleryOrder(rows, {ranked = false, curated = true} = {}) {
  // Clip aliases share a destination with a richer, often illustrated entry.
  // Preserve the first rank of a destination even when replacing an alias.
  const entries = new Map()
  for (const x of rows) {
    const before = entries.get(x.href)
    if (!before || (before.audio != null && x.r)) entries.set(x.href, x)
  }
  if (ranked) return [...entries.values()]

  const result = [], seen = new Set(), art = [], repeats = [], labels = []
  // A catalogue thumbnail and an editorial copy can have different paths
  // and extensions. Keep both records, but give new subjects priority.
  const key = x => x.picture.split('/').pop().replace(/\.[^.]+$/, '')
  if (curated) for (const href of opening) {
    const x = entries.get(href)
    if (x?.picture) {
      result.push(x)
      seen.add(key(x))
      entries.delete(href)
    }
  }
  for (const x of entries.values()) {
    if (!x.picture) labels.push(x)
    else if (seen.has(key(x))) repeats.push(x)
    else {
      seen.add(key(x))
      art.push(x)
    }
  }
  // Make the first screen photographic, then include printed matter,
  // directories and figures. Reserve illustrations for later batches too.
  const images = weave(art).concat(weave(repeats))
  const text = weave(labels)
  let i = 0, j = 0
  while (i < images.length && result.length < opening.length) result.push(images[i++])
  while (i < images.length && j < text.length && result.length < 48) {
    for (let n = 0; n < 3 && i < images.length; n++) result.push(images[i++])
    result.push(text[j++])
  }
  // Spread remaining images evenly through the full set. For example,
  // use one image per seven entries if only a seventh are illustrated.
  const remaining = entries.size - i - j
  const illustrated = images.length - i
  const start = i
  for (let n = 0; n < remaining; n++)
    result.push((i - start) * remaining < (n + 1) * illustrated ? images[i++] : text[j++])
  return result
}

const symbols = {
  guide:'globe', areas:'map-pin', datasets:'layers', books:'book-open',
  heritage:'landmark', places:'map-pin', people:'users', culture:'flower',
  sound:'headphones', languages:'languages', history:'history', stories:'book-open-text',
  lineages:'network', archive:'file-text', studies:'library', himalaya:'archive', sources:'globe',
}

function census(x) {
  const values = x.area.wards || x.children.map(child => child.area.counts)
  const largest = Math.max(1, ...values.map(([, n]) => n))
  const unit = x.area.wards ? 'ward' : x.parent ? 'local level' : 'district'
  return `<svg class="exhibitBars" aria-hidden="true" viewBox="0 0 ${values.length * 10} ${largest}" preserveAspectRatio="none">
    ${values.map(([, n], i) => `<rect x="${i * 10}" y="${largest - n}" width="8" height="${Number(n)}"/>`).join('')}
    </svg>
    <b>${Number(x.area.counts[1]).toLocaleString('en-US')}</b>
    <small>people<br>Population by ${unit}</small>`
}

// Render type and figures from the record itself whenever there is no image.
// Never substitute a neighbouring district, a similar object or a guessed year.
function printed(x, {escape:e, icon}, date, translated, heading) {
  const topic = x.r?.type || x.label
  const mark = symbols[x.type] || 'file-text'
  const title = translated ? `<strong lang="ne">${e(x.ne)}</strong>` : `<strong>${e(heading)}</strong>`
  const stamp = x.contents?.articles?.length
    ? x.contents.articles.length.toLocaleString('en-US') + ' indexed entries'
    : x.guide?.source || x.source?.owner || x.object?.source || x.r?.region
  const when = date ? `<b>${e(String(date))}</b>` : ''
  return `<span class="exhibitSheet">
      <span class="exhibitOverline">${icon(mark,16)} <span>${e(topic)}</span></span>
      ${x.area ? census(x) : when + title + (!date && stamp ? `<small>${e(stamp)}</small>` : '')}
    </span>`
}

export function exhibitTile(x, ui, thumbFor, date = '') {
  const e = ui.escape
  const image = x.picture
  const when = date || (x.area ? x.date + ' census' : x.date)
  const context = x.g && x.context
  const heading = [x.title, x.ne, context, when].filter(Boolean).join(' · ')
  const translated = !image && ['languages','lineages','people'].includes(x.type) && x.ne
  const prominentDate = !image && x.type === 'history' && String(when).length <= 16 && when
  // A long serial name can obscure the only difference between issues.
  // Preserve the issue number and dates on their own caption line.
  const serial = !image && x.type === 'archive' && ['Journal','Magazine','Newsletter','Newspaper'].includes(x.label)
    ? x.title.match(/^(.+?)(?: · |: )(.+)$/) : null
  const issue = serial?.[2]
  const label = image
    ? `<img src="${e(thumbFor(image))}" alt="" loading="lazy" decoding="async" data-full="${e(image)}">`
    : printed(x, ui, prominentDate, translated, serial?.[1] || x.title)
  const showTitle = image || translated || x.area
  const detail = prominentDate ? x.r?.region : when
  const byline = [
    context && e(context),
    issue && e(issue),
    detail && !issue?.includes(String(detail)) && e(String(detail)),
    !translated && x.ne && `<span lang="ne">${e(x.ne)}</span>`,
  ].filter(Boolean).join(' · ')
  // Make the date and any photograph context visible without hovering.
  const reveal = image && !date && !context ? ' revealLabel' : ''
  return `<a class="exhibitLink${reveal}" href="${e(x.href)}" title="${e(heading)}">
    <span class="exhibitStage">${label}</span>
    <span class="exhibitCaption">
      ${showTitle ? `<strong>${e(x.title)}</strong>` : ''}
      ${byline ? `<small>${byline}</small>` : ''}
    </span>
  </a>`
}
