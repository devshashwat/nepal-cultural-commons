// Apply the same catalogue policy in the browser and during release checks.
// Links people choose to visit have a broader policy than resources the site loads.
function requireValue(condition, field) {
  if (!condition) throw new TypeError('Invalid archive ' + field)
}

export function externalLink(value) {
  requireValue(
    typeof value === 'string' &&
      /^https:\/\/[^/\s\\]/.test(value) &&
      !/[\u0000-\u001f\u007f\\]/.test(value),
    'link',
  )
  const url = new URL(value)
  requireValue(url.protocol === 'https:' && !url.username && !url.password && !url.port, 'link')
  return url
}

export function checkScan(scan) {
  requireValue(
    Number.isSafeInteger(scan.size) &&
      scan.size > 0 &&
      scan.size <= 600 * 1024 ** 2 &&
      Number.isSafeInteger(scan.pages) &&
      scan.pages > 0 &&
      scan.pages <= 2000,
    'scan dimensions',
  )
  const path = scan.url
  requireValue(typeof path === 'string', 'scan path')
  if (/^library\/[a-z0-9-]+\.pdf$/.test(path)) return
  const url = externalLink(path)
  const repository =
    url.hostname === 'zenodo.org' &&
    /^\/api\/records\/\d+\/files\/[^/]+\.pdf\/content$/i.test(url.pathname)
  const archive =
    url.hostname === 'archivenepal.s3.amazonaws.com' &&
    /^\/digitalhimalaya\/collections\/.+\.pdf$/i.test(url.pathname)
  requireValue((repository || archive) && !url.search && !url.hash, 'PDF location')
}

export function checkPlate(name) {
  requireValue(
    typeof name === 'string' && /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.jpg$/.test(name),
    'illustration',
  )
}

export function checkBook(book) {
  requireValue(/^book-[a-z0-9-]+$/.test(book.id) && Number.isSafeInteger(book.year), 'edition')
  requireValue(book.cover.file === 'assets/covers/' + book.id.slice(5) + '.webp', 'book cover')
  externalLink(book.cover.source)
  externalLink(book.readUrl)
  if (book.licenseUrl) externalLink(book.licenseUrl)
  for (const chapter of book.chapters || []) externalLink(chapter.url)
  if (book.frame) {
    const url = externalLink(book.frame)
    requireValue(
      url.hostname === 'publishing.cdlib.org' &&
        /^\/ucpressebooks\/public\/book\/[a-z0-9-]+\.html$/.test(url.pathname) &&
        !url.search &&
        !url.hash,
      'publisher frame',
    )
  }
  if (book.text) requireValue(/^[a-z0-9-]+$/.test(book.text), 'text edition')
  if (book.scan) checkScan(book.scan)
}

export function validateCatalogue({ records, images, clips, sources, regmi }) {
  for (const { url } of sources) externalLink(url)
  for (const { readUrl } of regmi) externalLink(readUrl)
  for (const media of [...images, ...clips]) {
    requireValue(
      /^(?:assets\/(?:audio|photos|history|objects)|data\/media)\/[a-zA-Z0-9_-]+\.(?:webp|jpg|mp3|ogg)$/.test(
        media.file,
      ),
      'media path',
    )
    externalLink(media.source)
    externalLink(media.licenseUrl)
  }
  for (const r of records) {
    for (const { url } of r.sources) externalLink(url)
    requireValue(
      r.images.every((item) => images.includes(item)),
      'unlisted media',
    )
    if (r.audio) requireValue(clips.includes(r.audio), 'unlisted audio')
    for (const { url } of r.claims || []) externalLink(url)
    if (r.category === 'book') checkBook(r)
    else
      requireValue(
        !r.readUrl && !r.cover && !r.reader && !r.scan && !r.frame && !r.chapters,
        'record type',
      )
  }
}
export const chunkSize = 256 * 1024
