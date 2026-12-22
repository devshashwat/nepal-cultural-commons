// Keep relative paths fixed at the project root as the reader updates the URL.
const archiveBase = document.querySelector('base')
archiveBase.href = archiveBase.href
if (document.documentElement.dataset.shelf || (location.hash && location.hash !== '#explore')) {
  document.body.classList.add('openingRoute')
} else {
  document.querySelector('#panorama').src = 'data/media/stupa.webp'
}
