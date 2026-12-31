// A new gesture wins immediately. An independent channel (a reader tab,
// a bookmark, the page beneath it) can finish without restarting its siblings.
const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
const cycle = globalThis.document?.getElementById?.('cycle')
const active = new Map()

export function canMove() {
  return !!cycle?.classList.contains('running') && !reduced?.matches && !document.hidden
}

export function playMotion(element, frames, options = {}, channel = 'enter') {
  if (!element?.isConnected || !element.animate || !canMove()) return null
  let channels = active.get(element)
  if (!channels) active.set(element, channels = new Map())
  channels.get(channel)?.cancel()
  const effect = element.animate(frames, {
    duration: 240,
    easing: 'cubic-bezier(.22,.78,.22,1)',
    ...options,
    id: 'archive-' + channel,
  })
  channels.set(channel, effect)
  function release() {
    if (channels.get(channel) !== effect) return
    channels.delete(channel)
    if (!channels.size) active.delete(element)
  }
  effect.finished.then(release, release)
  return effect
}

function stopIfNeeded() {
  if (canMove()) return
  for (const channels of active.values())
    for (const effect of channels.values()) effect.cancel()
}
if (cycle) {
  reduced?.addEventListener('change', stopIfNeeded)
  new MutationObserver(stopIfNeeded).observe(cycle, {attributes:true, attributeFilter:['class']})
  document.addEventListener('visibilitychange', stopIfNeeded)
}

export function cancelMotion(element, channel) {
  active.get(element)?.get(channel)?.cancel()
}
