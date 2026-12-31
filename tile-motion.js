import { playMotion, cancelMotion, canMove } from './motion.js?v=1'

// The wall reuses elements by record ID. Sample their painted positions before
// a filter changes the grid, including any unfinished move from the last tap.
const running = new WeakMap()
const visible = (r) => r.width && r.top < innerHeight + 40 && r.bottom > 0
const end = { opacity: 1, transform: 'none' }
const shift = (x, y) => `translate(${x}px, ${y}px)`
const ease = 'cubic-bezier(.22,.78,.22,1)'

export function captureTiles(nodes) {
  const positions = new Map()
  for (const el of nodes) {
    if (el.classList.contains('is-widget') || el.dataset.kind === 'hero') continue
    const r = el.getBoundingClientRect()
    if (visible(r))
      positions.set(el, { left: r.left, top: r.top, opacity: +getComputedStyle(el).opacity })
  }
  return positions
}

// Keep a single move per tile. Never cancel a reader, chart or image animation.
function play(el, frames, duration, delay = 0) {
  const motion = el.animate(frames, { id: 'tile', duration, delay, fill: 'backwards' })
  running.set(el, motion)
  motion.oncancel = motion.onfinish = () => {
    if (running.get(el) === motion) running.delete(el)
  }
}

export function revealTiles(added, before = new Map()) {
  for (const el of before.keys()) {
    running.get(el)?.cancel()
    cancelMotion(el, 'route')
    cancelMotion(el, 'grid')
  }
  const moves = []
  // Batch layout reads before starting any new effects.
  for (const [el, from] of before) {
    if (!el.isConnected) continue
    const to = el.getBoundingClientRect()
    if (!visible(to)) continue
    const x = from.left - to.left
    const y = from.top - to.top
    if (Math.abs(x) < 1 && Math.abs(y) < 1 && from.opacity >= 0.99) continue
    moves.push({ el, x, y, opacity: from.opacity, width: to.width, height: to.height })
  }
  const entering = added.filter((el) => visible(el.getBoundingClientRect()))
  for (const { el, x, y, opacity, width, height } of moves) {
    const first = { transform: shift(x, y), opacity, easing: ease }
    // A card wrapping onto another row would travel across unrelated records.
    // Fade through that part of the path with the text at its natural size.
    if (
      (Math.abs(x) > 1 && Math.abs(y) > 16) ||
      Math.abs(x) > width + 24 ||
      Math.abs(y) > height + 24
    ) {
      play(
        el,
        [
          first,
          { opacity: 0, transform: shift(x, y - Math.sign(y) * 6), offset: 0.2 },
          { opacity: 0, transform: shift(0, Math.sign(y) * 9), offset: 0.48, easing: ease },
          end,
        ],
        310,
      )
    } else {
      play(el, [first, end], Math.min(245, 165 + Math.hypot(x, y) * 0.23))
    }
  }
  entering.forEach((el, i) =>
    play(el, [
      { opacity: .18, transform: shift(0, 8), easing: ease }, end,
    ], 230, (moves.length ? 65 : 0) + Math.min(i, 5) * 9),
  )
}

// Move the visible cards, never a whole scrolling container. Transforming the
// latter would make it the containing block for fixed and sticky controls.
const modes = ['explore','gallery','timeline']
export function enterWall(board, direction = 0, channel = 'grid') {
  if (!canMove()) return
  const parts = channel === 'route'
    ? '.finder h1, .crest, .quick, #viewTools, #instant > .tile, #periodNav, #tileFacets, #mosaic > .tile'
    : '#mosaic > .tile'
  const nodes = []
  for (const el of board.querySelectorAll(parts)) {
    const rect = el.getBoundingClientRect()
    if (visible(rect)) nodes.push(el)
    if (nodes.length >= 24) break
  }
  const x = direction * 10
  const y = direction ? 0 : 9
  nodes.forEach((el, i) => {
    running.get(el)?.cancel()
    cancelMotion(el, channel === 'route' ? 'grid' : 'route')
    const tile = el.classList.contains('tile')
    // The sticky period strip paints to both viewport edges.
    const offset = el.id === 'periodNav' ? 0 : tile ? 1 : .55
    playMotion(el, [
      { opacity: .22, transform: shift(x * offset, y * offset) }, end,
    ], {
      duration: channel === 'route' ? 285 : 222,
      delay: tile ? Math.min(6,i) * 7 : 0,
      fill: 'backwards',
    }, channel)
  })
}

export function enterRoute(board, previous, next) {
  const a = modes.indexOf(previous), b = modes.indexOf(next)
  enterWall(board, a >= 0 && b >= 0 ? Math.sign(b - a) : 0, 'route')
}
