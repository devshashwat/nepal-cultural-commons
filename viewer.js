import { checkPlate } from './safety.js'
import { openTool } from './dialogs.js?v=glide1'
import { load } from './catalog.js?v=archive2'
import { canMove, playMotion } from './motion.js?v=1'

const create = (tag, text = '') => {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}
const icon = (name) =>
  `<svg aria-hidden="true" class="icon" width="20" height="20"><use href="assets/icons.svg?v=bento3#${name}"/></svg>`
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

export function inspectImage(m) {
  const viewer = document.querySelector('#viewer')
  viewer.innerHTML = `<div class="lightbar"><strong></strong>
    <div class="magnify"><button aria-label="Zoom out">−</button>
    <button aria-label="Reset zoom" title="Reset zoom">100%</button>
    <button aria-label="Zoom in">+</button></div>
    <button autofocus aria-label="Close image">${icon('x')}</button></div>
    <div class="zoom"><img draggable="false"></div>`
  const area = viewer.querySelector('.zoom'),
    img = area.querySelector('img')
  const [out, reset, zoom, close] = viewer.querySelectorAll('button')
  viewer.querySelector('strong').textContent = m.title
  img.alt = m.description
  const pointers = new Map()
  let scale = 1,
    x = 0,
    y = 0,
    tap,
    zooming,
    lastTransform
  function draw(duration = 0) {
    // Only pan the visible image, excluding the space around a narrow or wide work.
    const bound = (pos, image, frame) => {
      const limit = Math.max(0, (image * scale - frame) / 2)
      return clamp(pos, -limit, limit)
    }
    x = bound(x, img.offsetWidth, area.clientWidth)
    y = bound(y, img.offsetHeight, area.clientHeight)
    const target = `translate(${x}px,${y}px) scale(${scale})`
    if (duration && target !== lastTransform && canMove()) {
      zooming = playMotion(img, [
        { transform: getComputedStyle(img).transform }, { transform: target },
      ], { duration }, 'image-zoom')
    }
    img.style.transform = target
    lastTransform = target
    reset.textContent = Math.round(scale * 100) + '%'
    out.disabled = scale <= 1
    zoom.disabled = scale >= 6
    area.style.cursor = scale === 1 ? 'zoom-in' : pointers.size ? 'grabbing' : 'grab'
  }
  // Keep the point under the cursor or between the fingers stationary during zoom.
  function magnify(value, from, to = from, duration = 200) {
    const next = clamp(value, 1, 6)
    if (from) {
      const rect = area.getBoundingClientRect()
      const cx = rect.left + rect.width / 2,
        cy = rect.top + rect.height / 2
      x = to.x - cx + ((x - from.x + cx) * next) / scale
      y = to.y - cy + ((y - from.y + cy) * next) / scale
    } else {
      x *= next / scale
      y *= next / scale
    }
    scale = next
    draw(duration)
  }
  openTool(viewer)
  const observer = new ResizeObserver(() => draw())
  observer.observe(area)
  observer.observe(img)
  viewer.addEventListener('close', function cleanup() {
    // A queued close may belong to the previous image in this same dialog.
    if (viewer.open && img.isConnected) return
    viewer.removeEventListener('close', cleanup)
    observer.disconnect()
  })
  img.src = m.file
  draw()
  zoom.onclick = () => magnify(scale + 0.5)
  out.onclick = () => magnify(scale - 0.5)
  reset.onclick = () => magnify(1)
  close.onclick = () => viewer.close()
  area.onwheel = (e) => {
    if (e.metaKey || e.ctrlKey || !e.deltaY) return
    e.preventDefault()
    magnify(scale - Math.sign(e.deltaY) * 0.25, e, e, 90)
  }
  const geometry = () => {
    const [a, b] = pointers.values()
    if (!b) return a
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    }
  }
  area.onpointerdown = (e) => {
    if (e.button !== 0 || pointers.size === 2) return
    // Grab the point under the finger even midway through a zoom. Direct
    // manipulation tracks the pointer one-to-one without an easing delay.
    if (zooming?.playState === 'running') {
      const frame = new DOMMatrixReadOnly(getComputedStyle(img).transform)
      zooming.cancel()
      x = frame.e
      y = frame.f
      scale = frame.a
      draw()
    }
    area.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    tap = pointers.size === 1 ? e : null
  }
  area.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return
    const before = geometry()
    pointers.set(e.pointerId, e)
    const after = geometry()
    if (tap && Math.hypot(tap.x - e.x, tap.y - e.y) > 7) tap = null
    magnify(before.distance ? (scale * after.distance) / before.distance : scale, before, after, 0)
  }
  area.onpointercancel =
    area.onlostpointercapture =
    area.onpointerup =
      (e) => {
        if (!pointers.delete(e.pointerId)) return
        if (tap && e.type === 'pointerup' && scale === 1) magnify(2, e)
        tap = null
        draw()
      }
  viewer.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === '+' || e.key === '=') zoom.click()
    else if (e.key === '-') out.click()
    else if (e.key === '0') reset.click()
    else if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      x += e.key === 'ArrowLeft' ? 70 : e.key === 'ArrowRight' ? -70 : 0
      y += e.key === 'ArrowUp' ? 70 : e.key === 'ArrowDown' ? -70 : 0
      draw(145)
    }
  }
}

