// Published counts are households, total population, male population, female population.
const base = 'https://censusresults.nsonepal.gov.np/'
const num = n => n.toLocaleString('en-US')
const extraNames = {
  Kathmandu: ['काठमाण्डौ', 'काठमाडौं', 'काठमाण्डू', 'काठमाडौँ', 'KTM', 'Katmandu'],
  Biratnagar: ['विराटनगर'], Janakpurdham: ['Janakpur', 'जनकपुरधाम'],
  Lalitpur: ['Patan'], Nepalganj: ['Nepalgunj'], Ilam: ['Ilam', 'ईलाम'],
  Kapilbastu: ['Kapilvastu'], Chitawan: ['Chitwan'], Dhanusa: ['Dhanusha'],
  'Nawalparasi (East)': ['Nawalpur'], 'Nawalparasi (West)': ['Parasi'],
  Tanahu: ['Tanahun'], Sudurpaschim: ['Far Western', 'Sudurpashchim'],
}

export function areaRows(areas, add, fold) {
  const byId = new Map()
  const byName = new Map()
  // Order parents before children so that each record knows its complete path.
  for (const area of areas) {
    if (!/^[a-z0-9-]+$/.test(area.id) || byId.has(area.id)) throw new Error('Invalid area ID')
    const parent = byId.get(area.parent)
    const level = area.wards ? 'local' : parent ? 'district' : 'province'
    const title = area.wards ? area.name.replace('Metropolitian', 'Metropolitan')
      : area.name + (parent ? ' District' : ' Province')
    const ne = area.ne + (area.wards ? '' : parent ? ' जिल्ला' : ' प्रदेश')
    const name = title.replace(/ (?:Gaunpalika|Municipality|(?:Sub-)?Metropolitan City|District|Province)$/, '')
    const short = ne.replace(/\s*(?:(?:गाउँ|उपमहानगर|महानगर|नगर)पालिका|जिल्ला|प्रदेश)$/, '')
    const aliases = [name, short, title, ne]
    for (const alias of extraNames[name] || []) {
      // Patan names the city. The district has a separate published count.
      if (alias === 'Patan' && !area.wards) continue
      aliases.push(alias)
      if (/^[a-z]/i.test(alias)) aliases.push(alias + title.slice(name.length))
      else aliases.push(alias + ne.slice(short.length))
    }
    if (area.wards) {
      aliases.push(name + ' municipality')
      if (title.endsWith(' City')) aliases.push(name + ' city', name + (title.includes('Sub-') ? ' upamahanagarpalika' : ' mahanagarpalika'))
      if (title.endsWith('Gaunpalika')) aliases.push(name + ' rural municipality', name + ' gaupalika')
      if (parent) aliases.push(name + ' ' + parent.area.name, short + ' ' + parent.area.ne)
    } else if (level === 'province') aliases.push('Province ' + area.province)
    const context = [parent?.title, parent?.parent?.title].filter(Boolean).join(', ')
    const [homes, people] = area.counts
    const label = area.wards ? parent.title : level === 'province' ? 'Province' : parent.title
    const x = add({
      type:'areas', href:'#record/area-' + area.id, title, ne, area, level, parent, children:[],
      label, date:'2021', tags:aliases.join(' '),
      text:`The 2021 census counted ${num(people)} people in ${num(homes)} households in ${title}${context ? ', ' + context : ''}.`,
      detail:[context, parent?.ne, parent?.parent?.ne, 'population households census 2078 जनगणना जनसंख्या घरपरिवार',
        area.wards ? 'local level palika स्थानीय तह ward वडा' : ''].join(' '),
    })
    if (parent) parent.children.push(x)
    byId.set(area.id, x)
    for (const key of new Set(aliases.map(fold))) {
      if (!byName.has(key)) byName.set(key, [])
      byName.get(key).push(x)
    }
  }
  return { byName, byId }
}

export function areaCitation(x, ward) {
  const { province:p, row, wardRow } = x.area
  const path = ward ? 'ward/P' + p + '/WRD_Indv01-HouseholdAndPopulation.xlsx'
    : 'province/P' + p + '/Indv01-PopulationBySex.xlsx'
  const line = ward ? wardRow + ward - 1 : row
  return {
    label:'National Statistics Office · 2021 census · ' + (ward ? 'Ward' : 'Province') +
      ' table 1, row ' + line + ' (XLSX)',
    url:base + 'files/' + path,
  }
}

