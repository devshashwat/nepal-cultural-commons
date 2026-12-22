import { checkBook } from './safety.js'
import { openTool } from './dialogs.js?v=secure1'
import { readBook } from './viewer.js?v=secure1'
import { showScan } from './scan.js?v=secure2'

const base = new URL('./', import.meta.url)
// Preserve old hash links and give the shelf and each edition crawlable URLs.
export function currentRoute() {
  if (location.hash) return location.hash
  const shelf = new URL('books/', base).pathname
  if (location.pathname.startsWith(shelf)) {
    const slug = location.pathname.slice(shelf.length).split('/')[0]
    return slug && slug !== 'index.html' ? '#entry/book-' + slug : '#books'
  }
  return '#explore'
}
export function routeURL(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#')) throw new TypeError('Invalid route')
  if (hash === '#books') return new URL('books/', base).href
  if (/^#entry\/book-[a-zA-Z0-9-]+$/.test(hash))
    return new URL('books/' + hash.slice(12) + '/', base).href
  return new URL(hash, base).href
}
export function shareURL(r) {
  if (r?.category === 'book') return new URL('books/' + r.id.slice(5) + '/', base).href
  return r ? routeURL('#entry/' + r.id) : base.href
}
export function readVolume(r, icon) {
  checkBook(r)
  if (r.text) return readBook(r)
  const reader = document.querySelector('#reader')
  reader.classList.add('facsimile')
  reader.innerHTML = `<div class="volumeTop"><strong></strong><a target="_blank" rel="noopener noreferrer" class="readerSource">Source ${icon('arrow-up-right', 16)}</a><button aria-label="Close reader" autofocus>${icon('x', 22)}</button></div><div class="scanArea"></div>`
  const head = reader.querySelector('.volumeTop')
  head.querySelector('strong').textContent = r.title
  head.querySelector('button').onclick = () => reader.close()
  head.querySelector('a').href = r.readUrl.startsWith('https://zenodo.org/api/')
    ? r.sources[0].url
    : r.readUrl
  openTool(reader)
  reader.addEventListener(
    'close',
    () => {
      reader.classList.remove('facsimile')
      if (!reader.open) reader.replaceChildren()
    },
    { once: true },
  )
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
    reader.querySelector('.scanArea').append(frame, loading)
  } else showScan(reader, r, icon)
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
