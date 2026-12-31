// Similarity uses catalogue metadata and editorial links only. Cache the catalogue,
// never the reader's history or queries. A refreshed discovery DB gets a new index.
import { fold } from './discovery.js?v=glide1'

const indexes = new WeakMap()
const ambiguous = new Set(['mount','valley','new','old','high','great','first','early','central','eastern','western',
  'changing','top','space','general','personal','part','study','introduction','fees','price','times'])
const ignore = new Set(('a an and are as at by for from how i in into is it of on or the to with what where when can my do get find check apply ' +
  'about nepal nepalese nepali national government public official online information number guide form forms list report reports data statistics ' +
  'fy bs ad annual package issue vol volume edition gaunpalika gaupalika mahanagarpalika sub nagarpalika गाउंपालिका ' +
  'district municipality city village rural province municipal metropolitan nagarpalika ma ko ka ke ra kasari garne ' +
  'नेपाल नेपाली नेपालमा र को का मा वा लागि कसरी गर्ने जिल्ला प्रदेश नगरपालिका गाउँपालिका महानगरपालिका जानकारी सेवा नम्बर').split(' '))
const service = (x) => ['services','health','safety','work','economy','law','education','infrastructure'].includes(x?.guide?.topic)
// For high-stakes tasks, use explicit subject relationships instead of broad
// shared words such as "help", "reach", "risk", "police" or a city name.
const guideGroups = [
  'passport-steps passport-documents',
  'nepali-embassy-directory nepal-embassy-country-coverage',
  'consular-attestation police-clearance-attestation',
  'ird-pan-forms ird-vat-act taxpayer-portal',
  'nrb-exchange-rates nrb-economic-reports nrb-financial-institutions',
  'nrb-payment-statistics nrb-economic-reports',
  'information-request information-appeal',
  'overseas-job-search check-recruiter migration-medical-agency',
  'migrant-injury-assistance migrant-family-assistance migrant-social-security',
  'see-exam-notices grade-12-exams',
  'tvet-institutes tvet-short-courses tvet-diplomas',
  'outbreak-bulletins public-health-factsheets dengue-programme',
  'dhm-weather-and-floods dhm-rainfall-watch dhm-climate-services dhm-stream-flow weather-for-farmers',
  'dhm-weather-and-floods bipad-hazard-alerts bipad-incident-register',
  'nepal-air-monitoring air-quality-reports',
  'nepal-earthquake-records bipad-hazard-trends bipad-data-archive',
  'ambulance-nepal kirtipur-ambulance-directory kirtipur-emergency-contacts',
  'ambulance-nepal kathmandu-emergency-contacts',
  'ambulance-nepal gandaki-ambulance-list',
  'suicide-prevention-helpline mental-health-policy',
  'social-allowance-application social-allowance-rates',
  'merokitta-survey municipal-land-offices land-minimum-values-2083',
]
const words = (s) => s.split(' ').filter(w => w.length > 1 && !ignore.has(w) && !/^\d+$/.test(w))

function append(map,key,value) {
  if (!map.has(key)) map.set(key,[])
  map.get(key).push(value)
}

function index(db,withTerms) {
  if (!indexes.has(db)) {
    const catalog = db.rows.filter(x => x.audio == null && !x.original)
    const profiles = new Map(), features = new Map()
    for (const x of catalog) {
      // One illustration per repetitive manuscript or periodical series.
      const title = (x.names?.[0] || fold(x.title)).replace(/ sound recording$/,'')
        .replace(/^text folio \d+ (recto|verso) /,'text folio ')
        .replace(/^\d+ nepali times .*/,'nepali times')
        .replace(/^(bulletin of tibetology|himal southasian|chowkidar) (?:volume|vol|\d+).*/,'$1')
      features.set(x,{title})
      if (x.g?.record) profiles.set(x.g.record.id,x)
    }
    indexes.set(db,{catalog,profiles,features})
  }
  const idx = indexes.get(db)
  if (withTerms && !idx.postings) {
    idx.work ||= buildTerms(db,idx)
    // An early tap finishes the same work, never reads a partial index.
    while (!idx.work.next().done) {}
    delete idx.work
  }
  return idx
}

