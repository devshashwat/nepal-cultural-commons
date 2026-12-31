import { guideAnswer } from './guide.js'
import { areaQuestion } from './geography.js'
import { load, chronology } from './catalog.js?v=archive2'
import { fold, searchAll, snippet, labels } from './discovery.js?v=guide1'
import { number, percent } from './figures.js?v=1'

// Search inside transcriptions at paragraph granularity. A passage result carries
// both coordinates, so even an old spelling opens the right page in the reader.
export async function textIndex(db) {
  const texts = db.rows.filter((x) => x.r?.text && x.r.reader)
  const books = []
  for (const x of texts) {
    const sections = await load('text/' + x.r.reader)
    const lines = []
    sections.forEach(({ blocks }, section) =>
      blocks.forEach((part, block) => {
        const text =
          typeof part === 'string' ? part : part.heading || part.alt || part.table?.flat().join(' ')
        if (text) lines.push({ text, hay: ' ' + fold(text) + ' ', section, block })
      }),
    )
    books.push({ x, lines })
    if (globalThis.scheduler?.yield) await scheduler.yield()
  }
  return books
}

// The word index contains only scan numbers. Require co-occurrence on one page.
// Never use these matches as quoted text or infer identity from an old edition.
function matchingScans(db, q, index, found) {
  if (!index || q.length < 4 || !/^[a-z]{3,35}(?: [a-z]{3,35}){0,4}$/.test(q)) return
  const lists = q
    .split(' ')
    .map((w) => (Object.hasOwn(index.postings, w) ? index.postings[w] : null))
  if (lists.some((l) => !l)) return
  lists.sort((a, b) => a.length - b.length)
  const other = lists.slice(1).map((l) => new Set(l))
  const hits = lists[0].filter((page) => other.every((s) => s.has(page)))
  const extra = []
  let cursor = 0
  for (const [id, start, length] of index.editions) {
    if (cursor === hits.length) break
    const pages = []
    while (hits[cursor] < start + length) pages.push(hits[cursor++] - start + 1)
    if (!pages.length) continue
    const x = db.entries.get(id)
    if (!x?.r.scan || length !== x.r.scan.pages) continue
    const result = { ...x, scans: pages }
    const pos = found.indexOf(x)
    if (pos < 0)
      extra.push({
        ...result,
        excerpt:
          'Page text matches on ' +
          number(pages.length) +
          (pages.length === 1 ? ' scan.' : ' scans.') +
          ' Check the original image to confirm the reading.',
      })
    else found[pos] = result
  }
  found.push(...extra.sort((a, b) => b.scans.length - a.scans.length))
}

function passages(books, q, found, quoted) {
  if (!books?.length || q.length < 4 || !/[a-z]/.test(q)) return
  const words = q.split(' ')
  for (const { x, lines } of books) {
    const line =
      lines.find((t) => t.hay.includes(' ' + q + ' ')) ||
      (!quoted &&
        words.length > 1 &&
        lines.find((t) => words.every((w) => t.hay.includes(' ' + w + ' '))))
    if (!line) continue
    const i = found.indexOf(x)
    const start = Math.max(0, Math.max(line.hay.indexOf(q), line.hay.indexOf(words[0])) - 50)
    const result = {
      ...x,
      passage: line,
      excerpt: (start ? '…' : '') + line.text.slice(start, start + 230),
    }
    if (i === -1) found.push(result)
    else found[i] = result
  }
}

const intents = [
  ['migration', /migration|migrat|moved|journey|route|बसाइ|बसाई|स्थानान्तरण|आप्रवासन/],
  ['origin', /\borigin|\bancestr|came from|come from|उत्पत्ति|उद्गम|पुर्खा|कहांबाट/],
  ['literacy', /literacy|literate|read and write|साक्षर/],
  ['place', /\bwhere\b|district|live in|reside|residen|कहां|जिल्ला|बसोबास|बस्छन्/],
  ['population', /population|number of people|जनसंख्या/],
  ['history', /\bhistor|timeline|इतिहास/],
]
const clean = (s) => s.replace(/\s*\[\d+\]/g, '').trim()
const strip = (s) =>
  s
    .split(/\s+/)
    .filter(
      (w) =>
        !/^(?:a|an|the|what|who|which|why|how|where|when|were|tell|me|do|does|did|please|find|give|show|in|of|on|are|is|was|for|about|happened|has|had|to|from|nepal|nepals|and|vs|versus|compare|with|को|कति|छ|हुन्|नेपालमा|बारे|के|कहाँ)$/.test(
          w,
        ),
    )
    .join(' ')
