import { chronology } from './catalog.js?v=archive2'
// A place in a chapter can be found again in the chronological index.
// The chapter ranges use dated event IDs, so new events also reach the reader.
export const chapters = [
  { title:'Early towns', period:'Before 879', start:'history-tilaurakot',
    name:'The traces we leave',
    opening:'Start at ground level. Where a town once stood, a line of holes can be the first sign of a wall.',
    scenes:[
      ['history-tilaurakot',null,'At the eastern gate','At the eastern gate of Tilaurakot, exposed brick walls flank the path.'],
      ['history-lumbini',null,'A record in stone','Where the walls survive as traces, a pillar still bears the words of a visitor.'],
    ] },
  { title:'Trade routes', period:'879 – 1482', start:'history-sambat',
    name:'Across the passes',
    opening:'A travelling book had to be light enough to carry. One way to make one was to write on long, narrow strips of palm leaf.',
    scenes:[
      ['history-sutra',null,'A book in the hand','The seven leaves shown here belong to a different manuscript, the Gandavyuha Sutra. Look for the paintings fitted between columns of text.','object-cma-133068'],
      ['history-sinja',null,'Bringing water home','Far to the west, follow a different thread of daily life. How did a crowded capital get its water?'],
      ['history-lo',null,'The walled city','Look down on Lo Manthang today and trace the boundary between the houses and the open land.'],
    ] },
  { title:'Valley courts', period:'1482 – 1767', start:'history-courts',
    name:'The makers of a square',
    opening:'Look closely at a palace square. A royal name gives us one part of its history. The stonemasons and carpenters left their own stories in the buildings.',
    scenes:[
      ['history-krishna',null,'Stories along a ledge','The photograph shows Patan Durbar Square in 2014, before the earthquake.'],
      ['history-nyatapola',null,'Five roofs above the square','Look for the five tiers of Nyatapola rising above Taumadhi Square.'],
    ] },
  { title:'A kingdom', period:'1768 – 1900', start:'history-valley',
    name:'A change of hands',
    opening:'Bhaktapur’s buildings outlasted the court that paid for them. The struggle for its streets was part of a much wider expansion.',
    scenes:[
      ['history-valley',null,'The last of three cities','Bhaktapur’s palace square today.'],
      ['history-muluki',null,'A place in the law','A change in the law could enter a household, shaping whom someone could marry or eat with.'],
    ] },
  { title:'New voices', period:'1901 – 1959', start:'history-newspaper',
    name:'A newspaper finds its readers',
    opening:'Imagine unfolding a newspaper in Kathmandu in 1901. Scan the columns on the first page. A reader who wanted the next issue would have to wait a week.',
    scenes:[
      ['history-newspaper',null,'The first issue','Zoom in to inspect the printed columns.'],
      ['history-photo',null,'A girl at her wheel','A quarter of a century later, turn to page three of the same paper.'],
      ['history-radio','broadcast','A voice in the room','Six decades after Radio Nepal began broadcasting, hundreds of FM stations were on air.'],
    ] },
  { title:'Public life', period:'1960 – 2006', start:'history-panchayat',
    name:'Who belongs here?',
    opening:'In the high mountains, villages and working trails became part of a national park. The lines on a new map ran through a landscape that people already called home.',
    scenes:[
      ['history-sagarmatha',null,'Life at altitude','Thame Gompa in the Khumbu region.','Q200513'],
      ['history-unesco',null,'Around the stupa','Boudhanath is one of the seven monument zones that make up the Kathmandu Valley World Heritage site.'],
      ['history-jana-andolan',null,'Taking to the streets','Look for the two raised hands. Student Durga Thapa was standing above a crowd in Asan, Kathmandu, on 9 April 1990.'],
      ['history-conflict',null,'Roads interrupted','Six years later a war began. In this photograph from 2003, a line of stones sends drivers back and forth across a road in western Nepal.'],
      ['history-peace',null,'Questions after the war','In the spring of 2007, a supporter carried a red flag at a rally in Kathmandu. Five months had passed since the signing of the peace accord.'],
    ] },
  { title:'A republic', period:'2007 – 2019', start:'history-mustang-paintings',
    name:'Making a future together',
    opening:'For the first time in generations, the country was about to decide how to govern itself without a king. The decision would come before the new rules.',
    scenes:[
      ['history-republic',null,'The first sitting','A newly elected assembly had a question to settle before it could write the constitution.'],
      ['Q19830062',null,'A street transformed','This photograph was taken the day after the earthquake. Between the piles of rubble, parts of the square still stand.'],
      ['history-restoration',null,'The hands that rebuild','Return to this 2014 view of Patan. A year after the picture was taken, the earthquake would put the skills of the valley’s stone carvers to the test.'],
    ] },
  { title:'Today', period:'2020 – 2026', start:'chron-durbar-school',
    name:'A changing country',
    opening:'Think of the lights that come on at dusk in Kathmandu. For the first time in 2024, electricity generated in Nepal also travelled through India to reach Bangladesh.',
    scenes:[
      ['chron-power-bangladesh',null,'Kathmandu after dark','A view from 2009, before cross-border exports began.'],
      ['chron-karki-interim','september','An interim government','Four days in September 2025'],
      ['chron-house-2026','election','The vote','Constituency winners under forty'],
      ['chron-kurtha-test',null,'A railway connection','A view of Janaki Mandir in Janakpur, one of the cities the proposed service would connect.'],
    ] },
]

