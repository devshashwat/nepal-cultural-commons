import { load, normalize } from './catalog.js?v=archive2'
import { externalLink } from './safety.js'

// Derive a stable, local catalogue address from the source and its title.
// The release checks reject collisions so changes to sort order never move a record.
export function recordPath(x) {
  let id = 5381
  for (const c of x.url+'|'+x.title) id = (Math.imul(id,33) ^ c.codePointAt(0)) >>> 0
  return '#record/'+x.key+'-'+id.toString(36)
}

export const collections = {
  heritage: {
    name: 'Nepal Heritage Catalogue', label: 'Heritage abroad', url: 'https://prazg.github.io/Nepal_Heritage_Catalogue/',
    scope: 'Museum objects, archival guides and reported returns',
    note: 'The object index uses CC0 metadata selected from the 24 December 2026 catalogue. A passing mention of Nepal can also appear here. Check the holding institution’s record for attribution and rights. Reported return dates can differ from dates of reinstallation.',
  },
  lineages: {
    name: 'Cast in Nepal', label: 'Names & lineages', url: 'https://github.com/rishav-dahal/cast-in-Nepal/blob/main/README.md',
    scope: 'Names, gotras and clan terms in English and Nepali',
    note: 'Rishav Dahal’s community catalogue records traditions that may differ between families. Names can be shared across communities. A surname alone cannot establish anyone’s caste, ancestry or kinship.',
  },
  himalaya: {
    name: 'Digital Himalaya', label: 'Field collections', url: 'https://www.digitalhimalaya.com/',
    scope: 'Films, field notes, language resources and journals',
    note: 'Explore collection guides from the original Digital Himalaya project. Some older media players and downloads no longer work. Historical descriptions reflect the terminology and viewpoints of their authors.',
  },
  archive: {
    name: 'Archive Nepal', label: 'Digital archive', url: 'https://www.archivenepal.org/digitalhimalaya',
    scope: 'Digital Himalaya publications hosted by Archive Nepal',
    note: 'Archive Nepal took on stewardship of Digital Himalaya in 2024. These links open individual resources on the host’s servers. Dates follow the catalogue and may differ from the year of filming. Some scans are large. Rights remain with the creators and publishers.',
  },
}
const fold = (s) => normalize(s).replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim()
let pending
export function getCollections() {
  if (!pending) pending = Promise.all(Object.entries(collections).map(async ([key, info]) => {
    const items = await load('index-' + key)
    const result = []
    for (const x of items) {
      // Yield regularly while folding large catalogues so search stays interactive.
      if (result.length % 250 === 0 && globalThis.scheduler?.yield) await scheduler.yield()
      externalLink(x.url)
      if (x.original) externalLink(x.original)
      if (x.image && !/^assets\/heritage\/[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.jpg$/.test(x.image)) throw new Error('Invalid thumbnail')
      result.push({ ...x, key, terms: fold([x.title, x.ne, x.date, x.description, x.kind, info.name,
        ...x.tags || [], ...x.groups || []].join(' ')), titleKey: fold(x.title), neKey: fold(x.ne || '') })
    }
    return result
  })).catch((err) => {
    pending = null
    throw err
  })
  return pending
}

// Mix the four catalogues so smaller collections appear on the first page.
export function combine(volumes) {
  const rows = []
  const shared = new Map(volumes.flat().filter((x) => x.key === 'archive').map((x) => [x.url,x]))
  const guides = new Set(volumes.flat().filter((x) => x.key === 'himalaya').map((x) => x.url))
  for (let i = 0; i < Math.max(...volumes.map((v) => v.length)); i++) {
    for (const v of volumes) {
      const x = v[i]
      if (!x || (x.key === 'archive' && guides.has(x.url))) continue
      const item = x.key === 'himalaya' && shared.get(x.url)
      rows.push(item ? { ...x, shared:true, series:item.tags[0], terms:x.terms + ' ' + item.terms } : x)
    }
  }
  return rows
}
export function searchIndex(rows, { q, source, kind, pictures }) {
  const phrase = fold(q)
  const words = phrase ? phrase.split(' ') : []
  const matches = rows.filter((x) => (!source || x.key === source || (source === 'archive' && x.shared)) && (!kind || x.kind === kind)
    && (!pictures || x.image) && words.every((w) => w.length < 4 ? (' ' + x.terms + ' ').includes(' ' + w + ' ') : x.terms.includes(w)))
  if (!phrase) return matches
  const rank = (x) => x.titleKey === phrase || x.neKey === phrase ? 0
    : x.titleKey.startsWith(phrase) || x.neKey.startsWith(phrase) ? 1
    : x.titleKey.includes(phrase) ? 2 : 3
  return matches.sort((a,b) => rank(a) - rank(b))
}
