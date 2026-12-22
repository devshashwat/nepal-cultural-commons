// A Back gesture dismisses just the topmost tool, including plates inside books.
// Keep each tool's state out of the permanent, shareable record URL.
const layers = []

export function openTool(dialog) {
  const layer = { dialog, address: location.href }
  layers.push(layer)
  history.pushState({ ...history.state, tool: layers.length }, '')
  dialog.showModal()
  dialog.onclose = () => {
    if (layers.at(-1) === layer && !dialog.open && location.href === layer.address) history.back()
  }
}

export function handleToolNavigation() {
  const layer = layers.at(-1)
  const stored = history.state?.tool
  const level = Number.isSafeInteger(stored) && stored > 0 && stored <= layers.length ? stored : 0
  if (layer && layer.address === location.href && level < layers.length) {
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