function divisions(index, q) {
  const subject = q.replace(/\b(?:how|many|number|of|list|are|there|in|the|does|have|all)\b/g, ' ')
    .replace(/(?:^| )(?:कति|छन्|छ|वटा|सूची|नेपालमा|नेपालको)(?= |$)/gu, ' ')
    .trim().replace(/ +/g, ' ')
  const match = /^(?:(.*?) )?(provinces|districts|municipalities|local levels|wards|प्रदेश|जिल्ला|स्थानीय तह|वडा)(?: (.*))?$/.exec(subject)
  if (!match || (match[1] && match[3])) return
  const level = ({ प्रदेश:'provinces', जिल्ला:'districts', 'स्थानीय तह':'local levels', वडा:'wards' })[match[2]] || match[2]
  const place = match[1] || match[3]
  const national = !place || place === 'nepal' || place === 'नेपाल'
  if (!national && level !== 'wards') return
  if (national && !/^(?:how many|number|list|all|nepal)|कति|सूची|(?:provinces|districts|municipalities|local levels|wards)$| nepal$/.test(q)) return
  const records = [...index.byId.values()]
  const local = records.filter(x => x.level === 'local')
  const found = !national ? (index.byName.get(place) || index.byName.get(place.replace(/(?:मा|को)$/u,'')) || []).filter(x => x.area.wards)
    : level === 'districts' ? records.filter(x => x.level === 'district')
    : level === 'provinces' ? records.filter(x => !x.parent) : local
  if (!found.length) return
  if (!national) {
    const x = found[0]
    if (found.length > 1) return { found, answer:{ x:{title:'Choose a municipality',href:'#areas'},
      text:'Several places share that name. Select one to see its wards.', source:'2021 census' } }
    return { found, answer:{ x, text:`The 2021 census lists ${x.area.wards.length} wards for ${x.title} in ${x.parent.title}.`,
      source:'2021 census', sources:[areaCitation(x,1)] } }
  }
  const count = key => records.filter(x => x.level === key).length
  const wards = local.reduce((n,x) => n + x.area.wards.length, 0)
  const text = `The 2021 census tables cover ${count('province')} provinces, ${count('district')} districts, ${local.length} local levels (including rural municipalities) and ${num(wards)} wards.`
  return { found, answer:{ x:{title:'Administrative areas of Nepal',href:'#areas'}, text,
    source:'2021 census', sources:[{label:'National Statistics Office · 2021 census tables',url:base}] } }
}

