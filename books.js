// All the art is already part of these local reading editions. No requests to
// another archive are needed to preview a book or to turn the featured pages.
const selections = [
  {
    slug: 'landor',
    plate: 'landor/p118.jpg',
    description: 'Landor paints Himalayan camps and glaciers in this travel account. His journey into Nepal begins in chapter VII.',
  },
  {
    slug: 'lebon',
    plate: 'p1887-037.jpg',
    description: 'Look for the palace gate in Patan and the temples of Kathmandu in the engravings that accompany this Dutch edition.',
  },
  {
    slug: 'hamilton',
    plate: 'viewwest.jpg',
    description: 'Compare Hamilton’s descriptions of the Kathmandu Valley with the view of Kathmandu and Patan from the west.',
  },
]
let featured = 0
const icon = (name, size = 18) =>
  `<svg aria-hidden="true" class="icon" width="${size}" height="${size}"><use href="assets/icons.svg?v=bento3#${name}"/></svg>`

function spotlight(books) {
  const editions = selections
    .map((s) => ({ ...s, book: books.find((r) => r.id === 'book-' + s.slug && r.text) }))
    .filter((s) => s.book)
  const feature = document.createElement('section')
  feature.className = 'folio'
  feature.setAttribute('aria-label', 'Featured illustrated books')
  feature.innerHTML = `<div class="folioPages"></div>
    <span class="screenText" role="status"></span>
    <div class="folioTurns"><button aria-label="Previous featured book">${icon('arrow-left')}</button>
    <span aria-hidden="true"></span><button aria-label="Next featured book">${icon('arrow-right')}</button></div>`
  const pages = feature.querySelector('.folioPages')
  editions.forEach(({ book, plate, description, slug }) => {
    const page = document.createElement('article')
    page.className = 'folioPage ' + slug
    page.innerHTML = `<img class="folioPlate" alt="" decoding="async">
      <div class="folioCopy">
        <small>${icon('book-open', 17)} Featured edition</small>
        <h2></h2><div class="byline"></div><p></p>
        <div class="folioLinks"><button><span></span>${icon('arrow-right', 17)}</button>
        <a>Book details</a></div>
      </div>
      <a class="folioCover" tabindex="-1"><img alt=""></a>`
    page.querySelector('.folioPlate').src = 'assets/plates/' + plate
    const cover = page.querySelector('.folioCover img')
    cover.src = book.cover.file
    cover.alt = book.cover.type + ' · ' + book.title
    page.querySelector('h2').textContent = book.title
    page.querySelector('.byline').textContent = [book.authors.join(', '), book.year, book.language].join('  ·  ')
    page.querySelector('p').textContent = description
    page.querySelector('button').dataset.read = book.id
    for (const link of page.querySelectorAll('a')) link.href = '#entry/' + book.id
    pages.append(page)
  })
  const turns = feature.querySelector('.folioTurns')
  turns.hidden = editions.length < 2
  feature.hidden = !editions.length
  const turn = (direction) => {
    featured = (featured + direction + editions.length) % editions.length
    turns.querySelector('span').textContent = `${featured + 1} / ${editions.length}`
    feature.querySelector('[role=status]').textContent =
      `Featured book ${featured + 1} of ${editions.length}: ${editions[featured].book.title}`
    Array.from(pages.children).forEach((page, i) => {
      page.inert = i !== featured
    })
  }
  if (editions.length) turn(0)
  const [prev, next] = turns.querySelectorAll('button')
  prev.onclick = () => turn(-1)
  next.onclick = () => turn(1)
  turns.onkeydown = (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === 'ArrowLeft') turn(-1)
    if (event.key === 'ArrowRight') turn(1)
  }
  return feature
}

export function arrangeBooks(shelf, books, positions) {
  const main = shelf.parentNode
  let feature = main.querySelector('.folio')
  if (!feature) {
    // Preserve the collection's controls and route handling when arranging the shelf.
    const bar = main.querySelector('.titlebar')
    const note = main.querySelector('.shelfNote')
    const links = document.createElement('div')
    links.className = 'bookLinks'
    links.append(...main.querySelectorAll(':scope > .readingMore'), note.querySelector('button'))
    main.querySelector('.localbar').append(bar.querySelector('.actions'))
    bar.append(links)
    feature = spotlight(books)
    shelf.before(feature)
  }
  const started = new Set(positions.map(({ book }) => book.id))
  for (const button of feature.querySelectorAll('[data-read]')) {
    button.querySelector('span').textContent = started.has(button.dataset.read) ? 'Continue reading' : 'Read book'
  }
}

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
    reader.classList.toggle('readingFocus', active)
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
