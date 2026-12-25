// Keep the directory renderer in charge of bilingual matching, filters and routing.
export function enhanceDirectory(main, {groups, byId}, {escape: e, icon, inspectImage, credit}) {
  const find = (selector) => main.querySelector(selector)
  const input = find('#peopleQuery')
  if (!input || find('.dirLead')) return
  input.placeholder = 'English or Nepali name…'
  const filter = find('#peopleFilter')
  const tools = find('.peopleTools')
  const head = find('.peopleHead')
  const list = find('.personList')
  const counter = find('.peopleCount')
  const status = counter.querySelector('[role=status]')
  const spot = find('.peopleSpot')
  const shortcuts = find('.peopleShortcuts')

  // These photographs depict community life. A district photograph should never
  // stand in for the people who live there.
  const portraits = ['tharu', 'santhal', 'chepang'].map(id => byId.get(id))
  if (!portraits.every(g => g?.images[0]?.role === 'community')) return
  main.classList.add('communityDirectory')
  const lead = document.createElement('div')
  lead.className = 'dirLead'
  head.before(lead)
  lead.append(head)
  head.querySelector('.eyebrow').innerHTML = '<span></span><b lang="ne">नेपालका समुदायहरू</b>'
  head.querySelector('h1').innerHTML = 'Communities <em>of Nepal</em>'
  head.querySelector('p').textContent = `Explore ${groups.length} histories through oral traditions, photographs, census records and recent fieldwork.`
  const research = head.querySelector('.researchLink')
  research.innerHTML = `Recent research ${icon('arrow-right', 16)}`
  lead.insertAdjacentHTML('beforeend', `<div class="dirPhotos" role="group" aria-label="Featured community histories">
    ${portraits.map(({id,images,title,ne}) => `<div>
      <a href="#communities/${e(id)}">
        <img src="${e(images[0].file)}" alt="${e(images[0].description)}">
        <span lang="ne">${e(ne)}</span><strong>${e(title)} ${icon('arrow-up-right', 18)}</strong>
      </a>
      <button type="button" aria-label="Enlarge photograph for ${e(title)}" title="Enlarge photograph">${icon('focus', 17)}</button>
    </div>`).join('')}
  </div>`)
  lead.querySelectorAll('button').forEach((button,i) => {
    button.onclick = () => inspectImage(portraits[i].images[0])
  })

  // Retain shortcuts and the original guidance without pushing results below
  // another gallery. Alternate routes already appear in the photographs.
  const links = new Set([...lead.querySelectorAll('a'), ...shortcuts.querySelectorAll('a')].map(a => a.hash))
  for (const anchor of spot.querySelectorAll('a')) {
    if (links.has(anchor.hash)) continue
    anchor.textContent = anchor.querySelector('strong').textContent
    shortcuts.append(' · ', anchor)
  }
  spot.remove()
  const about = document.createElement('details')
  about.className = 'dirAbout'
  about.innerHTML = '<summary>About these profiles</summary>'
  about.append(find('.peopleIntro'), shortcuts)
  tools.before(counter)
  const actions = document.createElement('div')
  actions.className = 'dirActions'
  actions.append(about)
  if (credit) {
    about.insertAdjacentHTML('beforeend', `<div class="dirCredits"><strong>Featured photographs</strong>
      ${portraits.map(g => `<p>${e(g.images[0].description)} ${credit(g.images[0])}</p>`).join('')}
    </div>`)
  }
  counter.append(actions)
  // Always make the explanation available, including when a filter is active.
  const note = about.querySelector('p')
  note.className = 'dirNote'
  note.hidden = false
  tools.insertAdjacentHTML('afterend','<div class="dirLetters" role="group" aria-label="Filter by first letter of the English name"></div>')
  const letters = find('.dirLetters')
  const initials = [...new Set(groups.map(g => g.title[0].toUpperCase()))]
  letters.innerHTML = ['',...initials].map(letter => `<button type="button" aria-pressed="false" data-initial="${e(letter)}">${e(letter || 'All')}</button>`).join('')
  const choices = [...letters.querySelectorAll('button')]
  const save = (letter) => {
    if ((history.state?.directoryLetter || '') === letter) return
    try {
      history.replaceState({...history.state, directoryLetter:letter}, '')
    } catch { /* Filtering still works without a writable history entry. */ }
  }
  const select = (letter) => {
    choices.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.initial === letter)))
    let total = 0
    for (const row of list.querySelectorAll('a')) {
      row.hidden = !!letter && !row.querySelector('strong').textContent.toUpperCase().startsWith(letter)
      if (!row.hidden) total++
    }
    status.textContent = total + (total === 1 ? ' profile' : ' profiles')
    save(letter)
  }
  const refresh = () => {
    const searching = !!input.value.trim() || filter.value !== 'all'
    letters.hidden = searching
    if (!searching) select('')
    else save('')
  }
  choices.forEach(button => { button.onclick = () => select(button.dataset.initial) })
  input.addEventListener('input', refresh)
  filter.addEventListener('change', refresh)
  // The original empty-state button resets both controls without emitting input.
  list.addEventListener('click', event => {
    if (event.target.closest('button')) refresh()
  })
  const saved = history.state?.directoryLetter
  if (!input.value.trim() && filter.value === 'all' && initials.includes(saved)) select(saved)
  else refresh()
}
