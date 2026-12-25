// Keep relative paths fixed at the project root as the reader updates the URL.
const archiveBase = document.querySelector('base')
archiveBase.href = archiveBase.href
try {
  const stored = localStorage.getItem('nepal.archive.theme')
  const schemeMeta = document.querySelector('meta[name="color-scheme"]')
  if (stored === 'dark' || stored === 'light') {
    if (schemeMeta) schemeMeta.content = stored
    document.documentElement.dataset.theme = stored
  }
} catch {
  // Ignore storage restrictions; system color-scheme still applies via CSS.
}
if (document.documentElement.dataset.shelf || (location.hash && location.hash !== '#explore')) {
  document.body.classList.add('openingRoute')
}