// This SVG is an atmospheric illustration, not a map or a reconstruction.
function landscape() {
  let seed=289
  const next=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
  function edge(x,y,u,v,jitter) {
    if(u-x<4) return 'L'+Math.round(u)+' '+Math.round(v)
    const m=(x+u)/2,n=(y+v)/2+jitter*(next()-.5)
    return edge(x,y,m,n,jitter*.57)+edge(m,n,u,v,jitter*.57)
  }
  function ridge(c,P,h) {
    let d='M'+P[0].join(' ')
    for(let i=1;i<P.length;i++)d+=edge(...P[i-1],...P[i],h)
    return '<path fill="'+c+'" d="'+d+'V720H0Z"/>'
  }
  let out='<svg class="mountainRange" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1600 720">'
  out+=ridge('#d7dfd4',[[0,310],[62,376],[241,299],[454,447],[680,381],[751,311],[845,347],[970,191],[1060,257],[1190,160],[1340,267],[1506,138],[1600,243]],64)
  out+=ridge('#b5c9c0',[[0,351],[315,404],[456,391],[601,488],[736,365],[850,275],[1040,430],[1263,351],[1364,281],[1465,309],[1600,211]],55)
  out+='<path fill="#f5efd9" d="M752 359l45 -48 18 -3 35 -33 22 18 13 25 24 18 -49 -18 -9 -20 -6 28 -11 8 -5 -16 -15 23 -5 -12ZM1364 281l-30 43 24 -21 16 7 26 8z"/>'
  out+=ridge('#9db7aa',[[0,403],[227,443],[345,417],[569,509],[750,445],[905,385],[1018,448],[1160,475],[1320,387],[1480,407],[1600,288]],39)
  out+=ridge('#739c90',[[0,464],[162,520],[300,501],[541,561],[780,514],[924,477],[1129,565],[1366,426],[1449,456],[1600,358]],46)
  out+=ridge('#457a72',[[0,541],[146,585],[324,607],[641,649],[802,591],[964,574],[1100,626],[1242,512],[1400,570],[1600,451]],24)
  out+='<g fill="#2f5c52">'
  for (let i=0;i<280;i++) {
    const x=i%2?next()*320:1600-next()*338,y=542+Math.min(x,1600-x)*.48+next()*42,h=23+next()*53
    out+='<path transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') scale('+(h/62).toFixed(2)+')" d="M0 -62l-9 24 5 -3 -10 22 6 -3 -11 25h38l-11 -25 6 3 -10 -22 5 3Z"/>'
  }
  out+='</g>'
  out+=ridge('#2f5c52',[[0,553],[190,616],[480,711],[1070,768],[1380,658],[1600,534]],22)
  return out+'</svg>'
}
export function historyDetail(r,{escape:e,link}) {
  const note=r.historyNote
  if(!note) return ''
  const cite=text=>e(text).replace(/\[(\d+)\]/g,(_,n)=>'<sup>'+link('['+n+']',note.sources[n-1].url)+'</sup>')
  return '<div class="eventEssay">'+note.text.split(/\n\n+/).map(p=>'<p>'+cite(p)+'</p>').join('')+
    '<h3>Dates in context</h3><ol class="eventDates">'+note.details.map(d=>'<li><strong>'+e(d.date)+'</strong><p>'+cite(d.text)+'</p></li>').join('')+
    '</ol><h3>Notes</h3><ol class="eventSources">'+note.sources.map(s=>'<li>'+link(s.label,s.url)+'</li>').join('')+'</ol></div>'
}