// Share the exact same iteration order with synchronous indexing: tied
// recommendations must not depend on how much idle time the page had.
function* buildTerms(db,idx) {
  const {catalog,profiles,features} = idx
  let count = 0
  const postings = new Map(), titles = new Map(), links = new Map()
  for (const x of catalog) {
    if (++count % 128 === 0) yield
    const f = features.get(x)
    const names = new Set(words(f.title+' '+(x.names?.[1] || fold(x.ne || ''))))
    // In long citations, surname, institution and publication city are often
    // unrelated to the subject. Prefer the publisher's subject tags there.
    if (x.type === 'archive' && x.item?.tags?.[0] === 'Birds of Nepal') names.clear()
    // Museum tags carry the accession, object class, holding country,
    // century and donor credits. Only the object class describes its subject.
    const tags = x.type === 'heritage' && x.item ? x.item.tags?.[1] : x.tags
    const terms = new Set([...names,...words(fold(tags || ''))])
    f.names = names
    f.terms = terms
    for (const term of terms) append(postings,term,x)
    append(titles,f.title,x)
  }
  function connect(a,b) {
    if (!b || a === b) return
    append(links,a,b)
    append(links,b,a)
  }
  for (const x of catalog) {
    if (++count % 256 === 0) yield
    connect(x,x.parent)
    connect(x,x.profile)
    for (const id of x.r?.links || []) {
      if (id !== 'Q837') connect(x,profiles.get(id) || db.entries.get(id)) // Nepal is common to the whole collection.
    }
    for (const id of x.story?.groups || x.item?.groups || []) connect(x,db.profiles.get(id))
    for (const name of x.story?.related || []) {
      for (const y of titles.get(fold(name)) || []) connect(x,y)
    }
  }
  for (const group of guideGroups) {
    const rows = group.split(' ').map(id => db.byHref.get('#record/guide-'+id)).filter(Boolean)
    rows.forEach((a,i) => rows.slice(i+1).forEach(b => connect(a,b)))
  }
  Object.assign(idx,{postings,links,tasks:db.tasks})
}

// Prepare only the public catalogue, in short idle slices. Browsers without
// idle callbacks can yield between chunks on their background task queue.
const warming = new WeakSet()
export function prepareRecommendations(db) {
  if (warming.has(db) || indexes.get(db)?.postings) return
  warming.add(db)
  warmIndex(prepare())
  function* prepare() {
    const idx = index(db,false)
    if (idx.postings) return
    idx.work ||= buildTerms(db,idx)
    yield* idx.work
    delete idx.work
  }
}

export function warmIndex(work) {
  const schedule = () => {
    if (globalThis.requestIdleCallback) requestIdleCallback(step)
    else setTimeout(step, 20)
  }
  function step(deadline) {
    const end = performance.now() + Math.min(5, deadline?.timeRemaining() ?? 5)
    while (performance.now() < end) {
      if (work.next().done) return
    }
    schedule()
  }
  schedule()
}

// Seed affects cold starts and breaks ties, never changes evidence strength.
function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525,state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function coldScore(x,rand) {
  if (x.type === 'lineages' || x.type === 'sources' || service(x)) return 0
  return 1 + rand() + (x.picture || x.note || x.guide || x.level === 'district' ? 0.75 : 0)
}

