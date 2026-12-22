// Fetch only the ranges needed for the open page. Some collection servers allow
// Range requests but do not expose Accept-Ranges to cross-origin JavaScript.
const resources = new URL('./assets/pdfjs/', import.meta.url).href
const lib = async () => {
  const engine = await import('./assets/pdfjs/pdf.js')
  engine.GlobalWorkerOptions.workerSrc = resources + 'pdf.worker.js'
  return engine
}
const chunk = 256 * 1024
async function request(url, signal, begin, end) {
  let last
  for (let attempt = 0; attempt < 2; attempt++) {
    signal.throwIfAborted()
    const controller = new AbortController()
    const stop = () => controller.abort()
    signal.addEventListener('abort', stop, { once: true })
    const timer = setTimeout(stop, 30000)
    try {
      const response = await fetch(url, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
        headers: end ? { Range: `bytes=${begin}-${end - 1}` } : {},
      })
      if (!response.ok) throw Error('File status ' + response.status)
      const data = new Uint8Array(await response.arrayBuffer())
      if (response.status === 206 && data.length !== end - begin) throw Error('Short response')
      if (begin === 0 && !new TextDecoder().decode(data.slice(0, 1024)).includes('%PDF-'))
        throw Error('Not a PDF')
      return { data, whole: response.status === 200 }
    } catch (err) {
      last = err
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', stop)
    }
  }
  throw last
}

export async function openPdf(scan, signal, fail) {
  const url = new URL(scan.url, document.baseURI).href
  const [pdf, { data, whole }] = await Promise.all([
    lib(),
    request(url, signal, 0, scan.size > 2 * 1024 * 1024 ? chunk : undefined),
  ])
  signal.throwIfAborted()
  class Ranges extends pdf.PDFDataRangeTransport {
    async requestDataRange(begin, end) {
      try {
        const reply = await request(url, signal, begin, end)
        if (signal.aborted) return
        this.onDataRange(begin, reply.whole ? reply.data.slice(begin, end) : reply.data)
      } catch (error) {
        if (!signal.aborted) fail(error)
      }
    }
  }
  const task = pdf.getDocument({
    ...(whole
      ? { data }
      : {
          range: new Ranges(scan.size, data, true),
          rangeChunkSize: chunk,
          disableAutoFetch: true,
          disableStream: true,
        }),
    cMapUrl: resources + 'cmaps/',
    cMapPacked: true,
    standardFontDataUrl: resources + 'standard_fonts/',
    wasmUrl: resources + 'wasm/',
    iccUrl: resources + 'iccs/',
    isEvalSupported: false,
    enableXfa: false,
    stopAtErrors: false,
    verbosity: 0,
  })
  signal.addEventListener(
    'abort',
    () => {
      task.destroy().catch(() => {})
    },
    { once: true },
  )
  return task.promise
}