export async function readBook(r, passage, host = document.querySelector('#reader')) {
  const isModal = host.id === 'reader'
  const q = (s) => host.querySelector(s)
  const active = () => (isModal ? host.open : host.isConnected && !host.hidden)
  const key = 'nepal.read.' + r.id
  host.innerHTML = `<div class="readerhead">
   <div class="bookbar"><strong></strong><button type="button" class="closeReader" ${isModal ? 'autofocus ' : ''}aria-label="${isModal ? 'Close reader' : 'Back to book details'}">${isModal ? icon('x') : `${icon('arrow-left')}<span>Details</span>`}</button></div>
   <div id="readtools">
    <div class="fields"><select aria-label="Go to section" disabled></select>
     <label>${icon('search')}<input type="search" autocomplete="off" placeholder="Find in book" aria-label="Find in book" enterkeyhint="search" disabled></label>
    </div>
    <div class="type-controls">
     <button aria-label="Decrease text size" disabled>A−</button><button aria-label="Increase text size" disabled>A+</button>
    </div>
   </div>
  </div>
  <div class="paper" tabindex="0" role="region" aria-label="Book text"><article>Opening book…</article></div>
  <div id="progress"><button aria-label="Previous section" disabled>${icon('chevron-left')} Previous</button><span role="status"></span><button aria-label="Next section" disabled>Next ${icon('chevron-right')}</button></div>`
  q('.bookbar strong').textContent = r.title
  q('.bookbar .closeReader').onclick = () => (isModal ? host.close() : host.onCloseReader?.())
  if (isModal) openTool(host)
  const paper = q('.paper'),
    article = q('article'),
    sel = q('select'),
    query = q('input'),
    status = q('[role=status]'),
    progress = q('#progress')
  let data
  try {
    data = await load('text/' + r.reader)
    for (const section of data)
      for (const block of section.blocks) if (block.plate) checkPlate(block.plate)
  } catch {
    article.textContent =
      'Could not load this edition. Close the reader to open the source edition.'
    return
  }
  if (!active() || !paper.isConnected) return
  const [smaller, bigger] = host.querySelectorAll('#readtools button')
  const [prev, next] = host.querySelectorAll('#progress button')
  let size = 20,
    section = 0,
    fraction = 0,
    anchor = null,
    searchMode = false
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '{}')
    if (
      Number.isSafeInteger(stored?.section) &&
      stored.section >= 0 &&
      stored.section < data.length
    ) {
      section = stored.section
      if (Number.isFinite(stored.fraction)) fraction = clamp(stored.fraction, 0, 1)
      const position = stored.anchor
      if (
        Number.isSafeInteger(position?.index) &&
        position.index >= 0 &&
        position.index < data[section].blocks.length + 2 &&
        Number.isFinite(position.part)
      )
        anchor = position
    }
    if (Number.isFinite(stored?.size)) size = stored.size
  } catch {}
  const store = () => {
    try {
      localStorage.setItem(key, JSON.stringify({ section, fraction, size, anchor, updatedAt: Date.now() }))
    } catch {}
  }
  const distance = () => Math.max(0, paper.scrollHeight - paper.clientHeight)
  function remember() {
    if (searchMode || !active() || !paper.isConnected) return
    const y = paper.scrollTop,
      extent = distance()
    fraction = clamp(y / Math.max(1, extent), 0, 1)
    progress.style.setProperty('--position', (extent ? fraction : 1) * 100 + '%')
    // Save a position within the first visible block so layout changes preserve the passage.
    const children = article.children
    let start = 0,
      end = children.length
    while (start + 1 < end) {
      const middle = Math.floor((start + end) / 2)
      if (children[middle].offsetTop > y) end = middle
      else start = middle
    }
    const el = children[start]
    anchor = { index: start, part: (y - el.offsetTop) / Math.max(el.offsetHeight, 1) }
    store()
  }
  function restore() {
    if (searchMode || !active() || !paper.isConnected) return
    const el = article.children[anchor?.index]
    paper.scrollTop =
      el && fraction > 0 && fraction < 1
        ? el.offsetTop + el.offsetHeight * anchor.part
        : fraction * distance()
    remember()
  }
  const resize = (n) => {
    size = clamp(n, 16, 32)
    article.style.fontSize = size + 'px'
    smaller.disabled = size <= 16
    bigger.disabled = size >= 32
    store()
  }
  smaller.onclick = () => resize(size - 2)
  bigger.onclick = () => resize(size + 2)
  resize(size)
  data.forEach((s, i) => sel.add(new Option(s.title, i)))
  sel.disabled = query.disabled = false
  function render(i, resume = false) {
    const direction = Math.sign(i - section)
    searchMode = false
    progress.classList.remove('search-mode')
    query.value = ''
    sel.value = i
    section = i
    article.lang = r.reader === 'lebon' ? 'nl' : 'en'
    const s = data[section]
    const context = create(
      'aside',
      `${r.authors.join(', ')} · ${r.year}    /    Historical text. The author’s language reflects the period and may be offensive.`,
    )
    context.lang = 'en'
    article.replaceChildren(context, create('h2', s.title))
    for (const block of s.blocks) {
      if (typeof block === 'string') article.append(create('p', block))
      else if (block.heading) article.append(create('h3', block.heading))
      else if (block.table) {
        const div = create('div'),
          table = create('table')
        div.className = 'tabular'
        div.tabIndex = 0
        for (const row of block.table) {
          const tr = create('tr')
          row.forEach((text) => tr.append(create('td', text)))
          table.append(tr)
        }
        div.append(table)
        article.append(div)
      } else if (block.plate) {
        const img = create('img')
        img.src = 'assets/plates/' + block.plate
        img.alt = block.alt
        const btn = create('button')
        btn.className = 'plate'
        btn.setAttribute('aria-label', 'Enlarge ' + block.alt)
        btn.onclick = () =>
          inspectImage({ title: block.alt, file: img.src, description: block.alt })
        btn.append(img, create('span', block.alt))
        article.append(btn)
      }
    }
    prev.disabled = i === 0
    next.disabled = i === data.length - 1
    prev.innerHTML = icon('chevron-left') + ' Previous'
    prev.setAttribute('aria-label', 'Previous section')
    status.textContent = `Section ${i + 1} of ${data.length}`
    if (!resume) {
      fraction = 0
      anchor = null
    }
    restore()
    playMotion(paper, [
      { opacity: .55, transform: `translateX(${direction * 9}px)` },
      { opacity: 1, transform: 'none' },
    ], { duration: 195 }, 'book-section')
  }
  sel.onchange = () => render(+sel.value)
  prev.onclick = () => (searchMode ? render(section, true) : render(section - 1))
  next.onclick = () => render(section + 1)
  query.oninput = () => {
    const term = query.value.trim().toLowerCase()
    if (!term) {
      render(section, true)
      return
    }
    if (!searchMode) playMotion(paper, [{ opacity: .6 }, { opacity: 1 }], { duration: 140 }, 'book-section')
    searchMode = true
    article.replaceChildren(create('h2', 'Passages'))
    progress.classList.add('search-mode')
    prev.disabled = false
    prev.innerHTML = icon('chevron-left') + ' Back to book'
    prev.setAttribute('aria-label', 'Back to book')
    next.disabled = true
    let count = 0
    data.forEach((s, i) =>
      s.blocks.forEach((block, j) => {
        const text =
          typeof block === 'string'
            ? block
            : block.heading || block.alt || block.table?.flat().join(' ') || ''
        const pos = text.toLowerCase().indexOf(term)
        if (pos < 0) return
        count++
        if (count > 100) return
        const b = create('button')
        b.className = 'passage'
        b.append(
          create('b', s.title),
          (pos > 70 ? '…' : '') + text.substring(Math.max(0, pos - 70), pos),
          create('mark', text.slice(pos, pos + term.length)),
          text.slice(pos + term.length, pos + term.length + 105) +
            (pos + term.length + 105 < text.length ? '…' : ''),
        )
        b.onclick = () => {
          render(i)
          const target = article.children[j + 2]
          let match = target
          if (typeof block === 'string') {
            match = create('mark', text.slice(pos, pos + term.length))
            target.replaceChildren(text.slice(0, pos), match, text.slice(pos + term.length))
          }
          target.classList.add('matched')
          paper.focus({ preventScroll: true })
          match.scrollIntoView({ block: 'center' })
          remember()
        }
        article.append(b)
      }),
    )
    paper.scrollTop = 0
    status.textContent =
      count > 100 ? `First 100 of ${count}` : `${count} match${count === 1 ? '' : 'es'}`
    if (!count) article.append(create('p', 'Try another term or an older spelling.'))
  }
  host.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape' && searchMode) {
      e.preventDefault()
      render(section, true)
      paper.focus()
    } else if (e.key === '/' && e.target !== query) {
      e.preventDefault()
      query.focus()
      query.select()
    } else if (e.key === 'Enter' && e.target === query) {
      e.preventDefault()
      query.blur()
      q('.passage')?.focus()
    }
  }
  if (passage && Number.isSafeInteger(passage[0]) && Number.isSafeInteger(passage[1]) &&
      data[passage[0]]?.blocks[passage[1]] !== undefined) {
    render(passage[0])
    const target=article.children[passage[1]+2]
    target.classList.add('matched')
    target.scrollIntoView({block:'center'})
    remember()
  } else render(section, true)
  paper.onscroll = remember
  const watcher = new ResizeObserver(restore)
  watcher.observe(article)
  watcher.observe(paper)
  host.addEventListener('close', function cleanup() {
    if (isModal && host.open && paper.isConnected) return
    host.removeEventListener('close', cleanup)
    watcher.disconnect()
    if (paper.isConnected) host.onkeydown = null
  })
}
