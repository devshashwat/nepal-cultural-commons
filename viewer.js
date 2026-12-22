import { load } from './catalog.js'

const viewer = document.querySelector('#viewer')
const reader = document.querySelector('#reader')
const $ = (s) => reader.querySelector(s)
const create = (tag, text = '') => {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}

export function inspectImage(m) {
  viewer.innerHTML = `<div class="lightbar"><strong></strong><div>
 <button aria-label="Zoom out">−</button><button aria-label="Reset zoom">100%</button>
 <button aria-label="Zoom in">+</button><button aria-label="Close image">×</button></div></div>
 <div class="zoom"><img draggable="false"></div>`
  const area = viewer.querySelector('.zoom'),
    img = area.querySelector('img')
  const [out, reset, zoom, close] = viewer.querySelectorAll('button')
  viewer.querySelector('strong').textContent = m.title
  img.src = m.file
  img.alt = m.description
  let scale = 1,
    x = 0,
    y = 0,
    start
  function draw(s) {
    scale = Math.max(1, Math.min(6, s))
    function bound(n, max) {
      return Math.min(max, Math.max(n, -max))
    }
    x = bound(x, (area.clientWidth * (scale - 1)) / 2)
    y = bound(y, (area.clientHeight * (scale - 1)) / 2)
    img.style.transform = `translate(${x}px,${y}px) scale(${scale})`
    reset.textContent = Math.round(scale * 100) + '%'
    out.disabled = scale <= 1
    zoom.disabled = scale >= 6
    area.style.cursor = scale > 1 ? 'grab' : 'zoom-in'
  }
  viewer.showModal()
  draw(1)
  zoom.onclick = () => draw(scale + 0.5)
  out.onclick = () => draw(scale - 0.5)
  reset.onclick = () => draw(1)
  close.onclick = () => viewer.close()
  area.onwheel = (e) => {
    e.preventDefault()
    draw(scale + (e.deltaY > 0 ? -0.25 : 0.25))
  }
  area.onpointerdown = (e) => {
    area.setPointerCapture(e.pointerId)
    start = [e.clientX, e.clientY, x, y]
    area.style.cursor = 'grabbing'
  }
  area.onpointermove = (e) => {
    if (start) {
      x = start[2] + e.clientX - start[0]
      y = start[3] + e.clientY - start[1]
      draw(scale)
    }
  }
  area.onpointercancel = () => (start = null)
  area.onpointerup = (e) => {
    if (start && scale === 1 && Math.hypot(start[0] - e.clientX, start[1] - e.clientY) < 7) draw(2)
    start = null
    draw(scale)
  }
  viewer.onkeydown = (e) => {
    if (e.key === '+' || e.key === '=') zoom.click()
    else if (e.key === '-') out.click()
    else if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      x += e.key === 'ArrowLeft' ? 70 : e.key === 'ArrowRight' ? -70 : 0
      y += e.key === 'ArrowUp' ? 70 : e.key === 'ArrowDown' ? -70 : 0
      draw(scale)
    }
  }
}

export async function readBook(r) {
  const key = 'nepal.read.' + r.id
  reader.innerHTML = `<div class="bookbar"><strong></strong><button aria-label="Close reader">×</button></div><div id="readtools">
 <select aria-label="Go to section"></select>
 <input type="search" placeholder="Find in book…" aria-label="Find in book">
 <button aria-label="Decrease text size">A−</button><button aria-label="Increase text size">A+</button>
 </div><div class="paper" tabindex="0"><article>Opening book…</article></div>
 <div id="progress"><button>Previous</button><span role="status"></span><button>Next</button></div>`
  $('.bookbar strong').textContent = r.title
  $('.bookbar button').onclick = () => reader.close()
  reader.showModal()
  let data
  try {
    data = await load('text/' + r.reader)
  } catch {
    $('article').textContent =
      'Could not load this edition. Close the reader to open the source edition.'
    return
  }
  if (!reader.open) return
  const paper = $('.paper'),
    article = $('article'),
    sel = $('select'),
    query = $('input'),
    status = $('[role=status]')
  const [smaller, bigger] = reader.querySelectorAll('#readtools button')
  const [prev, next] = reader.querySelectorAll('#progress button')
  let size = 20,
    section = 0,
    fraction = 0
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '{}')
    section = data[stored.section] ? stored.section : 0
    fraction = stored.fraction || 0
    size = stored.size || 20
  } catch {}
  const store = () => {
    try {
      localStorage.setItem(key, JSON.stringify({ section, fraction, size }))
    } catch {}
  }
  const resize = (n) => {
    size = Math.max(16, Math.min(n, 32))
    article.style.fontSize = size + 'px'
    smaller.disabled = size <= 16
    bigger.disabled = size >= 32
    store()
  }
  smaller.onclick = () => resize(size - 2)
  bigger.onclick = () => resize(size + 2)
  resize(size)
  data.forEach((s, i) => sel.add(new Option(s.title, i)))
  function render(i, restore = 0) {
    query.value = ''
    sel.value = i
    section = i
    article.lang = r.reader === 'lebon' ? 'nl' : 'en'
    const s = data[section]
    const context = create(
      'aside',
      `${r.authors.join(', ')} · ${r.year}    /    Historical text. The author’s language reflects the period and may be offensive.`,
    )
    article.replaceChildren(context, create('h2', s.title))
    for (const block of s.blocks) {
      if (typeof block === 'string') article.append(create('p', block))
      else if (block.heading) article.append(create('h3', block.heading))
      else if (block.table) {
        const div = create('div'),
          table = create('table')
        div.className = 'tabular'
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
        btn.onclick = () =>
          inspectImage({ title: block.alt, file: img.src, description: block.alt })
        btn.append(img)
        article.append(btn)
      }
    }
    prev.disabled = i === 0
    next.disabled = i === data.length - 1
    status.textContent = `Section ${i + 1} of ${data.length}`
    fraction = restore
    paper.scrollTop = fraction * (paper.scrollHeight - paper.clientHeight)
    store()
  }
  paper.onscroll = () => {
    if (!query.value.trim()) {
      fraction = paper.scrollTop / Math.max(1, paper.scrollHeight - paper.clientHeight)
      store()
    }
  }
  sel.onchange = () => render(+sel.value)
  prev.onclick = () => render(section - 1)
  next.onclick = () => render(section + 1)
  query.oninput = () => {
    const term = query.value.trim().toLowerCase()
    if (!term) {
      render(section, fraction)
      return
    }
    article.replaceChildren(create('h2', 'Passages'))
    prev.disabled = next.disabled = true
    let count = 0
    data.forEach((s, i) =>
      s.blocks.forEach((block, j) => {
        if (typeof block !== 'string') return
        const pos = block.toLowerCase().indexOf(term)
        if (pos < 0) return
        count++
        if (count > 100) return
        const b = create('button')
        b.className = 'passage'
        b.append(
          create('b', s.title),
          (pos > 70 ? '…' : '') + block.substring(Math.max(0, pos - 70), pos),
          create('mark', block.substr(pos, term.length)),
          block.substr(pos + term.length, 105) +
            (pos + term.length + 105 < block.length ? '…' : ''),
        )
        b.onclick = () => {
          render(i)
          const target = article.children[j + 2]
          target.scrollIntoView({ block: 'center' })
          target.classList.add('matched')
        }
        article.append(b)
      }),
    )
    paper.scrollTop = 0
    status.textContent =
      count > 100 ? `First 100 of ${count}` : `${count} match${count === 1 ? '' : 'es'}`
    if (!count) article.append(create('p', 'Try another term or an older spelling.'))
  }
  render(section, fraction)
}