const clamp = (v, min, max) => Math.max(min, Math.min(v, max))
export async function showScan(reader, r, icons) {
  const scan = r.scan
  const key = 'nepal.read.' + r.id
  const $ = (s) => reader.querySelector(s)
  const controller = new AbortController()
  const { signal } = controller
  let doc,
    renderTask,
    timer,
    resizeTimer,
    requestId = 0,
    // Start at the first identified cover or title page after blank flyleaves.
    pageNumber = scan.startPage || r.cover?.page || 1,
    zoom = 1,
    currentPage
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (Number.isInteger(saved?.page)) pageNumber = clamp(saved.page, 1, scan.pages)
    if (Number.isFinite(saved?.zoom)) zoom = clamp(saved.zoom, 1, 3.5)
  } catch {}
  const source = $('.readerSource')
  const host = $('.scanArea')
  host.innerHTML = `<div class="scanTools">
 <button data-decrease aria-label="Zoom out">−</button><button data-fit title="Fit page width" aria-label="Fit page width">100%</button><button data-increase aria-label="Zoom in">+</button>
 <span class="divider"></span>
 <button data-first title="First page" aria-label="First page">${icons('book-open', 18)}<span>First page</span></button>
 <small></small></div>
 <div class="scanFrame" tabindex="0" role="region" aria-label="Scanned page"></div>
 <div class="scanStatus" role="status"></div>
 <div class="pager">
 <button data-prev aria-label="Previous page">${icons('chevron-left', 20)}<span>Previous</span></button>
 <form><label>Page <input type="text" maxlength="5" inputmode="numeric" aria-label="Go to page" enterkeyhint="go"></label><span></span></form>
 <button data-next aria-label="Next page"><span>Next</span>${icons('chevron-right', 20)}</button></div>`
  const frame = $('.scanFrame'),
    status = $('.scanStatus'),
    input = $('.pager input')
  const prev = $('[data-prev]'),
    next = $('[data-next]'),
    minus = $('[data-decrease]'),
    plus = $('[data-increase]'),
    first = $('[data-first]'),
    fit = $('[data-fit]')
  const controls = [prev, next, minus, plus, fit, input, first]
  const lock = () => controls.forEach((control) => (control.disabled = true))
  lock()
  const refresh = () => {
    input.value = pageNumber
    $('.pager form>span').textContent = 'of ' + scan.pages
    prev.disabled = first.disabled = pageNumber <= 1
    next.disabled = pageNumber >= scan.pages
    plus.disabled = zoom >= 3.5
    minus.disabled = zoom <= 1
    fit.textContent = Math.round(zoom * 100) + '%'
    fit.disabled = input.disabled = false
  }
  const loading = (label) => {
    status.hidden = false
    status.textContent = label
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (!status.hidden) status.textContent = 'Still loading. You can also open the source above.'
    }, 10000)
  }
  const dispose = () => {
    clearTimeout(timer)
    clearTimeout(resizeTimer)
    requestId++
    renderTask?.cancel()
    controller.abort()
  }
  const fail = () => {
    if (signal.aborted) return
    lock()
    dispose()
    frame.replaceChildren()
    status.hidden = false
    status.textContent = 'This scan could not load. '
    const again = document.createElement('button')
    again.textContent = 'Retry'
    again.onclick = () => showScan(reader, r, icons)
    const direct = source.cloneNode(true)
    direct.textContent = 'Open source edition'
    status.append(again, direct)
  }
  let lastWidth = frame.clientWidth
  const observer = new ResizeObserver(() => {
    if (!doc || signal.aborted || frame.clientWidth === lastWidth) return
    lastWidth = frame.clientWidth
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => draw(pageNumber, true), 160)
  })
  reader.addEventListener(
    'close',
    () => {
      observer.disconnect()
      dispose()
    },
    { once: true },
  )
  signal.addEventListener('abort', () => observer.disconnect())
  $('.scanTools small').textContent = scan.url.includes('archivenepal.s3.')
    ? 'Digital Himalaya'
    : scan.url.startsWith('https:')
      ? 'Zenodo'
      : 'Nepal Archive'
  loading('Opening the scan…')
  async function draw(n, keep = false) {
    if (!doc || signal.aborted) return
    n = clamp(n, 1, doc.numPages)
    const id = ++requestId
    renderTask?.cancel()
    const top = frame.scrollTop / Math.max(1, frame.scrollHeight)
    const mid = (frame.scrollLeft + frame.clientWidth / 2) / Math.max(frame.scrollWidth, 1)
    loading('Loading page ' + n + '…')
    pageNumber = n
    refresh()
    try {
      const p = await doc.getPage(n)
      if (id !== requestId || signal.aborted) return
      const natural = p.getViewport({ scale: 1 })
      const width = Math.floor(Math.min(frame.clientWidth - 12, 920) * zoom)
      const height = (width * natural.height) / natural.width
      // Cap pixel memory on phones and use independent canvases for rapid turns.
      const ratio = Math.min(
        2.5,
        Math.max(window.devicePixelRatio, 1.4),
        Math.sqrt(7200000 / (width * height)),
        8000 / height,
        8000 / width,
      )
      const canvas = document.createElement('canvas')
      const viewport = p.getViewport({ scale: (width / natural.width) * ratio })
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      canvas.style.width = width + 'px'
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', r.title + ', scan ' + n + ' of ' + doc.numPages)
      renderTask = p.render({ canvas, viewport, background: 'white', annotationMode: 0 })
      await renderTask.promise
      if (id !== requestId || signal.aborted) return
      renderTask = null
      if (currentPage && currentPage !== p) currentPage.cleanup()
      currentPage = p
      frame.replaceChildren(canvas)
      frame.scrollTop = keep ? frame.scrollHeight * top : 0
      frame.scrollLeft = keep ? mid * frame.scrollWidth - frame.clientWidth / 2 : 0
      clearTimeout(timer)
      status.hidden = true
      try {
        localStorage.setItem(key, JSON.stringify({ page: n, zoom }))
      } catch {}
      const text = await p.getTextContent().catch(() => null)
      if (text && id === requestId) {
        const transcript = document.createElement('p')
        transcript.className = 'screenText'
        transcript.textContent = text.items.map((s) => s.str).join(' ')
        frame.append(transcript)
      }
    } catch (err) {
      if (id === requestId && !signal.aborted) fail()
    }
  }
  const changeZoom = (x) => {
    zoom = clamp(x, 1, 3.5)
    draw(pageNumber, true)
  }
  minus.onclick = () => changeZoom(zoom - 0.5)
  plus.onclick = () => changeZoom(zoom + 0.5)
  fit.onclick = () => changeZoom(1)
  first.onclick = () => draw(1)
  prev.onclick = () => draw(pageNumber - 1)
  next.onclick = () => draw(pageNumber + 1)
  $('.pager form').onsubmit = (e) => {
    e.preventDefault()
    const n = Number(input.value.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966))
    if (Number.isInteger(n) && n > 0) draw(n)
    input.value = pageNumber
    input.blur()
  }
  input.onfocus = () => input.select()
  input.onblur = () => {
    input.value = pageNumber
  }
  frame.ondblclick = () => changeZoom(zoom === 1 ? 2 : 1)
  reader.addEventListener(
    'keydown',
    (e) => {
      if (e.target === input || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'ArrowLeft' && zoom === 1) prev.click()
      else if (e.key === 'ArrowRight' && zoom === 1) next.click()
      else if (e.key === '+' || e.key === '=') plus.click()
      else if (e.key === '-') minus.click()
      else if (e.key === '0') fit.click()
      else return
      e.preventDefault()
    },
    { signal },
  )
  try {
    doc = await openPdf(scan, signal, fail)
    if (signal.aborted) return
    scan.pages = doc.numPages
    observer.observe(frame)
    await draw(pageNumber)
  } catch (err) {
    fail()
  }
}
