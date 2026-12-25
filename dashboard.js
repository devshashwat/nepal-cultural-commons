import { catalogueRows, discovery, labels, searchAll, snippet } from './discovery.js?v=1'

const number = (n) => n.toLocaleString('en-US')
const symbol = { books:'book-open', heritage:'landmark', places:'map-pin', people:'users',
  culture:'flower', sound:'headphones', languages:'languages', history:'history', stories:'book-open-text',
  lineages:'network', archive:'file-text', studies:'library', himalaya:'archive', sources:'globe' }
const cells = ['peak','trend','temple','script','gold','audio','faces','paper','map','city']
const starters = [
  ['peak','assets/photos/everest.jpg','Mount Everest','8,848.86 m · Solukhumbu','#stories/everest','mountain','Geography'],
  ['temple','data/media/stupa.webp','Boudhanath','Kathmandu','#entry/Q889902','map-pin','Heritage'],
  ['gold','assets/objects/met-78187.webp','Bhairava','Gilded copper · 16th century','#entry/object-met-78187','landmark','Artifact'],
  ['faces','assets/photos/tamu-lhosar.webp','Tamu Lhosar','Gurung New Year','#entry/festival-tamu-lhosar','flower','Festival'],
  ['paper','assets/objects/cma-133068.webp','Gandavyuha Sutra','11th–12th century','#entry/object-cma-133068','book-open','Manuscript'],
  ['city','data/media/patan-night.webp','Patan Durbar Square','Lalitpur','#entry/Q7144236','map-pin','Place'],
]
const alternatives = [
  ['city','data/media/pokhara.webp','Pokhara','Phewa Lake · 1982','#entry/Q6640','map-pin','Place'],
  ['faces','assets/photos/devi-nach.webp','Indra Jatra','Kathmandu','#entry/Q301339','flower','Festival'],
  ['paper','assets/photos/peacock-window.webp','The Peacock Window','Newa architecture','#entry/Q7016535','landmark','Architecture'],
  ['temple','data/media/janakpur.webp','Janaki Mandir','Janakpur','#entry/Q3161830','map-pin','Heritage'],
  ['gold','assets/objects/cma-125561.webp','Vasudhara','14th–15th century','#entry/object-cma-125561','landmark','Artifact'],
]

