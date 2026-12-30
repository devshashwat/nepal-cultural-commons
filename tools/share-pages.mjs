import { checkBook, externalLink } from '../safety.js'
// Render ordinary HTML so crawlers can read book metadata without running the app.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.ARCHIVE_URL || 'https://devshashwat.github.io/nepal-cultural-commons/'
const site = externalLink(base)
assert.ok(site.href === base && !site.search && !site.hash && base.endsWith('/'))
const books = JSON.parse(readFileSync('data/books.json', 'utf8'))
const readings = JSON.parse(readFileSync('data/readings.json', 'utf8'))
for (const b of books) checkBook(b)
const template = readFileSync('index.html', 'utf8')
const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
const short = (text, n) =>
  text.length <= n
    ? text
    : text
        .slice(0, n - 1)
        .replace(/\s+\S*$/, '')
        .trim() + '…'
const preview = /<!-- preview -->[\s\S]*?<!-- \/preview -->/
assert.match(template, preview)
const check = process.argv.includes('--check')
function page(path, title, description, art, alt, book) {
  const canonical = base + path
  const image = base + 'assets/share/' + art + '.jpg'
  const fields = {
    'og:site_name': 'The Nepal Archive',
    'og:type': 'website',
    'og:url': canonical,
    'og:title': title,
    'og:description': description,
    'og:image': image,
    'og:image:secure_url': image,
    'og:image:type': 'image/jpeg',
    'og:image:width': 1200,
    'og:image:height': 630,
    'og:image:alt': alt,
    'twitter:card': 'summary_large_image',
    'twitter:title': short(title, 70),
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': alt,
  }
  const meta = [
    '<!-- preview -->',
    `<title>${escape(title)}</title>`,
    `<link rel="canonical" href="${escape(canonical)}" />`,
    `<meta name="description" content="${escape(description)}" />`,
    ...Object.entries(fields).map(
      ([key, value]) =>
        `<meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${escape(value)}" />`,
    ),
    '<!-- /preview -->',
  ].join('\n    ')
  let html = template.replace(preview, () => meta)
  if (path) {
    const prefix = book ? '../../' : '../'
    const fallback =
      path === 'collections/'
        ? '<h2>Linked collections</h2><a href="data/index-heritage.json">Nepal Heritage Catalogue</a> · <a href="data/index-lineages.json">Cast in Nepal</a> · <a href="data/index-himalaya.json">Digital Himalaya</a> · <a href="data/index-archive.json">Archive Nepal</a>'
        : path === 'communities/'
        ? '<h2>Communities of Nepal</h2><a href="data/census.json">Census tables</a> · <a href="data/khas-histories.json">Khas Arya histories</a> · <a href="data/reading-histories.json">Community timelines</a> · <a href="data/settlements.json">Settlement histories</a> · <a href="data/community-photos.json">Photograph credits</a> · <a href="data/community-literacy.json">Literacy</a> · <a href="data/contemporary-society.json">Recent research on society</a> · <a href="data/contemporary-settlements.json">Recent research on settlements</a> · <a href="data/contemporary-hills.json">Recent research on hill and mountain communities</a> · <a href="data/contemporary-tarai.json">Recent research on the Tarai</a>'
        : path === 'readings/'
        ? `<h2>Community readings</h2>${readings
            .map(
              (n) =>
                `<h3>${escape(n.title)}</h3><p>${escape(n.finding)}</p><ul>${n.citations
                  .map((c) => {
                    const b = books.find((book) => book.id === 'book-' + c.book)
                    const file = c.copyBytes
                      ? 'library/excerpt-' + c.book + '-' + c.scan + '.pdf'
                      : b.scan.url + '#page=' + c.scan
                    return `<li><a href="${escape(file)}">${escape(b.title)} · ${escape(c.section || 'p. ' + c.page)} · Scan ${c.scan}</a></li>`
                  })
                  .join('')}</ul>`,
            )
            .join('')}`
        : book
          ? `<h2>${escape(book.title)}</h2><p>${escape(book.authors.join(', '))} · ${book.year}</p><p>${escape(book.description)}</p><a href="${escape(book.readUrl)}">Open source edition</a>`
          : `<h2>Books on Nepal</h2><ul>${books.map((b) => `<li><a href="books/${b.id.slice(5)}/">${escape(b.title)}</a> (${b.year})</li>`).join('')}</ul>`
    html = html
      .replace('<base href="./"', `<base href="${prefix}"`)
      .replace('<html lang="en">', '<html lang="en" data-shelf="true">')
      .replace(/<noscript[\s\S]*?<\/noscript\s*>/, () => `<noscript>${fallback}</noscript>`)
  }
  if (check) {
    assert.ok(existsSync('assets/share/' + art + '.jpg'), art)
    assert.ok(
      readFileSync(path + 'index.html', 'utf8') === html,
      'Rebuild ' + canonical + ' with node tools/share-pages.mjs',
    )
  } else {
    if (path) mkdirSync(path, { recursive: true })
    writeFileSync(path + 'index.html', html)
  }
}
page(
  '',
  'The Nepal Archive · Books, artifacts and history of Nepal',
  'Read books on Nepal, explore museum objects, listen to field recordings and follow the history of communities across the country.',
  'archive',
  'Boudhanath Stupa in Kathmandu framed by prayer flags at sunset. Photograph by Bijay Chaurasia Photography.',
)
const onsite = books.filter((b) => b.scan || b.text || b.frame).length
page(
  'books/',
  'Books on Nepal · Anthropology, ethnicity and history',
  `Read ${onsite} titles here, from historical accounts and ethnographies to illustrated stories in the languages of Nepal. Browse scanned covers and follow each source.`,
  'library',
  'The Nepal Archive reading room with four historical volumes by Percy Brown, A. H. Savage Landor, Henry Ambrose Oldfield and Sylvain Lévi.',
)
page(
  'collections/',
  'Linked collections · The Nepal Archive',
  'Search museum objects, historical photographs, names, clan terms, journals and field collections from four catalogues on Nepal.',
  'archive',
  'Boudhanath Stupa in Kathmandu at sunset. Photograph by Bijay Chaurasia Photography.',
)
page(
  'communities/',
  'Communities of Nepal · The Nepal Archive',
  'Explore contemporary research, photographs, timelines and census records for 153 communities and identities in Nepal, including Khas Arya.',
  'archive',
  'Boudhanath Stupa in Kathmandu at sunset. Photograph by Bijay Chaurasia Photography.',
)
page(
  'readings/',
  'Community readings · The Nepal Archive',
  'Explore eight communities in Nepal through books, field studies and stories. Compare accounts and follow each citation to the scanned page.',
  'archive',
  'Boudhanath Stupa in Kathmandu framed by prayer flags at sunset. Photograph by Bijay Chaurasia Photography.',
)
for (const b of books) {
  assert.match(b.id, /^book-[a-z0-9-]+$/)
  const slug = b.id.slice(5)
  const byline = short(b.authors.join(', '), 62)
  const description = short(`${byline} · ${b.year} · ${b.language}. ${b.description}`, 175)
  page(
    'books/' + slug + '/',
    b.title + ' · The Nepal Archive',
    description,
    'books/' + slug,
    b.cover.type + ' · ' + b.title,
    b,
  )
}
console.log(check ? 'Checked' : 'Wrote', books.length + 5, 'social preview pages.')
