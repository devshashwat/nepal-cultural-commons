import { externalLink, validateCatalogue } from './safety.js'

// Topic order also determines the order of the browse controls.
export const topics = {
  all: ['All entries', 'layers', 'Archive'],
  book: ['Books', 'book-open', 'Book'],
  artifact: ['Artifacts', 'landmark', 'Artifact'],
  history: ['History', 'history', 'History'],
  community: ['Communities', 'users', 'Community'],
  music: ['Music & dance', 'music', 'Music & dance'],
  festival: ['Festivals', 'flags', 'Festival'],
  language: ['Languages', 'languages', 'Language & script'],
  art: ['Arts & life', 'flower', 'Arts & life'],
  place: ['Places', 'map-pin', 'Place'],
  research: ['Research', 'book-open', 'Research'],
}
export const load = async (name, attempt = 0) => {
  if (!/^(?:text\/)?[a-z0-9-]+$/.test(name)) throw new Error('Invalid collection name')
  const res = await fetch('data/' + name + '.json' + (name === 'community-photos' ? '?v=people2' : name === 'books' ? '?v=secure1' : name === 'history-images' ? '?v=journey1' : ''))
  if (!res.ok) {
    // Retry transient errors with backoff: bursts of tile images can briefly throttle connections.
    if (attempt < 4 && res.status !== 404) {
      await new Promise((done) => setTimeout(done, [300, 650, 1100, 1600][attempt]))
      return load(name, attempt + 1)
    }
    throw new Error('Failed to load ' + name)
  }
  return res.json()
}
const basic = (text) => text.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ')
// Fold Latin accents for lookup, keeping Devanagari vowel signs intact.
export const normalize = (text) =>
  basic(text)
    .replace(/[\u200b-\u200d\u2060\ufeff]/gu, '')
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{Mark}+/gu, '$1')
    .normalize('NFC')
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966))
    .replace(/[’‘]/g, "'")

// Keep the extra lookup fields out of the catalogue download and related-entry logic.
const searchIndex = new WeakMap()
const topicNames = {
  book: 'किताब पुस्तक',
  artifact: 'कलाकृति पुरावस्तु',
  history: 'इतिहास',
  community: 'समुदाय जाति',
  music: 'संगीत सङ्गीत नृत्य',
  festival: 'पर्व चाड',
  language: 'भाषा लिपि',
  art: 'कला',
  place: 'स्थान ठाउँ',
  research: 'अनुसन्धान शोध',
}
const foldSearch = (normalized) =>
  normalized
    .replace(/ँ/gu, 'ं')
    .replace(/ङ्(?=[क-घ])/gu, 'ं')
    .replace(/'/gu, '')
    .replace(/[^\p{L}\p{N}\p{M}.]+/gu, ' ')
    .replace(/\.(?=\s|$)/gu, '')
    .trim()
const lookup = (text) => foldSearch(normalize(text))

function prepareSearch(records) {
  // Use the archive's own bilingual names to find, for example, English books
  // on थारू. Match whole names so Rai does not add राई to every mention of Terai.
  const names = records.filter((r) => r.ne).map((r) => [' ' + lookup(r.title) + ' ', r.ne])
  for (const r of records) {
    const fields = [r.title, r.language, r.region, r.province, ...r.tags]
    // Keep a gap between fields so two adjacent tags cannot form a new name.
    const metadata = ' ' + fields.filter(Boolean).map(lookup).join('  ') + ' '
    const translated = names.filter(([name]) => metadata.includes(name)).map(([, name]) => name)
    const titles = [r.title, r.ne].filter(Boolean).map(lookup)
    const identifiers = [r.id, r.doi, r.accession].filter(Boolean).map(lookup)
    const subjects = lookup([...translated, ...(r.authors || []), topicNames[r.category]].join(' '))
    const text = ' ' + foldSearch(r.search) + ' ' + subjects + ' '
    searchIndex.set(r, { titles, identifiers, subjects: metadata + subjects + ' ', text })
  }
}

export function indexedText(record) {
  return searchIndex.get(record)?.text || record.search
}

export function searchRecords(records, query, rank = true) {
  if (!query.trim()) return records.slice()
  const raw = query.trim().replace(/[“”]/gu, '"').replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
  const terms = [...raw.matchAll(/"([^"]+)"|[^\s"]+/gu)]
    .map(([word, phrase]) => lookup(phrase || word))
    .filter(Boolean)
  if (!terms.length) return []
  const full = terms.join(' ')
  const scores = new Map()
  const matches = records.filter((r) => {
    const { titles, identifiers, subjects, text } = searchIndex.get(r)
    if (!terms.every((term) => text.includes(term))) return false
    if (!rank) return true
    let score = 0
    if (titles.includes(full) || identifiers.includes(full)) score = 6
    else if (titles.some((title) => title.startsWith(full))) score = 5
    else if (titles.some((title) => (' ' + title).includes(' ' + full))) score = 4
    else if (terms.every((term) => titles.some((title) => (' ' + title).includes(' ' + term))))
      score = 3
    else if (terms.every((term) => subjects.includes(' ' + term + ' '))) score = 2
    else if (terms.every((term) => text.includes(' ' + term))) score = 1
    scores.set(r, score)
    return true
  })
  // Stable ties preserve the editorial order. Explicit sort choices take precedence.
  return rank ? matches.sort((a, b) => scores.get(b) - scores.get(a)) : matches
}

