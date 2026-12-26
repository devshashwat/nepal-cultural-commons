import { load, chronology } from './catalog.js?v=archive2'
import { fold, searchAll, snippet, labels } from './discovery.js?v=flow1'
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
  ['origin', /\borigin|\bancestr|came from|come from|उत्पत्ति|उद्गम|पुर्खा/],
  ['literacy', /literacy|literate|read and write|साक्षर/],
  ['place', /where|district|live in|reside|residen|कहां|जिल्ला|बसोबास|बस्छन्/],
  ['population', /population|census|number of people|जनसंख्या|जनगणना/],
  ['history', /\bhistor|timeline|इतिहास/],
]
const clean = (s) => s.replace(/\s*\[\d+\]/g, '').trim()
const strip = (s) =>
  s
    .split(' ')
    .filter(
      (w) =>
        !/^(?:a|an|the|what|who|which|why|how|where|when|were|tell|me|do|does|did|please|find|give|show|in|of|on|are|is|was|for|about|happened|has|had|to|from|nepal|nepals|and|vs|versus|compare|with|को|कति|छ|हुन्|नेपालमा|बारे|के|कहाँ)$/.test(
          w,
        ),
    )
    .join(' ')
const tidy = (s) => s.replace(/(?:हरू|हरु)?(?:को|का|मा|ले|हरु|हरू)$/u, '')
const aliases = new WeakMap()
function communityTerms(x) {
  const shorter = x.title.split(' (')[0]
  const forms = [shorter, ...x.names, x.g.c?.name, x.g.id, ...(x.g.aliases || [])]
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
const questions = /^(?:who|what|where|why|when|how|tell|about|find|show|which|give)\b/
function profileRequest(names, rest, q) {
  const pair =
    names.length === 2 &&
    /\b(v|vs|versus|compare|compared|and|with)\b|(?:^| )र(?: |$)|तुलना/.test(rest)
  const years = [...new Set(rest.match(/\b\d{4}\b/g))]
  const year = Number(years[0] || 2021)
  const subject = strip(
    rest.replace(/\b(?:compared|v|how many|\d{4})\b|(?:^| )र(?= |$)|तुलना/g, ' ').trim(),
  )
  const basic = /^(?:people|community|communities|(?:people )?live|(?:जना )?छन्|जना|समुदाय)?$/.test(
    subject,
  )
  const count =
    /how many|कति/.test(q) &&
    (basic ||
      /^(?:people )?(?:there(?: living)?|living|reside|identify as|identified as|बस्छन्)$/.test(
        subject,
      ))
  const intent = count ? 'population' : intents.find(([, re]) => re.test(rest))?.[0]
  // A speaker count and an ethnicity count are different quantities. A date
  // outside a table's coverage must not silently return the 2021 figure.
  const unsupported = /language|speak|spoken|mother tongue|भाषा|बोल्ने|\bbooks?\b|where can/.test(
    rest,
  )
  const unfinished = /\b(v|vs|versus|compared|compared to|and|with)$| र$/.test(q)
  const supported =
    !unsupported &&
    !unfinished &&
    years.length <= 1 &&
    (!years.length ||
      intent === 'population' ||
      (year === 2021 && ['place', 'literacy'].includes(intent))) &&
    (names.length === 1 || pair) &&
    !!(intent || basic)
  return { pair, year, intent, supported }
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
export function profileAnswer(x, intent, data, year = 2021) {
  const g = x.g
  const { c } = g
  const region = c && Object.entries(data.residence.districts[c.name])
  let text, source
  if (intent === 'migration') {
    if (g.route) {
      text = g.route[4] + ' · ' + g.route[5]
      source = 'Mapped account'
    } else if (g.migrants) {
      text =
        'The census recorded ' +
        number(g.migrants[0] + g.migrants[1]) +
        ' internal migrants under “' +
        c.name +
        '” in 2021. This count does not identify a migration route.'
      source = 'Internal Migration in Nepal · Annex 9'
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
  } else if (intent === 'place' && c) {
    text =
      'In 2021, the largest published district counts for ' +
      c.name +
      ' were ' +
      region.map(([p, n]) => p + ' (' + number(n) + ')').join(', ') +
      '.'
    source = '2021 census · Residence'
  } else if (intent === 'population' && c) {
    const row = populationRow(g, year)
    if (!row)
      return {
        x,
        text: 'The archive has no separate ' + year + ' population count for ' + x.title + '.',
        source: 'Census coverage',
      }
    text =
      'Nepal’s ' +
      year +
      ' census recorded ' +
      number(row.population) +
      ' people under “' +
      row.name +
      '”.'
    source = year === 2021 ? 'National Statistics Office' : year + ' census'
  } else if (g.id === 'khas-arya' && ['place', 'population', 'literacy'].includes(intent)) {
    text =
      'Khas Arya has no single census count. See the separate Chhetri, Hill Brahman, Thakuri and Sanyasi/Dasnami rows in the profile.'
    source = 'Census categories'
  } else if (['place', 'population', 'literacy'].includes(intent)) {
    text =
      'This archive has no separate census row for ' +
      x.title +
      '. The profile explains the context of the name.'
    source = 'Census categories'
  } else if (intent === 'history') {
    text = g.timeline[0].date + ' · ' + g.timeline[0].text
    source = 'Historical timeline'
  } else {
    text = clean(g.originNote || g.origins || g.note?.origins || g.intro).split('\n')[0]
    source = 'Origins and identity'
  }
  return { x, text, source }
}

const scopes = [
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
    /^(?:(?:what (?:is|was) (?:the )?)?(?:population|census|population of nepal|nepals? population)|how many people (?:are|were|live|lived|reside)(?: there)? in nepal|(?:नेपालको )?जनसंख्या(?: कति छ)?)$/,
  ],
  [
    'everest',
    /^(?:how (?:high|tall)|height|elevation).*everest|everest.*(?:height|elevation)|सगरमाथा.*उचाइ/,
  ],
]
const keyFacts = {
  languages: 'Nepal’s 2021 census recorded 124 mother tongues.',
  everest:
    'Nepal and China announced a height of 8,848.86 metres above sea level in December 2020. This measurement includes the snow cap.',
}
function compared(profiles, intent, data, year, censusYear) {
  const metric = intent || 'population'
  const parts = profiles.map((x) => profileAnswer(x, metric, data, year))
  return {
    x: profiles[0],
    parts,
    text: parts.map((p) => p.text).join(' '),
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
export function ask(db, raw, books, scans) {
  const q = fold(raw)
  const quoted = /["“”]|https?:\/\//i.test(raw)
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
  const { pair, year, intent, supported } = profileRequest(names, rest, q)
  const scope = !quoted && scopes.find(([, re]) => re.test(query))
  const nationalQuery = q
    .replace(/\b(?:in )?\d{4}\b/, '')
    .trim()
    .replace(/ +/g, ' ')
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
  if (numberOfGroups && db.profiles) {
    found = [...db.profiles.values()]
    terms = 'Communities'
    answer = {
      x: { title: 'Community directory', href: '#communities' },
      text: 'Nepal’s 2021 census published 142 named caste and ethnicity categories. This archive also covers 11 additional communities and identities.',
      source: '2021 census',
    }
  } else if (statehood && db.entries) {
    terms = 'Prithvi Narayan Shah'
    const x = db.entries.get('history-valley')
    found = lead(searchAll(db.rows, terms), [x])
    answer = { x, text: x.text, source: 'Gorkha and the valley' }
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
      names.every(({ g }) => populationRow(g, year))
    )
      censusYear = year
    terms = names.map(primaryTerm).join(' ')
    found = lead(
      names.flatMap((x) => searchAll(db.rows, primaryTerm(x))),
      names,
    )
    answer = pair
      ? compared(names, intent, db.directory, year, censusYear)
      : profileAnswer(focus, intent, db.directory, year)
  } else if (feature && db.byHref) {
    const x = db.byHref.get('#stories/' + feature)
    terms = feature
    found = lead(searchAll(db.rows, terms), [x])
    if (x && feature === 'population') {
      const row = x.story.series.find(([date]) => date === String(year))
      const text = row
        ? 'Nepal’s ' + year + ' census recorded ' + number(row[1]) + ' people.'
        : 'This archive has no separate national census count for ' + year + '.'
      answer = { x, text, source: x.title }
    } else if (x) answer = { x, text: keyFacts[feature], source: x.title }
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
    if (!found.length && focus && (questions.test(q) || intent || pair)) found = names
    if (!quoted && /^(?:what happened in |events in )?\d{4}$/.test(q)) {
      found = lead(
        found,
        found.filter((x) => x.r?.category === 'history' && x.r.year === Number(q.slice(-4))),
      )
    }
  }
  if (!numberOfGroups && !latest && (!filtered || filtered === 'books')) {
    const words = fold(terms)
    passages(books, words, found, quoted)
    if (!quoted) matchingScans(db, words, scans, found)
  }
  if (!answer && found.length) {
    const x = found[0]
    answer = {
      x,
      text: clean(x.r?.year === Number(q.slice(-4)) ? x.text : snippet(x, terms)),
      source: x.item ? x.label : labels[x.type],
      isExcerpt: true,
    }
  }
  return { found, answer, people, intent, terms, filtered, censusYear }
}
