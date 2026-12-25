import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getArchive } from '../catalog.js?v=archive2'
import { discovery } from '../discovery.js?v=4'
import { ask, textIndex } from '../questions.js'
import { periodsFor, readingList } from '../explorer.js'
import { routes } from '../accounts.js'

const read=path=>JSON.parse(readFileSync(path,'utf8'))
globalThis.fetch=async path=>({ok:true,json:()=>read(path.split('?')[0])})
const archive=await getArchive()
const db=await discovery(archive)
const first=read('data/origins-a.json'),second=read('data/origins-b.json')
const keys=[...Object.keys(first),...Object.keys(second)]
assert.equal(keys.length,123)
assert.deepEqual(keys.sort(),[...db.profiles.keys()].filter(id=>!routes[id]).sort())
for(const id of keys){
  const record=first[id]||second[id]
  const {g,hay}=db.profiles.get(id)
  assert.ok(record.text.length>100 && g.origins.includes(record.text),id)
  assert.ok(hay && record.sources.length>0,id)
  if(record.route){
    const index=record.route[6]
    assert.ok(g.route && index>=1 && record.sources[index-1].url===g.sources[g.route[6]-1].url,id)
  }
}
assert.equal(periodsFor(db.rows).flatMap(x=>x.events).length,368)
const books=await textIndex(db)
assert.equal(books.length,4)
const pages=new Set()
const scans={postings:Object.create(null)}
for(const letter of 'abcdefghijklmnopqrstuvwxyz'){
  const shard=read('data/scan-words-'+letter+'.json')
  if(scans.editions)assert.deepEqual(scans.editions,shard.editions)
  else scans.editions=shard.editions
  for(const [word,hits] of Object.entries(shard.postings)){
    assert.ok(word.startsWith(letter) && /^[a-z]{3,35}$/.test(word))
    let last=-1
    for (const page of hits){
      assert.ok(Number.isInteger(page)&&page>last&&page<8606)
      pages.add(page)
      last=page
    }
    scans.postings[word]=hits
  }
}
assert.equal(pages.size,6531)
let offset=0
for(const [id,start,n] of scans.editions){
  const {scan}=db.entries.get(id).r
  assert.ok(scan.url.startsWith('library/')&&scan.pages===n&&offset===start)
  offset+=n
}
assert.equal(offset,8606)
const lookup=q=>ask(db,q,books,scans)
for(const [q,expected] of [
  ['Tharu population','1,807,124'],['थारूको जनसंख्या कति छ?','1,807,124'],['Khas Arya population','no single census count'],
  ['How high is Everest?', '8,848.86'],['how many languages are spoken in Nepal?', '124'],
  ['Where do Tharu live?', 'Kailali'],['Sherpa migration','Clan accounts'],['Sushila Karki','prime minister|chief justice'],
  ['What is the literacy rate for Tharu?', '75.4%'],['How many ethnicities in Nepal?', '142']
])assert.match(lookup(q).answer.text,new RegExp(expected,'i'),q)
for(const [q,id] of [['Bahun origins','bahun'],['Where did the Newars come from?','newar'],['थारु','tharu'],['Khas migration','khas']])
  assert.equal(lookup(q).answer.x.g.id,id)
assert.deepEqual(lookup('Gurung vs Magar').people.map(x=>x.g.id),['gurung','magar'])
assert.ok(lookup('Recent events').found.every(x=>x.type==='history'&&x.r.year>=2025))
assert.ok(lookup('Books on Kathmandu').found.every(x=>x.type==='books'))
assert.equal(lookup('Publications').found.length,db.rows.filter(x=>x.type==='archive').length)
assert.ok(lookup('glacier').found.find(x=>x.r?.id==='book-brown').scans.includes(199))
assert.ok(lookup('glacier').found.some(x=>x.passage))
assert.ok(!lookup('"glacier"').found.some(x=>x.scans))
assert.equal(lookup('zzzzxqzxq').found.length,0)

// Exercise the opt-in browser API boundary with a stub. Only record indices
// may come back from inference. No model output is ever inserted as markup.
const button={},note={},controls={querySelector:k=>k==='button'?button:note},list={}
const host={querySelector:k=>k==='.aiControls'?controls:list}
let response='[1,0]'
globalThis.LanguageModel={availability:async()=>'available',create:async()=>({prompt:async()=>response,destroy(){}})}
const stop=readingList(host,'Tharu',lookup('Tharu'),{escape:v=>v,icon:()=>''})
await Promise.resolve()
await button.onclick()
assert.match(note.textContent,/Selected/)
const before=list.innerHTML
response='<img src=x onerror=alert(1)>'
await button.onclick()
assert.equal(before,list.innerHTML)
assert.match(note.textContent,/unavailable/)
stop()
delete globalThis.LanguageModel
console.log('Checked 123 supplementary histories, question routing, local ranking fallback, 4 transcriptions and',pages.size,'indexed scans.')
