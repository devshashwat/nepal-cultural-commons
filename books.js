import { playMotion } from './motion.js?v=1'

const icon = (name, size = 18) =>
  `<svg aria-hidden="true" class="icon" width="${size}" height="${size}"><use href="assets/icons.svg?v=bento3#${name}"/></svg>`

// Preferences last for the current visit. Reading positions stay with each
// edition and use the same local storage keys as before.
const papers = ['paper', 'sepia', 'night']
let tone = null
export function readingTools(reader, book) {
  const text = Boolean(book.text)
  const header = reader.querySelector(text ? '.readerhead' : '.volumeTop')
  const tools = document.createElement('div')
  tools.className = 'readingTools'
  const focus = document.createElement('button')
  focus.title = 'Focus mode (F)'
  focus.setAttribute('aria-label', 'Focus mode')
  focus.setAttribute('aria-pressed', 'false')
  focus.innerHTML = icon('focus', 20)
  if (text) {
    reader.querySelector('input').title = 'Find in book (/)'
    reader.querySelector('#progress button:first-of-type').title = 'Previous section (←)'
    reader.querySelector('#progress button:last-of-type').title = 'Next section (→)'
    const theme = document.createElement('button')
    theme.className = 'readingTone'
    const currentTone = () =>
      tone !== null ? tone : document.documentElement.dataset.resolvedTheme === 'dark' ? 2 : 0
    const setPaper = () => {
      const idx = currentTone()
      reader.dataset.tone = papers[idx]
      theme.title = `Switch to ${papers[(idx + 1) % papers.length]} · current theme: ${papers[idx]}`
      theme.setAttribute('aria-label', theme.title)
    }
    theme.onclick = () => {
      tone = (currentTone() + 1) % papers.length
      setPaper()
    }
    setPaper()
    tools.append(theme)
  }
  tools.append(focus)
  if (text) header.append(tools)
  else header.querySelector('button').before(tools)
  const setFocus = (active) => {
    if (reader.classList.contains('readingFocus') === active) return
    reader.classList.toggle('readingFocus', active)
    playMotion(header, [
      {opacity: .6, translate: '0 -4px'},
      {opacity: 1, translate: 'none'},
    ], {duration: 190}, 'focus')
    focus.setAttribute('aria-pressed', String(active))
  }
  focus.onclick = () => setFocus(!reader.classList.contains('readingFocus'))
  const onKey = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || !header.isConnected) return
    if (e.target.matches('input, select, textarea')) return
    if (e.key.toLowerCase() === 'f' && !e.repeat) {
      focus.click()
      focus.focus({ preventScroll: true })
    }
    if (!text) return
    // Unhide the search field before the reader handles its "/" shortcut.
    if (e.key === '/') setFocus(false)
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    if (e.shiftKey || e.target.closest('.tabular') || reader.querySelector('.search-mode')) return
    const direction = e.key === 'ArrowRight' ? 'last' : 'first'
    const button = reader.querySelector('#progress button:' + direction + '-of-type')
    if (!button.disabled) {
      e.preventDefault()
      button.click()
    }
  }
  reader.addEventListener('keydown', onKey, true)
  reader.addEventListener('close', function cleanup() {
    if (reader.open && header.isConnected) return
    reader.removeEventListener('keydown', onKey, true)
    reader.removeEventListener('close', cleanup)
    if (!reader.open) {
      delete reader.dataset.tone
      setFocus(false)
    }
  })
}
