// One set of definitions for the story reader and the live results board.
export const number = n => n.toLocaleString('en-US')
export const percent = (part,total) => total ? (100*part/total).toFixed(1)+'%' : '—'
const place = name => name.replace(' (Bardaghat Susta East)',' East').replace(' (Bardaghat Susta West)',' West')

export function figures(g,data) {
  const tables=[]
  if(g.c) {
    const {population,name,history}=g.c
    const lit=data.literacy.counts[name]
    if(history.length) tables.push({
      key:'counts', label:'Population', heading:'Census counts', total:number(population),
      unit:'people in 2021', note:'Published labels can change between censuses.',
      rows:[...history,{year:2021,population}].map(r=>[String(r.year),r.population]),
    })
    tables.push({
      key:'districts', label:'Districts', heading:'Largest district counts', total:number(population),
      unit:'people nationwide · 2021', note:'Place of residence in the 2021 census.',
      rows:Object.entries(data.residence.districts[name]).map(([name,n])=>[place(name),n]),
    })
    tables.push({
      key:'literacy', label:'Literacy', heading:'Reading and writing', total:percent(lit.readWrite,lit.total),
      unit:'literate · age 5+ · 2021', note:'National Statistics Office · Census table 34',
      rows:[['All',lit.readWrite,lit.total],['Female',lit.femaleReadWrite,lit.female],['Male',lit.maleReadWrite,lit.male]].map(([k,n,d])=>[k,d?n*100/d:null,percent(n,d)]),
    })
  } else if(g.id==='khas-arya') {
    tables.push({
      key:'groups',label:'Census rows',heading:'Four separate counts',total:'2021', unit:'census categories',
      note:'The constitutional term has no single census count.',
      rows:['chhetri','bahun','thakuri','sannyasi-dasnami'].map(k=>data.byId.get(k).c).map(c=>[c.name,c.population])
    })
  }
  return tables
}
export function bars(table,e) {
  const maximum=table.key==='literacy'?100:Math.max(...table.rows.map(row=>row[1]))
  return table.rows.map(([name,n,label])=>`<div class="figureLine"><span>${e(name)}</span><b>${e(label||number(n))}</b>
    <svg viewBox="0 0 100 5" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="5" rx="1" opacity=".15"/><rect class="fillLine" width="${n?Math.max(.5,n*100/maximum):0}" height="5" rx="1"/></svg></div>`).join('')
}
export function showFigures(panel,tables,initial,ui) {
  const {escape:e}=ui
  panel.innerHTML=`<div class="figureContent" aria-live="polite"></div>
    ${tables.length>1?`<div class="figureSwitch" role="group" aria-label="Change chart">${tables.map(t=>`<button data-chart="${t.key}">${t.label}</button>`).join('')}</div>`:''}`
  const draw=table=>{
    panel.querySelector('.figureContent').innerHTML=`<small>${table.heading}</small>
      <strong>${table.total}</strong><span>${table.unit}</span><div class="figureRows">${bars(table,e)}</div>
      <small class="figNote">${table.note}</small>`
    panel.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.chart===table.key))
  }
  panel.querySelectorAll('button').forEach((b,i)=>{b.onclick=()=>draw(tables[i])})
  draw(tables.find(t=>t.key===initial)||tables[0])
}