const tidy = (s) => s.replace(/(?:हरू|हरु)?(?:को|का|की|मा|ले|बाट|लाई|हरु|हरू)$/u, '')
const aliases = new WeakMap()
function communityTerms(x) {
  const shorter = x.title.split(' (')[0]
  const forms = [shorter, ...x.names, x.g.c?.name, x.g.c?.ne, x.g.id, ...(x.g.aliases || [])]
  if (x.g.id === 'tharu') forms.push('थारु')
  if (x.g.id === 'chhetri') forms.push('Chetri', 'Chhetry')
  if (x.g.id === 'musalman') forms.push('Muslim')
  if (x.g.id === 'sannyasi-dasnami') forms.push('Dasnami')
  if (x.g.id === 'khas-arya') forms.push('Khasarya')
  return [
    ...new Set(
      forms
        .filter(Boolean)
        .map(fold)
        .flatMap((word) => (/^[a-z]{2,}[a-rt-z]$/.test(word) ? [word, word + 's'] : [word])),
    ),
  ]
}
function glossary(db) {
  if (!aliases.has(db))
    aliases.set(
      db,
      [...db.profiles.values()]
        .flatMap((x) => communityTerms(x).map((name) => ({ x, name, tokens: name.split(' ') })))
        .sort((a, b) => b.name.length - a.name.length),
    )
  return aliases.get(db)
}
function named(db, q) {
  if (!db.profiles) return { names: [], rest: q }
  // Match each name independently so गुरुङ र मगरको finds both groups, while
  // preserving names like घले that already end in what looks like a suffix.
  const words = q.split(' ')
  const stems = words.map(tidy)
  const hits = new Map()
  for (const { tokens, x } of glossary(db)) {
    const pos = words.findIndex(
      (word, i) =>
        word &&
        tokens.every((part, j) => words[i + j] && (words[i + j] === part || stems[i + j] === part)),
    )
    if (pos < 0) continue
    if (!hits.has(x)) hits.set(x, pos)
    words.fill('', pos, pos + tokens.length)
  }
  const names = [...hits.keys()].sort((a, b) => hits.get(a) - hits.get(b))
  return { names, rest: words.filter(Boolean).join(' ') }
}

const primaryTerm = (x) =>
  x.g.id === 'khas' ? 'Khas' : x.g.id === 'dalit' ? 'Dalit' : x.title.split(' (')[0]
const questions = /^(?:who|what|where|why|when|how|tell|about|find|show|which|give|compare)\b/

// Ignore conversational framing only at the start of an unquoted request.
// Do not remove those words inside a book title, a name or a quoted passage.
const conversational = (q) =>
  q
    .replace(
      /^(?:(?:can|could|would) you |please |(?:tell|show|give) me (?:more |something )?(?:about )?|explain |बताउनुहोस् )+/,
      '',
    )
    .replace(/ (?:भन्नुहोस्|बताउनुहोस्|बताइदिनुहोस्|गर्नुहोस्)$/, '')
    .replace(/\baccording to (?:the )?(?:(?:nepals?|national) )?(\d{4}) census\b/, '$1')

