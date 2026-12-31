import { load } from './catalog.js?v=archive2'

const fmt=n=>n.toLocaleString('en-US')
const report='https://censusresults.nsonepal.gov.np/files/result-folder/Internal%20Migration%20in%20Nepal%20Report.pdf'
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
      const fill=history ? 'var(--map-base)'
        : local ? (population[i]==null ? 'var(--map-unreported)' : 'var(--brand)')
        : i===dest[1] ? 'var(--map-to)' : i===prior[1] ? 'var(--map-from)' : 'var(--map-base)'
      // Reverse the district outlines where the population tint is strongest.
      const stroke=local && intensity>.65 ? 'var(--surface)' : 'var(--ink)'
      return `<path d="${d}" fill="${fill}" fill-opacity="${local&&population[i]!=null?intensity:1}" stroke="${stroke}" stroke-width="${local&&i===province?2:.83}" data-region="${i}"><title>${e(name)} · ${provinces[i]}</title></path>`
    }).join('')
    const dot=([x,y],n='')=>`<circle cx="${x}" cy="${y}" r="10" stroke="white" stroke-width="3" fill="#112e64"/>${n?`<text x="${x}" y="${y+5}" text-anchor="middle" font-size="14" fill="white">${n}</text>`:''}`
    let trace='',caption=''
    if(local) {
      trace=top.map((name,i)=>dot(sections.find(d=>d.name===name).pt,i+1)).join('')
      caption=`<strong>${e(group.title)} · ${provinces[province]}</strong>${population[province]===null?'No separate count':fmt(population[province])+' residents'} in 2021`
    }else{
      const [from,to,a,b]=history?historical:[prior[0],dest[0],prior[5],dest[5]]
      const p=kms(a),q=kms(b)
      const bend=Math.min(70,Math.hypot(p[0]-q[0],p[1]-q[1])*.42)
      const c=[(p[0]+q[0])/2+(Math.abs(p[0]-q[0])<55?bend:0),Math.max(8,(p[1]+q[1])/2-bend)]
      trace=`<path d="M${p} Q${c} ${q}" stroke="var(--ink)" fill="none" stroke-width="4.5" stroke-linecap="round" class="movement" pathLength="1"/>${dot(p,'A')}${dot(q,'B')}`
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
let resources
export function storyResources(){
  return resources ||= Promise.all(['geography','migration'].map(load)).catch(err=>{resources=null;throw err})
}
