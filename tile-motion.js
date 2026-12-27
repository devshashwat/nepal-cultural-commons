// The wall reuses elements by record ID. Sample their painted positions before
// a filter changes the grid, including any unfinished move from the last tap.
const running = new WeakMap()
const visible = (r) => r.width && r.top < innerHeight + 40 && r.bottom > 0
const end = { opacity: 1, transform: 'none' }
const shift = (x, y) => `translate(${x}px, ${y}px)`
const ease = 'cubic-bezier(.2,.78,.26,1)'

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
  for (const el of before.keys()) running.get(el)?.cancel()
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
    play(
      el,
      [
        { opacity: 0, transform: shift(0, 10), easing: ease },
        { opacity: 1, transform: shift(0, -1), offset: 0.72, easing: 'ease-in-out' },
        end,
      ],
      280,
      (moves.length ? 148 : 0) + Math.min(i, 5) * 15,
    ),
  )
}