function profileRequest(names, rest, q, geography) {
  const pair =
    names.length === 2 &&
    /\b(v|vs|versus|compare|comparison|compared|and|with)\b|(?:^| )र(?: |$)|तुलना/.test(rest)
  const years = [...new Set(rest.match(/\b\d{4}\b/g))].map(Number)
  const year = years[0] ?? 2021
  const subject = strip(
    rest
      .replace(
        /\b(?:compared|comparison|between|v|how many|\d{4})\b|(?:^| )र(?= |$)|तुलना|बारेमा/g,
        ' ',
      )
      .trim(),
  )
  const basic =
    /^(?:people|community|communities|members(?: community)?|(?:people )?live|(?:जना )?छन्|जना|समुदाय)?$/.test(
      subject,
    )
  const count =
    /how many|कति/.test(q) &&
    (basic ||
      /^(?:people )?(?:there(?: living)?|living|reside|identify as|identified as|बस्छन्)$/.test(
        subject,
      ))
  // Keep the lead topic in the order asked. A census date or a location
  // preposition alone is not a request for another metric.
  const matches = new Map()
  for (const [key, pattern] of intents) {
    const index = rest.search(pattern)
    if (index >= 0) matches.set(key, index)
  }
  if (count || /how many (?:people )?(?:are|were) there|कति (?:जना )?छन्/.test(rest))
    matches.set('population', rest.search(/how many|कति/))
  if (!matches.size && (/census|जनगणना/.test(rest) || (years.length && basic)))
    matches.set('population', 0)
  if (matches.has('population') && !/\bwhere\b|district|कहां|जिल्ला|बसोबास/.test(rest))
    matches.delete('place')
  if (
    matches.has('origin') &&
    /come from|came from|कहांबाट/.test(rest) &&
    !/\blive\b|district|बसोबास|बस्छन्/.test(rest)
  )
    matches.delete('place')
  // A local question needs a local count. Never silently substitute a
  // national figure if the district is outside the three published here.
  const local =
    /how many|population|number of people/.test(rest) &&
    rest.match(/\bin ([a-z]+)(?: district| province)?(?: (?:in )?\d{4})?$/)?.[1]
  let area = local && local !== 'nepal' ? local : null
  if (names.length && geography && /how many|population|जनसंख्या|कति/.test(rest)) {
    const place = subject.replace(/\b(?:population|people|total|many|live|living)\b/g, ' ')
      .replace(/(?:^| )(?:जनसंख्या|हो|छन्|जना)(?= |$)/gu, ' ').trim().replace(/ +/g, ' ')
    const candidates = geography.byName.get(place) || geography.byName.get(place.replace(/(?:मा|को)$/u, ''))
    const region = candidates?.find(x => x.level !== 'local')
    if (region) area = region.area.name === 'Sudurpaschim' ? 'sudurpashchim' : fold(region.area.name)
    else if (candidates || /\b(?:ward|city|municipality)\b|वडा|पालिका/.test(rest)) area = 'local level'
  }
  if (area && !matches.size) matches.set('place', 0)
  if (/^who (?:are|were)\b/.test(q) && matches.size && !matches.has('origin'))
    matches.set('origin', -1)
  const ordered = [...matches.keys()].sort((a, b) => matches.get(a) - matches.get(b))
  const intent = ordered[0]
  // A speaker count and an ethnicity count are different quantities. A date
  // outside a table's coverage must not silently return the 2021 figure.
  const unsupported =
    /^(?:why|when)\b|language|speak|spoken|mother tongue|भाषा|बोल्ने|\bbooks?\b|where can|\b(?:women|female|men|male|children|households?|families|percentage|proportion|density|projection|forecast)\b|महिला|पुरुष|परिवार/.test(
      rest,
    )
  const unfinished = /\b(v|vs|versus|compared|compared to|and|with)$| र$/.test(q)
  const supportedDate =
    !years.length ||
    (ordered.length === 1 && intent === 'population' && !area && years.length <= 2) ||
    (years.length === 1 &&
      year === 2021 &&
      ordered.every((k) => ['population', 'place', 'literacy'].includes(k)))
  const supported =
    !unsupported &&
    !unfinished &&
    supportedDate &&
    (names.length === 1 || pair) &&
    !!(intent || basic)
  return { pair, year, years, intent, topics: ordered, supported, supportedDate, area }
}

function dateCoverage({ years, topics, area }) {
  // Keep historical requests in ordinary search. For a mixed census query
  // don't guess which figure belongs to which year.
  if (!topics.every((k) => ['population', 'literacy', 'place'].includes(k))) return
  if (years.length > 1 && topics.length > 1) {
    const metrics = topics.map((k) => (k === 'place' ? 'residence' : k))
    return metrics.length === 2
      ? `Ask one question about ${metrics[0]} and another about ${metrics[1]}. Include the year in each.`
      : 'Ask about population, literacy and residence separately. Include the year in each question.'
  }
  const metric = topics.includes('literacy')
    ? 'literacy'
    : area || topics.includes('place')
      ? 'residence'
      : null
  const missing = years.filter((year) => year !== 2021)
  if (metric && missing.length)
    return `The archive has no ${missing.join(' or ')} ${metric} figure for this question.`
  if (topics.includes('population') && years.length > 2)
    return 'Compare up to two census years at a time. Ask about the other years in a separate question.'
}

// Discard only task framing, never words from a quoted title or the main index.
function guideTerms(q) {
  return strip(q)
    .replace(/\b(?:i|my|can|could|you|need|get|apply|online|check|look up|renew|register|download)\b/g, ' ')
    .replace(/(?:^| )(?:कसरी|गर्ने|बनाउने|पाउने|हेर्ने|चाहिन्छ|लिने|तरिका)(?= |$)/gu, ' ')
    .replace(/\blicense\b/g, 'licence')
    .replace(/\b(?:passports|scholarships|birth certificates?)\b/g, s => s.startsWith('birth') ? 'birth' : s.slice(0,-1))
    .replace(/\s+/g, ' ').trim()
}