const num=n=>String(n).padStart(2,'0')
const captions={
  'chron-power-bangladesh':'Kathmandu during Tihar · 2009',
  'chron-kurtha-test':'Janaki Mandir · Janakpur',
  'history-krishna':'Patan Durbar Square · 2014',
  'history-restoration':'Before the earthquake · Patan, 2014',
  'history-valley':'Bhaktapur Durbar Square · 2014',
  'history-jana-andolan':'Durga Thapa at Asan · 9 April 1990',
  'history-conflict':'A checkpoint in western Nepal · 2003',
  'history-peace':'Kathmandu rally · April 2007',
  'history-republic':'Election day · 10 April 2008',
  Q19830062:'After the earthquake · 26 April 2015',
}
// Figures refer to the dated source notes on the corresponding event.
function plate(key,record,e) {
  if (key==='september') return `<div class="newsPlate">
    <strong>September 2025</strong>
    ${['chron-gen-z-shootings','chron-gen-z-resignation','chron-karki-interim'].map(id=>{
      const r=record(id)
      return `<a href="#entry/${id}"><b>${r.date.split(' ')[0]}</b> ${e(r.title)}</a>`
    }).join('')}</div>`
  if (key==='election') return `<div class="newsPlate resultPlate">
    <strong>54</strong><p>constituency winners under 40</p>
    <svg viewBox="0 0 288 42" aria-hidden="true">${Array.from({length:54},(_,i)=>`<circle cx="${8+i%18*16}" cy="${6+Math.floor(i/18)*15}" r="5" fill="currentColor"/>`).join('')}</svg>
    <small>House election · 5 March 2026</small></div>`
  return `<div class="newsPlate radioPlate">
    <small>FM radio · October 2012</small>
    <strong>327 stations</strong><p>broadcast regularly across Nepal</p>
    <svg viewBox="0 0 320 58" role="img" aria-label="327 regular stations and 472 licences"><rect width="320" height="14" y="6" rx="3" fill="#96d4b9"/><rect width="222" height="14" y="36" rx="3" fill="currentColor"/></svg>
    <small>472 licences issued</small></div>`
}
function prologue(icon) {
  return `<section class="prologue">
    <div class="skyArt" aria-hidden="true">
      <div class="sunHalo"></div>
      ${landscape()}
      <svg viewBox="0 0 260 120" class="cranes" fill="currentColor">
        <path d="M28 57Q49 54 60 64Q73 51 94 56Q75 58 60 71Q48 62 28 57M121 23Q136 20 145 29Q153 16 167 15Q155 19 146 34Q134 25 121 23M104 94Q117 94 125 99Q131 91 143 89Q133 93 125 104Q115 98 104 94M184 43Q195 42 204 49Q211 37 225 36Q211 41 205 54Q197 47 184 43"/>
      </svg>
    </div>
    <div class="storyIntro">
      <div class="introCopy">
        <span class="storyKicker"><img src="assets/mark.svg" width="23" height="23" alt=""> A visual history</span>
        <h1>Nepal through<br><em>the ages</em></h1>
        <p>Walk through 2,500 years of Nepal’s history, from the ancient walled towns to the streets of a new republic.</p>
        <div class="storyActions"><button class="startStory" data-jump="0">Begin the journey ${icon('arrow-right',19)}</button>
          <a class="storyIndex" href="#history/index">${icon('list',18)} Event index</a></div>
      </div>
      <a class="historyPrint" href="#entry/history-nyatapola">
        <img src="data/media/taumadhi.webp" alt="Taumadhi Square, Bhaktapur" fetchpriority="high">
        <span>Nyatapola, Bhaktapur ${icon('arrow-up-right',17)}</span>
      </a>
    </div>
  </section>`
}

