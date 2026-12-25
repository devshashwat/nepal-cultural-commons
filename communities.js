import { routes } from './accounts.js?v=1'
import { load, normalize } from './catalog.js?v=archive2'
import { externalLink } from './safety.js'

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
const number = (n) => n.toLocaleString('en-US')
const bookPage = /^books\/([a-z0-9-]+)\/\?scan=([1-9]\d*)$/
const stories = ['khas', 'reading', 'social', 'eastern', 'additional', 'plains', 'other', 'regional', 'mountain', 'society', 'settlement']
const contemporary = ['hills', 'settlements', 'tarai', 'society']
const names = {
  kshetri: 'chhetri', 'brahman-hill': 'bahun', 'newa-newar': 'newar',
  'yakthung-limbu': 'limbu', 'sanyasi-dasnami': 'sannyasi-dasnami', gaine: 'gandharba',
}
const khas = ['khas-arya', 'khas', 'chhetri', 'bahun', 'thakuri', 'sannyasi-dasnami']
const dalit = ['dalit', 'bishwokarma', 'pariyar', 'mijar', 'gandharba', 'badi', 'musahar', 'dom', 'tatma-tatwa', 'khatwe', 'bantar-sardar', 'halkhor']
const featured = ['khas-arya', 'chepang', 'santhal', 'newar', 'kusunda', 'tharu', 'marphali-thakali', 'maithil']
const photos = {
  'khas-arya': ['sinja'], khas: ['sinja'], lhopa: ['lo'], maithil: ['janakpur'],
  gandharba: ['sarangi'], newar: ['newar','devi-nach','peacock-window','rice'],
  gurung: ['gurung','ghandruk','tamu-lhosar'], sherpa: ['sherpa','thame','summit'],
  tharu: ['tharu','ashtimki','mokha','tharu-food'],
}
const photoLabels = { community: 'Community life', context: 'Historical context', district: 'District view' }
const contextPhotos = new Set(['sinja', 'lo', 'janakpur', 'sarangi', 'ghandruk', 'thame', 'peacock-window', 'rice'])
const thumb = (m) => m.file.startsWith('assets/communities/')
  ? m.file.replace('communities/', 'communities/thumbs/') : 'assets/thumbs/' + m.file.split('/').pop()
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

