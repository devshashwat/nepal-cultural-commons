import { playMotion } from './motion.js?v=1'
// A Back gesture dismisses just the topmost tool, including plates inside books.
// Keep each tool's state out of the permanent, shareable record URL.
const layers = []

export function openTool(dialog, address = location.href) {
  // Native close events and history traversal both run later. Reopening
  // before either has finished should reuse the outgoing history entry.
  const previous = layers.at(-1)
  const reuse = previous && previous.address === location.href &&
    history.state?.tool === layers.length && (!previous.dialog.open || previous.dialog === dialog)
  if (reuse) layers.pop()
  // Forward navigation can restore a scan URL over a community profile.
  const restored = !layers.length && history.state?.citationFrom
  const layer = {
    dialog, address,
    from: reuse ? previous.from : restored || location.href,
    pendingBack: reuse && previous.pendingBack,
  }
  layers.push(layer)
  const state = { ...history.state, tool: layers.length }
  if (address !== layer.from) state.citationFrom = layer.from
  if (restored || reuse) history.replaceState(state, '', address)
  else history.pushState(state, '', address)
  const trigger = document.activeElement
  const nativeExit = dialog.matches('#sharing,#viewer') &&
    CSS.supports('(overlay:auto) and (transition-behavior:allow-discrete)')
  dialog.showModal()
  // The photograph and sharing panel use reversible native open/close
  // transitions. Maps and scans can move/clear their DOM immediately on close.
  if (!nativeExit) {
    playMotion(dialog, [
      {opacity:.32, transform:'translateY(9px) scale(.98)'},
      {opacity:1, transform:'none'},
    ], {duration:230}, 'tool-open')
  }
  dialog.onclose = () => {
    if (layers.at(-1) === layer && !dialog.open && !layer.pendingBack && location.href === layer.address) {
      layer.pendingBack = true
      history.back()
    }
    if (!nativeExit && !dialog.open && trigger === document.activeElement && trigger?.matches('button, a')) {
      playMotion(trigger, [{opacity:.65, scale:.97}, {opacity:1, scale:1}],
        {duration:170}, 'tool-return')
    }
  }
}

export function handleToolNavigation() {
  const layer = layers.at(-1)
  const stored = history.state?.tool
  const level = Number.isSafeInteger(stored) && stored > 0 && stored <= layers.length ? stored : 0
  if (layer && layer.from === location.href && level < layers.length) {
    // Reopened after close requested Back, before its popstate arrived.
    if (layer.pendingBack && layer.dialog.open && level === layers.length - 1) {
      layer.pendingBack = false
      const state = { ...history.state, tool: layers.length }
      if (layer.address !== layer.from) state.citationFrom = layer.from
      history.pushState(state, '', layer.address)
      return true
    }
    while (layers.length > level) layers.pop().dialog.close()
    return true
  }
  // A deep link or reload may arrive without its original dialog.
  while (layers.length) layers.pop().dialog.close()
  if (stored !== undefined) {
    const { tool, ...base } = history.state
    history.replaceState(base, '')
  }
  return false
}
