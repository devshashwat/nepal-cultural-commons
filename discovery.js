import { addGuide, guidePage, sections } from './guide.js'
import { load, normalize, topics, indexedText } from './catalog.js?v=archive2'
import { directory } from './communities.js?v=flow1'
import { combine, getCollections, collections, recordPath } from './collections.js?v=flow1'
import { externalLink } from './safety.js'

export const labels = {
  ...sections, all:'Everything', people:'Communities', stories:'Stories', books:'Books', heritage:'Artifacts',
  places:'Places', history:'History', culture:'Culture', studies:'Research', lineages:'Names',
  languages:'Languages', sound:'Sound', archive:'Publications', himalaya:'Field collections', sources:'Sources',
}
const shelf = { community:'people', language:'languages', book:'books', artifact:'heritage',
  music:'sound', place:'places', history:'history', research:'studies' }
export const fold = (text) => normalize(text).replace(/ँ|ङ्(?=[क-घ])/gu,'ं').replace(/[’']/g,'')
  .replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim()
const title = (x) => fold(x.title)
const list = (items) => (items || []).join(' ')
const entry = (r) => ({
  href:'#entry/'+r.id, type:shelf[r.category] || 'culture', label:topics[r.category][2],
  title:r.title, ne:r.ne, text:r.description, date:r.date || r.year,
  picture:r.cover?.file || r.images[0]?.file, r, detail:indexedText(r), tags:list(r.tags),
})
const fileKey = (url) => url?.split('/digitalhimalaya/')[1]
const prepare = (x) => {
  const name = x.item?.titleKey || title(x)
  const ne = x.item?.neKey || fold(x.ne || '')
  const subject = fold([x.label,labels[x.type],x.tags,x.date].join(' '))
  x.names = [name,ne].filter(Boolean)
  x.subject = ' ' + subject + ' '
  x.hay = ' ' + name + ' ' + ne + x.subject + (x.item ? x.item.terms + ' ' + fold(x.detail) : fold(x.detail || x.text || '')) + ' '
  return x
}
export function catalogueRows(archive) {
  return archive.records.map(entry).map(prepare)
}

let featuresPromise
export function archiveStories() {
  if (!featuresPromise) featuresPromise = Promise.all(
    ['nepal','culture','art','field'].map((k) => load('features-'+k)),
  ).then((parts) => parts.flat()).catch((err) => {
    featuresPromise = null
    throw err
  })
  return featuresPromise
}

let pending
export function discovery(archive, initialRows) {
  if (!pending) pending = build(archive, initialRows).catch((e) => {
    pending = null
    featuresPromise = null
    throw e
  })
  return pending
}
// Keep the small opening index usable while preparing the full catalogue.
// Yield to interaction even in browsers without the Scheduling API.
const yieldToPage = () => globalThis.scheduler?.yield
  ? scheduler.yield()
  : new Promise(resolve => setTimeout(resolve, 0))

async function build(archive, initialRows) {
  const [data,volumes,holdings,issues,features] = await Promise.all([
    directory(archive), getCollections(), load('holdings'), load('issue-contents'),
    archiveStories(),
  ])
  const rows = initialRows ? initialRows.slice() : catalogueRows(archive)
  const illustrated = new Map(rows.filter((x) => x.picture).map((x) => [x.picture, x]))
  const entries = new Map(rows.map((x) => [x.r.id, x]))
  const scans = new Map(rows.filter((x) => fileKey(x.r.scan?.url)).map((x) => [fileKey(x.r.scan.url), x]))
  const profiles = new Map()
  const add = (x) => { rows.push(prepare(x)); return x }
  for (const g of data.groups) {
    const profile = add({
      href:'#communities/'+g.id,type:'people',label:'Community history',title:g.title,ne:g.ne,
      picture:g.images[0]?.file, tags:g.terms, g,
      context:g.images[0]?.crossBorder || (g.images[0]?.role === 'district' ? 'District view' : g.images[0]?.role === 'context' ? 'Historical context' : ''),
      text:g.intro || g.note?.origins || g.origins,
      detail:[g.origins,g.context?.text,g.note?.origins,g.c?.population,g.intro,
        g.route && [g.route[0],g.route[1],g.route[4],g.route[5]].join(' '),
        ...(g.c?Object.keys(data.residence.districts[g.c.name]):[]),
        ...g.images.map(m=>m.description+' '+m.author), ...g.sources.map(s=>s.label),
        ...g.timeline.map((t) => t.date+' '+t.text)].join(' '),
    })
    profiles.set(g.id,profile)
    for (const s of g.studies) add({
      href:'#study/'+g.id+'/'+g.studies.indexOf(s), type:'studies', label:g.title+' · '+s.topic,
      title:s.title, text:s.text, date:s.year, tags:g.title+' '+g.ne, detail:s.text+' '+s.label, study:s, profile,
    })
  }
  await yieldToPage()
  const catalogues = combine(volumes)
  for (const x of catalogues) {
    if (rows.length % 250 === 0) await yieldToPage()
    const contents = issues[x.url]
    if (contents) externalLink(contents.source)
    const id = x.url.split('#object=')[1]
    const object = holdings[id]
    const original = entries.get('object-'+id) || scans.get(fileKey(x.url))
    const names = (x.groups || []).map((id) => profiles.get(id)?.ne)
    const row = add({
      href:recordPath(x), type:x.key, label:x.kind, title:x.title, ne:x.ne, picture:x.image,
      date:x.date, text:x.description, object, item:x, original, contents, tags:[...x.tags || [], ...names].join(' '),
      detail:[object?.credit,object?.accession,object?.place,object?.medium,object?.provenance,list(object?.actors),
        contents?.articles.map((a) => [a.title,a.author].join(' ')).join(' ')].join(' '),
    })
    if (x.image) illustrated.set(x.image,row)
  }
  const essays = []
  for (const s of features) {
    if (!/^[a-z0-9-]+$/.test(s.id)) throw new Error('Invalid story address')
    s.sources.forEach((r) => externalLink(r.url))
    if (s.image && !/^(?:assets|data)\/(?:media|heritage|photos|objects|history|covers|plates|communities)\/[\w.-]+\.(?:webp|jpg)$/.test(s.image))
      throw new Error('Invalid story image')
    essays.push(add({
      href:'#stories/'+s.id,type:'stories',label:s.topic, title:s.title,ne:s.ne,story:s, picture:s.image,
      text:s.summary, tags:list(s.tags)+' '+list(s.groups),detail:[s.summary,s.text,list(s.related),s.sources.map((r) => r.label).join(' ')].join(' '),
    }))
  }
  for (const source of archive.sources) add({
    href:'#record/source-'+source.id, title:source.name, type:'sources',label:'Source directory',
    text:source.coverage, tags:source.owner, detail:[source.coverage,source.quality,source.formats].join(' '), source,
  })
  for (const [index,r] of archive.clips.entries()) add({
    href:'#entry/'+archive.records.find((x) => x.audio === r).id, title:r.title, label:'Recording', type:'sound',text:r.description || r.title, tags:r.author, audio:index,
  })
  const directories = await addGuide(add, fold)
  return {...directories, rows, essays, profiles, entries, illustrated, directory:data, byHref:new Map(rows.filter((x) => x.audio == null).map((x) => [x.href,x]))}
}
export function searchAll(rows,query) {
  const q = fold(query.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,''))
  if (!q) return []
  const words = q.split(' ')
  const terms = words.map((w) => w.length < 4 ? ' '+w : w)
  const exact = ' '+q+' '
  const phrase = query.match(/["“]([^"”]+)["”]/gu)?.map(fold) || []
  const result = []
  for (const x of rows) {
    const equal = x.names.includes(q)
    if (!equal && (!terms.every((word) => x.hay.includes(word)) || !phrase.every((p) => x.hay.includes(p)))) continue
    const rank = equal ? 90 : x.names.some((t) => (' '+t+' ').includes(exact)) ? 75 :
      x.names.some((t) => t.startsWith(q)) ? 70 : x.names.some((t) => t.includes(q)) ? 62 :
      x.subject.includes(exact) ? 54 : words.every((t) => x.names.some((n) => n.includes(t))) ? 48 :
      x.hay.includes(exact) ? 40 : words.every((t) => x.hay.includes(' '+t+' ')) ? 34 : 10
    const score = rank + (x.g ? 9 : x.story ? 7 : x.r ? 4 : x.study ? 2 : 0) + (x.picture ? 1 : 0)
    result.push({x,score})
  }
  return result.sort((a,b) => b.score-a.score).map((pair) => pair.x)
}

// Show the matching article in the issue preview, with the full index on its page.
export function snippet(row, query) {
  if(row.excerpt) return row.excerpt
  const note = row.r?.historyNote
  if (note && query) {
    const terms = fold(query).split(' ')
    const matches = text => {
      const s = fold(text)
      return terms.every(term=>s.includes(term))
    }
    if (!matches(row.text)) {
      const lines = [...note.details.map(d=>d.date+' · '+d.text), ...note.text.split(/\n\n+/)]
      const line = lines.find(matches)
      if (line) return line.replace(/\[\d+\]/g,'').trim()
    }
  }
  if (row.contents) {
    const q = fold(query)
    const words = q.split(' ')
    const articles = row.contents.articles
    const match = articles.find((a) => {
      const text = fold(a.title+' '+(a.author || ''))
      return words.every((w) => text.includes(w))
    })
    if (match) return [match.title,match.author,match.pages].filter(Boolean).join(' · ')
    return articles.length+' indexed entries · '+row.text
  }
  return (row.text || '').replace(/\[\d+\]/g,'')
}

export function renderReading(main, path, db, { escape:e, link, icon, inspectImage }) {
  const issue = path === 'stories'
  const item = db.byHref.get('#'+path)
  const listCards = (items) => items.map((x) => `<a class="essayCard" href="${e(x.href)}">
    ${x.picture ? `<img alt="" loading="lazy" src="${e(x.picture)}">` : ''}
    <span><small>${e(x.label)}</small><strong>${e(x.title)}</strong><span>${e(x.text)}</span></span>
    ${icon('arrow-up-right',18)}</a>`).join('')
  if (issue) {
    const topics = [...new Set(db.essays.map((x) => x.label))].sort()
    main.innerHTML = `<div class="peopleHead"><div class="eyebrow"><span></span>From the archive</div>
      <h1>Archive stories</h1><p>Explore Nepal through fieldwork, family histories, museum objects and census tables. Each story includes its sources.</p></div>
      <div class="peopleTools"><label class="smallsearch">${icon('search')}<input id="essaySearch" type="search" aria-label="Search stories" placeholder="Search stories…"></label>
      <select aria-label="Story topic"><option value="">All topics</option>${topics.map((t) => '<option>'+e(t)+'</option>').join('')}</select></div>
      <div class="essayCards"></div>`
    const input = main.querySelector('input')
    const select = main.querySelector('select')
    const update = () => {
      const items = input.value.trim() ? searchAll(db.essays,input.value) : db.essays
      main.querySelector('.essayCards').innerHTML = listCards(items.filter((x) => !select.value || x.label===select.value)) || '<p>No stories match these filters.</p>'
      try { history.replaceState({...history.state,stories:{q:input.value,topic:select.value}},'') }
      catch { /* A browser may limit history changes during rapid input. */ }
    }
    input.value = history.state?.stories?.q || ''
    select.value = history.state?.stories?.topic || ''
    input.oninput = select.onchange = update
    update()
    return
  }
  if (!item) {
    main.innerHTML = '<h1>Record unavailable</h1><a href="#explore">Search the archive</a>'
    return
  }
  if (item.area || item.dataset || item.guide) {
    main.innerHTML = guidePage(item, db, {escape:e, link, icon})
    return
  }
  const {story, study, profile, item:x, object, original, picture, source:provider} = item
  const catalogue = provider && ({'digital-himalaya':'himalaya','archive-nepal':'archive','cast-in-nepal':'lineages','nepal-heritage':'heritage'})[provider.id]
  const ref = (s) => link(s.label,s.url)
  const links = story?.sources || (study ? [study] : provider ? [{label:provider.name,url:provider.url}] : [])
  const contents = story ? story.text.split(/\n\n+/).map((p) =>
    `<p>${e(p).replace(/\[(\d+)\]/g,(_,i) => '<sup>'+link('['+i+']',links[i-1].url)+'</sup>')}</p>`).join('') : ''
  const info = provider ? Object.entries({
    Steward:provider.owner,Formats:provider.formats,Scope:provider.quality,Rights:provider.license,Reuse:provider.terms,
  }).filter(([,v]) => v) : object ? Object.entries({Institution:object.source,Accession:object.accession,
    Date:object.date,Place:object.place,Medium:object.medium,'Associated names':object.actors?.join(', '),
    Credit:object.credit,Provenance:object.provenance,'Catalogue match':object.matchBasis}).filter(([,v]) => v) : []
  const source = x && collections[x.key]
  const topic = provider ? item.label : x ? source.name+(x.shared ? ' / Archive Nepal' : '')+' · '+x.kind : study ? 'Research · '+item.label : 'Archive stories · '+item.label
  const selected = new Set([item.href])
  const related = []
  const include = (next) => {
    if (!next || selected.has(next.href)) return
    selected.add(next.href)
    related.push(next)
  }
  include(original)
  include(profile)
  if (provider) for (const row of db.essays) {
    if (row.story.sources.some((s) => s.url.startsWith(provider.url))) include(row)
  }
  for (const id of (story || x)?.groups || []) include(db.profiles.get(id))
  for (const row of db.essays) if (row.story.related?.includes(item.title) || row.story.sources.some((s) => s.url===x?.url)) include(row)
  for (const name of story?.related || []) {
    const key = fold(name)
    for (const row of db.rows.filter((r) => r.title===name || r.names[0] === key).slice(0,3)) include(row)
  }
  if (x) {
    const same = db.rows.filter((r) => r.type===item.type && r.item)
    for (const row of same) if (row.title===item.title && row.href!==item.href) include(row)
    const similar = same.filter((r) => x.key==='archive' ? r.item.tags[0]===x.tags[0] : x.key==='lineages'
      ? x.tags?.some((t) => r.item.tags?.includes(t)) : r.label===item.label)
    const pos = similar.indexOf(item)
    for (const row of similar.slice(Math.max(0,pos-2),pos+4)) include(row)
  }
  const credit = db.illustrated.get(picture)
  const caption = !picture ? '' : story?.id==='everest'
    ? link('Ralf Kayser · Mount Everest morning','https://commons.wikimedia.org/wiki/File:Mount_Everest_morning.jpg')+' · '+link('CC BY 2.0','https://creativecommons.org/licenses/by/2.0/')
    : credit?.item ? e(credit.item.rights)+' · '+link(credit.object.source,credit.item.original || credit.item.url) : ''
  const back = provider ? '#sources' : x ? '#collections?source='+x.key : study ? profile.href : '#stories'
  main.innerHTML = `<div class="peopleBack"><a href="${e(back)}">${icon('arrow-left',16)} ${e(provider ? 'Source directory' : x ? source.name : study ? profile.title : 'Archive stories')}</a>
    </div>
    <article class="longRead"><div class="eyebrow">${e(topic)}</div><h1>${e(item.title)}</h1>
    ${item.ne ? `<div lang="ne">${e(item.ne)}</div>` : ''}
    ${picture ? `<figure><button aria-label="Enlarge image"><img src="${e(picture)}" alt="${e(credit?.title || item.title)}">${icon('focus')}</button><figcaption>${caption}</figcaption></figure>` : ''}
    ${study ? `<b>${study.year ? 'Published '+e(study.year) : 'Undated'}${study.regional ? ' · Regional context' : ''}</b>` : ''}
    ${x?.date && !object ? `<b>${e(x.date)}</b>` : ''}
    <p class="readIntro">${e(item.text)}</p>${contents}
    ${catalogue ? `<a class="readLinked" href="#collections?source=${catalogue}">Explore the collection ${icon('arrow-right',17)}</a>` : ''}
    ${story?.series ? `<table><caption>Nepal · Population by census</caption><tbody>${story.series.map(([date,n]) => `<tr><th scope="row">${e(date)}</th><td><meter aria-label="Population in ${e(date)}" max="29164578" value="${e(n)}"></meter></td><td>${e(n.toLocaleString('en-US'))}</td></tr>`).join('')}</tbody></table>` : ''}
    ${item.contents ? `<section><h2>Inside this issue</h2>
      <p>${item.contents.articles.length} indexed entries from the ${link('source catalogue',item.contents.source)}. The index may omit some material.</p>
      <ol class="issueList">${item.contents.articles.map((a) => `<li>${e(a.title)}<small>${e([a.author,a.pages && 'pp. '+a.pages].filter(Boolean).join(' · '))}</small></li>`).join('')}</ol></section>` : ''}
    ${original ? `<a class="readLinked" href="${original.href}">${original.r.reader?'Read in The Nepal Archive':'See the archive entry'} ${icon('arrow-right',17)}</a>` : ''}
    ${x?.album ? '<p>Historical catalogue labels reflect the collector’s terminology. The sitters’ own descriptions are unknown.</p>' : ''}
    ${x?.notice ? '<p>The catalogue includes a repatriation notice. Check the source for the current status.</p>' : ''}
    ${x?.weak ? '<p>This record may only mention Nepal in passing. Check the catalogue match below.</p>' : ''}
    ${info.length ? `<dl>${info.map(([k,v]) => `<div><dt>${k}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>` : ''}
    ${x?.tags?.length ? `<p class="readerTags">${x.tags.map((t) => `<button type="button" data-search-term="${e(t)}">${e(t)}</button>`).join('')}</p>` : ''}
    <section><h2>Sources &amp; context</h2>
    ${x ? `<p>${e(source.note)}</p>
      <p>${link(x.lookup?'Find in catalogue':x.url.endsWith('.pdf')?'Open original PDF':source.name,x.url)}
      ${x.shared ? ' · '+link(collections.archive.name,collections.archive.url) : ''}
      ${x.original ? ' · '+link(x.kind==='Reported return'?'Read report':'Original record',x.original) : ''}</p>` :
     `<ol>${links.map((s) => '<li>'+ref(s)+'</li>').join('')}</ol>`}
    </section></article>
    ${related.length ? `<h2>Continue exploring</h2><div class="essayCards">${listCards(related.slice(0,8))}</div>` : ''}`
  main.querySelector('figure button')?.addEventListener('click', () =>
    inspectImage({file:picture,title:item.title,description:credit?.title || item.title}))
}