export function renderCommunities(main, id, data, ui) {
  const { escape: e, icon, credit, inspectImage, routeURL, toast } = ui
  const { groups, byId, census, residence, literacy } = data
  const href = (g) => '#communities/' + g.id
  const source = (s, text = s.label) => {
    const scan = bookPage.exec(s.url)
    const attrs = scan ? `data-edition="book-${scan[1]}" data-scan="${scan[2]}"`
      : 'target="_blank" rel="noopener noreferrer"'
    return `<a href="${e(scan ? s.url : externalLink(s.url).href)}" ${attrs} title="${e(s.label)}">${e(text)}</a>`
  }
  const refs = (items) => `<ol class="peopleSources">${items.map((s) => `<li>${source(s)}</li>`).join('')}</ol>`
  const methodology = `<details class="scopeNote"><summary>How to read the census figures</summary>
    <p>${e(census.note)}</p><p>In the 2014 Population Monograph, Dilli Ram Dahal counted 60 published categories in 1991, 100 in 2001 and 125 in 2011. The 2021 census added 17. The date a name enters a table tells us about enumeration. A community may have used the name for generations.</p>
    ${refs([...census.sources, residence.source, {label:'Dilli Ram Dahal · Population Monograph of Nepal, vol. II, table 1.3, p. 9',url:'https://nepal.unfpa.org/sites/default/files/pub-pdf/Population%20Monograph%20V02.pdf#page=44'}])}</details>`
  const researchLink = `<a class="researchLink" href="#communities/research">Browse contemporary research ${icon('arrow-right',17)}</a>`
  const studyNote = (s, g) => `<article class="studyNote">
    ${g ? `<a class="studyProfile" href="${href(g)}">${e(g.title)} <span lang="ne">${e(g.ne)}</span> ${icon('arrow-up-right',16)}</a>` : ''}
    <div class="studyMeta">${s.year ? 'Published ' + s.year : 'Undated'} · ${e(s.topic)}${s.regional ? ' · Regional context' : ''}</div>
    <h3>${e(s.title)}</h3>
    <p>${e(s.text)}</p>
    <div class="studySource">${source(s)} ${icon('arrow-up-right',14)}</div>
    </article>`
  if (id === 'research') {
    const notes = groups.flatMap((g) => g.studies.map((s) => ({
      g, s, terms: g.terms + ' ' + fold([s.title, s.text, s.label, s.topic, s.year || 'Undated'].join(' ')),
    }))).sort((a,b) => b.s.year - a.s.year)
    const options = (values) => [...new Set(values)].map((x) => `<option>${e(String(x))}</option>`).join('')
    main.innerHTML = `<div class="peopleBack"><a href="#communities">${icon('arrow-left',18)} All communities</a></div>
      <div class="peopleHead">
        <div class="eyebrow"><span></span>Community histories</div>
        <h1>Contemporary research</h1>
        <p>How do trekking routes shape work in Sherpa villages? How do Maithil artists adapt wall paintings to paper? Explore fieldwork and historical interpretations across ${groups.length} profiles.</p>
      </div>
      <div class="peopleTools researchTools">
        <label class="smallsearch">${icon('search')}<input type="search" id="studyQuery" aria-label="Search communities, topics, authors and places" placeholder="Community, author or place…" autocomplete="off"></label>
        <select id="studyTopic" aria-label="Research topic"><option value="">All topics</option>${options(notes.map(({s}) => s.topic).sort())}</select>
        <select id="studyYear" aria-label="Publication year"><option value="">All years</option>${options(notes.map(({s}) => s.year || 'Undated'))}</select>
        <label class="studyScope"><input type="checkbox" id="studyScope"> Hide regional context</label>
        <button type="button" id="studyClear">Clear filters</button>
      </div>
      <div class="peopleCount"><h2>Research notes</h2><span role="status"></span></div>
      <p class="peopleIntro">Dates refer to publications. Fieldwork may be earlier. The 2025 census studies use 2021 data. Regional notes describe the wider area. Citations flag summaries drawn from abstracts.</p>
      <div class="studyList"></div>`
    const input = main.querySelector('#studyQuery')
    const topic = main.querySelector('#studyTopic')
    const year = main.querySelector('#studyYear')
    const scope = main.querySelector('#studyScope')
    const reset = main.querySelector('#studyClear')
    const list = main.querySelector('.studyList')
    const update = () => {
      const words = fold(input.value).split(' ')
      const matches = notes.filter(({s,terms}) => (!topic.value || topic.value === s.topic)
        && (!year.value || year.value === String(s.year || 'Undated')) && (!scope.checked || !s.regional) && words.every((w) => terms.includes(w)))
      const count = new Set(matches.map(({g}) => g.id)).size
      main.querySelector('[role=status]').textContent = matches.length + (matches.length === 1 ? ' note' : ' notes')
        + ' · ' + count + (count === 1 ? ' profile' : ' profiles')
      reset.disabled = !(input.value || topic.value || year.value || scope.checked)
      list.innerHTML = matches.map(({s,g}) => studyNote(s,g)).join('') ||
        '<p>No research notes match. Try a different name or clear the filters.</p>'
      try {
        history.replaceState({...history.state, research: { q:input.value, topic:topic.value, year:year.value, direct:scope.checked }},'')
      } catch { /* Browsers may throttle history writes. */ }
    }
    const state = history.state?.research
    input.value = state?.q || ''
    topic.value = state?.topic || ''
    year.value = state?.year || ''
    scope.checked = !!state?.direct
    reset.onclick = () => {
      scope.checked = false
      input.value = topic.value = year.value = ''
      update()
      input.focus()
    }
    input.oninput = topic.onchange = year.onchange = scope.onchange = update
    update()
    return
  }
  const entry = byId.get(id)
  const links = Object.hasOwn(data.linked, id) ? data.linked[id] : []
  const material = (items) => items.map((s) => `<div class="profileItem">
    <small>${e(s.publisher)} · ${e(s.kind)}${s.date ? ' · ' + e(s.date) : ''}</small>
    ${source(s)} ${icon('arrow-up-right',14)}<p>${e(s.description)}</p>
  </div>`).join('')
  const portraits = Object.hasOwn(data.portraits, id) ? data.portraits[id] : []
  const districtCaption = (m) => {
    if (m.role !== 'district') return ''
    const n = residence.districts[entry.c.name][m.district]
    return `<span class="districtCaption">The ${source(residence.source,'2021 census')} recorded ${number(n)} people under “${e(entry.c.name)}” in ${e(m.district)} district. The photograph documents the area only.</span>`
  }
  const photo = (m,i) => `<figure class="peoplePhoto">
    <button data-photo="${i}" aria-label="Enlarge ${e(m.title)}"><img src="${e(m.file)}" alt="${e(m.description)}" ${i?'loading="lazy"':''}>${icon('focus')}</button>
    <figcaption><strong>${m.crossBorder?e(m.crossBorder)+' · Regional context':photoLabels[m.role]}</strong> ${e(m.description)}${districtCaption(m)} ${credit(m)}</figcaption></figure>`
  if (!entry) {
    main.innerHTML = `<div class="peopleHead">
      <div class="eyebrow"><span></span>Community histories</div>
      <h1>Communities of Nepal</h1>
      <p>Explore recent studies, origin accounts, timelines, photographs and census records for 153 communities and identities.</p>
      ${researchLink}
      <a class="researchLink" href="#collections?source=lineages">Names, gotras and clans ${icon('arrow-right',17)}</a>
      ${id ? '<p>We couldn’t find that profile. Try another name below.</p>' : ''}
      </div>
      <div class="peopleTools"><label class="smallsearch">${icon('search')}<input type="search" id="peopleQuery" aria-label="Find a community in English or Nepali" placeholder="Search names in English or Nepali…" autocomplete="off"></label>
      <select aria-label="Filter communities" id="peopleFilter"><option value="all">All profiles</option><option value="crossBorder">Cross-border photographs</option><option value="account">Mapped accounts</option><option value="community">Photos of community life</option><option value="context">Context photographs</option><option value="district">District views</option><option value="census">2021 census</option><option value="other">Beyond census labels</option></select></div>
      <div class="peopleSpot">${featured.map((key) => {
        const g = byId.get(key)
        const m = g.images[0]
        return `<a href="${href(g)}">${m?`<img src="${e(m.file)}" alt="">`:''}
          <span lang="ne">${e(g.ne)}</span><strong>${e(g.title)}</strong>${icon('arrow-up-right',18)}</a>`
      }).join('')}</div>
      <div class="peopleCount"><h2>Community directory</h2><span role="status"></span></div>
      <p class="peopleIntro">All 142 census categories appear here alongside histories of communities and broader identities such as Khas Arya. Some histories begin with oral traditions or early documents. Others begin with census records. Filter by the lead photograph to find scenes of community life, historical subjects or district views. Cross-border photographs show their own locations. A mapped account may concern a single family, a trade route or a tradition.</p>
      <div class="peopleShortcuts"><a href="#communities/khas-arya">Khas Arya</a> · <a href="#communities/dalit">Dalit histories</a> · <a href="#communities/maithil">Maithil</a> · <a href="#readings">Community readings</a></div>
      <div class="personList"></div>${methodology}`
    const input = main.querySelector('#peopleQuery')
    const filter = main.querySelector('#peopleFilter')
    const list = main.querySelector('.personList')
    const update = () => {
      const view = filter.value
      const visible = findGroups(groups,input.value).filter((g) =>
        view === 'all' || view === g.images[0].role || (view==='account' && g.route) || (view==='crossBorder' && g.images.some(m=>m.crossBorder))
        || (view === 'census' && g.c) || (view === 'other' && !g.c))
      const searching = view !== 'all' || !!input.value.trim()
      for (const section of main.querySelectorAll('.peopleSpot, .peopleShortcuts, .peopleIntro'))
        section.hidden = searching
      main.querySelector('[role=status]').textContent = visible.length + (visible.length === 1?' profile':' profiles')
      list.innerHTML = visible.map((g) => `<a href="${href(g)}">
        <img src="${e(thumb(g.images[0]))}" width="72" height="72" loading="lazy" decoding="async" alt=""><span><strong>${e(g.title)}</strong>
        <span lang="ne">${e(g.ne)}</span>
        <small>${g.route?'Mapped account':g.timeline.length+' timeline entries'} · ${e(g.images[0].crossBorder||photoLabels[g.images[0].role])}</small></span>${icon('arrow-right',17)}</a>`).join('') ||
        '<p>No profiles match. <button type="button">Clear search and filters</button></p>'
      list.querySelector('button')?.addEventListener('click', () => {
        input.value = ''
        filter.value = 'all'
        update()
        input.focus()
      })
      try {
        history.replaceState({...history.state, people: { q:input.value, view }},'')
      } catch { /* Browsers may throttle history writes. */ }
    }
    input.value = history.state?.people?.q || ''
    filter.value = history.state?.people?.view || 'all'
    if (!filter.value) filter.value = 'all'
    input.oninput = filter.onchange = update
    update()
    return
  }
  const { c, record, note, context, images, timeline, sources, origins } = entry
  const cite = (nums) => nums.map((n) => `<sup>${source(sources[n-1], '['+n+']')}</sup>`).join(' ')
  const sections = origins?.split('\n\n').map((p) =>
    `<p>${e(p).replace(/\[(\d+)\]/g, (_,n) => cite([+n]))}</p>`).join('')
  const series = c && [...c.history,{...c,year:2021}]
  const related = khas.includes(id) ? khas : dalit.includes(id) ? dalit : []
  const background = ['khas-arya', 'khas', 'limbu', 'newar', 'magar', 'sherpa', 'tharu', 'tamang', 'gurung', 'rai', 'kulung'].includes(id)
    ? 'Origins and identity' : 'Historical background'
  const literacyPanel = (r) => {
    const rate = (read, total) => total ? (100 * read / total).toFixed(1) + '%' : '—'
    const rows = [['All', r.total, r.readWrite], ['Female', r.female, r.femaleReadWrite], ['Male', r.male, r.maleReadWrite]]
    return `<details class="scopeNote literacy"><summary>Literacy in 2021 · ${rate(r.readWrite, r.total)}</summary>
      <p>The census asked whether people aged five or older could read and write. These figures describe the population recorded as ${e(c.name)} in 2021. Age distribution and access to schooling can affect the rates. A few people can make a large difference in small populations.</p>
      <table aria-label="Literacy by sex in 2021"><thead><tr><th>Sex</th><th>Age 5+</th><th>Read and write</th><th>Rate</th></tr></thead>
      <tbody>${rows.map(([label,total,read]) => `<tr><th scope="row">${label}</th><td>${number(total)}</td><td>${number(read)}</td><td>${rate(read,total)}</td></tr>`).join('')}</tbody></table>
      ${refs([literacy.source, literacy.check])}</details>`
  }
  const censusPanel = c ? `<section class="population"><h2>Census records</h2>
    <p>Names and counts follow the cited tables.</p>
    <table><thead><tr><th>Year</th><th>Recorded name</th><th>People</th></tr></thead>
    <tbody>${series.map((r) => `<tr><th scope="row">${r.year}</th><td>${e(r.name)}</td><td>${number(r.population)}</td></tr>`).join('')}</tbody></table>
    <p>${series.length === 1?'The 2021 census added this category to its published list. ':''}Names and reporting practices change. Gaps indicate unavailable or unmatched data.</p>
    ${literacyPanel(literacy.counts[c.name])}
    <h3>Residence in 2021</h3>
    ${residence.counts[c.name].map((n,i) => `<div class="provinceBar"><span>${e(residence.provinces[i])}</span>
    <meter min="0" max="${c.population}" value="${n || 0}" aria-label="${e(residence.provinces[i])}" ${n == null?'hidden':''}></meter><b>${n==null?'—':number(n)}</b></div>`).join('')}
    <p>Each bar shows a province’s share of the national count. A dash means no separate count was published. Province totals may fall short of the national total. Residence does not establish ancestry.</p>
    <details class="scopeNote"><summary>Largest reported district counts</summary>
    <table><thead><tr><th>District</th><th>People in 2021</th></tr></thead>
    <tbody>${Object.entries(residence.districts[c.name]).map(([place,n]) => `<tr><td>${e(place)}</td><td>${number(n)}</td></tr>`).join('')}</tbody></table>
    <p>${source(residence.source)}</p></details>
    ${methodology}</section>` : ''
  const citations = sources ? `<section><h2>Sources</h2>${refs(sources)}</section>` : ''
  main.innerHTML = `<div class="peopleBack"><a href="#communities">${icon('arrow-left',18)} All communities</a><button id="profileCopy">${icon('link-2',16)} Copy link</button></div>
    <div class="profileHead"><div class="eyebrow">${e(entry.region || record?.region || 'Nepal')}</div>
    <h1>${e(entry.title)}</h1><span lang="ne">${e(entry.ne)}</span>
    ${entry.c && entry.c.name !== entry.title ? `<p class="officialName">2021 census · ${e(entry.c.name)} · <span lang="ne">${e(entry.c.ne)}</span></p>` : ''}
    ${entry.intro?`<p>${e(entry.intro)}</p>`:''}</div>
    ${related.length?`<div class="kinLinks">${related.filter((x)=>x!==id).map((x)=>`<a href="#communities/${x}">${e(byId.get(x).title)} ${icon('arrow-up-right',14)}</a>`).join('')}</div>`:''}
    <nav class="profileJump" aria-label="On this page">
      <button data-jump=".profileStudies">Recent research</button>
      <button data-jump=".profileHistory">${background}</button>
      <button data-jump=".profileTimeline">Timeline</button>
      ${links.length ? '<button data-jump=".profileLinks">Linked collections</button>' : ''}
      ${portraits.length ? '<button data-jump=".albumSection">Historical photographs</button>' : ''}
      ${c ? '<button data-jump=".population">Census records</button>' : ''}
    </nav>
    <div class="profileGrid">
      <div class="profileText">
      <section class="profileStudies"><h2>Recent research</h2>
        ${entry.studies.map((s) => studyNote(s)).join('')}
        ${researchLink}</section>
      ${sections?`<section class="profileHistory"><h2>${background}</h2>${sections}</section>`:''}
      ${note?`<section><h2>Settlement history</h2><p>${e(note.origins)}</p><small>${source({label:'National Foundation for Development of Indigenous Nationalities · '+note.ne,url:note.url})}</small></section>`:''}
      ${timeline?`<section class="profileTimeline"><h2>Historical timeline</h2><ol class="historyLine">${timeline.map((item)=>`<li><strong>${e(item.date)}</strong>
        <p>${e(item.text)} ${cite(item.sources)}</p></li>`).join('')}</ol></section>`:''}
      ${record?`<section><h2>From the archive</h2><p>${e(record.description)}</p><a href="#entry/${record.id}">View profile and sources ${icon('arrow-right',16)}</a>
      ${record.readings?`<p><a href="#readings/${id}">Compare ${record.readings.length} community readings ${icon('arrow-right',16)}</a></p>`:''}</section>`:''}
      ${context?`<section><h2>How the record changed</h2><p>${e(context.text)}</p><small>${source({label:'Dilli Ram Dahal · Population Monograph of Nepal, vol. II (2014), p. '+context.page,url:'https://nepal.unfpa.org/sites/default/files/pub-pdf/Population%20Monograph%20V02.pdf#page='+(35+context.page)})}</small></section>`:''}
      ${links.length ? `<section class="profileLinks"><h2>Linked collections</h2>
      ${material(links.slice(0,3))}
      ${links.length > 3 ? `<details class="scopeNote"><summary>Show ${links.length-3} more</summary>${material(links.slice(3))}</details>` : ''}
      </section>` : ''}
      <a class="readingMore" href="#collections?q=${encodeURIComponent(id === 'khas' ? 'Khas' : entry.title.split(' (')[0])}">Search linked collections for ${e(entry.title)} ${icon('arrow-right',16)}</a>
      ${citations}
      </div>
      <aside>${images.map(photo).join('')}
      ${portraits.length ? `<section class="albumSection"><h2>Historical photographs</h2>
        <p>Rijksmuseum · c. 1858–1868</p>
        <p>These album pages carry historical labels. The museum’s titles tell us how the sitters were catalogued. Their own descriptions are unknown.</p>
        <div class="albumPages">${portraits.map((m,i) => `<figure>
        <button data-album="${i}" aria-label="Enlarge ${e(m.title)}"><img src="${e(m.file)}" loading="lazy" alt="${e(m.title)}"></button>
        <figcaption>${source({url:m.url,label:m.accession})}</figcaption></figure>`).join('')}</div>
        <small>Public domain · <a href="#collections?source=heritage&amp;q=${encodeURIComponent(entry.title.split(' ')[0])}&amp;type=Photographs%20%26%20film">Nepal Heritage Catalogue selection</a></small>
      </section>` : ''}
      ${censusPanel}</aside>
    </div>
    <div class="peopleBack"><a href="#communities">${icon('arrow-left',18)} All communities</a>
    ${source({label:'Suggest a correction',url:'https://github.com/devshashwat/nepal-cultural-commons/issues/new?title='+encodeURIComponent('Community history · '+entry.title)})}</div>`
  if (images.length && matchMedia('(max-width:760px)').matches)
    main.querySelector('.profileText').prepend(main.querySelector('.peoplePhoto'))
  for (const b of main.querySelectorAll('[data-jump]')) b.onclick = () => {
    const heading = main.querySelector(b.dataset.jump + ' h2')
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
    heading.scrollIntoView()
  }
  for (const b of main.querySelectorAll('[data-album]')) b.onclick = () => {
    const m = portraits[+b.dataset.album]
    inspectImage({ ...m, description: m.title })
  }
  for (const b of main.querySelectorAll('[data-photo]')) b.onclick = () => inspectImage(images[+b.dataset.photo])
  main.querySelector('#profileCopy').onclick = async () => {
    const url = routeURL(href(entry))
    try {
      await navigator.clipboard.writeText(url)
      toast('Community link copied')
    } catch { window.prompt('Copy community link', url) }
  }
}