// Limit simplification to known service questions. Keep dates in historical
// searches and keep legal, geographic and quoted queries intact.
function serviceTarget(db, q, task) {
  if (!db.tasks) return
  const exact = db.tasks.get(q) || db.tasks.get(task)
  if (exact) return exact
  const undated = task.replace(/(?:^| )\d{4}(?= |$)/g, '').trim()
  if (undated !== task) {
    const exam = db.tasks.get(undated)
    if (['see-exam-notices', 'grade-12-exams'].includes(exam?.guide.id)) return exam
  }
  if (/^(?:where is (?:the )?)?(?:nepal|nepali|nepalese) embassy (?:in|for) .+$/.test(q))
    return db.tasks.get('embassy')
  // Require a known place before dropping it. A national listing makes no
  // promise that an ambulance is available in a particular municipality.
  for (const [key, pattern] of [
    ['weather', /(?:^| )(?:weather|forecast|mausam|today|मौसम|आजको|पूर्वानुमान)(?= |$)/gu],
    ['ambulance', /(?:^| )(?:ambulance|number|phone|एम्बुलेन्स|एम्बुलेन्सको|नम्बर)(?= |$)/gu],
  ]) {
    if (key === 'weather' && !/\b(?:weather|mausam|forecast)\b|मौसम/.test(task)) continue
    if (key === 'ambulance' && !/\bambulance\b|एम्बुलेन्स/.test(task)) continue
    const place = task.replace(pattern, ' ').replace(/ +/g, ' ').trim()
    const names = db.geography?.byName
    const local = names?.has(place) ? place : tidy(place)
    if (place !== task && names?.has(local)) {
      const service = task.includes('एम्बुलेन्स') ? 'एम्बुलेन्स' : key
      return db.tasks.get(local + ' ' + service) || db.tasks.get(key)
    }
  }
}

