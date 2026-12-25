// Interruptible WAAPI FLIP morph engine for persistent live Bento tiles.
// Keeps foreground .tileBody crisp via inverse scale compensation while outer boxes
// and background photography smoothly morph in position, size, and corner radius.

export function createFlipEngine(stageEl, ghostLayerEl, canAnimate) {
  const inViewport = (rect, pad = 420) =>
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > -pad &&
    rect.top < window.innerHeight + pad

  function clearAnims(tile) {
    if (!tile?._flipAnims) return
    for (const anim of tile._flipAnims) anim.cancel()
    tile._flipAnims = null
    tile.style.zIndex = ''
  }

  function capture() {
    if (!canAnimate() || !stageEl) return null
    const before = new Map()
    for (const tile of stageEl.querySelectorAll(':scope > .tile[data-key]')) {
      const rect = tile.getBoundingClientRect()
      if (inViewport(rect, 420)) before.set(tile.dataset.key, rect)
    }
    return before
  }

  function stageExit(tile, rect) {
    if (!canAnimate() || !rect || !ghostLayerEl || ghostLayerEl.childElementCount >= 12) {
      tile.remove()
      return
    }
    const ghost = tile.cloneNode(true)
    ghost.removeAttribute('id')
    for (const el of ghost.querySelectorAll('[id]')) el.removeAttribute('id')
    ghost.inert = true
    ghost.setAttribute('aria-hidden', 'true')
    ghost.classList.add('tileGhost')
    ghost.style.position = 'fixed'
    ghost.style.left = rect.left + 'px'
    ghost.style.top = rect.top + 'px'
    ghost.style.width = rect.width + 'px'
    ghost.style.height = rect.height + 'px'
    ghost.style.margin = '0'
    ghost.style.pointerEvents = 'none'
    ghostLayerEl.append(ghost)
    tile.remove()
    const anim = ghost.animate(
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(0.92)' },
      ],
      { duration: 210, easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
    )
    anim.onfinish = anim.oncancel = () => ghost.remove()
  }

  function play(before, enteredKeys = new Set()) {
    if (!before || !canAnimate() || !stageEl) return
    const tiles = [...stageEl.querySelectorAll(':scope > .tile[data-key]')]
    // Cancel in-flight animations before reading resting layout rectangles.
    for (const tile of tiles) clearAnims(tile)

    // Batch read phase (avoids layout thrashing).
    const measured = []
    for (const tile of tiles) {
      const after = tile.getBoundingClientRect()
      if (inViewport(after, 460)) measured.push([tile, after])
    }

    // Batch animate phase.
    const radius = parseFloat(getComputedStyle(stageEl).getPropertyValue('--tile-radius')) || 18
    let stagger = 0
    for (const [tile, after] of measured) {
      const key = tile.dataset.key
      const first = before.get(key)
      if (first) {
        const dx = first.left - after.left
        const dy = first.top - after.top
        const sx = first.width / Math.max(1, after.width)
        const sy = first.height / Math.max(1, after.height)
        if (
          Math.abs(dx) < 1 &&
          Math.abs(dy) < 1 &&
          Math.abs(sx - 1) < 0.012 &&
          Math.abs(sy - 1) < 0.012
        )
          continue

        const isExpanded = tile.classList.contains('is-expanded')
        tile.style.zIndex = isExpanded ? '5' : '2'
        const anims = []
        const outer = tile.animate(
          [
            {
              transform: `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0) scale(${sx.toFixed(4)},${sy.toFixed(4)})`,
              borderRadius: `${(radius / Math.max(0.15, sx)).toFixed(1)}px / ${(radius / Math.max(0.15, sy)).toFixed(1)}px`,
            },
            {
              transform: 'translate3d(0,0,0) scale(1,1)',
              borderRadius: `${radius}px`,
            },
          ],
          {
            transformOrigin: '0 0',
            duration: 470,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          },
        )
        tile.style.transformOrigin = '0 0'
        anims.push(outer)

        if (!isExpanded && (Math.abs(sx - 1) > 0.025 || Math.abs(sy - 1) > 0.025)) {
          const body = tile.querySelector(':scope > :is(a,button,.tileCard) .tileBody')
          if (body) {
            body.style.transformOrigin = '0 0'
            const counter = body.animate(
              [
                { transform: `scale(${(1 / Math.max(0.15, sx)).toFixed(4)},${(1 / Math.max(0.15, sy)).toFixed(4)})` },
                { transform: 'scale(1,1)' },
              ],
              { duration: 470, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            )
            anims.push(counter)
          }
        }

        tile._flipAnims = anims
        let left = anims.length
        const done = () => {
          if (--left > 0) return
          if (tile._flipAnims === anims) {
            tile._flipAnims = null
            tile.style.zIndex = ''
            tile.style.transformOrigin = ''
          }
        }
        for (const a of anims) a.onfinish = a.oncancel = done
      } else if (enteredKeys.has(key)) {
        const delay = Math.min(stagger++ * 18, 162)
        const enter = tile.animate(
          [
            { opacity: 0, transform: 'translate3d(0,20px,0) scale(0.95)' },
            { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' },
          ],
          {
            duration: 420,
            delay,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'backwards',
          },
        )
        tile._flipAnims = [enter]
        enter.onfinish = enter.oncancel = () => {
          if (tile._flipAnims?.[0] === enter) tile._flipAnims = null
        }
      }
    }
  }

  function animateEntries(tiles) {
    if (!canAnimate()) return
    let stagger = 0
    for (const tile of tiles) {
      clearAnims(tile)
      const rect = tile.getBoundingClientRect()
      if (!inViewport(rect, 320)) continue
      const delay = Math.min(stagger++ * 22, 198)
      const enter = tile.animate(
        [
          { opacity: 0, transform: 'translate3d(0,22px,0) scale(0.96)' },
          { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' },
        ],
        {
          duration: 440,
          delay,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        },
      )
      tile._flipAnims = [enter]
      enter.onfinish = enter.oncancel = () => {
        if (tile._flipAnims?.[0] === enter) tile._flipAnims = null
      }
    }
  }

  function cancelAll() {
    if (!stageEl) return
    for (const tile of stageEl.querySelectorAll(':scope > .tile[data-key]')) clearAnims(tile)
    if (ghostLayerEl) ghostLayerEl.replaceChildren()
  }

  return { capture, stageExit, play, animateEntries, cancelAll }
}
