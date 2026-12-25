import { catalogueRows, discovery, labels, snippet } from './discovery.js?v=4'

import { load } from './catalog.js?v=archive2'
import { ask, textIndex } from './questions.js?v=1'
import { explorer, periodsFor, readingList } from './explorer.js?v=1'
import { figures } from './figures.js?v=1'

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
  let found = [], lookup, books, cleanup, desk={}, scanTimer
  const scans={editions:[],postings:Object.create(null)}
  const loadedLetters=new Map()
  // Keep the 35-volume scan index off the hot path. No search text is sent to a service.
  function indexLater() {
    clearTimeout(scanTimer)
    if(!ready||!lookup?.terms||/["“”]/.test(q))return
    const words=lookup.terms.toLowerCase().split(' ')
    if(words.length>5 || !words.every(word=>/^[a-z]{3,35}$/.test(word)))return
    const missing=[...new Set(words.map(w=>w[0]))].filter(letter=>!loadedLetters.has(letter))
    if(missing.length)scanTimer=setTimeout(()=>{
      for (const letter of missing){
        const request=load('scan-words-'+letter).then(data=>{
          scans.editions=data.editions
          Object.assign(scans.postings,data.postings)
          refreshText()
        }).catch(()=>loadedLetters.delete(letter))
        loadedLetters.set(letter,request)
      }
    },180)
  }
  const instant=$('#instant'), chart=$('#openChart')
  const prompts=['Gurung vs Magar','Recent events','Where do the Tharu live?', 'How tall is Everest?', 'Sherpa migration', 'Kathmandu', 'Khas Arya','Newar','Dashain', 'Books on Nepal', 'Patan', 'Tamang']
  let promptIndex=0
  function search(value) {
    const input=$('#query')
    input.value=value
    input.dispatchEvent(new Event('input',{bubbles:true}))
    input.focus({preventScroll:true})
  }
  const shuffle=document.createElement('button')
  shuffle.className='shuffle'
  shuffle.innerHTML=icon('sparkles',14)+' Surprise me'
  shuffle.onclick=event=>{
    event.stopPropagation()
    search(prompts[promptIndex++%prompts.length])
  }
  board.querySelector('.quick').append(shuffle)
  chart.onclick=()=>{
    const target=$('#explorer')
    target.querySelector('h2')?.focus({preventScroll:true})
    target.scrollIntoView({behavior:motion()?'smooth':'instant'})
  }
  function updateDesk() {
    const el=$('#explorer')
    if(!el||!ready||board.hidden)return
    if(q&&!found.length){el.hidden=true;return}
    explorer(el,data,q,lookup,ui,desk,kind=>{
      if(!q) search(labels[kind])
      category=kind
      count=18
      results()
      saveBrowse()
      reveal()
    })
  }
  const slots = new Map()
  const initial = new Map()
  for (const name of cells) {
    const tile = document.createElement('div')
    tile.className = 'tile '+name
    mosaic.append(tile)
    slots.set(name,tile)
  }
  const corner = icon('arrow-up-right',18)
  const motion = () => playing && !reduce.matches && !board.hidden
  const active = new Set()
  function animate(node, frames, options, done) {
    const effect = node.animate(frames,options)
    active.add(effect)
    effect.onfinish = effect.oncancel = () => {
      active.delete(effect)
      done?.()
    }
  }
  function settle() {
    for (const effect of active) effect.finish()
  }
  function paint(name,markup) {
    const box = slots.get(name)
    if (box.markup === markup) return
    box.markup = markup
    const container = document.createElement('div')
    container.innerHTML = markup
    const el = container.firstElementChild
    const last = box.lastElementChild
    const focused = box.matches(':focus-within')
    if (last) {
      last.inert = true
      last.setAttribute('aria-hidden','true')
    }
    // Leave the outgoing layer opaque until the new one fully covers it.
    // Interruptions can fade over a blend without snapping to either endpoint.
    const show = () => {
      if (box.pending !== el) return
      box.pending = null
      if (!last || !motion() || focused || box.inert) {
        box.replaceChildren(el)
      } else {
        box.append(el)
        animate(el,[{opacity:0},{opacity:1}],{duration:390,easing:'cubic-bezier(.28,.08,.22,1)'},() => last.remove())
      }
      if (focused) el.focus({preventScroll:true})
    }
    box.pending = el
    const img = el.querySelector('img')
    if (!img) return show()
    // A slow connection must never leave the new result inaccessible.
    // After a short grace period show its text, then fade in the photo.
    img.classList.add('waiting')
    const wait = last && !focused && !box.inert && !board.hidden
    const deadline = wait ? setTimeout(show,240) : undefined
    if (!wait) show()
    img.decode().then(() => {
      img.classList.remove('waiting')
    },() => {
      img.remove()
      el.classList.add('missingPhoto')
    }).then(() => {
      clearTimeout(deadline)
      show()
    })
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
    cycle.hidden = board.hidden
    if (cycle.hidden) return
    board.classList.toggle('motionOn',motion())
    host.classList.toggle('motionOn',motion())
    if (!motion()) settle()
    cycle.disabled = !!q && reduce.matches
    const action = playing ? 'Pause' : 'Resume'
    const label = cycle.disabled ? 'Motion off by device preference'
      : action + (q ? ' search animations' : ' rotating tiles')
    cycle.setAttribute('aria-label',label)
    cycle.title = label
    cycle.innerHTML = '<span></span>Live tiles ' + icon(playing ? 'pause' : 'play',13)
    cycle.classList.toggle('running',playing && !cycle.disabled)
    if (motion()) timer = setInterval(() => {
      if (board.hidden || document.hidden || $('dialog[open]') || scrollY > 200) return
      if(q){
        if(found.length<12)return
        const names=['city','paper','temple','faces']
        const key=names[round%names.length]
        if(slots.get(key).matches(':hover,:focus-within'))return
        const occupied=new Set([...mosaic.querySelectorAll('a:not([inert])')].map(a=>a.hash))
        const options=found.filter(x=>x.picture&&!occupied.has(x.href))
        if(options.length&&!slots.get(key).inert&&!slots.get(key).querySelector(".routeTile"))paint(key,resultTile(options[round%options.length]))
        round++
        return
      }
      const r = alternatives[round % alternatives.length]
      if (slots.get(r[0]).matches(':hover, :focus-within')) return
      paint(r[0], round < alternatives.length ? photo(r) : initial.get(r[0]))
      round = (round+1) % (alternatives.length*2)
    },8500)
  }
  cycle.onclick = () => { playing = !playing; clock() }
  reduce.onchange = () => {
    if (reduce.matches) playing = false
    clock()
  }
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
    const inlineChart=(title,items,kind,cls='')=>{
      const max=Math.max(...items.map(t=>t[1]),1)
      return `<button class="barTile ${cls}" data-inspect="${kind}"><span class="tileTop">${icon(kind==='history'?'history':'users',15)}${e(title)}</span>
        ${items.map(([name,n,label])=>`<span class="meterRow"><span>${e(name)}</span><svg viewBox="0 0 100 7" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="7" rx="3" opacity=".18"/><rect class="fillLine" width="${Math.max(1,100*n/max)}" height="7" rx="3"/></svg><b>${e(label||number(n))}</b></span>`).join('')}</button>`
    }
    const eras=periodsFor(found).filter(b=>b.events.length)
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
      if(g?.c && data.directory && lookup.people.length) {
        const tables=figures(g,data.directory)
        const districts=tables.find(t=>t.key==='districts')
        const literacy=tables.find(t=>t.key==='literacy')
        next.set('map',inlineChart('Districts · 2021',districts.rows,'communities','localTile'))
        next.set('audio',inlineChart('Literacy · 5+',literacy.rows,'literacy','readingTile'))
        if(g.route)next.set('city',`<a class="textTile routeTile" href="#communities/${g.id}"><span class="tileTop">${icon('map',17)} ${e(g.route[4])}</span>
          <strong>${e(g.route[0])} → ${e(g.route[1])}</strong><small>View mapped account</small></a>`)
      }
      if(eras.length && !next.has('map')){
        next.set('map',inlineChart('Events by period',eras.slice(-3).map(b=>[b.title,b.events.length]),'history','localTile'))
      }
      if(g?.c && !g.c.history.length)next.set('script',`<a class="populationTile" href="#communities/${g.id}"><span class="tileTop">${icon('users',16)} Census</span>
          <strong>${number(g.c.population)}</strong><small>${e(g.title)} · 2021</small></a>`)
      if (g?.c && g.c.history.length) {
        next.set('script',`<a class="populationTile" href="#communities/${g.id}"><span class="tileTop">${icon('users',16)} Census</span>
          <strong>${number(g.c.population)}</strong><small>${e(g.title)} · 2021</small>
          ${graph([...g.c.history.map((h) => h.population),g.c.population])}</a>`)
      }
      for (const [key,fn] of [
        ['temple',x => x.picture && !x.r?.cover],['gold',x => x.picture && !x.r?.cover],
        ['faces',x => x.picture], ['city',x => x.picture], ['audio',x => x.audio!=null],
        ['paper',x => x.story],['map',x => x.g || x.type==='places'],
      ]) {
        if(next.has(key))continue
        const x = take(fn)
        if (x) next.set(key,resultTile(x))
      }
    }
    for (const key of cells) {
      if (!next.has(key) && matches.length) next.set(key,resultTile(matches.shift()))
      const node = slots.get(key)
      if (!next.has(key) && node.matches(':focus-within')) $('#query').focus({preventScroll:true})
      node.inert = !next.has(key)
      node.classList.toggle('asideTile',node.inert)
      paint(key,next.get(key) || initial.get(key))
    }
    syncPlayer()
  }
  // Stagger only cards reaching the viewport. Infinite motion is reserved for
  // the mosaic, so a long list remains still and readable while scrolling.
  const entrances = new IntersectionObserver((entries) => {
    let stagger = 0
    for (const {target:card,isIntersecting} of entries) {
      if (!isIntersecting) continue
      entrances.unobserve(card)
      card.classList.remove('arriving')
      if (!card.isConnected || !motion() || card.matches(':focus-within')) continue
      animate(card,[
        { opacity:.55, transform:'translateY(10px)', easing:'cubic-bezier(.2,.62,.32,1)' },
        { opacity:1, transform:'translateY(-1.6px)', offset:.65, easing:'ease-in-out' },
        { opacity:1, transform:'none' },
      ],{duration:540,delay:Math.min(stagger++ * 36,180),fill:'backwards'})
    }
  },{rootMargin:'0px 0px 24px'})
  const inside=x=>x.passage||x.scans
  const passes=x=>category==='all'||(category==='inside'?inside(x):x.type===category)
  function scanLinks(x) {
    if(!x.scans)return ''
    const button=page=>`<a class="scanMatch" href="books/${e(x.r.id.slice(5))}/?scan=${page}" data-edition="${e(x.r.id)}" data-scan="${page}">Scan ${page}</a>`
    return `<div class="matchedScans"><span>Page text</span>${x.scans.slice(0,3).map(button).join('')}
      ${x.scans.length>3?`<details><summary>+${x.scans.length-3} more</summary><div>${x.scans.slice(3).map(button).join('')}</div></details>`:''}</div>`
  }
  function results(start = 0) {
    if (!host?.isConnected || !q) return
    const rows = category==='all' ? found : found.filter(passes)
    const facets = [['all',found.length], ...countFor(found)]
    const inBooks=found.filter(inside).length
    if(inBooks)facets.splice(1,0,['inside',inBooks])
    if (!start) {
      entrances.disconnect()
      cleanup?.()
      host.innerHTML = `<div class="resultsTitle"><h2 id="resultTitle" tabindex="-1">${found.length ? 'Search results' : ready ? 'No results found' : 'Searching…'}</h2>
      <button data-top>${icon('search',16)} Edit search</button></div>
      ${failed ? '<p>Some collections could not load. <button data-retry>Retry search</button></p>' : ''}
      ${found.length ? `<div class="liveFacets">${facets.map(([k,n]) => `<button data-facet="${k}" aria-pressed="${k===category}">${k==='inside'?'Inside books':e(labels[k])} <span>${number(n)}</span></button>`).join('')}</div>`
        : ready ? '<p>Try a shorter name or a different spelling. You can also explore the <a href="#stories">archive stories</a> or <a href="#communities">community histories</a>.</p>' : ''}
      ${rows.length>1 && category==='all'?`<details class="readingList"><summary>${icon('book-open-text',19)} Read across sources ${icon('chevron-down',17)}</summary>
        <div class="aiControls"></div><div class="sourcePicks"></div></details>`:''}
      ${category==='inside'?'<p class="indexNote">Matches include four transcribed books and searchable text on local scans. A scan matches when the search words share a page. Scanned text may contain errors. Check the page image before quoting.</p>':''}
      <div class="liveResults"></div>
      ${rows.length>count ? `<button class="moreLive" data-next>Show more ${icon('chevron-down',16)}</button>` : ''}`
      const reading=host.querySelector('.readingList')
      if(reading) reading.ontoggle=()=>{
        if(reading.open&&!reading.dataset.ready&&reading.isConnected){
          reading.dataset.ready='true'
          cleanup=readingList(reading,q,lookup,ui)
        }
      }
    } else if (rows.length <= count) host.querySelector('[data-next]')?.remove()
    const list = host.querySelector('.liveResults')
    const page = rows.slice(start,count)
    list.insertAdjacentHTML('beforeend',page.map((x) => `<article>
        <a href="${e(x.href)}" class="resultLink">
        ${x.picture ? `<img src="${e(x.picture)}" loading="lazy" alt="">` : `<span class="noPic">${icon(symbol[x.type],26)}</span>`}
        <span><small>${e(x.g ? 'Community history' : x.r?.category==='community' ? 'Community guide' : x.item ? x.label : labels[x.type])}${x.context ? ' · '+e(x.context) : ''}${x.date ? ' · '+e(x.date) : ''}</small>
        <strong>${e(x.title)}</strong>${x.ne ? `<span lang="ne">${e(x.ne)}</span>` : ''}
        <span class="snippet">${e(snippet(x,lookup.terms).slice(0,235))}</span></span></a>
        ${scanLinks(x)}${x.passage?`<button class="passageLink" data-passage="${x.r.id}" data-section="${x.passage.section}" data-block="${x.passage.block}">Read matching passage ${icon('book-open',15)}</button>`:''}
        ${x.r ? bookmark(x.r) : ''}</article>`).join(''))
    page.forEach((x,i) => {
      const card = list.children[start+i]
      const img = card.querySelector('img')
      if (img) {
        if (!img.complete) img.classList.add('waiting')
        img.onload = () => img.classList.remove('waiting')
        img.onerror = () => {
          img.outerHTML = `<span class="noPic">${icon(symbol[x.type],26)}</span>`
        }
      }
      if (!reduce.matches) {
        card.classList.add('arriving')
        entrances.observe(card)
      }
    })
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
    if(b.dataset.inspect){
      desk.tab=b.dataset.inspect==='history'?'history':'communities'
      desk.metric=b.dataset.inspect==='literacy'?'literacy':'population'
      updateDesk()
      chart.click()
    } else if (b.dataset.facet) {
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
      results(old)
      host.querySelectorAll('.resultLink')[old]?.focus({preventScroll:true})
    } else if (b.hasAttribute('data-retry')) hydrate()
    saveBrowse()
  }
  mosaic.addEventListener('click',handle)
  function update(raw,back) {
    q=raw.trim()
    cleanup?.()
    cleanup=null
    desk=back?.desk && typeof back.desk==='object'?{...back.desk}:{}
    round=0
    count = Number.isSafeInteger(back?.count) ? Math.min(7200,Math.max(18,back.count)) : 18
    category=back?.category && (Object.hasOwn(labels,back.category)||back.category==='inside') ? back.category : 'all'
    board.classList.toggle('hasQuery',!!q)
    $('#erase').hidden = !raw
    match.hidden = !q
    clock()
    lookup=q?ask(data,q,books,scans):null
    indexLater()
    found=lookup?.found||[]
    if(ready && category!=='all' && category!=='inside'&&!found.some(passes))category='all'
    chart.hidden=!q||!ready||!found.length
    instant.hidden=!q||!lookup?.answer
    if(instant.hidden)instant.replaceChildren()
    else {
      const {x,text,source}=lookup.answer
      const title=x.g?x.title+' · '+source:x.title
      instant.innerHTML=`<a href="${e(x.href)}"><strong>${e(title)} ${icon('arrow-up-right',14)}</strong>
        <span>${e(text)}</span></a>`
    }
    if(!chart.hidden)chart.textContent=lookup.people.some(p=>p.g.c)?'Compare data':'Explore data'
    if(ready)updateDesk()
    if (!q) {
      for (const box of slots.values()) {
        box.inert = false
        box.classList.remove('asideTile')
      }
      entrances.disconnect()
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
  function refreshText() {
    if(!q || !host?.isConnected || board.hidden || host.querySelector(':focus:not(#resultTitle)') || host.querySelector('details[open]'))return
    const latest=ask(data,q,books,scans)
    if(latest.found.filter(inside).length!==found.filter(inside).length) {
      const keep=$('#resultTitle')===document.activeElement
      update(q,{category,count,desk})
      if(keep)$('#resultTitle')?.focus({preventScroll:true})
    }
  }
  function hydrate() {
    failed = false
    discovery(archive).then((db) => {
      data=db
      ready=true
      if (q && host.isConnected) update(q,{category,count,desk})
      else updateDesk()
      textIndex(db).then(index=>{
        books=index
        refreshText()
      }).catch(()=>{}) // Search still covers book metadata if a transcription is unavailable.
    }).catch((err) => {
      console.error(err)
      failed=true
      if (q && host.isConnected) update(q)
    })
  }
  hydrate()
  function suspend() {
    clearTimeout(scanTimer)
    cleanup?.()
    clearInterval(timer)
    entrances.disconnect()
    settle()
  }
  return {update, reveal, suspend, hasResults:() => !ready || found.length > 0, state:() => ({category,count,desk}),attach(el,raw,back) {
    host=el
    host.onclick=handle
    update(raw,back?.live)
  }}
}