export function createDashboard(archive,ui) {
  const { escape:e,icon,minutes,bookmark,syncSaved,syncPlayer,saveBrowse } = ui
  const $ = (s) => document.querySelector(s)
  const board = $('#discovery'), mosaic = $('#mosaic'), match = $('#matchCount'), cycle = $('#cycle')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let playing = !reduce.matches, round = 0, timer, host, q = '', category = 'all', count = 18
  let data = { rows:catalogueRows(archive) }, ready = false, failed = false
  let found = []
  const slots = new Map()
  const initial = new Map()
  for (const name of cells) {
    const tile = document.createElement('div')
    tile.className = 'tile '+name
    mosaic.append(tile)
    slots.set(name,tile)
  }
  const corner = icon('arrow-up-right',18)
  function paint(name,markup) {
    const box = slots.get(name)
    if (box.markup === markup) return
    box.markup = markup
    const temp = document.createElement('template')
    temp.innerHTML = markup
    const el = temp.content.firstElementChild
    const last = box.lastElementChild
    while (box.firstElementChild && box.firstElementChild !== last) box.firstElementChild.remove()
    box.append(el)
    if (!reduce.matches && last && !board.hidden) {
      last.inert = true
      last.setAttribute('aria-hidden','true')
      const fading = last.animate([{opacity:1},{opacity:0}],{ duration:260,fill:'forwards' })
      fading.onfinish = () => last.remove()
      el.animate([{opacity:0},{opacity:1}],{duration:275,easing:'ease-out'})
    } else last?.remove()
  }
  const photo = ([,image,name,description,href,i,kind]) => `<a class="boardPhoto" href="${e(href)}">
    <img src="${e(image)}" alt="" decoding="async">
    <span class="tileTop">${icon(i,16)} ${e(kind)}</span>
    <span class="tileCaption"><strong>${e(name)}</strong><span>${e(description)}</span></span>
    <span class="corner">${corner}</span></a>`
  for (const r of starters) initial.set(r[0],photo(r))
  const graph = (values) => {
    const max = Math.max(...values)
    const points = values.map((v,i) => [Math.round(320*i/(values.length-1)), 68-Math.round(61*v/max)])
    const d = 'M'+points.map((p) => p.join(',')).join(' L')
    return `<svg class="sparkline" viewBox="0 0 320 74" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".45"/><stop offset="1" stop-color="currentColor" stop-opacity=".025"/></linearGradient></defs>
      <path d="${d}L320,74H0Z" fill="url(#wash)"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="2"/>
      ${points.slice(1,-1).map(([x,y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="currentColor"/>`).join('')}</svg>`
  }
  initial.set('trend',`<a href="#stories/population" class="populationTile">
    <span class="tileTop">${icon('users',16)} Population</span><span class="corner">${corner}</span>
    <strong>29.16<span>M</span></strong><small>2021 census</small>
    ${graph([5638749,5573788,5532574,6283649,8256625,9412996,11555983,15022839,18491097,23151423,26494504,29164578])}</a>`)
  initial.set('script',`<a class="lingua" href="#stories/languages">
    <span class="backLetter" lang="ne" aria-hidden="true">अ</span>
    <span class="tileTop">${icon('languages',18)} Languages</span><span class="corner">${corner}</span>
    <strong>124</strong><small>Mother tongues</small></a>`)
  initial.set('map',`<a class="country" href="#atlas">
    <span class="tileTop">${icon('map',16)} Cultural map</span><span class="corner">${corner}</span>
    <img src="assets/provinces.svg" alt=""><strong>7 provinces</strong></a>`)
  function track(i) {
    const clip = archive.clips[i]
    const heights = [9,14,21,13,26,37,21,10,15,24,30,16,39,49,26,31,17,14,28,36,18,11,23,18,29,43,30,54,41,31,15,9,23,19,12,30,47,25,32,20,11,21,18,13,9,6]
    return `<button class="trackTile" data-play="${i}" aria-label="Play ${e(clip.title)}">
      <span class="tileTop">${icon('headphones',16)} Sound archive</span>
      <strong>${e(i ? clip.title : 'Sarangi')}</strong>
      <span class="listen"><span class="circle">${icon('play',16)}</span><svg class="soundWave" viewBox="0 0 230 60" preserveAspectRatio="none" aria-hidden="true">
      ${heights.map((v,n) => `<rect x="${n*5}" y="${30-v/2}" width="2.6" rx="1.3" height="${v}" fill="currentColor"/>`).join('')}</svg>
      <span>${minutes(clip.duration || clip.duration_seconds)}</span></span></button>`
  }
  initial.set('audio',track(0))
  function clock() {
    clearInterval(timer)
    cycle.hidden = board.hidden || !!q
    if (cycle.hidden) return
    cycle.setAttribute('aria-label',playing ? 'Pause rotating tiles' : 'Resume rotating tiles')
    cycle.title = cycle.getAttribute('aria-label')
    cycle.innerHTML = '<span></span>Live tiles ' + icon(playing ? 'pause' : 'play',13)
    cycle.classList.toggle('running',playing)
    if (playing && !q) timer = setInterval(() => {
      if (board.hidden || document.hidden || $('dialog[open]') || scrollY > 200) return
      const r = alternatives[round % alternatives.length]
      if (slots.get(r[0]).matches(':hover, :focus-within')) return
      paint(r[0], round < alternatives.length ? photo(r) : initial.get(r[0]))
      round = (round+1) % (alternatives.length*2)
    },12000)
  }
  cycle.onclick = () => { playing = !playing; clock() }
  reduce.onchange = () => { if (reduce.matches) {playing=false; clock()} }
  const countFor = (items) => {
    const counts = new Map()
    for (const x of items) counts.set(x.type,(counts.get(x.type) || 0)+1)
    return [...counts].sort((a,b) => b[1]-a[1])
  }
  function breakdown(counts) {
    const top = counts.slice(0,3)
    return `<button class="barTile" data-facet="all"><span class="tileTop">${icon('layers',16)} Results by type</span>
    ${top.map(([k,v]) => `<span class="meterRow"><span>${labels[k]}</span><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect rx="3" width="100" height="8" opacity=".15"/><rect rx="3" width="${Math.max(2,100*v/top[0][1])}" height="8"/></svg><b>${number(v)}</b></span>`).join('')}</button>`
  }
  function resultTile(x) {
    if (x.audio != null) return track(x.audio)
    const details = x.context || (x.g?.c ? number(x.g.c.population)+' · 2021 census' : x.ne || x.date || x.label)
    if (x.picture) return photo(['',x.picture,x.title,String(details),x.href,symbol[x.type],labels[x.type]])
    return `<a class="textTile" href="${e(x.href)}"><span class="tileTop">${icon(symbol[x.type],16)} ${e(labels[x.type])}</span>
      <span class="corner">${corner}</span><strong>${e(x.title)}</strong><small>${e(x.ne || snippet(x,q))}</small></a>`
  }
  function tiles() {
    if (!q) {
      round = 0
      for (const [k,v] of initial) paint(k,v)
      syncPlayer()
      return
    }
    const counts = countFor(found)
    const used = new Set()
    const matches = found.filter((x) => {
      const key = (x.picture || x.title.toLowerCase())
      if (used.has(key)) return false
      used.add(key)
      return true
    })
    const take = (fn) => {
      const idx = matches.findIndex(fn)
      return idx<0 ? null : matches.splice(idx,1)[0]
    }
    const next = new Map()
    if (matches.length) {
      next.set('peak',resultTile(matches.shift()))
      next.set('trend',breakdown(counts))
      const g = found[0].g
      if (g?.c && g.c.history.length >= 2) {
        next.set('script',`<a class="populationTile" href="#communities/${g.id}"><span class="tileTop">${icon('users',16)} Census</span>
          <strong>${number(g.c.population)}</strong><small>${e(g.title)} · 2021</small>
          ${graph([...g.c.history.map((h) => h.population),g.c.population])}</a>`)
      }
      for (const [key,fn] of [
        ['temple',x => x.picture && !x.r?.cover],['gold',x => x.picture && !x.r?.cover],
        ['faces',x => x.picture], ['city',x => x.picture], ['audio',x => x.audio!=null],
        ['paper',x => x.story],['map',x => x.g || x.type==='places'],
      ]) {
        const x = take(fn)
        if (x) next.set(key,resultTile(x))
      }
    }
    for (const key of cells) {
      if (!next.has(key) && matches.length) next.set(key,resultTile(matches.shift()))
      const node = slots.get(key)
      node.classList.toggle('asideTile',!next.has(key))
      paint(key,next.get(key) || initial.get(key))
    }
    syncPlayer()
  }
  function results() {
    if (!host?.isConnected || !q) return
    const rows = category==='all' ? found : found.filter((x) => x.type===category)
    const facets = [['all',found.length], ...countFor(found)]
    host.innerHTML = `<div class="resultsTitle"><h2 id="resultTitle" tabindex="-1">${found.length ? 'Search results' : ready ? 'No results found' : 'Searching…'}</h2>
      <button data-top>${icon('search',16)} Edit search</button></div>
      ${failed ? '<p>Some collections could not load. <button data-retry>Retry search</button></p>' : ''}
      ${found.length ? `<div class="liveFacets">${facets.map(([k,n]) => `<button data-facet="${k}" aria-pressed="${k===category}">${e(labels[k])} <span>${number(n)}</span></button>`).join('')}</div>`
        : ready ? '<p>Try a shorter name or a different spelling. You can also explore the <a href="#stories">archive stories</a> or <a href="#communities">community histories</a>.</p>' : ''}
      <div class="liveResults">${rows.slice(0,count).map((x) => `<article>
        <a href="${e(x.href)}" class="resultLink">
        ${x.picture ? `<img src="${e(x.picture)}" loading="lazy" alt="">` : `<span class="noPic">${icon(symbol[x.type],26)}</span>`}
        <span><small>${e(x.g ? 'Community history' : x.r?.category==='community' ? 'Community guide' : x.item ? x.label : labels[x.type])}${x.context ? ' · '+e(x.context) : ''}${x.date ? ' · '+e(x.date) : ''}</small>
        <strong>${e(x.title)}</strong>${x.ne ? `<span lang="ne">${e(x.ne)}</span>` : ''}
        <span class="snippet">${e(snippet(x,q).slice(0,235))}</span></span></a>
        ${x.r ? bookmark(x.r) : ''}</article>`).join('')}</div>
      ${rows.length>count ? `<button class="moreLive" data-next>Show more ${icon('chevron-down',16)}</button>` : ''}`
    syncSaved()
  }
  function reveal() {
    const h = $('#resultTitle')
    if (!h) return
    h.focus({preventScroll:true})
    host.scrollIntoView({behavior:reduce.matches?'instant':'smooth'})
  }
  function handle(event) {
    const b = event.target.closest('button')
    if (!b) return
    if (b.dataset.facet) {
      category=b.dataset.facet
      count=18
      results()
      if (board.contains(b)) reveal()
      else host.querySelector(`[data-facet="${category}"]`)?.focus({preventScroll:true})
    } else if (b.hasAttribute('data-top')) {
      $('#query').focus({preventScroll:true})
      window.scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'})
    } else if (b.hasAttribute('data-next')) {
      const old = count
      count+=18
      results()
      host.querySelectorAll('.resultLink')[old]?.focus({preventScroll:true})
    } else if (b.hasAttribute('data-retry')) hydrate()
    saveBrowse()
  }
  mosaic.addEventListener('click',handle)
  function update(raw,back) {
    q=raw.trim()
    count = Number.isSafeInteger(back?.count) ? Math.min(7200,Math.max(18,back.count)) : 18
    category=back?.category && Object.hasOwn(labels,back.category) ? back.category : 'all'
    board.classList.toggle('hasQuery',!!q)
    $('#erase').hidden = !raw
    match.hidden = !q
    clock()
    found = q ? searchAll(data.rows,q) : []
    if (!q) {
      for (const box of slots.values()) box.classList.remove('asideTile')
      host.replaceChildren()
      $('#announce').textContent = ''
    } else {
      const caption = !ready && !failed ? 'Searching all collections…' : found.length ?
        'View '+number(found.length)+(found.length===1?' result':' results') : 'No matches · Clear search'
      match.innerHTML = e(caption) + (found.length ? icon('arrow-right',17) : '')
      $('#announce').textContent = caption
      results()
    }
    tiles()
  }
  function hydrate() {
    failed = false
    discovery(archive).then((db) => {
      data=db
      ready=true
      if (q && host.isConnected) update(q,{category,count})
    }).catch((err) => {
      console.error(err)
      failed=true
      if (q && host.isConnected) update(q)
    })
  }
  hydrate()
  return {update, reveal, hasResults:() => !ready || found.length > 0, suspend:() => clearInterval(timer), state:() => ({category,count}),attach(el,raw,back) {
    host=el
    host.onclick=handle
    update(raw,back?.live)
  }}
}