export function journey(main,events,{escape:e,icon,inspectImage,record}) {
  main.classList.add('journey')
  const ordered=events.slice().sort(chronology)
  const offset=chapters.map(ch=>ordered.findIndex(r=>r.year>=record(ch.start).year))
  const further={
    'chron-power-bangladesh':['chron-mcc-ratification','chron-trishuli-power'],
    'chron-karki-interim':['chron-gen-z-shootings','chron-gen-z-resignation','chron-baral'],
    'chron-house-2026':['chron-kathmandu-independent','chron-balen-premier'],
    'chron-kurtha-test':['chron-ordinances','chron-siraha-cane']
  }
  const list=items=>items.map(g=>`<a href="#entry/${g.id}"><span>${e(g.date)}</span>${e(g.title)}${icon('arrow-up-right',16)}</a>`).join('')

  const scenes=[]
  const stops=chapters.map((ch,i)=>{
    const first=scenes.length
    const other=ordered.slice(offset[i],offset[i+1]).filter(r=>!ch.scenes.some(([id])=>id===r.id))
    const overview=other.filter(r=>!r.brief)
    const brief=other.filter(r=>r.brief)
    const extra=i===chapters.length-1?brief.slice().reverse():brief
    const episodes=ch.scenes.map(([id,key,short,narration,context],j)=>{
      const r=record(id)
      const photo=record(context || id).images[0]
      const index=scenes.length
      scenes.push({r,photo,key,short,i,narration})
      return `<section class="episode" data-scene="${index}">
        ${j===0?`<div class="storyKicker">Chapter ${num(i+1)} <span></span> ${ch.title}</div>
        <h2 id="journey-chapter-${i}" tabindex="-1">${ch.name}</h2><p class="leadIn">${ch.opening}</p>`:''}
        <div class="epDate"><span></span>${e(r.date)}</div>
        <h3>${e(r.title)}</h3>
        ${j>0 && !key && !context?`<p class="transitionLine">${e(narration)}</p>`:''}
        <p>${e(r.description)}</p>
        ${context?`<p class="imageContext">${e(narration)} <a href="#entry/${context}">${context==='Q200513'?'View place':'View manuscript'} ${icon('arrow-up-right',15)}</a></p>`:''}
        <a class="moreStory" href="#entry/${id}">${r.brief?'View event and sources':'Read the full story'} ${icon('arrow-up-right',16)}</a>
        ${r.historyNote?`<details class="miniLine"><summary>${r.historyNote.details.length} dates in context ${icon('chevron-down',16)}</summary>
          <ol class="eventDates">${r.historyNote.details.map(d=>`<li><strong>${e(d.date)}</strong><p>${e(d.text).replace(/\[(\d+)\]/g,(_,n)=>`<sup><a href="${e(r.historyNote.sources[n-1].url)}" target="_blank" rel="noopener noreferrer">[${n}]</a></sup>`)}</p></li>`).join('')}</ol>
        </details>`:`<div class="withinEra"><h4>Related dates</h4>${list((further[id]||[]).map(record))}</div>`}
        ${j===ch.scenes.length-1 && other.length?`<div class="withinEra">
          ${overview.length?`<h4>More from this chapter</h4>${list(overview)}`:''}
          ${extra.length?`<details><summary>Explore ${extra.length} more events · ${ch.period}</summary>${list(extra)}</details>`:''}
          </div>`:''}
      </section>`
    }).join('')
    return {first,episodes}
  })
  main.innerHTML=prologue(icon)+`
    <div class="chapterBar">
      <div class="eraProgress"></div>
      <div class="eraStops" role="group" aria-label="Jump to a chapter">
        ${chapters.map((ch,i)=>`<button data-jump="${stops[i].first}"><span class="pin">${num(i+1)}</span><span>${ch.title}<small>${ch.period}</small></span></button>`).join('')}
      </div>
      <a class="allEvents" href="#history/index" aria-label="Search the event index" title="Search the event index">${icon('search',18)}</a>
    </div>
    <div class="spreads">
      <aside class="artWindow" aria-label="Chapter illustrations">
        <div class="illustration"></div>
        <div class="artControls">
          <button class="prevArt" aria-label="Previous scene">${icon('arrow-left',19)}</button>
          <div class="pictureInfo" aria-live="polite"></div>
          <button class="nextArt" aria-label="Next scene">${icon('arrow-right',19)}</button>
        </div>
      </aside>
      <div class="scriptPages">${stops.map(s=>s.episodes).join('')}</div>
    </div>
    <section class="finalPage"><img width="42" height="42" src="assets/mark.svg" alt="">
      <h2>The story continues</h2>
      <p>Follow one of the people, places or objects you met along the way.</p>
      <div class="storyActions">
        <a class="startStory" href="#communities">Community histories ${icon('arrow-right',16)}</a>
        <a class="storyIndex" href="#history/recent">Recent events</a>
        <a class="storyIndex" href="#history/index">All ${ordered.length} events</a>
        <button data-jump="-1">Back to the start ↑</button>
      </div>
    </section>`
  const $=s=>main.querySelector(s)
  const bar=$('.chapterBar'), art=$('.illustration'), rail=$('.eraStops'),info=$('.pictureInfo')
  const bullets=Array.from(rail.children), pages=Array.from(main.querySelectorAll('.episode'))
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const hero=$('.prologue'),sky=$('.skyArt')
  const progress=$('.eraProgress')
  const narrow=matchMedia('(max-width: 760px)')
  const prev=$('.prevArt'),next=$('.nextArt')
  let current=-2,frame
  function paint(n){
    const {key,r,photo,short,narration}=scenes[n]
    const label=captions[r.id]||photo?.title||short
    const alt=photo?.description||label
    const portrait=['history-lumbini','history-muluki','history-newspaper','history-jana-andolan'].includes(r.id)
    const image=`<button class="documentary${portrait?' fullPlate':''}" data-zoom aria-label="Enlarge ${e(label)}">${portrait?`<img src="${e(photo.file)}" class="backdrop" alt="">`:''}<img src="${e(photo?.file)}" alt="${e(alt)}"><span>${icon('focus',19)}</span></button>`
    const outgoing=art.querySelector('.artStage:not([inert])')
    art.innerHTML=`<div class="artStage">${photo?image:plate(key,record,e)}</div>
      <span class="frameNumber">${num(n+1)} / ${num(scenes.length)}</span>`
    info.innerHTML=`<strong>${e(label)}</strong>
      ${photo?`<span>${e(photo.author)}</span>
      <a href="${e(photo.source)}" target="_blank" rel="noopener noreferrer">${e(photo.license)} ${icon('arrow-up-right',12)}</a>`:
      `<a href="#entry/${r.id}">${e(narration)} ${icon('arrow-up-right',12)}</a>`}`
    if(!reduce.matches && outgoing){
      outgoing.inert=true
      art.prepend(outgoing)
      const arriving=outgoing.nextElementSibling
      const visual=arriving.querySelector('img')
      const blend=()=>{
        if(!outgoing.isConnected || arriving.inert) return
        const fade=arriving.animate([{opacity:0,transform:'scale(1.02)'},{opacity:1,transform:'scale(1)'}],
          {duration:460,easing:'cubic-bezier(.22,.7,.24,1)'})
        fade.onfinish=()=>outgoing.remove()
      }
      if(visual && !visual.complete){
        arriving.style.opacity='0'
        visual.decode().catch(()=>{}).then(()=>{arriving.style.opacity='';blend()})
      } else blend()
    }
    prev.disabled=false
    next.disabled=n===scenes.length-1
    const upcoming=scenes[n+1]?.photo
    if(upcoming) { const pre=new Image(); pre.src=upcoming.file }
  }
  const headerHeight=()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height'))||0
  const windowArt=$('.artWindow')
  function go(n) {
    const hdr=headerHeight()
    const el=n<0?main:pages[n]
    const offset=n<0?hdr:hdr+bar.offsetHeight+(narrow.matches?windowArt.offsetHeight:0)
    const destination=Math.max(0,el.getBoundingClientRect().top+scrollY-offset)
    window.scrollTo({top:destination,behavior:reduce.matches?'instant':'smooth'})
    if (n>=0) {
      const target=el.querySelector('h2,h3')
      target.tabIndex=-1
      target.focus({preventScroll:true})
    }
  }
  const click=ev=>{
    const b=ev.target.closest('button')
    if(!b)return
    if(b.hasAttribute('data-jump')) go(Number(b.dataset.jump))
    if(b===prev)go(current-1)
    if(b===next)go(current+1)
    if(b.hasAttribute('data-zoom'))inspectImage(scenes[current].photo)
  }
  main.addEventListener('click',click)
  function locate() {
    frame=0
    const mainRect=main.getBoundingClientRect()
    if (current!==-2 && (mainRect.bottom<=0 || mainRect.top>=innerHeight)) return
    const hdr=headerHeight()
    const bounds=hero.getBoundingClientRect(),barH=bar.offsetHeight
    const topInset=hdr+barH+(narrow.matches?windowArt.offsetHeight:0)
    const mark=narrow.matches?topInset+Math.max(0,innerHeight-topInset)*.33:Math.max(hdr+barH,hdr+(innerHeight-hdr)*.46)
    const rects=pages.map(el=>el.getBoundingClientRect())
    let n=rects.findLastIndex(rect=>rect.top<=mark)
    if (n<0 && bounds.bottom<hdr+(innerHeight-hdr)*.48)n=0
    if (n!==current) {
      current=n
      const i=n<0?-1:scenes[n].i
      if(i>=0)paint(n)
      else {
        paint(0)
        prev.disabled=true
        next.disabled=false
      }
      bullets.forEach((el,k)=>{
        if(k===i)el.setAttribute('aria-current','step')
        else el.removeAttribute('aria-current')
        el.classList.toggle('past',k<i)
      })
      const b=bullets[Math.max(0,i)]
      if(rail.scrollWidth>rail.clientWidth)rail.scrollTo({left:b.offsetLeft-(rail.clientWidth-b.offsetWidth)*.5,behavior:reduce.matches?'instant':'smooth'})
    }
    if(!reduce.matches && bounds.bottom>0)
      sky.style.transform='translate3d(0,'+Math.max(0,(hdr-bounds.top)*.16)+'px,0)'
    const r=rects[n]
    const fraction=r?Math.max(0,Math.min(1,(mark-r.top)/r.height)):0
    progress.style.transform='scaleX('+(n<0?0:(n+fraction)/scenes.length)+')'
  }
  function update(){ if (!frame)frame=requestAnimationFrame(locate) }
  const resize=new ResizeObserver(update)
  resize.observe(main)
  window.addEventListener('scroll',update,{passive:true})
  window.addEventListener('resize',update)
  locate()
  return ()=>{
    main.removeEventListener('click',click)
    window.removeEventListener('scroll',update)
    window.removeEventListener('resize',update)
    resize.disconnect()
    cancelAnimationFrame(frame)
  }
}
