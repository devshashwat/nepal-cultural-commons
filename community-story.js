import { figures, showFigures } from './figures.js?v=1'
import { load } from './catalog.js?v=archive2'

const fmt=n=>n.toLocaleString('en-US')
const report='https://censusresults.nsonepal.gov.np/files/result-folder/Internal%20Migration%20in%20Nepal%20Report.pdf'
const roles={community:'Community life',context:'Historical context',district:'District landscape'}
const kms=([lon,lat])=>[Math.round((lon-79.64)*67),Math.round((31.05-lat)*76)]
const middle=pts=>pts.reduce(([x,y],[a,b])=>[x+a/pts.length,y+b/pts.length],[0,0]).map(Math.round)
// Figure 4.5. The leading previous residence for each receiving area. Bagmati is
// split as in the report. These percentages refer to all groups taken together.
const flow=[
  ['Koshi',0,40179,1,37.3,[87.26,27.28]],
  ['Madhesh',1,23414,2,39.2,[85.57,26.97]],
  ['Bagmati outside the valley',2,99121,4,34.9,[85.95,27.69]],
  ['Kathmandu Valley',2,363504,2,40.6,[85.32,27.7]],
  ['Gandaki',3,54869,5,31.7,[83.94,28.42]],
  ['Lumbini',4,88146,6,40.2,[82.63,27.96]],
  ['Karnali',5,15387,5,48.6,[82.25,29.37]],
  ['Sudurpashchim',6,16872,6,37,[80.93,29.4]]
]
let boundaries
function polygons(areas){
  if(boundaries)return boundaries
  boundaries=Object.entries(areas).filter(([id])=>id.length===11).map(([id,[name,rings]])=>{
    const main=rings[0][0].map(kms)
    const d=rings.map(([ring])=>'M'+ring.map(kms).map(p=>p.join(',')).join('L')+'Z').join('')
    return {name,province:Number(id.split('.')[1])-1,pt:middle(main),d}
  })
  return boundaries
}
const displayName=name=>name.replace(' (Bardaghat Susta East)',' East').replace(' (Bardaghat Susta West)',' West')
const personCount=(g,counts)=>{
  if(!g.c)return null
  return counts[g.c.name]
}
function migrationParagraph(g,counts,e) {
  const row=personCount(g,counts)
  if(!row)return ''
  const alternate={'dusadh-pasawan-pasi':'Dusadh/Paswan/Pasi', mallaha:'Mallah',newar:'Newa (Newar)'}
  return `<div class="changeCount"><strong>${fmt(row[0]+row[1])}</strong><span>Internal migrants · 2021<br>${e(alternate[g.id]||g.c.name)}</span></div>
    <p>The census counted ${fmt(row[1])} women and ${fmt(row[0])} men whose last place of residence differed from their current one within Nepal. A person who moved several times appears once.</p>`
}
function mapping(box,entry,data,areas,counts,e){
  const provinces=data.residence.provinces
  const sections=polygons(areas)
  const isKhas=entry.id==='khas-arya'
  const groups=isKhas?['chhetri','bahun','thakuri','sannyasi-dasnami'].map(id=>data.byId.get(id)):[entry]
  const historical=entry.route
  const modes=[...(historical?['Account']:[]),...(groups[0].c?['Residence']:[]),'National flows']
  let mode=modes[0],group=groups[0],province=0,region=0
  const selectProvince=()=>{
    const values=data.residence.counts[group.c?.name]
    province=values?values.indexOf(Math.max(...values)):2
    region=flow.findIndex(r=>r[1]===province)
    if(province===2)region=3
  }
  selectProvince()
  box.innerHTML=`<div class="mapModes">${modes.map(m=>`<button data-mode="${m}">${m}</button>`).join('')}</div>
    <div class="mapBody"></div><div class="mapText" aria-live="polite"></div>
    <div class="zoneSelect"><select aria-label="Community census row" class="groupPick">${groups.map((g,i)=>`<option value="${i}">${e(g.title)}</option>`).join('')}</select>
    <select aria-label="Select a province or area" class="zonePick"></select></div>`
  const zone=box.querySelector('.zonePick'),who=box.querySelector('.groupPick')
  function draw(rebuild=true){
    const history=mode==='Account', local=mode==='Residence'
    const population=data.residence.counts[group.c?.name]
    const districts=data.residence.districts[group.c?.name]
    const top=local?Object.keys(districts).map(displayName):[]
    const dest=flow[region],prior=flow[dest[3]]
    const body=box.querySelector('.mapBody')
    const layers=sections.map(({province:i,name,d})=>{
      const intensity=local&&population[i]!=null?(.15+.74*Math.sqrt(population[i]/Math.max(...population))).toFixed(2):0
      const fill=history?'#e2d5b1':local? (population[i]==null?'#bdb8ae':'#216b5a'):i===dest[1]?'#1a6659':i===prior[1]?'#e9ba7a':'#dcdac8'
      return `<path d="${d}" fill="${fill}" fill-opacity="${local&&population[i]!=null?intensity:1}" stroke="${local&&i===province?'#173f36':'#fffcec'}" stroke-width="${local&&i===province?1.35:.83}" data-region="${i}"><title>${e(name)} · ${provinces[i]}</title></path>`
    }).join('')
    const dot=([x,y],n='')=>`<circle cx="${x}" cy="${y}" r="10" stroke="white" stroke-width="3" fill="#a53323"/>${n?`<text x="${x}" y="${y+5}" text-anchor="middle" font-size="14" fill="white">${n}</text>`:''}`
    let trace='',caption=''
    if(local) {
      trace=top.map((name,i)=>dot(sections.find(d=>d.name===name).pt,i+1)).join('')
      caption=`<strong>${e(group.title)} · ${provinces[province]}</strong>${population[province]===null?'No separate count':fmt(population[province])+' residents'} in 2021`
    }else{
      const [from,to,a,b]=history?historical:[prior[0],dest[0],prior[5],dest[5]]
      const p=kms(a),q=kms(b)
      const bend=Math.min(70,Math.hypot(p[0]-q[0],p[1]-q[1])*.42)
      const c=[(p[0]+q[0])/2+(Math.abs(p[0]-q[0])<55?bend:0),Math.max(8,(p[1]+q[1])/2-bend)]
      trace=`<path d="M${p} Q${c} ${q}" stroke="#ab3421" fill="none" stroke-width="4.5" stroke-linecap="round" class="movement" pathLength="1"/>${dot(p,'A')}${dot(q,'B')}`
      caption=`<strong>${e(from)} → ${e(to)}</strong>${history?e(historical[4])+' · approximate':dest[4]+'% of '+fmt(dest[2])+' arrivals · all groups'}`
    }
    body.innerHTML=`<svg viewBox="0 0 657 396" aria-label="Map of Nepal · ${mode}" role="img">${layers}<g pointer-events="none">${trace}</g></svg>`
    box.querySelector('.mapText').innerHTML=caption
    zone.hidden=history
    who.hidden=!isKhas||!local
    zone.parentElement.hidden=history
    box.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode))
    if(!history&&rebuild)zone.innerHTML=(local?provinces:flow.map(f=>f[0])).map((name,i)=>`<option value="${i}">${name}</option>`).join('')
    zone.value=local?province:region
  }
  box.onclick=ev=>{
    const b=ev.target.closest('[data-mode]'), area=ev.target.closest('[data-region]')
    if(b){mode=b.dataset.mode;draw()}
    else if(area && mode!=='Account'){
      province=+area.dataset.region
      region=flow.findIndex(f=>f[1]===province)
      draw(false)
    }
  }
  zone.onchange=()=>{if(mode==='Residence')province=+zone.value;else region=+zone.value;draw(false)}
  who.onchange=()=>{group=groups[+who.value];selectProvince();draw()}
  draw()
}