const slug = (text) =>
  basic(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-$/, '')
function mediaFromLegacy(m) {
  return {
    ...m,
    author: m.credit,
    originalTitle: m.original_title,
    source: m.url,
    licenseUrl: m.license_url,
    file: 'data' + m.file,
    description: m.title,
  }
}
const months = 'January February March April May June July August September October November December'.split(' ')
function withinYear(date) {
  const match = /^(?:(\d{1,2}) )?([A-Z][a-z]+) /.exec(date)
  return match ? (months.indexOf(match[2])+1)*32 + Number(match[1]||0) : 0
}
export function chronology(a,b) {
  return a.year-b.year || withinYear(a.date)-withinYear(b.date)
}
export async function getArchive() {
  const [
    legacy,
    media,
    voices,
    communities,
    music,
    languages,
    guides,
    photos,
    tracks,
    papers,
    sources,
    books,
    artifacts,
    events,
    historyImages, earlyHistory, modernHistory, earlyDates, modernDates,
    regmi,
    readings,
  ] = await Promise.all(
    [
      'records',
      'media',
      'pronunciations',
      'communities',
      'music',
      'languages',
      'guides',
      'photos',
      'audio',
      'research',
      'sources',
      'books',
      'artifacts',
      'history',
      'history-images', 'history-early', 'history-modern', 'chronicle-early', 'chronicle-modern',
      'regmi',
      'readings',
    ].map(load),
  )
  const clips = [...tracks, ...voices.map(mediaFromLegacy)]
  const images = [...photos, ...media.map(mediaFromLegacy)]
  for (const id of ['khaijadi', 'lalitpur']) {
    const item = tracks.find((t) => t.file.endsWith('/' + id + '.mp3'))
    images.push({
      ...item,
      file: 'assets/audio/' + id + '.jpg',
      description: item.title,
      changes: 'Video still at 00:06, JPEG conversion',
    })
  }
  const base = legacy
    .filter((r) => !events.some((e) => e.id === r.id))
    .filter((r) => !['Q34379', 'Q11404', 'Q212892', 'Q1051772', 'Q2407339'].includes(r.id))
  const records = base.map((r) => ({
    id: r.id,
    category:
      {
        heritage: 'place',
        practice: 'art',
        object: 'art',
        person: 'art',
        event: 'research',
        institution: 'research',
        publication: 'research',
        archive: 'research',
      }[r.kind] || r.kind,
    title: r.name.replace(/ people$/, ''),
    ne: r.name_ne,
    description: r.description,
    descriptionNe: r.description_ne,
    region: r.province,
    province: r.province,
    lat: r.lat,
    lon: r.lon,
    tags: [...r.aliases, ...Object.values(r.names)],
    links: r.relations.map((x) => x.target),
    sources: [{ label: 'Wikidata · ' + r.id + ' · source revision', url: r.url }],
    claims: r.claims.filter((c) => c.predicate !== 'Source description'),
  }))
  function merge(list, category) {
    for (const g of list) {
      const cat = category || g.category
      const index = records.findIndex((r) => r.category === cat && r.title === g.title)
      const existing = records[index] || { id: cat + '-' + slug(g.title), sources: [], tags: [] }
      const tags = [...new Set([...g.tags, ...existing.tags])]
      const sources = [...g.sources, ...existing.sources]
      // Preserve the original identity and category when layering on editorial material.
      const merged = {
        ...existing,
        ...g,
        id: existing.id,
        category: cat,
        tags,
        sources,
        guide: true,
      }
      if (index < 0) records.push(merged)
      else records[index] = merged
    }
  }
  merge(communities, 'community')
  merge(music, 'music')
  merge(languages, 'language')
  merge(guides)
  const sun = tracks.find((t) => t.file.endsWith('sunuwar.mp3'))
  merge(
    [
      {
        title: sun.title,
        ne: 'सुनुवार सङ्गीत',
        region: '',
        description:
          'The contributor identifies this recording as Sunuwar music. The source leaves the names of the performers, the occasion and the location undocumented. Listen to the track alongside the Sunuwar community profile, with these gaps in mind.',
        tags: ['Sunuwar'],
        sources: [{ label: 'Wikimedia Commons · ' + sun.originalTitle, url: sun.source }],
      },
    ],
    'music',
  )
  for (const p of papers) {
    records.push({
      ...p,
      id: 'paper-' + slug(p.doi),
      category: 'research',
      description: p.authors.join(', ') + ' · ' + p.journal + ' · ' + p.year,
      sources: [{ label: 'Read the paper · ' + p.doi, url: 'https://doi.org/' + p.doi }],
      tags: [],
    })
  }
  const artMedia = artifacts.flatMap((r) => r.images)
  images.push(...artMedia, ...historyImages)
  const historyArt = {
    'history-courts': 'bhaktapur',
    'history-krishna': 'patan-night',
    'history-nyatapola': 'taumadhi',
    'history-kumari': 'basantapur',
    'history-valley': 'bhaktapur',
    'history-janaki': 'janakpur',
    'history-unesco': 'boudhanath',
    'history-restoration': 'patan-night',
  }
  for (const [i, b] of books.entries()) {
    records.push({
      ...b,
      category: 'book',
      reader: b.text || (b.scan ? 'pdf' : b.frame ? 'web' : null),
      edition: i,
      images: [],
    })
  }
  for (const a of artifacts) records.push({ ...a, category: 'artifact' })
  const notes = new Map([...earlyHistory,...modernHistory].map(n=>[n.id,n]))
  for (const e of events) {
    const historyNote = notes.get(e.id)
    for (const s of historyNote.sources) externalLink(s.url)
    const image =
      historyImages.find((m) => m.event === e.id) ||
      images.find((m) => m.id && m.id === historyArt[e.id])
    const previous = legacy.find((r) => r.id === e.id)
    records.push({
      ...e,
      category: 'history', historyNote,
      ne: e.ne || previous?.name_ne,
      images: image ? [image] : [],
    })
  }
  const chronicleArt = {'chron-power-bangladesh':'tihar','chron-kurtha-test':'janakpur'}
  for (const event of [...earlyDates,...modernDates]) {
    const image = images.find(m=>m.id && m.id===chronicleArt[event.id])
    records.push({...event,category:'history',brief:true,tags:[],images:image?[image]:[]})
  }
  const gallery = {
    Kathmandu: ['basantapur','stupa'],
    Ghandruk: ['ghandruk'],
    Newar: ['newar'],
    Tharu: ['tharu', 'mokha', 'tharu-food'],
    Tamang: ['tamang'],
    Limbu: ['limbu'],
    Gurung: ['gurung', 'ghandruk'],
    Magar: ['magar', 'weaving'],
    Sherpa: ['sherpa', 'thame'],
    Rai: ['sakela', 'silli'],
    'Newar music': ['lalitpur'],
    'Khaijadi bhajan': ['khaijadi'],
    'Panchai baja': ['panche-baja'],
    Sakela: ['silli', 'sakela'],
    'Indra Jatra': ['devi-nach'],
    'Biska Jatra': ['bisket-jatra'],
    'Tamu Lhosar': ['tamu-lhosar'],
    'Ashtimki painting': ['ashtimki'],
    'Newa architecture': ['peacock-window'],
    Yomari: ['yomari'],
    Bhaktapur: ['taumadhi', 'rice'],
    'Dhaka topi': ['dhaka-topi'],
    'Janaki Mandir': ['janakpur'],
    Janakpurdham: [],
    'Kathmandu Valley': [],
    'Maghe Sankranti': ['magar'],
    'Nepal Bhasa': ['ranjana'],
  }
  const audioMap = {
    'Nepalese sarangi': 'sarangi',
    'Newar music': 'lalitpur',
    Basuri: 'basuri',
    'Khaijadi bhajan': 'khaijadi',
    'Sunuwar music': 'sunuwar',
    Lumbini: 'ne-lumbini',
    'Changu Narayan Temple': 'ne-changu-narayan',
  }
  const featured = [
    'Tharu',
    'Nepalese sarangi',
    'Indra Jatra',
    'Ghandruk',
    'Boudhanath',
    'Gurung',
    'Panchai baja',
    'Biska Jatra',
    'Ranjana script',
    'Dhaka topi',
    'Madal',
    'Limbu',
    'Yomari',
    'Newar music',
    'Tamu Lhosar',
    'Newa architecture',
    'Sherpa',
    'Ashtimki painting',
    'Bhaktapur',
    'Sakela',
    'Tamang',
    'Janaki Mandir',
    'Magar',
    'Newar',
    'Pokhara',
    'Tihar',
    'Khaijadi bhajan',
  ]
  // These identifiers become route fragments, CSS selectors and HTML attribute values.
  const seen = new Set()
  for (const r of records) {
    if (typeof r.id !== 'string' || !/^[a-zA-Z0-9-]+$/.test(r.id) || seen.has(r.id))
      throw new Error('Missing, invalid or duplicate record identifier')
    seen.add(r.id)
    if (
      typeof r.category !== 'string' ||
      !Object.hasOwn(topics, r.category) ||
      r.category === 'all'
    )
      throw new Error('Unknown record category in ' + r.id)
    if (r.scan && (!Number.isSafeInteger(r.scan.pages) || r.scan.pages < 1))
      throw new Error('Invalid page count in ' + r.id)
    const keys =
      (r.category !== 'language' || r.title === 'Nepal Bhasa') && Object.hasOwn(gallery, r.title)
        ? gallery[r.title]
        : null
    r.images ??= keys
      ? keys.map((k) => images.find((i) => i.file.includes('/' + k + '.')))
      : images.filter((i) => i.entity === r.id)
    r.audio = Object.hasOwn(audioMap, r.title)
      ? clips.find((c) => c.file.includes('/' + audioMap[r.title] + '.'))
      : undefined
    r.search = normalize(
      [
        r.title,
        r.ne,
        r.description,
        r.descriptionNe,
        r.historyNote?.text,
        r.historyNote?.details.map(d=>d.date+' '+d.text).join(' '),
        r.category,
        topics[r.category][0],
        r.region,
        r.province,
        r.doi,
        r.date,
        r.year,
        r.accession,
        r.medium,
        r.museum,
        r.type,
        r.genre,
        r.kind,
        r.series,
        r.publisher,
        r.language,
        r.authors?.join(' '),
        r.id,
        r.audio?.title,
        r.audio?.author,
        ...r.images.map((image) => image.author),
        r.credit,
        r.access,
        r.category === 'community' ? 'ethnicity ethnic people' : '',
        ...r.tags,
      ].join(' '),
    )
    const index = featured.indexOf(r.title)
    r.rank =
      index !== -1 && r.images.length
        ? index
        : r.images.length
          ? 35
          : r.audio
            ? 40
            : r.guide
              ? 45
              : r.doi
                ? 55
                : 50
  }
  for (const r of records) {
    if (r.category === 'book')
      r.rank = !r.reader ? 45 : r.edition < 16 ? 1 + r.edition : r.series ? 40 : 22
    if (r.category === 'artifact') r.rank = 2
    if (r.category === 'history') r.rank = r.brief ? 35 : r.images.length ? 3 : 24
  }
  records.sort((a, b) => a.rank - b.rank)
  for (const clip of clips) {
    const duration = clip.duration ?? clip.duration_seconds
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('Invalid recording duration')
  }
  const catalogue = { records, clips, images, sources, regmi, readings }
  validateCatalogue(catalogue)
  indexReadings(records, readings)
  prepareSearch(records)
  return catalogue
}

