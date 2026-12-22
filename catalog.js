// Topic order also determines the order of the browse controls.
export const topics = {
  all: ['All entries', 'layers', 'Archive'],
  community: ['Communities', 'users', 'Community'],
  music: ['Music & dance', 'music', 'Music & dance'],
  festival: ['Festivals', 'flags', 'Festival'],
  language: ['Languages', 'languages', 'Language & script'],
  art: ['Arts & life', 'flower', 'Arts & life'],
  place: ['Places', 'map-pin', 'Place'],
  research: ['Research', 'book-open', 'Research'],
}
export const load = async (name) => {
  const res = await fetch('data/' + name + '.json')
  if (!res.ok) throw new Error('Failed to load ' + name)
  return res.json()
}
export const normalize = (text) => text.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ')
const slug = (text) =>
  normalize(text)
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
  const base = legacy.filter(
    (r) => !['Q34379', 'Q11404', 'Q212892', 'Q1051772', 'Q2407339'].includes(r.id),
  )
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
      let existing = records.find((r) => r.category === cat && r.title === g.title)
      if (!existing) {
        existing = { id: cat + '-' + slug(g.title), category: cat, sources: [], tags: [] }
        records.push(existing)
      }
      const tags = [...new Set([...g.tags, ...existing.tags])]
      const links = [...g.sources, ...existing.sources]
      Object.assign(existing, g, { tags, sources: links, guide: true })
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
  const gallery = {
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
  for (const r of records) {
    const keys = r.category === 'language' && r.title !== 'Nepal Bhasa' ? null : gallery[r.title]
    r.images = keys
      ? keys.map((k) => images.find((i) => i.file.includes('/' + k + '.')))
      : images.filter((i) => i.entity === r.id)
    r.audio = audioMap[r.title] && clips.find((c) => c.file.includes('/' + audioMap[r.title] + '.'))
    r.search = normalize(
      [
        r.title,
        r.ne,
        r.description,
        r.descriptionNe,
        r.category,
        topics[r.category][0],
        r.region,
        r.province,
        r.doi,
        r.id,
        r.audio?.title,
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
  records.sort((a, b) => a.rank - b.rank)
  return { records, clips, images, sources }
}
