// Keep one search form in the DOM. The seat reserves its place in the dock
// without moving focus, selection, or an in-progress input composition.
export function createDock() {
  const root = document.documentElement
  const $ = (selector) => document.querySelector(selector)
  const bar = $('.glassBar')
  const browse = $('#glassStart')
  const menu = $('#glassTray')
  const resume = $('#resumeSearch')
  const form = $('#search')
  const home = $('#searchHome')
  const seat = $('#fieldSeat')
  const query = $('#query')
  const prompt = query.placeholder
  const phone = matchMedia('(max-width: 680px)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const motion = () => !document.hidden && !reduced.matches && $('#cycle').classList.contains('running')
  const spring = 'cubic-bezier(.22,1.04,.36,1)'
  const glide = 'cubic-bezier(.22,.78,.22,1)'
  const land = 'cubic-bezier(.35,.05,.22,1)'
  const leave = 'cubic-bezier(.4,0,.7,.25)'
  let committed = false
  let floating = false
  let compact = false
  let before
  let frame
  let lastY = 0
  let distance = 0
  let menuMotion
  let viewportWidth = innerWidth
  const parts = [...bar.querySelectorAll('a,button,.dockSurface')]
  const rect = (node) => node.getBoundingClientRect()
  const flights = new Set()
  function settle() {
    for (const animation of flights) animation.cancel()
    flights.clear()
  }

  // Attach one highlight to the selected link. Use its current painted
  // position on interruption so rapid taps can change direction mid-glide.
  const cursor = document.createElement('span')
  cursor.className = 'dockCursor'
  cursor.setAttribute('aria-hidden', 'true')
  let slide
  function selectView() {
    const link = bar.querySelector('a[aria-current]')
    if (link === cursor.parentElement) return
    const from = rect(cursor)
    slide?.cancel()
    if (!link) {
      cursor.remove()
      return
    }
    link.append(cursor)
    if (!motion() || !from.width || compact || !menu.hidden) return
    const to = rect(cursor)
    if (!to.width) return
    const x = from.left - to.left + (from.width - to.width) / 2
    slide = cursor.animate(
      [
        { transform: 'translateX(' + x + 'px) scaleX(' + from.width / to.width + ')' },
        { transform: 'none' },
      ],
      { id: 'dock-indicator', duration: 260, easing: glide },
    )
  }
  new MutationObserver(selectView).observe(bar, { subtree: true, attributeFilter: ['aria-current'] })

  // The tray stays anchored above the dock. Size changes use the two actual
  // heights, including wrapping, font scaling and a short landscape viewport.
  const panes = new Set()
  function settlePanes() {
    for (const animation of panes) animation.cancel()
    panes.clear()
    menu.classList.remove('changingPane')
  }
  function changePane(node, frames, duration) {
    const effect = node.animate(frames, { id: 'dock-pane', duration, easing: glide })
    panes.add(effect)
    effect.onfinish = effect.oncancel = () => {
      panes.delete(effect)
      if (!panes.size) menu.classList.remove('changingPane')
    }
  }
  function stopMotion() {
    if (motion()) return
    settle()
    settlePanes()
    slide?.cancel()
    menuMotion?.cancel()
    menuMotion = null
    menu.hidden = browse.getAttribute('aria-expanded') !== 'true'
  }
  reduced.addEventListener('change', stopMotion)
  document.addEventListener('visibilitychange', stopMotion)
  new MutationObserver(stopMotion).observe($('#cycle'), {
    attributes: true,
    attributeFilter: ['class'],
  })

  // Keep the archive links in one place. Only the active pane participates in
  // tab order, including when a reader opens Browse from the small search dock.
  const pages = [$('#browseHome'), $('#browseCollections'), $('#browseSettings')]
  const back = menu.querySelector('[data-back]')
  const dismiss = menu.querySelector('[data-dismiss]')
  const switches = [...menu.querySelectorAll('button[aria-controls]')]
  const title = $('#browseTitle')
  const homeTitle = title.textContent
  function showPage(trigger, focus = true, animate = focus && motion()) {
    const height = animate && getComputedStyle(menu).height
    settlePanes()
    const from = switches.find(b => b.getAttribute('aria-expanded') === 'true')
    const active = trigger ? $('#' + trigger.getAttribute('aria-controls')) : pages[0]
    for (const page of pages) page.hidden = page !== active
    for (const button of switches) button.setAttribute('aria-expanded', String(button === trigger))
    back.hidden = !trigger
    title.textContent = trigger?.textContent.trim() || homeTitle
    menu.scrollTop = 0
    // Focus against the final geometry. Focusing the last button after
    // shrinking to the first frame scrolls the whole pane under its header.
    if (focus) (trigger ? back : from || dismiss).focus()
    if (animate) {
      const next = getComputedStyle(menu).height
      if (height !== next) {
        menu.classList.add('changingPane')
        changePane(menu, [{ height }, { height: next }], 235)
      }
      const start = { opacity: 0.28, transform: 'translateX(' + (trigger ? 10 : -10) + 'px)' }
      const end = { opacity: 1, transform: 'none' }
      changePane(active, [start, end], 235)
      changePane(title, [start, end], 205)
      if (trigger) changePane(back, [{ opacity: 0, transform: 'scale(.9)' }, end], 205)
    }
  }
  for (const button of switches) button.onclick = () => showPage(button)
  back.onclick = () => showPage(null)
  function showMenu(open) {
    if (open === (browse.getAttribute('aria-expanded') === 'true')) return
    browse.setAttribute('aria-expanded', String(open))
    // Reversing from an endpoint would flash the whole panel on a quick tap.
    const style = getComputedStyle(menu)
    const current = menuMotion && { opacity: style.opacity, transform: style.transform }
    menuMotion?.cancel()
    menuMotion = null
    menu.inert = !open
    if (open) {
      settle()
      setCompact(false)
      menu.hidden = false
      // An interrupted close can still show a taller or shorter subpage.
      // Continue from its current height instead of jumping back to Browse.
      showPage(null, false, !!current && motion() && (pages[0].hidden || panes.size > 0))
      dismiss.focus({ preventScroll: true })
    }
    if (!motion()) {
      menu.hidden = !open
      return
    }
    // Open from Browse, which moves to the left of the field on a phone.
    if (open && !current) {
      const source = rect(browse)
      const tray = rect(menu)
      const x = (source.left + source.width / 2 - tray.left) / tray.width
      menu.style.transformOrigin = Math.min(95, Math.max(5, x * 100)) + '% 100%'
    }
    const small = { opacity: 0, transform: 'translate(-50%, 10px) scale(.967)' }
    const full = { opacity: 1, transform: 'translateX(-50%) scale(1)' }
    const animation = menu.animate([current || (open ? small : full), open ? full : small], {
      id: 'dock-tray',
      duration: open ? 265 : 145,
      easing: open ? spring : leave,
    })
    menuMotion = animation
    animation.onfinish = () => {
      if (menuMotion !== animation) return
      menuMotion = null
      if (!open) menu.hidden = true
    }
  }

  // Don't let a trackpad twitch or the elastic ends of the document toggle the bar.
  function setCompact(value) {
    if (compact === value) return
    if (value) settle()
    compact = value
    // Prepare a deferred field while the bar is still hidden. A tap on
    // the compact button can focus it without waiting for a scroll frame.
    if (!compact && !floating && rect(home).bottom < 0)
      place(getComputedStyle(bar).opacity === '0')
    bar.inert = form.inert = compact
    root.classList.toggle('compactDock', compact)
  }

  function focus() {
    showMenu(false)
    setCompact(false)
    place()
    query.focus({ preventScroll: true })
  }

  function align() {
    // Read the untransformed slot rather than an in-flight field.
    form.style.left = rect(bar.parentElement).left + seat.offsetLeft + 'px'
    form.style.width = seat.offsetWidth + 'px'
    // Leave room for Browse in the narrow search dock.
    query.placeholder = seat.offsetWidth < 300 ? 'Search…' : prompt
    form.style.bottom =
      'calc(var(--dock-bottom) + ' + (bar.offsetHeight - seat.offsetHeight) / 2 + 'px)'
  }

  function animate(node, frames, duration, easing) {
    const animation = node.animate(frames, { id: 'dock', duration, easing })
    flights.add(animation)
    animation.onfinish = animation.oncancel = () => flights.delete(animation)
  }

  function move(node, from, parentScale = 1) {
    const to = rect(node)
    if (!to.width) return
    if (!from?.width || from.bottom <= 0 || from.top >= innerHeight) {
      animate(
        node,
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        180,
        land,
      )
      return
    }
    const x = (from.left + from.width / 2 - to.left - to.width / 2) / parentScale
    const y = (from.top + from.height / 2 - to.top - to.height / 2) / parentScale
    const sx = from.width / to.width
    const sy = from.height / to.height
    const distance = Math.hypot(x, y)
    if (distance < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return
    const start = { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + sx + ',' + sy + ')' }
    const end = { transform: 'none' }
    if (node !== form) {
      animate(node, [start, end], 290, spring)
      return
    }
    // Short reversals take less time. Keep the returning field in front of
    // the dock, and compensate the query so its glyphs don't stretch.
    const duration = Math.min(430, 190 + distance * 0.48)
    const frames = [
      { ...start, zIndex: 41, easing: land },
      {
        offset: 0.78,
        zIndex: 41,
        transform: 'translateY(' + -Math.sign(y) * 3 + 'px)',
        easing: 'ease-in-out',
      },
      { ...end, zIndex: 41 },
    ]
    animate(form, frames, duration, 'linear')
    if (query.value && sx > 1) {
      animate(
        query,
        [
          { transform: 'scale(' + 1 / sx + ',' + 1 / sy + ')', easing: land },
          { offset: 0.78, ...end },
          end,
        ],
        duration,
        'linear',
      )
    }
  }

  function prepare(next) {
    setCompact(false)
    if (next !== committed) before = rect(form)
    committed = next
  }

  function place(resize = false) {
    const bounds = rect(home)
    // Dock only after the field has scrolled away. The small return
    // threshold prevents flicker at the top edge.
    const viewing = root.classList.contains('viewing')
    const next = !viewing && (floating ? bounds.top < 8 : bounds.bottom < 0)
    const hint = viewing && bounds.width < 280 ? 'Search…' : prompt
    if (!next && query.placeholder !== hint) query.placeholder = hint
    const source = before
    before = null
    // A long swipe can cross both thresholds together. Let the existing
    // row fade away without flashing the search bar for a single frame.
    if (next && compact && !floating) return
    if (!next) setCompact(false)
    if (next === floating) {
      if (resize && floating) align()
      return
    }
    const animateChange = !resize && !compact && motion()
    const origins = animateChange ? parts.map(rect) : []
    settle()
    floating = next
    root.classList.toggle('floating', floating)
    if (floating) align()
    else {
      form.style.left = form.style.width = form.style.bottom = ''
    }
    if (!animateChange) return
    // Only travel across the screen on an explicit submission or clear.
    // Scrolling back into the page shouldn't send a field over the text.
    move(form, source)
    // A reversed swipe can catch the bar halfway through shrinking.
    const scale = root.classList.contains('compactDock') ? rect(bar).width / bar.offsetWidth : 1
    parts.forEach((node, i) => move(node, origins[i], scale || 1))
  }

  function updateScroll() {
    const y = Math.max(0, Math.min(window.scrollY, root.scrollHeight - innerHeight))
    const delta = y - lastY
    lastY = y
    if (delta) distance = Math.sign(distance) === Math.sign(delta) ? distance + delta : delta
    const panel = document.activeElement?.closest('#answerPanel')
    const pinned =
      !phone.matches || root.classList.contains('viewing') ||
      y < 32 ||
      !menu.hidden ||
      (panel && rect(panel).top >= -8) ||
      form.contains(document.activeElement) ||
      bar.matches(':has(:focus-visible)')
    if (pinned) distance = 0
    if (pinned || distance < -14) setCompact(false)
    else if (distance > 38 && rect(home).bottom < 0) setCompact(true)
  }

  let resized = false
  const suggestions = $('#searchSuggestions')
  function placeSuggestions() {
    if (suggestions.hidden) return
    // Use the space left by the phone keyboard without moving the input.
    const viewport = window.visualViewport
    const top = viewport?.offsetTop || 0
    const bottom = top + (viewport?.height || innerHeight)
    const field = rect(form)
    const above = field.top - top
    const below = Math.min(bottom, rect(bar).top) - field.bottom
    const up = floating || (below < 196 && above > below)
    suggestions.classList.toggle('above', up)
    suggestions.style.maxHeight = Math.max(0, (up ? above : below) - 16) + 'px'
  }

  function refresh(event) {
    if (event.type === 'resize') resized = true
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      if (viewportWidth !== innerWidth) {
        viewportWidth = innerWidth
        settle()
        settlePanes()
        slide?.cancel()
      }
      const v = window.visualViewport
      const lift = v && v.scale === 1 ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0
      if (root.style.getPropertyValue('--lift') !== lift + 'px')
        root.style.setProperty('--lift', lift + 'px')
      const height = v && v.scale === 1 ? v.height + 'px' : ''
      if (root.style.getPropertyValue('--window-height') !== height)
        root.style.setProperty('--window-height', height)
      updateScroll()
      place(resized)
      placeSuggestions()
      resized = false
    })
  }
  window.addEventListener('scroll', refresh, { passive: true })
  window.addEventListener('resize', refresh)
  window.visualViewport?.addEventListener('resize', refresh)
  window.visualViewport?.addEventListener('scroll', refresh)
  new ResizeObserver(() => {
    if (floating) align()
  }).observe(bar)

  resume.onclick = focus
  browse.onclick = () => showMenu(browse.getAttribute('aria-expanded') !== 'true')
  const close = () => {
    showMenu(false)
    browse.focus({ preventScroll: true })
  }
  dismiss.onclick = close
  document.addEventListener('click', (event) => {
    const link = event.target.closest('#glassDock a')
    if (link && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return
    const shuffled = event.target.closest('#newMix')
    // Settings may replace a pressed icon or label in its click handler.
    // The event path still identifies the control that received the tap.
    if (link || !event.composedPath().includes(bar.parentElement) || shuffled) showMenu(false)
    // The destination is rendered in place. Don't leave keyboard users on
    // an inert link or send the next Tab back through the entire dock.
    if ((link || shuffled) && event.detail === 0) $('#main').focus({ preventScroll: true })
  })
  document.addEventListener('focusin', (event) => {
    if (!event.target.closest('#glassDock')) showMenu(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.isComposing || menu.hidden || menu.inert) return
    if (e.key === 'Escape') {
      e.stopImmediatePropagation()
      close()
    }
    if (e.key !== 'Tab') return
    const targets = [...menu.querySelectorAll('button:enabled,a,input:enabled')].filter(
      (n) => n.getClientRects().length,
    )
    const first = targets[0],
      last = targets.at(-1)
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    }
    if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  })
  return {
    get committed() {
      return committed
    },
    get floating() {
      return floating
    },
    prepare,
    phone,
    placeSuggestions,
    motion,
    place,
    focus,
  }
}