// Each comparison belongs to the community profiles and the editions it cites.
export function indexReadings(records, readings) {
  const byId = new Map(records.map((r) => [r.id, r]))
  const ids = new Set()
  const text = (s) => typeof s === 'string' && s.trim().length > 0
  for (const note of readings) {
    if (
      !/^[a-z0-9-]+$/.test(note.id) ||
      ids.has(note.id) ||
      !text(note.title) ||
      !text(note.finding) ||
      !Array.isArray(note.communities) ||
      !note.communities.length ||
      new Set(note.communities).size !== note.communities.length ||
      !Array.isArray(note.citations) ||
      note.citations.length < 2
    )
      throw new Error('Invalid comparison ' + note.id)
    ids.add(note.id)
    const groups = note.communities.map((id) => byId.get(id))
    if (groups.some((r) => r?.category !== 'community'))
      throw new Error('Unknown community in ' + note.id)
    const editions = new Set()
    for (const c of note.citations) {
      const book = byId.get('book-' + c.book)
      if (
        !book?.scan ||
        editions.has(book) ||
        !Number.isSafeInteger(c.scan) ||
        c.scan < 1 ||
        c.scan > book.scan.pages ||
        !text(c.note) ||
        (c.by !== undefined && !text(c.by)) ||
        (c.page === undefined
          ? !text(c.section)
          : !Number.isSafeInteger(c.page) || c.page < 1 || c.section !== undefined)
      )
        throw new Error('Invalid citation in ' + note.id)
      editions.add(book)
      if (c.copyBytes !== undefined) {
        if (
          book.licenseUrl !== 'https://creativecommons.org/licenses/by/4.0/' ||
          !Number.isSafeInteger(c.copyBytes) ||
          c.copyBytes < 1 ||
          c.copyBytes > 2 * 1024 * 1024
        )
          throw new Error('Invalid local page copy in ' + note.id)
        book.pageCopies ??= {}
        book.pageCopies[c.scan] = {
          url: 'library/excerpt-' + c.book + '-' + c.scan + '.pdf',
          size: c.copyBytes,
          pages: 1,
        }
      }
    }
    const keywords = normalize(
      [
        note.title,
        note.finding,
        ...groups.map((r) => r.title),
        ...note.citations.flatMap((c) => [c.by, c.note]),
      ].join(' '),
    )
    for (const r of [...groups, ...editions]) {
      r.readings ??= []
      r.readings.push(note)
      r.search += ' ' + keywords
    }
  }
}
