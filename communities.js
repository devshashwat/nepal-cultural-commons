import { routes } from './accounts.js?v=1'
import { load, normalize } from './catalog.js?v=archive2'
import { externalLink } from './safety.js'

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
const bookPage = /^books\/([a-z0-9-]+)\/\?scan=([1-9]\d*)$/
const stories = ['khas', 'reading', 'social', 'eastern', 'additional', 'plains', 'other', 'regional', 'mountain', 'society', 'settlement']
const contemporary = ['hills', 'settlements', 'tarai', 'society']
const names = {
  kshetri: 'chhetri', 'brahman-hill': 'bahun', 'newa-newar': 'newar',
  'yakthung-limbu': 'limbu', 'sanyasi-dasnami': 'sannyasi-dasnami', gaine: 'gandharba',
}
const photos = {
  'khas-arya': ['sinja'], khas: ['sinja'], lhopa: ['lo'], maithil: ['janakpur'],
  gandharba: ['sarangi'], newar: ['newar','devi-nach','peacock-window','rice'],
  gurung: ['gurung','ghandruk','tamu-lhosar'], sherpa: ['sherpa','thame','summit'],
  tharu: ['tharu','ashtimki','mokha','tharu-food'],
}
const contextPhotos = new Set(['sinja', 'lo', 'janakpur', 'sarangi', 'ghandruk', 'thame', 'peacock-window', 'rice'])
const fold = (s) => normalize(s).replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim()
let pending
export function directory(archive) {
  if (!pending) pending = build(archive).catch((error) => {
    pending = null
    throw error
  })
  return pending
}

async function build(archive) {
  const [census, residence, settlements, enumeration, collection, literacy, portraits, linked, volumes, research, originsA, originsB, migration] = await Promise.all([
    ...['census', 'residence', 'settlements', 'enumeration', 'community-photos', 'community-literacy', 'portrait-albums', 'community-links'].map(load),
    Promise.all(stories.map((s) => load(s + '-histories'))),
    Promise.all(contemporary.map((s) => load('contemporary-' + s))),
    load('origins-a'),load('origins-b'),load('migration'),
  ])
  const groups = new Map()
  const images = new Map(archive.records.flatMap((r) => r.images)
    .concat(archive.images).map((m) => [m.file.split('/').pop().split('.')[0], m]))
  for (const c of census.groups) {
    const key = slug(c.name)
    const note = settlements.find((s) => s.name === c.name)
    const id = names[key] || (note ? slug(note.title) : key)
    groups.set(id, { id, title: note?.title || c.name, ne: c.ne, c, note, context: enumeration[c.name] })
  }
  for (const note of settlements.filter((s) => !s.name)) {
    const id = slug(note.title)
    groups.set(id, { id, title: note.title, ne: note.ne, note })
  }
  for (const history of volumes.flat()) {
    const { id } = history
    for (const s of history.sources) if (!bookPage.test(s.url)) externalLink(s.url)
    groups.set(id, { ...groups.get(id), ...history })
  }
  for (const record of archive.records.filter((r) => r.category === 'community')) {
    const id = slug(record.title)
    const g = groups.get(id) || { id, title: record.title, ne: record.ne }
    groups.set(id, { ...g, record })
  }
  for (const volume of research) {
    for (const [id, notes] of Object.entries(volume)) {
      const g = groups.get(id)
      if (!g || g.studies || !notes.length) throw new Error('Invalid research profile ' + id)
      for (const study of notes) externalLink(study.url)
      g.studies = notes.sort((a,b) => b.year - a.year)
    }
  }
  const supplements={...originsA,...originsB}
  for (const g of groups.values()) {
    const article=supplements[g.id]
    g.route=routes[g.id]
    if (article) {
      const refs=article.sources.map(source=>{
        if(!bookPage.test(source.url)) externalLink(source.url)
        const n=g.sources.findIndex(s=>s.url===source.url && s.label===source.label)
        return n>=0 ? n+1 : g.sources.push(source)
      })
      g.originNote=article.text
      g.origins+='\n\n'+article.text+' '+refs.map(n=>'['+n+']').join(' ')
      if(article.route) g.route=[...article.route.slice(0,6),refs[article.route[6]-1]]
    }
    if(g.c) g.migrants=migration[g.c.name]

    const original = photos[g.id]?.map((key) => images.get(key)) || g.record?.images || []
    const prior = original.map((m) => ({
      ...m, role: contextPhotos.has(m.file.split('/').pop().split('.')[0]) ? 'context' : 'community',
    }))
    const additions=collection[g.id]||[]
    g.images=[...additions,...prior.filter(m=>!additions.some(n=>n.file===m.file||n.source===m.source))]
    // A cross-border picture supplements the photographs from Nepal.
    if (g.images[0]?.crossBorder && g.images.some(m=>m.role==='community'))
      g.images.sort((a,b)=>Number(b.role==='community')-Number(a.role==='community'))
    if (g.id === 'khas-arya' && prior.length)
      prior[0].description += ' The valley was a centre of the medieval Khas kingdom. The modern electoral category covers several communities with different histories.'
    g.terms = fold([g.title, g.ne, g.c?.name, g.c?.ne, g.note?.ne, g.region, g.record?.region,
      ...(g.aliases || []), ...(g.c?.history.map((h) => h.name) || []), ...(g.record?.tags || []),
    ].join(' '))
  }
  return { groups: [...groups.values()].sort((a,b) => a.title.localeCompare(b.title,'en')),
    byId: groups, census, residence, literacy, portraits, linked }
}

export function findGroups(groups, query) {
  const phrase = fold(query)
  if (!phrase) return query.trim() ? [] : groups
  const words = phrase.split(' ')
  const rank = (g) => [g.title, g.ne, g.c?.name, g.c?.ne].some((x) => x && fold(x) === phrase)
    ? 0 : g.terms.startsWith(phrase) ? 1 : 2
  return groups.filter((g) => words.every((word) => g.terms.includes(word)))
    .sort((a,b) => rank(a) - rank(b))
}