// Require a whole recognised place name. A community in a district is a different question.
export function areaQuestion(index, q) {
  if (!index) return
  if (/provinces|districts|municipalities|local levels|wards|जिल्ला|प्रदेश|वडा/.test(q)) {
    const result = divisions(index, q)
    if (result) return result
  }
  if (!/\b(?:households?|population|census|people|ward|residents?|janasankhya)\b|जनसंख्या|जनगणना|घरपरिवार|वडा|कति मानिस/.test(q)) return
  const wardMatch = q.match(/(?:^| )(?:ward|वडा) *(?:number |no |नं |नम्बर )?(\d{1,3})(?= |$)/)
  const ward = wardMatch ? Number(wardMatch[1]) : null
  const term = q.replace(wardMatch?.[0] || '', ' ')
    .replace(/\b(?:total|what|which|was|is|how|many|of|in|the|for|and|there|are|were|people|live|living|number|population|households?|census|residents?|janasankhya|current|today|latest|\d{4})\b/g, ' ')
    .replace(/(?:^| )(?:मानिस|बस्छन्|जनसंख्या|जनगणना|घरपरिवार|कति|छ|छन्|जना|र|हाल|अहिले|हो|को|मा)(?= |$)/gu, ' ')
    .trim().replace(/ +/g, ' ')
  // Look up the intact name first. The final का in नगरपालिका is part of the name.
  const resolve = s => index.byName.get(s) || index.byName.get(s.replace(/(?:को|मा|का)$/u, '')) ||
    index.byName.get(s.replace(/^(?:nepal|नेपाल) | (?:nepal|नेपाल)$/u, '')) || []
  const pair = term.replace(/^compare /, '').split(/ (?:vs|versus|with|र) /u)
  const matches = pair.length === 2 ? [...new Set(pair.flatMap(resolve))] : resolve(term)
  if (pair.length === 2 && pair.some(s => !resolve(s).length)) return
  const found = ward == null ? matches : matches.filter(x => x.area.wards)
  if (!found.length) return
  const x = found[0]
  const unsupported = /\b(current|today|latest)\b|हाल|अहिले/.test(q) ||
    (q.match(/\b\d{4}\b/g) || []).some(year => !['2021', '2078'].includes(year))
  // Avoid choosing one of several municipalities with the same name.
  const paragraph = row => {
    let text = row.text
    if (unsupported) text = 'Only the 2021 census is available here. ' + text
    if (ward != null) {
      const counts = row.area.wards[ward - 1]
      if (!counts) return { x:row, text:`This census lists wards 1–${row.area.wards.length} for ${row.title}. Check the ward number.`, sources:[areaCitation(row, 1)] }
      text = (unsupported ? 'Only the 2021 census is available here. ' : '') +
        `In 2021, ward ${ward} of ${row.title}, ${row.parent.title}, had ${num(counts[1])} people in ${num(counts[0])} households.`
    }
    return { x:row, text, sources:[areaCitation(row, ward)] }
  }
  const answer = { ...paragraph(x), source:'2021 census' }
  if (found.length === 2) {
    answer.parts = found.map(paragraph)
    answer.source = 'Two matching areas · 2021 census'
  } else if (found.length > 2) {
    answer.text = `${found.length} census areas match. Choose the city, district or province you mean from the results.`
    answer.sources = []
    answer.x = { title:'Choose an area', href:'#areas' }
  }
  return { found, answer, ward }
}

export function areaDetail(x, { escape:e, link }) {
  const { area, children, parent } = x
  const ref = a => `<a href="${e(a.href)}">${e(a.title)}</a>`
  const origin = areaCitation(x)
  const ward = area.wards && areaCitation(x, 1)
  const rows = children.map(row => [ref(row), ...row.area.counts])
  if (area.institutional) rows.push(['Institutional', ...area.institutional])
  area.wards?.forEach((counts, i) => rows.push(['Ward ' + (i + 1), ...counts]))
  const caption = area.wards ? 'Wards' : area.institutional ? 'Local levels' : 'Districts'
  const renderRow = ([name, homes, people, male, female]) =>
    `<tr><th scope="row">${name}</th><td>${num(people)}</td><td>${num(homes)}</td><td>${num(male)}</td><td>${num(female)}</td></tr>`
  return `<p>${[parent?.parent, parent].filter(Boolean).map(ref).join(' › ')}</p>
    <div class="areaScroll" role="region" tabindex="0" aria-label="${caption} and population">
      <table><caption>${caption} · 2021 census</caption>
        <thead><tr><th scope="col">Area</th><th scope="col">People</th><th scope="col">Households</th><th scope="col">Male</th><th scope="col">Female</th></tr></thead>
        <tbody>${rows.map(renderRow).join('')}</tbody>
        <tfoot>${renderRow(['Total', ...area.counts])}</tfoot>
      </table>
    </div>
    ${area.institutional ? '<p>The census lists institutional households separately. The district total includes them.</p>' : ''}
    ${area.wardLabel ? `<p>The ward sheet uses “${e(area.wardLabel)}” above the wards and “${e(area.name)}” above the total. All four counts reconcile.</p>` : ''}
    <section><h2>Sources &amp; context</h2>
      <p>These figures describe the 2021 census boundaries and population. Names and boundaries may have changed. Male and female are the columns published in this table.</p>
      <ul><li>${link(origin.label, origin.url)}</li>
      ${ward ? `<li>${link('Ward table 1, rows ' + area.wardRow + '–' + (area.wardRow + area.wards.length - 1) + ' (XLSX)', ward.url)}</li>` : ''}
      <li>${link('Nepali names and census map', base + 'np')}</li></ul>
    </section>`
}
