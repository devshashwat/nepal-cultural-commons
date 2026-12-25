// Match the NSO's 2021 tables, map regions and references before publishing.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { getArchive } from '../catalog.js?v=immersive1'
import { directory } from '../communities.js?v=5'
import { landscapeOf, movementNotes, routes } from '../community-story.js'
import { externalLink } from '../safety.js'

const read = path => JSON.parse(readFileSync(path,'utf8'))
globalThis.fetch = async path => ({ok:true,json:()=>read(path.split('?')[0])})
const data = await directory(await getArchive())
const migration = read('data/migration.json')
const areas = read('data/geography.json').areas
const districts = Object.entries(areas).filter(([key])=>key.length===11).map(([,v])=>v[0])
assert.equal(districts.length,77)
assert.equal(Object.keys(migration).length,142)
assert.deepEqual(Object.keys(migration).sort(),data.census.groups.map(x=>x.name==='Sundi'?'Sunda':x.name).sort())
// Annex 9, native population total including the "Others" row.
assert.equal(Object.values(migration).reduce((n,[m])=>n+m,320),2761033)
assert.equal(Object.values(migration).reduce((n,[,f])=>n+f,607),5466867)
const ui = { escape:s=>s, link:(text,url)=>text+' '+externalLink(url).href }
for (const group of data.groups) {
  const key=landscapeOf(group,data.residence)
  assert.ok(existsSync('assets/models/'+key+'.webp'),key)
  assert.ok(group.images.length && group.sources.length && group.timeline.length && group.studies.length)
  const text=movementNotes(group,data,migration,ui)
  assert.ok(text.includes('National flows') && !/undefined|NaN|\[object Object\]/.test(text),group.id)
  if(group.c) {
    const values = Object.keys(data.residence.districts[group.c.name])
    for(const district of values)assert.ok(districts.includes(district.replace(' (Bardaghat Susta East)',' East').replace(' (Bardaghat Susta West)',' West')),district)
  }
}
for(const [id,[a,b,p,q,kind,text,n]] of Object.entries(routes)){
  const g=data.byId.get(id)
  assert.ok(g && a && b && kind && text && Number.isInteger(n),id)
  externalLink(g.sources[n-1].url)
  for(const [lon,lat] of [p,q])assert.ok(lon>79.75 && lon<89.3 && lat>26 && lat<30.9,id)
  assert.ok(movementNotes(g,data,migration,ui).includes(text),id)
}
assert.ok(routes['khas-arya'])
assert.ok(Object.keys(routes).length>=30)
console.log(data.groups.length,'profile stories,',Object.keys(routes).length,'mapped accounts and 142 migration rows checked.')