function sortedMatches(rows, terms) {
  const results = searchAll(rows, terms)
  // A word such as “king” inside “trekking” should not outrank a complete word.
  const words = fold(terms).split(' ')
  if (words.length < 2 || /["“”]/.test(terms)) return results
  const matched = [],
    remaining = []
  for (const x of results)
    (words.every((w) => x.hay.includes(' ' + w + ' ')) ? matched : remaining).push(x)
  return matched.concat(remaining)
}

const populationRow = (g, year) => (year === 2021 ? g.c : g.c?.history.find((h) => h.year === year))
const censusSource = { 1991: 2, 2001: 4, 2011: 3, 2021: 0 }
const topicTitles = {
  migration: 'Migration',
  origin: 'Origins and identity',
  literacy: 'Literacy',
  place: 'Where people live',
  population: 'Population',
  history: 'History',
}
const referenced = (sources, indices) =>
  [...new Set(indices)].map((n) => sources[n - 1]).filter(Boolean)

export function profileAnswer(x, intent, data, year = 2021) {
  const g = x.g
  const { c } = g
  const region = c && Object.entries(data.residence.districts[c.name])
  let text,
    source,
    sources = []
  if (intent === 'migration') {
    if (g.route) {
      text = g.route[4] + ' · ' + g.route[5]
      source = 'Mapped account'
      sources = referenced(g.sources, [g.route[6]])
    } else if (g.migrants) {
      text =
        'The census recorded ' +
        number(g.migrants[0] + g.migrants[1]) +
        ' internal migrants under “' +
        c.name +
        '” in 2021. This count does not identify a migration route.'
      source = 'Internal Migration in Nepal · Annex 9'
      sources = [
        {
          label: source,
          url: 'https://censusresults.nsonepal.gov.np/files/result-folder/Internal%20Migration%20in%20Nepal%20Report.pdf#page=156',
        },
      ]
    } else {
      text = 'No migration route is documented here for this identity.'
      source = 'Migration notes'
    }
  } else if (intent === 'literacy' && c) {
    const row = data.literacy.counts[c.name]
    text =
      'In 2021, ' +
      percent(row.readWrite, row.total) +
      ' of people aged five and older recorded as ' +
      c.name +
      ' could read and write (' +
      number(row.readWrite) +
      ' of ' +
      number(row.total) +
      ').'
    source = '2021 census · Table 34'
    sources = [data.literacy.source]
  } else if (intent === 'place' && c) {
    text =
      'In 2021, the largest published district counts for ' +
      c.name +
      ' were ' +
      region.map(([p, n]) => p + ' (' + number(n) + ')').join(', ') +
      '.'
    source = '2021 census · Residence'
    sources = [data.residence.source]
  } else if (intent === 'population' && c) {
    const row = populationRow(g, year)
    if (!row)
      return {
        x,
        text: 'The archive has no separate ' + year + ' population count for ' + x.title + '.',
        source: 'Census coverage',
        sources: [],
      }
    text =
      'Nepal’s ' +
      year +
      ' census recorded ' +
      number(row.population) +
      (year === 2001 ? ' enumerated residents under “' : ' people under “') +
      row.name +
      '”.'
    source = year === 2021 ? 'National Statistics Office' : year + ' census'
    sources = [data.census.sources[censusSource[year]]].filter(Boolean)
  } else if (g.id === 'khas-arya' && ['place', 'population', 'literacy'].includes(intent)) {
    text =
      'Khas Arya has no single census count. See the separate Chhetri, Hill Brahman, Thakuri and Sanyasi/Dasnami rows in the profile.'
    source = 'Census categories'
    sources = [data.census.sources[0]]
  } else if (['place', 'population', 'literacy'].includes(intent)) {
    text =
      'This archive has no separate census row for ' +
      x.title +
      '. The profile explains the context of the name.'
    source = 'Census categories'
  } else if (intent === 'history') {
    text = g.timeline[0].date + ' · ' + g.timeline[0].text
    source = 'Historical timeline'
    sources = referenced(g.sources, g.timeline[0].sources)
  } else {
    // The opening paragraph introduces the community. Supplemental notes
    // may describe just one household or settlement and have different sources.
    const paragraph = (g.origins || g.note?.origins || g.intro).split('\n')[0]
    text = clean(paragraph)
    source = 'Origins and identity'
    sources = referenced(
      g.sources,
      Array.from(paragraph.matchAll(/\[(\d+)\]/g), (m) => Number(m[1])),
    )
  }
  return { x, text, source, sources }
}

const scopes = [
  ['datasets', /^(?:open data(?:sets?)?|data(?= (?:on|about|from|for) )|datasets?|तथ्याङ्क)(?: about| on| for| from| of)?(?: |$)/],
  ['guide', /^(?:nepal guide|public services?|सरकारी सेवा)(?: about| on| for)?(?: |$)/],
  ['archive', /^publications?(?: about| on| by)?(?: |$)/],
  ['books', /^(?:books?|किताब|पुस्तक)(?: about| on| by)?(?: |$)/],
  ['history', /^(?:events?|history|timeline|इतिहास)(?: of| in| about| from)?(?: |$)/],
  ['heritage', /^(?:artifacts?|objects?|artefacts?|पुरावस्तु)(?: from| of| about)?(?: |$)/],
  ['sound', /^(?:music|sounds?|recordings?)(?: of| from)?(?: |$)/],
  ['photos', /^(?:images?|photographs?|pictures?|photos?|तस्बिर|फोटो)(?: of| from)?(?: |$)/],
  ['studies', /^(?:studies|research|papers?|अनुसन्धान)(?: about| on)?(?: |$)/],
]
const specials = [
  [
    'languages',
    /^(?:languages|mother tongues|भाषा)$|(?:how many|number of|नेपाल).*(?:languages|mother tongues|भाषा)/,
  ],
  [
    'population',
    /^(?:(?:what (?:is|was) (?:the )?)?(?:population|census|population (?:of|in) nepal|nepals? population)|how many people (?:are|were|live|lived|reside)(?: there)? in nepal|(?:नेपालको )?जनसंख्या(?: कति छ)?)$/,
  ],
  [
    'everest',
    /^(?:(?:(?:what is (?:the )?)?(?:height|elevation) of |how (?:high|tall) (?:is )?)?(?:mount |mt )?(?:everest|sagarmatha)|सगरमाथा)$|everest.*(?:height|elevation)|सगरमाथा.*(?:उचाइ|कति अग्लो)/,
  ],
]
const keyFacts = {
  languages: 'Nepal’s 2021 census recorded 124 mother tongues.',
  everest:
    'Nepal and China announced a height of 8,848.86 metres above sea level in December 2020. This measurement includes the snow cap.',
}
function localAnswer(x, area, data) {
  const { name } = x.g.c
  const { provinces, counts, districts, source } = data.residence
  const province = provinces.findIndex((p) => fold(p) === area)
  const district = Object.keys(districts[name]).find((p) => fold(p) === area)
  const n = province >= 0 ? counts[name][province] : districts[name][district]
  if (n == null)
    return {
      x,
      source: 'Residence coverage',
      sources: [],
      text:
        'The archive only lists the three largest district counts and the seven province counts for ' +
        x.title +
        '. It has no separate count for the requested area.',
    }
  const place = province >= 0 ? provinces[province] + ' Province' : district + ' District'
  return {
    x,
    source: '2021 census · Residence',
    sources: [source],
    text:
      'The 2021 census recorded ' + number(n) + ' people under “' + name + '” in ' + place + '.',
  }
}

function answerProfile(x, request, data) {
  const { intent, year, years, pair, topics, area } = request
  if (area && x.g.c) return localAnswer(x, area, data)
  const lead = profileAnswer(x, intent || (pair ? 'population' : undefined), data, year)
  const sections = topics.slice(1).map((key) => ({
    ...profileAnswer(x, key, data, year),
    title: topicTitles[key],
  }))
  if (years.length === 2) {
    const next = years[1]
    sections.push({ ...profileAnswer(x, 'population', data, next), title: 'Population in ' + next })
  }
  return sections.length ? { ...lead, sections } : lead
}
function compared(profiles, request, data, censusYear) {
  const parts = profiles.map((x) => answerProfile(x, request, data))
  return {
    x: profiles[0],
    parts,
    text: parts.map((p) => p.text).join(' '),
    sources: [...new Set(parts.flatMap((p) => p.sources))],
    source: (censusYear ? censusYear + ' census' : 'Community profiles') + ' · Comparison',
  }
}
function lead(rows, top) {
  const seen = new Set()
  return [...top, ...rows].filter((x) => x && !seen.has(x.href) && seen.add(x.href))
}
function recent(rows) {
  return rows
    .filter((x) => x.r?.category === 'history' && x.r.year >= 2025)
    .sort((a, b) => chronology(b.r, a.r))
}
function nationalCount(x, year) {
  const row = x.story.series.find(([date]) => date === String(year))
  return {
    x,
    text: row
      ? 'Nepal’s ' + year + ' census recorded ' + number(row[1]) + ' people.'
      : 'This archive has no separate national census count for ' + year + '.',
    source: x.title,
    sources: row ? [x.story.sources[year === 2021 ? 1 : 0]] : [],
  }
}

// Broad requests should start with the country, not an arbitrary profile that
// happens to mention Nepal. Keep each short answer tied to its own sources.
function countryOverview(db) {
  const population = db.byHref.get('#stories/population')
  const languages = db.byHref.get('#stories/languages')
  const census = db.directory.census
  return {
    x: { title: 'Nepal', href: '#communities' },
    text: nationalCount(population, 2021).text,
    source: '2021 census',
    sources: [census.sources[0]],
    sections: [
      {
        title: 'Communities and languages',
        text:
          'The census published ' +
          census.groups.length +
          ' named caste and ethnicity categories. It counted 124 mother tongues in a separate question.',
        sources: [census.sources[0], languages.story.sources[0]],
      },
    ],
  }
}

function historyOverview(db) {
  const sources = (id) => db.entries.get('history-' + id).r.sources
  return {
    x: { title: 'History of Nepal', href: '#history' },
    source: 'Selected events',
    text: 'At Lumbini, a pillar from 249 BCE records Emperor Ashoka’s visit to the birthplace of the Buddha. Centuries later, in 464 CE, the Licchavi ruler Manadeva named three predecessors in an inscription at Changu Narayan.',
    sources: [sources('lumbini')[0], ...sources('manadeva')],
    sections: [
      {
        title: 'The Gorkha campaigns',
        text: 'Forces led by Prithvi Narayan Shah took Kathmandu and Patan in 1768, then Bhaktapur in 1769. Shah made Kathmandu his capital. These campaigns ended the rule of the valley’s Malla courts.',
        sources: sources('valley'),
      },
      {
        title: 'The republic',
        text: 'On 28 May 2008, the Constituent Assembly voted to end the monarchy and declare Nepal a federal democratic republic. The 2015 constitution recognises all mother tongues spoken in Nepal as languages of the nation.',
        sources: [...sources('republic'), sources('constitution')[0]],
      },
    ],
  }
}

export function ask(db, raw, books, scans) {
  const quoted = /["“”]|https?:\/\//i.test(raw)
  let q = quoted ? fold(raw) : conversational(fold(raw))
  if (!quoted && /\b(?:population|households?|census|literacy)\b|जनसंख्या|घरपरिवार|जनगणना|साक्षर/.test(q))
    q = q.replace(/\b2078(?: b ?s)?\b/g, '2021')
  const simple = strip(q)
  const empty = {
    found: [],
    answer: undefined,
    people: [],
    intent: undefined,
    terms: '',
    filtered: undefined,
    censusYear: null,
  }
  if (
    !q ||
    (!quoted &&
      (q.length < 2 ||
        (!simple && !/\bnepal\b|नेपाल/.test(q)) ||
        /^(?:का|मा|ले|how many|number of|how much|what is the number of)$/.test(q)))
  )
    return empty
  if (!quoted && /^[a-z]{2}$/.test(q) && !db.rows.some((x) => x.names.includes(q))) return empty
  const query = q.replace(/^(?:please |find |show me |show |give me |how many )+/, '')
  const { names, rest } = quoted ? { names: [], rest: q } : named(db, q)
  const focus = names[0]
  const request = profileRequest(names, rest, q, db.geography)
  const { pair, year, years, intent, supported } = request
  const area = !quoted && areaQuestion(db.geography, q)
  if (area) return { ...empty, ...area, terms:q }
  const scope = !quoted && scopes.find(([, re]) => re.test(query))
  const nationalQuery = q
    .replace(/\b(?:total|current|latest) /g, '')
    .replace(/\b(?:(?:in|from|between) )?\d{4}\b(?: (?:and|to|vs) (?:in )?\d{4}\b)?/, '')
    .trim()
    .replace(/ +/g, ' ')
    .replace(/^census of nepal$/, 'census')
    .replace(/^नेपालको जनसंख्या कति हो$/, 'नेपालको जनसंख्या')
  const feature =
    !quoted &&
    !focus &&
    specials.find(([key, re]) =>
      key === 'population' ? re.test(nationalQuery) : year === 2021 && re.test(q),
    )?.[0]
  const latest =
    !quoted &&
    /^(?:(?:latest|current|recent) (?:events?|history|news)|आजका घटना)(?: in nepal)?$/.test(query)
  let answer,
    terms = raw,
    found,
    filtered
  let people = [],
    censusYear = null
  const numberOfGroups =
    !quoted &&
    !focus &&
    year === 2021 &&
    /(?:how many|number of|कति).*(?:ethnic|communities|castes|जाति)/.test(q)
  const statehood =
    !quoted &&
    ((/^(?:who|when|how).*(?:unifi|unite|first king)/.test(q) && q.includes('nepal')) ||
      q === 'unification of nepal')
  if (
    !quoted &&
    db.byHref &&
    /^(?:nepal|about nepal|overview of nepal|nepal overview|नेपाल|नेपालको बारेमा)$/.test(q)
  ) {
    answer = countryOverview(db)
    terms = 'Nepal'
    found = lead(
      searchAll(db.rows, terms),
      ['population', 'languages'].map((k) => db.byHref.get('#stories/' + k)),
    )
  } else if (
    !quoted &&
    db.entries &&
    /^(?:(?:what is )?(?:the )?(?:history|timeline) of nepal|nepals? history|नेपालको इतिहास|इतिहास|history)$/.test(
      q,
    )
  ) {
    answer = historyOverview(db)
    terms = 'History'
    found = db.rows.filter((x) => x.r?.category === 'history').sort((a, b) => chronology(a.r, b.r))
    filtered = 'history'
  } else if (!quoted && db.geography &&
    /^(?:(?:how many |number of )?households?(?: are there)? (?:of |in )?nepal|nepal households?|नेपाल(?:मा|को) (?:कति )?घरपरिवार(?: कति)?(?: छन्)?)$/.test(nationalQuery)) {
    terms = 'households'
    found = [...db.geography.byId.values()].filter(x => !x.parent)
    const total = found.reduce((sum, x) => sum + x.area.counts[0], 0)
    answer = {
      x: { title:'Households in Nepal', href:'#areas' }, source:'2021 census',
      text:(year !== 2021 ? 'This table covers 2021 only. ' : '') +
        'The 2021 census counted ' + number(total) + ' households across Nepal’s seven provinces.',
      sources:[{ label:'National Statistics Office · 2021 census · National table, row 6 (XLSX)',
        url:'https://censusresults.nsonepal.gov.np/files/national/Formated_NR_Indv_Table01_HouseholdAndPop.xlsx' }],
    }
  } else if (numberOfGroups && db.profiles) {
    found = [...db.profiles.values()]
    terms = 'Communities'
    answer = {
      x: { title: 'Community directory', href: '#communities' },
      text: 'Nepal’s 2021 census published 142 named caste and ethnicity categories. This archive also covers 11 additional communities and identities.',
      source: '2021 census',
      sources: [db.directory.census.sources[0]],
    }
  } else if (statehood && db.entries) {
    terms = 'Prithvi Narayan Shah'
    const x = db.entries.get('history-valley')
    found = lead(searchAll(db.rows, terms), [x])
    answer = { x, text: x.text, source: 'Gorkha and the valley', sources: x.r.sources }
  } else if (!quoted && db.tasks && /^(?:(?:visit|travel|travel to|travel in|tourism in) nepal|nepal (?:travel|tourism)(?: guide)?|travel|tourism|tourist places)$/.test(q)) {
    terms = 'travel'
    found = db.rows.filter(x => x.guide?.topic === 'travel')
    answer = {
      x: { title:'Travel in Nepal', href:'#guide' }, source:'Nepal guide',
      text:'Browse destinations in all seven provinces, visa guidance, transport and trekking permits. Confirm rules with the relevant authority for your route and travel dates.',
      sources:['nepal-tourist-visa','nepal-trekking-regions'].map(id =>
        ({ label:'Nepal Tourism Board · ' + db.byHref.get('#record/guide-' + id).title,
          url:db.byHref.get('#record/guide-' + id).guide.url })),
    }
  } else if (!quoted && db.tasks && /^(?:(?:government|gov|public|citizen) services?|सरकारी सेवा(?:हरू)?)$/.test(q)) {
    terms = ''
    filtered = 'guide'
    found = db.rows.filter(x => x.guide?.topic === 'services')
    answer = { x:{title:'Government services', ne:'सरकारी सेवा', href:'#guide'}, source:'Nepal guide',
      text:'Find the issuing office, documents and official application link for each service. Check the office’s latest notice before filing.' }
  } else if (!quoted && db.byHref && /^(?:evidence|sources|source directory|स्रोत|स्रोतहरू)$/.test(q)) {
    terms = ''
    filtered = 'sources'
    found = db.rows.filter(x => x.source)
    answer = { x:{title:'Source directory', ne:'स्रोतहरू', href:'#sources'}, source:'The Nepal Archive',
      text:'Trace a record to the institution that published it. Open a source to find the original site, coverage notes and connected records.' }
  } else if (!quoted && /^(?:old books|historic books|rare books|पुराना किताब|पुराना पुस्तक)$/.test(q)) {
    // The publication year belongs to the edition. Never infer it from the
    // period described in a title. Give readers a chronological shelf.
    found = db.rows.filter(x => x.type === 'books' && x.r?.year > 0 && x.r.year < 1951)
      .sort((a,b) => a.r.year - b.r.year || a.href.localeCompare(b.href))
    terms = ''
    filtered = 'books'
  } else if (!quoted && /^(?:map|map of nepal|national map|cultural map|nepal map|नक्सा|नेपालको नक्सा)$/.test(q)) {
    found = db.rows.filter(x => Number.isFinite(x.r?.lat) && Number.isFinite(x.r?.lon))
    terms = 'map'
    filtered = 'places'
    answer = { x:{title:'Cultural map of Nepal', href:'#atlas'}, source:'Archive map',
      text:'Explore mapped records in the tiles below. Select a province or search the map for a place in English or Nepali. Locations are approximate.' }
  } else if (latest) {
    found = recent(db.rows)
    terms = 'Recent history'
  } else if (scope && (!focus || !['history'].includes(scope[0]))) {
    const [type, re] = scope
    terms = query.replace(re, '').replace(/^the /, '')
    const source = db.rows.filter((x) =>
      type === 'photos' ? x.picture && !x.r?.cover : x.type === type,
    )
    found = terms ? sortedMatches(source, terms) : source
    filtered = type
  } else if (focus && supported) {
    people = names
    // Only attach a census chart when all profiles have data for the requested
    // year. A route or origin tradition is not a census comparison.
    if (
      (!intent || ['population', 'literacy', 'place'].includes(intent)) &&
      years.length < 2 &&
      !request.area &&
      names.every(({ g }) => populationRow(g, year))
    )
      censusYear = year
    terms = names.map(primaryTerm).join(' ')
    found = lead(
      names.flatMap((x) => searchAll(db.rows, primaryTerm(x))),
      names,
    )
    answer = pair
      ? compared(names, request, db.directory, censusYear)
      : answerProfile(focus, request, db.directory)
  } else if (feature && db.byHref) {
    const x = db.byHref.get('#stories/' + feature)
    terms = feature
    found = lead(searchAll(db.rows, terms), [x])
    if (x && feature === 'population') {
      answer = nationalCount(x, year)
      if (years.length === 2)
        answer.sections = [{ ...nationalCount(x, years[1]), title: 'Population in ' + years[1] }]
    } else if (x)
      answer = {
        x,
        text: keyFacts[feature],
        source: x.title,
        sources: feature === 'everest' ? x.story.sources.slice(0, 2) : x.story.sources,
      }
  } else {
    if (!quoted && simple && (questions.test(q) || raw.includes('?'))) terms = simple
    if (!quoted && typeof terms === 'string')
      terms = terms.replace(/\b(temple|licchavi|earthquake|dynastie|malla|festival)s\b/g, (_, w) =>
        w === 'dynastie' ? 'dynasty' : w,
      )
    found = sortedMatches(db.rows, terms)
    if (!found.length && !quoted && simple && simple !== q && terms !== simple) {
      terms = simple
      found = searchAll(db.rows, simple)
    }
    if (!quoted && !focus) {
      const task = guideTerms(q)
      const target = serviceTarget(db, q, task)
      if (target && (db.tasks.has(q) || !found[0]?.names.includes(q))) {
        found = lead(found, [target])
      } else if (task && task !== fold(terms)) {
        const guides = sortedMatches(db.rows.filter(x => x.guide), task)
        if (guides.length && (!found.length || guides[0].hay.includes(' ' + task + ' '))) {
          found = lead(found, guides)
          terms = task
        }
      }
    }
    if (focus && !supported && (questions.test(q) || intent || pair)) found = lead(found, names)
    if (!quoted && /^(?:what happened in |events in )?\d{4}$/.test(q)) {
      found = lead(
        found,
        found.filter((x) => x.r?.category === 'history' && x.r.year === Number(q.slice(-4))),
      )
    }
  }
  if (terms && !numberOfGroups && !latest && (!filtered || filtered === 'books')) {
    const words = fold(terms)
    passages(books, words, found, quoted)
    if (!quoted) matchingScans(db, words, scans, found)
  }
  if (!answer && found.length) {
    const x = found[0]
    answer = guideAnswer(x) || {
      x,
      text: clean(x.r?.year === Number(q.slice(-4)) ? x.text : snippet(x, terms)),
      source: x.item ? x.label : labels[x.type],
      isExcerpt: true,
    }
    if (focus && x === focus && !request.supportedDate) {
      answer.coverage = dateCoverage(request)
      if (answer.coverage) {
        answer.profiles = names
        answer.topics = request.topics
      }
    }
  }
  return { found, answer, people, intent, terms, filtered, censusYear }
}
