import { checkBook } from './safety.js'
import { openTool } from './dialogs.js?v=notes1'
import { readBook } from './viewer.js?v=3'
import { showScan } from './scan.js?v=books1'
import { arrangeBooks, readingTools } from './books.js?v=1'

const base = new URL('./', import.meta.url)
// Preserve old hash links and give the shelf and each edition crawlable URLs.
export function currentRoute() {
  if (location.hash) return location.hash
  if (location.pathname === new URL('collections/', base).pathname) return '#collections'
  if (location.pathname === new URL('communities/', base).pathname) {
    const id = new URLSearchParams(location.search).get('group')
    return id && /^[a-z0-9-]+$/.test(id) ? '#communities/' + id : '#communities'
  }
  if (location.pathname === new URL('readings/', base).pathname) {
    const name = new URLSearchParams(location.search).get('community')
    return name && /^[a-z-]+$/.test(name) ? '#readings/' + name : '#readings'
  }
  const shelf = new URL('books/', base).pathname
  if (location.pathname.startsWith(shelf)) {
    const slug = location.pathname.slice(shelf.length).split('/')[0]
    return slug && slug !== 'index.html' ? '#entry/book-' + slug : '#books'
  }
  return '#explore'
}
export function routeURL(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#')) throw new TypeError('Invalid route')
  if (hash === '#collections' || hash.startsWith('#collections?'))
    return new URL('collections/' + hash.slice(12), base).href
  if (hash === '#communities') return new URL('communities/', base).href
  if (/^#communities\/[a-z0-9-]+$/.test(hash))
    return new URL('communities/?group=' + hash.slice(13), base).href
  if (hash === '#books') return new URL('books/', base).href
  if (hash === '#readings') return new URL('readings/', base).href
  if (/^#readings\/[a-z-]+$/.test(hash))
    return new URL('readings/?community=' + hash.slice(10), base).href
  if (/^#entry\/book-[a-zA-Z0-9-]+$/.test(hash))
    return new URL('books/' + hash.slice(12) + '/', base).href
  return new URL(hash, base).href
}
export function shareURL(r) {
  if (r?.category === 'book') return new URL('books/' + r.id.slice(5) + '/', base).href
  return r ? routeURL('#entry/' + r.id) : base.href
}
export function scanURL(r, n) {
  if (!Number.isSafeInteger(n) || n < 1 || !r.scan || n > r.scan.pages)
    throw new RangeError('Unknown scan')
  return shareURL(r) + '?scan=' + n
}
// Read the same per-edition positions as the readers. Legacy saves have no timestamp.
export function readingPosition(book) {
  if (!book.scan && !book.text) return null
  let saved
  try {
    saved = JSON.parse(localStorage.getItem('nepal.read.' + book.id))
  } catch {
    return null
  }
  if (!saved) return null
  const { page, section, fraction, updatedAt } = saved
  const time = Number.isSafeInteger(updatedAt) && updatedAt > 0 ? updatedAt : 0
  if (book.scan && Number.isSafeInteger(page) && page > 1 && page <= book.scan.pages)
    return { time, label: `Scan ${page} of ${book.scan.pages}`, page }
  if (
    book.text &&
    Number.isSafeInteger(section) &&
    section >= 0 &&
    (section > 0 || (Number.isFinite(fraction) && fraction > 0 && fraction <= 1))
  )
    return { time, label: `Section ${section + 1}` }
  return null
}

export function refreshShelf(books) {
  const shelf = document.querySelector('#resumeShelf')
  if (!shelf) return
  const positions = books
    .map((book) => ({ book, position: readingPosition(book) }))
    .filter(({ position }) => position)
    .sort((a, b) => b.position.time - a.position.time)
  arrangeBooks(shelf, books, positions)
  shelf.hidden = !positions.length
  shelf.querySelector('small').textContent = `(${positions.length})`
  const row = shelf.querySelector('div')
  // Keep each button so closing a book can return focus to the same title.
  const existing = new Map([...row.children].map((button) => [button.dataset.read, button]))
  for (const { book, position } of positions) {
    let button = existing.get(book.id)
    if (!button) {
      button = document.createElement('button')
      button.dataset.read = book.id
      button.innerHTML = '<img alt="" loading="lazy"><span><strong></strong><small></small></span>'
      button.querySelector('img').src = book.cover.file
      button.querySelector('strong').textContent = book.title
      if (book.scan) {
        const meter = document.createElement('progress')
        meter.max = book.scan.pages
        meter.setAttribute('aria-hidden', 'true')
        button.append(meter)
      }
    }
    button.querySelector('small').textContent = position.label
    if (book.scan) button.querySelector('progress').value = position.page
    button.title = book.title
    row.append(button)
    existing.delete(book.id)
  }
  for (const button of existing.values()) button.remove()
  row.scrollTop = 0
}

export function readVolume(r, icon, startScan, passage, host) {
  checkBook(r)
  const target = host || document.querySelector('#reader')
  const isModal = !host
  target.classList.remove('readingFocus', 'facsimile')
  delete target.dataset.tone
  if (r.text) {
    const reading = readBook(r, passage, target)
    readingTools(target, r)
    return reading
  }
  target.classList.add('facsimile')
  target.innerHTML = `<div class="volumeTop"><strong></strong><a target="_blank" rel="noopener noreferrer" class="readerSource">Source ${icon('arrow-up-right', 16)}</a>${isModal ? '' : `<button type="button" class="popReader" data-fullscreen-reader aria-label="Open reader fullscreen">${icon('focus', 17)} Fullscreen</button>`}<button type="button" class="closeReader" aria-label="Close reader" ${isModal ? 'autofocus' : ''}>${icon('x', 22)}</button></div><div class="scanArea"></div>`
  const head = target.querySelector('.volumeTop')
  head.querySelector('strong').textContent = r.title
  head.querySelector('.closeReader').onclick = () =>
    isModal ? target.close() : target.onCloseReader?.()
  if (!isModal) head.querySelector('.popReader').onclick = () => target.onFullscreenReader?.()
  head.querySelector('a').href = r.readUrl.startsWith('https://zenodo.org/api/')
    ? r.sources[0].url
    : r.readUrl
  if (isModal) openTool(target, startScan ? scanURL(r, startScan) : undefined)
  target.addEventListener('close', function cleanup() {
    // A fast Forward can reopen the reader before the previous close event fires.
    if (isModal && target.open && head.isConnected) return
    target.removeEventListener('close', cleanup)
    if (isModal && target.open) return
    target.classList.remove('facsimile')
    target.replaceChildren()
  })
  if (r.frame) {
    const frame = document.createElement('iframe')
    // UC Press supplies static HTML with native chapter links. Keep third-party scripts off.
    frame.setAttribute('sandbox', '')
    const loading = document.createElement('div')
    loading.className = 'scanStatus'
    loading.setAttribute('role', 'status')
    loading.textContent = 'Opening the UC Press edition…'
    frame.onload = () => loading.remove()
    frame.referrerPolicy = 'no-referrer'
    frame.src = r.frame + '#main-content'
    frame.title = r.title + ' · University of California Press'
    target.querySelector('.scanArea').append(frame, loading)
  } else {
    readingTools(target, r)
    showScan(target, r, icon, startScan)
  }
}

export function shareDialog(target, icon) {
  const book = target?.category === 'book'
  const url = book ? shareURL(target) : target === 'books' ? routeURL('#books') : base.href
  const title = book
    ? target.title + ' · Nepal Archive'
    : target === 'books'
      ? 'Books on Nepal · Anthropology, ethnicity and history'
      : 'Nepal Archive · History and culture of Nepal'
  const dialog = document.querySelector('#sharing')
  dialog.innerHTML = `<button class="close" aria-label="Close sharing" autofocus>${icon('x', 22)}</button>
 <h2>Share ${book ? 'this book' : target === 'books' ? 'the library' : 'Nepal Archive'}</h2>
 <div class="shareOptions"><a target="_blank" rel="noopener noreferrer" class="xShare">Post on X ${icon('arrow-up-right', 17)}</a>
 <a target="_blank" rel="noopener noreferrer" class="liShare">Share on LinkedIn ${icon('arrow-up-right', 17)}</a>
 <button class="copyShare">${icon('link-2', 18)} Copy link</button></div>
 <input aria-label="Shareable link" readonly>`
  dialog.querySelector('.close').onclick = () => dialog.close()
  dialog.querySelector('.xShare').href =
    'https://twitter.com/intent/tweet?' + new URLSearchParams({ text: title, url })
  dialog.querySelector('.liShare').href =
    'https://www.linkedin.com/sharing/share-offsite/?' + new URLSearchParams({ url })
  const input = dialog.querySelector('input')
  input.value = url
  input.onclick = () => input.select()
  dialog.querySelector('.copyShare').onclick = async (e) => {
    const b = e.currentTarget
    try {
      await navigator.clipboard.writeText(url)
      b.textContent = 'Link copied'
    } catch {
      input.select()
    }
  }
  openTool(dialog)
}
