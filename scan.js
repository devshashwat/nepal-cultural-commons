import { checkScan, chunkSize as chunk } from './safety.js'
import { playMotion } from './motion.js?v=1'
// Fetch only the ranges needed for the open page. Some collection servers allow
// Range requests but do not expose Accept-Ranges to cross-origin JavaScript.
const resources = new URL('./assets/pdfjs/', import.meta.url).href
const lib = async () => {
  const engine = await import('./assets/pdfjs/pdf.js')
  engine.GlobalWorkerOptions.workerSrc = resources + 'pdf.worker.js'
  return engine
}
class ChangedEdition extends Error {}
let manifest

async function getManifest() {
  // Share a single in-flight request across books. A failed download can be retried.
  manifest ??= fetch(new URL('./data/scan-checks.json?v=notes1', import.meta.url), {
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  })
    .then((response) => {
      if (!response.ok) throw Error('Cannot load edition checksums')
      return response.json()
    })
    .catch((error) => {
      manifest = undefined
      throw error
    })
  return manifest
}

// A remote server might ignore Range or omit Content-Length. Check the stream
// length as it arrives and verify each requested block before giving it to PDF.js.
async function verifiedBytes(response, expected, first, hashes, signal) {
  const declared = response.headers.get('content-length')
  if (declared && Number(declared) !== expected) throw new ChangedEdition()
  const stream = response.body.getReader()
  const data = new Uint8Array(expected)
  let length = 0
  try {
    while (true) {
      const { done, value } = await stream.read()
      if (done) break
      if (value.length > expected - length) throw new ChangedEdition()
      data.set(value, length)
      length += value.length
    }
  } finally {
    if (length !== expected) await stream.cancel().catch(() => {})
  }
  if (length !== expected) throw Error('Incomplete download')
  for (let i = 0; i < length; i += chunk) {
    signal.throwIfAborted()
    const hash = await crypto.subtle.digest('SHA-256', data.subarray(i, i + chunk))
    const encoded = btoa(String.fromCharCode(...new Uint8Array(hash)))
    if (encoded !== hashes[(first + i) / chunk]) throw new ChangedEdition()
  }
  return data
}

async function request(scan, signal, begin, end) {
  const url = new URL(scan.url, import.meta.url)
  if (scan.url.startsWith('library/')) url.searchParams.set('bytes', String(scan.size))
  const hashes = (await getManifest())[scan.url]
  if (!Array.isArray(hashes) || hashes.length !== Math.ceil(scan.size / chunk))
    throw new ChangedEdition()
  if (
    !Number.isSafeInteger(begin) ||
    begin < 0 ||
    begin % chunk !== 0 ||
    (end !== undefined && (!Number.isSafeInteger(end) || end <= begin || end > scan.size))
  )
    throw Error('Invalid scan range')
  let last
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 1200))
    signal.throwIfAborted()
    const controller = new AbortController()
    const stop = () => controller.abort()
    signal.addEventListener('abort', stop, { once: true })
    const timer = setTimeout(stop, 30000)
    try {
      const response = await fetch(url, {
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
        headers: end ? { Range: `bytes=${begin}-${end - 1}` } : {},
      })
      const whole = response.status === 200
      if (!whole && (response.status !== 206 || !end)) throw Error('File status ' + response.status)
      const expected = whole ? scan.size : end - begin
      if (whole && scan.size > 64 * 1024 ** 2) throw Error('Large scans require range requests')
      const data = await verifiedBytes(response, expected, whole ? 0 : begin, hashes, signal)
      return { data, whole }
    } catch (err) {
      if (err instanceof ChangedEdition) throw err
      last = err
    } finally {
      controller.abort()
      clearTimeout(timer)
      signal.removeEventListener('abort', stop)
    }
  }
  throw last
}

export async function openPdf(scan, signal, fail) {
  checkScan(scan)
  const [pdf, { data, whole }] = await Promise.all([
    lib(),
    request(scan, signal, 0, scan.size > 2 * 1024 * 1024 ? chunk : undefined),
  ])
  signal.throwIfAborted()
  class Ranges extends pdf.PDFDataRangeTransport {
    async requestDataRange(begin, end) {
      try {
        const reply = await request(scan, signal, begin, end)
        if (signal.aborted) return
        this.onDataRange(begin, reply.whole ? reply.data.slice(begin, end) : reply.data)
      } catch (error) {
        if (!signal.aborted) fail(error)
      }
    }
  }
  const worker = new pdf.PDFWorker({ verbosity: 0 })
  const task = pdf.getDocument({
    worker,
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
    canvasMaxAreaInBytes: 64 * 1024 ** 2,
    enableXfa: false,
    stopAtErrors: false,
    verbosity: 0,
  })
  let doc
  const canceled = new Promise((_, reject) => {
    signal.addEventListener(
      'abort',
      () => {
        // During setup PDF.js can still be waiting for a canceled byte range.
        // Stop this reader's worker directly, as the document won't resolve.
        if (!doc) {
          worker.destroy()
          reject(signal.reason)
          return
        }
        task.destroy().catch(() => {}).finally(() => worker.destroy())
      },
      { once: true },
    )
  })
  doc = await Promise.race([task.promise, canceled])
  if (doc.numPages !== scan.pages) throw new ChangedEdition()
  return doc
}

