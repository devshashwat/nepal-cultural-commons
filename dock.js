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
  const phone = matchMedia('(max-width: 680px)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const motion = () => !reduced.matches && $('#cycle').classList.contains('running')
  const spring = 'cubic-bezier(.22,1.18,.36,1)'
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

  function showMenu(open) {
    if (open === (browse.getAttribute('aria-expanded') === 'true')) return
    browse.setAttribute('aria-expanded', String(open))
    menuMotion?.cancel()
    menu.inert = !open
    if (open) {
      setCompact(false)
      menu.hidden = false
      menu.scrollTop = 0
      menu.querySelector('[data-dismiss]').focus({ preventScroll: true })
    }
    if (!motion()) {
      menu.hidden = !open
      return
    }
    const small = { opacity: 0, transform: 'translate(-50%, 14px) scale(.95)' }
    const full = { opacity: 1, transform: 'translateX(-50%) scale(1)' }
    menuMotion = menu.animate(open ? [small, full] : [full, small], {
      duration: open ? 325 : 160,
      easing: open ? spring : leave,
    })
    menuMotion.onfinish = () => {
      if (!open) menu.hidden = true
    }
  }

  // Don't let a trackpad twitch or the elastic ends of the document toggle the bar.
  function setCompact(value) {
    if (compact === value) return
    compact = value
    bar.inert = form.inert = compact
    root.classList.toggle('compactDock', compact)
  }

  function focus() {
    showMenu(false)
    setCompact(false)
    query.focus({ preventScroll: true })
  }

  function align() {
    // Read the untransformed slot rather than an in-flight field.
    form.style.left = rect(bar.parentElement).left + seat.offsetLeft + 'px'
    form.style.width = seat.offsetWidth + 'px'
    form.style.bottom =
      'calc(var(--dock-bottom) + ' + (bar.offsetHeight - seat.offsetHeight) / 2 + 'px)'
  }

  const rect = (node) => node.getBoundingClientRect()
  const parts = [...bar.querySelectorAll('a,button,.dockSurface')]
  function move(node, from, duration, slideOnly = false) {
    node
      .getAnimations()
      .filter((a) => a.id === 'dock')
      .forEach((a) => a.cancel())
    const to = rect(node)
    if (!to.width || !motion() || compact) return
    const enter = !from?.width || from.bottom <= 0 || from.top >= innerHeight
    if (slideOnly && enter) return
    const x = enter ? 0 : from.left + from.width / 2 - to.left - to.width / 2
    const y = enter ? 10 : from.top + from.height / 2 - to.top - to.height / 2
    const sx = enter ? 0.96 : from.width / to.width
    const sy = enter ? 0.96 : from.height / to.height
    if (Math.abs(x) + Math.abs(y) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return
    const start = {
      transform: 'translate(' + x + 'px,' + y + 'px) scale(' + sx + ',' + sy + ')',
      opacity: enter ? 0 : 1,
    }
    const end = { transform: 'none', opacity: 1 }
    if (node === form && !enter) {
      // A small, fixed overshoot stays subtle on tall displays, too.
      node.animate(
        [
          { ...start, easing: land },
          {
            offset: 0.74,
            transform: 'translateY(' + -Math.sign(y) * 4 + 'px) scale(1.008, .986)',
            easing: 'ease-in-out',
          },
          end,
        ],
        { id: 'dock', duration },
      )
    } else {
      node.animate([start, end], { id: 'dock', duration, easing: slideOnly ? land : spring })
    }
  }

  function prepare(next) {
    setCompact(false)
    if (next !== committed) before = { field: rect(form), answer: rect($('#instant')) }
    committed = next
  }

  function place(resize = false) {
    const bounds = rect(home)
    const next = committed || (floating ? bounds.top < 8 : bounds.bottom < 0)
    root.classList.toggle('showAnswer', committed)
    const source = before
    before = null
    if (next === floating) {
      if (resize && floating) align()
      return
    }
    const field = source?.field || rect(form)
    const origins = parts.map(rect)
    floating = next
    if (!floating) setCompact(false)
    root.classList.toggle('floating', floating)
    if (floating) align()
    else {
      form.style.left = form.style.width = form.style.bottom = ''
    }
    if (resize || compact) return
    move(form, field, source ? 470 : 245)
    parts.forEach((node, i) => move(node, origins[i], 350))
    if (source && committed) move($('#instant'), source.answer, 360, true)
  }

  function updateScroll() {
    const y = Math.max(0, Math.min(window.scrollY, root.scrollHeight - innerHeight))
    const delta = y - lastY
    lastY = y
    if (delta) distance = Math.sign(distance) === Math.sign(delta) ? distance + delta : delta
    const panel = document.activeElement?.closest('#answerPanel')
    const pinned =
      !phone.matches ||
      y < 32 ||
      !menu.hidden ||
      (panel && rect(panel).top >= -8) ||
      form.contains(document.activeElement) ||
      bar.matches(':has(:focus-visible)')
    if (pinned) distance = 0
    if (pinned || distance < -14) setCompact(false)
    else if (distance > 38 && (committed || rect(home).bottom < 0)) setCompact(true)
  }

  let resized = false
  function refresh(event) {
    if (event.type === 'resize') resized = true
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      const v = window.visualViewport
      const lift = v && v.scale === 1 ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0
      if (root.style.getPropertyValue('--lift') !== lift + 'px')
        root.style.setProperty('--lift', lift + 'px')
      updateScroll()
      place(resized)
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
  menu.querySelector('[data-dismiss]').onclick = close
  document.addEventListener('click', (event) => {
    if (!event.target.closest('#glassDock') || event.target.closest('#glassDock a')) showMenu(false)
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
    const targets = [...menu.querySelectorAll('button:enabled,a')].filter(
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
    motion,
    place,
    focus,
  }
}