function related({catalog,features,postings,links,tasks},anchors,q) {
  const scores = new Map()
  const terms = [...new Set(words(q))]
  const add = (x,weight) => scores.set(x,(scores.get(x) || 0) + weight)
  const task = tasks?.get(q)
  const primary = task || anchors[0]
  if (task) add(task,40)
  // Require every meaningful query token, including unknown words. A weak
  // partial match to a location must not substitute for a requested service.
  if (terms.length && !(service(task) && links.has(task))) {
    const rarest = terms.map(t => postings.get(t) || []).sort((a,b) => a.length-b.length)[0]
    for (const x of rarest) {
      const f = features.get(x)
      if (service(primary) && x.guide?.topic !== primary.guide.topic) continue
      if (x.guide?.topic === 'safety' && !service(primary) && !x.aliases.includes(q)) continue
      if (q === 'nepali times' && !f.title.includes(q)) continue
      if (terms.every(t => f.terms.has(t))) {
        const named = terms.filter(t => f.names.has(t)).length/terms.length
        add(x,10 + 5*named + (q === f.title ? 12 : 0) + (x.g ? 4 : 0))
      }
    }
  }
  const contexts = service(primary) ? [primary] : anchors.slice(0,5)
  for (const [rank,a] of contexts.entries()) {
    const f = features.get(a)
    if (!f || (rank && service(a))) continue
    if (q === 'nepali times') continue
    if (q && a !== task && terms.length && !terms.some(t => f.terms.has(t))) continue
    const decay = 1 / (1+rank)
    for (const x of new Set(links.get(a))) add(x,18*decay)
    if (['safety','health'].includes(a.guide?.topic) || (service(a) && links.has(a))) continue
    const matches = new Map()
    for (const term of f.terms) {
      if (ambiguous.has(term)) continue
      const rows = postings.get(term)
      // Smoothed inverse document frequency, capped so rare spelling
      // variants cannot outweigh explicit catalogue links.
      const idf = Math.min(6,Math.log((catalog.length+1)/(rows.length+0.5)))
      for (const x of rows) {
        if (service(a) && x.guide?.topic !== a.guide.topic) continue
        if (!service(a) && service(x)) continue
        if (x.area && ['heritage','sound','lineages'].includes(a.type)) continue
        const named = f.names.has(term) || features.get(x).names.has(term)
        const both = f.names.has(term) && features.get(x).names.has(term)
        const m = matches.get(x) || {sum:0,count:0,subject:false}
        m.sum += both ? idf*1.5 : named ? idf : idf*0.55
        m.subject ||= f.names.has(term)
        m.count++
        matches.set(x,m)
      }
    }
    for (const [x,m] of matches) {
      if (!m.subject && m.count < 2) continue
      if (terms.length && m.count < 2 && !terms.some(t => features.get(x).terms.has(t))) continue
      if (a.area && x.area && a.level === 'local' && x.level === 'local' && a.parent !== x.parent) continue
      if (service(a) && a.guide.source !== x.guide.source && m.count < 3) continue
      if (m.sum >= 3) add(x,Math.min(m.sum,15)*decay)
    }
  }
  return scores
}

/** Return original discovery rows, with the most relevant/recent anchors first in input.
 * seen contains hrefs. Sparse topics can return fewer than limit results.
 */
export function recommend(db,{anchors=[],query='',seen=[],limit=12,seed=0}={}) {
  if (!(limit > 0)) return []
  const q = fold(query)
  const idx = index(db,anchors.length || q)
  const {catalog,features,profiles} = idx
  const rand = random(seed)
  const excluded = new Set(seen), titles = new Set(), pictures = new Set()
  function exclude(x) {
    if (!x) return
    excluded.add(x.href)
    titles.add(features.get(x)?.title || fold(x.title))
    if (x.picture) pictures.add(x.picture)
    if (x.original) exclude(x.original)
    if (x.g?.record) excluded.add('#entry/'+x.g.record.id)
    if (x.r && profiles.has(x.r.id)) excluded.add(profiles.get(x.r.id).href)
  }
  for (const href of excluded) exclude(db.byHref.get(href))
  for (const x of anchors) exclude(x)
  const context = [...new Set(anchors.map(x => x.original || profiles.get(x.r?.id) || db.byHref.get(x.href) || x))]
  const scores = context.length || q ? related(idx,context,q) : null
  const buckets = new Map()
  const blocked = x => excluded.has(x.href) || titles.has(features.get(x).title) || (x.picture && pictures.has(x.picture))
  for (const x of scores ? scores.keys() : catalog) {
    if (!features.has(x) || blocked(x) || (x.r && profiles.has(x.r.id))) continue
    const score = scores ? scores.get(x) + rand()*0.1 : coldScore(x,rand)
    if (score > 0) append(buckets,x.type,{x,score})
  }
  // Rerank by diminishing returns per collection. No unrelated backfill.
  const counts = new Map(), result = []
  for (const list of buckets.values()) list.sort((a,b) => a.score-b.score)
  while (result.length < limit) {
    let best, high = 0
    for (const [type,list] of buckets) {
      while (list.length && blocked(list.at(-1).x)) list.pop()
      if (!list.length) continue
      const score = list.at(-1).score / (1+(counts.get(type) || 0)*(scores ? 0.45 : 2))
      if (score > high) { best = list.at(-1).x; high = score }
    }
    if (!best) break
    result.push(best)
    exclude(best)
    counts.set(best.type,(counts.get(best.type) || 0)+1)
  }
  return result
}