const clamp = (v, min, max) => Math.max(min, Math.min(v, max))
export async function showScan(reader, r, icons, startScan) {
  const scan = r.scan
  // A licensed single-page extract opens locally. Only fetch the rest of the
  // source edition if the reader decides to move beyond that page.
  const copy = r.pageCopies?.[startScan]
  let inCopy = Boolean(copy)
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
    pageNumber = startScan || scan.startPage || r.cover?.page || 1,
    zoom = 1,
    wholePage = false,
    currentPage
  try {
    const saved = !startScan && JSON.parse(localStorage.getItem(key))
    if (Number.isInteger(saved?.page)) pageNumber = clamp(saved.page, 1, scan.pages)
    if (Number.isFinite(saved?.zoom)) zoom = clamp(saved.zoom, 1, 3.5)
    wholePage = saved?.wholePage === true
  } catch {}
  const source = $('.readerSource')
  const provider = scan.url.startsWith('library/')
    ? 'The Nepal Archive'
    : scan.url.startsWith('https://zenodo.org/')
      ? 'Zenodo'
      : 'Digital Himalaya'
  const host = $('.scanArea')
  host.innerHTML = `<div class="scanTools">
 <button data-decrease aria-label="Zoom out">−</button><button data-fit title="Fit page width" aria-label="Fit page width">100%</button><button data-increase aria-label="Zoom in">+</button>
 <button data-whole title="Fit entire page" aria-label="Fit entire page" aria-pressed="false"><svg class="icon" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="1.5"/><path d="M9 7h6m-6 4h6m-6 4h3"/></svg><span>Fit page</span></button>
 <span class="divider"></span>
 <button data-first title="First page" aria-label="First page">${icons('book-open', 18)}<span>First page</span></button>
 <small></small></div>
 <div class="scanFrame" tabindex="0" role="region" aria-label="Scanned page"></div>
 <div class="scanStatus" role="status"></div>
 <div class="pager">
 <button data-prev aria-label="Previous page">${icons('chevron-left', 20)}<span>Previous</span></button>
 <form><label>Page <input type="text" maxlength="5" inputmode="numeric" aria-label="Go to page" enterkeyhint="go"></label><span></span></form>
 <button data-next aria-label="Next page"><span>Next</span>${icons('chevron-right', 20)}</button>
 <input class="pageSlider" type="range" min="1" aria-label="Browse scans"></div>`
  const frame = $('.scanFrame'),
    status = $('.scanStatus'),
    input = $('.pager form input')
  const prev = $('[data-prev]'),
    next = $('[data-next]'),
    minus = $('[data-decrease]'),
    plus = $('[data-increase]'),
    first = $('[data-first]'),
    fit = $('[data-fit]'),
    full = $('[data-whole]'),
    slider = $('.pageSlider')
  slider.max = scan.pages
  const controls = [prev, next, minus, plus, fit, full, input, first, slider]
  const updateSlider = () => {
    const page = Number(slider.value)
    slider.style.setProperty('--page', ((page - 1) / Math.max(1, scan.pages - 1)) * 100 + '%')
    slider.setAttribute('aria-valuetext', `Page ${page} of ${scan.pages}`)
    input.value = page
  }
  const lock = () => controls.forEach((control) => (control.disabled = true))
  lock()
  const refresh = () => {
    slider.value = pageNumber
    updateSlider()
    $('.pager form>span').textContent = 'of ' + scan.pages
    prev.disabled = first.disabled = pageNumber <= 1
    next.disabled = pageNumber >= scan.pages
    plus.disabled = zoom >= 3.5
    minus.disabled = zoom <= 1
    fit.textContent = wholePage ? 'Width' : Math.round(zoom * 100) + '%'
    full.setAttribute('aria-pressed', String(wholePage))
    fit.disabled = full.disabled = slider.disabled = input.disabled = false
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
  const fail = (error) => {
    if (signal.aborted) return
    lock()
    dispose()
    frame.replaceChildren()
    status.hidden = false
    const mismatch = error instanceof ChangedEdition
    if (mismatch) source.href = r.sources[0].url
    status.textContent = mismatch
      ? 'This file does not match the archived edition. Reading stopped. '
      : 'Could not load scan ' +
        pageNumber +
        ' from ' +
        (inCopy ? 'The Nepal Archive' : provider) +
        '. '
    const again = document.createElement('button')
    again.textContent = copy && !inCopy ? 'Return to scan ' + startScan : 'Retry'
    again.onclick = () => showScan(reader, r, icons, startScan)
    const direct = source.cloneNode(true)
    direct.textContent = mismatch ? 'View source record' : 'Open source edition'
    status.append(again, direct)
  }
  let lastWidth = frame.clientWidth, lastHeight = frame.clientHeight
  const observer = new ResizeObserver(() => {
    if (!doc || signal.aborted) return
    if (frame.clientWidth === lastWidth && (!wholePage || frame.clientHeight === lastHeight)) return
    lastWidth = frame.clientWidth
    lastHeight = frame.clientHeight
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => draw(pageNumber, true), 160)
  })
  reader.addEventListener('close', function cleanup() {
    if (reader.open && host.isConnected) return
    reader.removeEventListener('close', cleanup)
    dispose()
  })
  signal.addEventListener('abort', () => observer.disconnect())
  $('.scanTools small').textContent = copy
    ? 'Page copy · CC BY 4.0'
    : startScan
      ? 'Cited scan ' + startScan + ' · ' + provider
      : provider
  loading('Opening the scan…')
  async function draw(n, keep = false) {
    if (!doc || signal.aborted) return
    n = clamp(n, 1, scan.pages)
    const id = ++requestId
    renderTask?.cancel()
    const top = frame.scrollTop / Math.max(1, frame.scrollHeight)
    const mid = (frame.scrollLeft + frame.clientWidth / 2) / Math.max(frame.scrollWidth, 1)
    loading('Loading page ' + n + '…')
    const direction = Math.sign(n - pageNumber)
    pageNumber = n
    refresh()
    try {
      if (inCopy && n !== startScan) {
        inCopy = false
        lock()
        doc = null
        $('.scanTools small').textContent = provider
        loading('Opening the full edition from ' + provider + '…')
        doc = await openPdf(scan, signal, fail)
        if (signal.aborted) return
        refresh()
      }
      const p = await doc.getPage(inCopy ? 1 : n)
      if (id !== requestId || signal.aborted) return
      const natural = p.getViewport({ scale: 1 })
      const available = Math.min(frame.clientWidth - 12, 920)
      const fitHeight = (frame.clientHeight - 20) * natural.width / natural.height
      const width = Math.max(1, Math.floor(wholePage ? Math.min(available, fitHeight) : available * zoom))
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
      canvas.setAttribute('aria-label', r.title + ', scan ' + n + ' of ' + scan.pages)
      renderTask = p.render({ canvas, viewport, background: 'white', annotationMode: 0 })
      await renderTask.promise
      if (id !== requestId || signal.aborted) return
      renderTask = null
      if (currentPage && currentPage !== p) currentPage.cleanup()
      currentPage = p
      frame.replaceChildren(canvas)
      frame.scrollTop = keep ? frame.scrollHeight * top : 0
      frame.scrollLeft = keep ? mid * frame.scrollWidth - frame.clientWidth / 2 : 0
      // Only move the viewport. A zoomed scan can be many screens tall.
      if (!keep) playMotion(frame, [
        { opacity: .64, transform: `translateX(${direction * 8}px)` },
        { opacity: 1, transform: 'none' },
      ], { duration: 205 }, 'scan-page')
      clearTimeout(timer)
      status.hidden = true
      try {
        if (!startScan) localStorage.setItem(key, JSON.stringify({ page: n, zoom, wholePage, updatedAt: Date.now() }))
      } catch {}
      const text = await p.getTextContent().catch(() => null)
      if (text && id === requestId) {
        const transcript = document.createElement('p')
        transcript.className = 'screenText'
        transcript.textContent = text.items.map((s) => s.str).join(' ')
        frame.append(transcript)
      }
    } catch (err) {
      if (id === requestId && !signal.aborted) fail(err)
    }
  }
  const changeZoom = (x) => {
    wholePage = false
    zoom = clamp(x, 1, 3.5)
    draw(pageNumber, true)
  }
  minus.onclick = () => changeZoom(zoom - 0.5)
  plus.onclick = () => changeZoom(wholePage ? 1 : zoom + 0.5)
  full.onclick = () => {
    wholePage = !wholePage
    zoom = 1
    draw(pageNumber, true)
  }
  // Preview the destination while dragging. Fetch only the committed page.
  slider.oninput = updateSlider
  slider.onchange = () => draw(Number(slider.value))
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
  frame.ondblclick = () => changeZoom(!wholePage && zoom === 1 ? 2 : 1)
  reader.addEventListener(
    'keydown',
    (e) => {
      if (e.target === input || e.target === slider || e.ctrlKey || e.metaKey || e.altKey) return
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
    doc = await openPdf(copy || scan, signal, fail)
    if (signal.aborted) return
    observer.observe(frame)
    await draw(pageNumber)
  } catch (err) {
    fail(err)
  }
}
