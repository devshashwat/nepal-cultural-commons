// Keep source links for published works and stable archive links for original entries.
function source(r, archiveURL) {
  if (r.doi) return 'https://doi.org/' + r.doi
  if (r.category === 'book') return r.readUrl
  if (r.category === 'artifact') return r.sources[0].url
  return archiveURL(r)
}

export function citation(r, archiveURL) {
  const fullStop = (text) => (/[.?!]$/.test(text) ? text : text + '.')
  const url = source(r, archiveURL)
  if (r.category === 'artifact')
    return `${fullStop(r.title)} ${fullStop(r.date)} ${fullStop(r.medium)} ${r.museum}, ${r.accession}. ${url}`
  if (r.category === 'book' || r.doi)
    return `${r.authors.join(', ')} (${r.year}). ${fullStop(r.title)} ${fullStop(r.publisher || r.journal)} ${url}`
  return `“${fullStop(r.title)}” The Nepal Archive. Accessed ${new Date().toISOString().slice(0, 10)}. ${url}`
}

// Use the catalogue's author spellings. Do not infer family names or convert
// approximate object dates and historical event years into publication dates.
export function ris(r, archiveURL) {
  const type = r.doi ? 'JOUR' : r.category === 'book' ? 'BOOK' : r.category === 'artifact' ? 'ART' : 'ELEC'
  const lines = []
  const add = (key, value) => {
    if (value) lines.push(key + '  - ' + String(value).replace(/[\r\n]+/g, ' '))
  }
  add('TY', type)
  add('TI', r.title)
  if (type === 'BOOK' || type === 'JOUR') {
    for (const author of r.authors) add('AU', author)
    add('PY', r.year)
    add('PB', r.publisher)
    add('JO', r.journal)
    add('DO', r.doi)
    add('LA', r.language)
  } else if (type === 'ART') {
    add('N1', [r.date, r.medium, r.museum, r.accession].join(' · '))
  } else {
    add('T2', 'The Nepal Archive')
    add('Y2', new Date().toISOString().slice(0, 10).replaceAll('-', '/'))
  }
  add('UR', source(r, archiveURL))
  return lines.join('\r\n') + '\r\nER  -\r\n'
}