export { mapping as renderCommunityMap }

export function movementNotes(g,data,counts,{escape:e,link}){
  const account=g.route
  const khas=g.id==='khas-arya'
  const rows=khas?['chhetri','bahun','thakuri','sannyasi-dasnami'].map(k=>data.byId.get(k)):[g]
  const districtDetails=rows.map(x=>{
    if(!x.c)return ''
    const entries=Object.entries(data.residence.districts[x.c.name])
    return `<div class="csLocations">${khas?`<h3>${e(x.title)}</h3>`:''}
      ${entries.map(([place,n],i)=>`<div><b>${i+1}</b> ${e(displayName(place))}<strong>${fmt(n)}</strong></div>`).join('')}</div>`
  }).join('')
  return `<h2>People and places</h2>
    ${account?`<h3>${e(account[4])}</h3><p>${e(account[5])} The arc connects broad areas in this account. It cannot establish a single route for the whole community. See ${link('the source account',g.sources[account[6]-1].url)}.</p>`:'<p>The available sources do not establish both ends of a journey for this profile. The maps show census patterns. They cannot identify a community’s place of origin.</p>'}
    ${khas?`<p>The census lists communities separately. Switch between four published rows under Residence. The Hill Brahman row alone cannot represent every use of “Brahmin” in the constitutional definition.</p>`:''}
    ${districtDetails?`<h3>Residence in 2021</h3>
      <p>Darker shading marks higher provincial counts within the selected row. The numbered markers identify the largest reported district counts. Gaps indicate unpublished figures. Residence alone cannot establish ancestry.</p>
      ${districtDetails}<small>${link('National Statistics Office · Census table 1',data.residence.source.url)}</small>`:''}
    <h3>Moving within Nepal</h3>
    ${g.id==='sundi'?'<p>The migration table prints the name “Sunda”. The spelling differs from the census row “Sundi”, so the two counts are kept separate.</p>':migrationParagraph(g,counts,e)}
    ${khas?`<div class="csLocations">${rows.map(x=>`<div>${e(x.c.name)}<strong>${fmt(personCount(x,counts).reduce((a,b)=>a+b))}</strong></div>`).join('')}</div><p>These are separate counts of internal migrants, based on a change in last place of residence in the 2021 census.</p>`:''}
    <p>In <b>National flows</b>, choose a destination to see the most common previous area of residence among arrivals there. These figures cover <b>all communities combined</b>. The report separates Kathmandu Valley from the rest of Bagmati.</p>
    <small>${link('Internal Migration in Nepal (2025) · Figure 4.5',report+'#page=81')} · ${link('Annex 9',report+'#page=156')}</small>
    <small>Boundaries adapted from ${link('Survey Department of Nepal and UN RCO via OCHA','https://data.humdata.org/dataset/cod-ab-npl')} · ${link('CC BY 3.0 IGO','https://creativecommons.org/licenses/by/3.0/igo/')}</small>`
}
const two=i=>String(i).padStart(2,'0')
let resources
export function storyResources(){
  return resources ||= Promise.all(['geography','migration'].map(load)).catch(err=>{resources=null;throw err})
}
export function mountProfile(main,g,data,[map,counts],ui) {
  const {escape:e,icon,inspectImage}=ui
  const get=s=>main.querySelector(s)
  const hero=g.images[0], photo=g.images[1]||hero
  const label=m=>m.crossBorder?e(m.crossBorder)+' · Regional context':m.role==='district'?e(m.district)+' district · landscape':roles[m.role]
  const tables=figures(g,data)
  const now=g.studies[0]
  const title=get('.profileHead'),text=get('.profileText'),info=get('.profileGrid')
  const jump=get('.profileJump')
  const citations=Array.from(text.children).find(el=>el.querySelector('h2')?.textContent==='Sources')
  const origins=get('.profileHistory'),timeline=get('.profileTimeline'),studies=get('.profileStudies')
  const settlement=origins.nextElementSibling
  const intro=get('.peopleBack')
  const kin=get('.kinLinks')
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  const dates=g.timeline
  const place=document.createElement('section')
  place.innerHTML=movementNotes(g,data,counts,ui)
  const pages=[origins,timeline,place,studies]
  if(g.note && settlement && settlement!==timeline)origins.append(settlement)
  const names=['Origins','Timeline','Migration','Research','Archive']
  main.classList.add('profileStory')
  if(g.title.length>17)title.classList.add('longTitle')
  const feature=document.createElement('div')
  feature.className='csFeature'
  const index=data.groups.indexOf(g)
  const another=data.groups[(index+1)%data.groups.length]
  feature.innerHTML=`<div class="csHero">
      <img class="csHeroPhoto" src="${e(hero.file)}" alt="${e(hero.description)}" fetchpriority="high">
      <div class="csWelcome">
        <div class="csActions"><button data-cs="0">Read the story ${icon('arrow-right',18)}</button>
        <button data-cs="2">${icon('map',17)} Explore the map</button></div>
      </div>
      <button class="csZoom" aria-label="Enlarge and inspect photograph">${icon('focus',19)} <span>${label(hero)}<small>${e(hero.author)} · ${e(hero.license)}</small></span></button>
    </div>
    <div class="csRail"><strong>${e(g.title)}</strong><div role="group" aria-label="Sections">
      ${names.map((name,i)=>`<button data-cs="${i}"><span>${two(i+1)}</span>${name}</button>`).join('')}
      </div><button class="csTop" aria-label="Back to title" data-cs="-1">↑</button><i></i></div>
    <div class="csJourney">
      <div class="csSticky">
        <div class="csPanels">
          <div class="csPanel csFigures"></div>
          <div class="csPanel csPlate"><button class="csEnlarge" aria-label="Enlarge photograph">
            <img src="${e(photo.file)}" loading="lazy" alt="${e(photo.description)}">${icon('focus',18)}</button>
            <div><b>${label(photo)}</b><span>${e(photo.description)}</span></div></div>
          <div class="csPanel csMap"></div>
          <div class="csPanel csStudies"></div>
        </div>
        <div class="csFoot"><button data-walk="-1" aria-label="Previous section">${icon('arrow-left',17)}</button>
          <span></span><button data-walk="1" aria-label="Next section">${icon('arrow-right',17)}</button></div>
      </div>
      <div class="csManuscript"></div>
    </div>
    <div class="csRecords"><div class="csHeading"><span>05 · Archive</span><h2>Records and sources</h2></div></div>
    <a class="csNext" href="#communities/${another.id}"><img loading="lazy" src="${e(another.images[0].file)}" alt="">
      <span>Next community${another.images[0].crossBorder?' · '+e(another.images[0].crossBorder):''}<strong>${e(another.title)}</strong></span>${icon('arrow-right',26)}</a>`
  main.prepend(feature)
  get('.csWelcome').prepend(title)
  get('.csHero').prepend(intro)
  if(kin)origins.append(kin)
  get('.csZoom').onclick=()=>inspectImage(hero)
  get('.csEnlarge').onclick=()=>inspectImage(photo)
  for(const b of jump.querySelectorAll('[data-jump]')) {
    if(['.profileStudies','.profileHistory','.profileTimeline'].includes(b.dataset.jump))b.remove()
    else b.onclick=()=>scrollToSection(get(b.dataset.jump))
  }
  for(const [i,page] of pages.entries()){
    page.classList.add('csPage')
    page.insertAdjacentHTML('afterbegin',`<div class="csEyeline">${two(i+1)} · ${names[i]}</div>`)
    get('.csManuscript').append(page)
  }
  if(g.id==='khas-arya')origins.querySelector('h2').textContent='Who does the term include?'
  if(g.id==='khas')origins.querySelector('h2').textContent='Traces in the Sinja Valley'
  const recordPage=get('.csRecords')
  recordPage.append(jump,info)
  if(citations)text.append(citations)
  mapping(get('.csMap'),g,data,map.areas,counts,e)
  const bar=get('.csRail'),track=get('.csSticky'),picture=get('.csHeroPhoto')
  const buttons=[...bar.querySelectorAll('div button')],panels=[...main.querySelectorAll('.csPanel')]
  const evidence=panels[0]
  if(tables.length) showFigures(evidence,tables,'counts',ui)
  else {
    evidence.innerHTML=`<small>In the record</small>${g.timeline.slice(0,3).map((t,i)=>`<button data-date="${i}"><strong>${e(t.date)}</strong><span>${e(t.text)}</span></button>`).join('')}`
    evidence.querySelectorAll('[data-date]').forEach((b,i)=>b.onclick=()=>scrollToSection(timeline.querySelectorAll('li')[i],true))
  }
  panels[3].innerHTML=`<div class="csStudyPreview"><small>${icon('library',19)} Research · ${e(now.year||'Undated')}</small>
    <strong>${e(now.title)}</strong>
    <span>${e(now.topic)}${now.regional?' · Regional study':''}</span>
    <a href="#study/${g.id}/0">Read the note ${icon('arrow-right',16)}</a></div>`
  const all=[...pages,recordPage]
  const progress=get('.csRail i'),foot=get('.csFoot span')
  const mobile=matchMedia('(max-width:760px) and (min-height:511px)')
  const scrollRoot=ui.scrollRoot||null
  const scrollTarget=scrollRoot||window
  const readScrollY=()=>scrollRoot?scrollRoot.scrollTop:scrollY
  const readViewH=()=>scrollRoot?scrollRoot.clientHeight:innerHeight
  const readRootTop=()=>scrollRoot?scrollRoot.getBoundingClientRect().top:0
  const detailTop=()=>scrollRoot?(parseFloat(getComputedStyle(scrollRoot).getPropertyValue('--detail-bar'))||0):0
  let current=-2,tick=0
  const height=()=>detailTop()+bar.offsetHeight+(mobile.matches?track.offsetHeight:0)
  function scrollToSection(el,within=false){
    const off=within||pages.includes(el)?height():detailTop()+bar.offsetHeight+12
    const top=el?el.getBoundingClientRect().top-readRootTop()+readScrollY()-off:0
    scrollTarget.scrollTo({top,behavior:reduce.matches?'instant':'smooth'})
    const title=within?el:el?.querySelector('h2')||get('h1')
    title.tabIndex=-1
    title.focus({preventScroll:true})
  }
  feature.onclick=ev=>{
    const b=ev.target.closest('button')
    if(!b)return
    if(b.hasAttribute('data-cs')) scrollToSection(all[+b.dataset.cs])
    if(b.dataset.walk)scrollToSection(all[Math.max(0,current)+Number(b.dataset.walk)])
  }
  const rail=bar.querySelector('div')
  function measure(){
    tick=0
    const rootTop=readRootTop(),viewH=readViewH(),sy=readScrollY()
    const rects=all.map(el=>{const r=el.getBoundingClientRect();return {top:r.top-rootTop,height:r.height}})
    const mark=height()+.34*(viewH-height())
    let n=rects.findLastIndex((r,i)=>r.top<=(i===4?detailTop()+bar.offsetHeight+90:mark))
    if(n<0 && rects[0].top<viewH*.89)n=0
    if(n!==current) {
      current=n
      const show=Math.max(0,Math.min(n,3))
      panels.forEach((p,i)=>{
        p.classList.toggle('inView',i===show)
        p.inert=i!==show
      })
      buttons.forEach((b,i)=>{if(i===n)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')})
      const b=buttons[Math.max(n,0)]
      if(rail.scrollWidth>rail.clientWidth)rail.scrollTo({left:b.offsetLeft+(b.offsetWidth-rail.clientWidth)/2,behavior:reduce.matches?'instant':'smooth'})
      foot.textContent=[g.title,dates.length+' dates · '+g.title,'Nepal · Migration and residence',now.year?'Research through '+now.year:'Contemporary studies'][show]
    }
    if(!reduce.matches && sy<picture.clientHeight+180)picture.style.transform='translate3d(0,'+(sy*.125)+'px,0)'
    const f=n>=0?Math.max(0,Math.min(1,(mark-rects[n].top)/rects[n].height)):0
    progress.style.transform='scaleX('+Math.max(0,(n+f)/all.length)+')'
  }
  function update(){if(!tick)tick=requestAnimationFrame(measure)}
  const observer=new ResizeObserver(update)
  observer.observe(feature)
  scrollTarget.addEventListener('scroll',update,{passive:true})
  window.addEventListener('resize',update)
  measure()
  return ()=>{
    observer.disconnect()
    cancelAnimationFrame(tick)
    scrollTarget.removeEventListener('scroll',update)
    window.removeEventListener('resize',update)
  }
}
