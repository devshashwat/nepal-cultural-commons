// Each close-up is a position within the original open-access museum photograph.
export const selections=[
  ['met-78187','Bhairava','How did a gilded face become part of a festival in the streets of Kathmandu?',[
    [50,82,'The mouth','At Indra Jatra a tube through the mouth carried beer to devotees, who received it as a blessing.'],
    [49,44,'The third eye','The vertical eye above the brows marks this fierce form of Shiva. Look for the fine coils of the surrounding metalwork.'],
    [30,29,'The crown','Small skulls and curling snakes rise above the brow. Newar metalworkers used copper, gilding, paint and rock crystal.']]],
  ['cma-140439','Manjushri','A hand holds a sword hilt. A toe flexes. Look for the gestures that give this bronze figure its sense of concentration.',[
    [25,30,'Sword of wisdom','The raised hand grips a sword hilt. The blade represents wisdom cutting through ignorance.'],
    [51,78,'A pattern in bronze','Follow the fine spirals incised into the metal. They suggest patterned cloth draped over folded legs.']]],
  ['met-25590','A priest’s crown','Look through the openings in this copper crown to see how Newar metalworkers built a garden of lotus flowers.',[
    [50,22,'Above the panels','A tall finial rises over the crown. The complete object weighs just over 1.8 kilograms.'],
    [35,67,'Pierced copper','The metalworkers cut away fine sections of copper to leave a tracery of lotus stems between the medallions.']]],
  ['cma-455813','Inside the citadel','Two viewpoints meet on a single page of the Bhagavata Purana. Follow the painted rings of Naraka’s fortress.',[
    [83,51,'At the gate','Krishna and Satyabhama arrive on Garuda. The artist shows the concentric fortifications from overhead.'],
    [51,49,'Rooms within rings','At the centre, the artist turns the view so that we can look straight inside the buildings.']]],
  ['cma-94681','Temple earrings','Vishnu and Garuda appear in miniature on a pair of earrings made for a temple image.',[
    [27,52,'Vishnu and Garuda','Find the green figure of Vishnu. His mount Garuda has a coral body and wings of lapis lazuli.'],
    [74,52,'A second face','The reverse, hidden in this view, bears a protective face called a chepu. A sun and crescent moon appear above it.']]],
  ['met-749163','The makara ewer','A creature of the water curls out of a brass vessel. An inscription gives us the year and the donors’ names.',[
    [29,45,'A mythical spout','Follow the curve of the spout to find the makara, a mythical aquatic creature.'],
    [50,85,'A royal gift','An inscription at the foot records a gift in 1675 from King Jitamitra Malla of Bhaktapur and his brother Ugra Malla.']]]
]
const num=n=>String(n).padStart(2,'0')
export function gallery(main,items,{escape:e,icon,inspectImage}){
  const shows=selections.map(([slug,title,prompt,points])=>({item:items.find(r=>r.id==='object-'+slug),title,prompt,points}))
  const gallery=document.createElement('section')
  gallery.className='exhibit'
  gallery.setAttribute('aria-label','Featured objects')
  let i=0,zoom=-1
  gallery.innerHTML=`<div class="exCopy">
    <span class="exEyebrow"><img src="assets/mark.svg" alt="" width="25" height="25"> Object studies <span></span></span>
    <div class="exLabel" aria-live="polite"></div>
    <div class="exActions"><button class="exCloseup">${icon('focus',18)} <span>Look closer</span></button>
      <a class="exRecord">Full record ${icon('arrow-up-right',16)}</a></div>
    <div class="exPaging"><button data-dir="-1" aria-label="Previous object">${icon('arrow-left',19)}</button>
    <span class="exPage"></span><button data-dir="1" aria-label="Next object">${icon('arrow-right',19)}</button></div>
  </div>
  <div class="exArt"><div class="exMount"></div>
    <button class="exExpand" aria-label="Open photograph in zoom viewer">${icon('focus',18)}</button>
    <small class="exCredit"></small></div>
  <div class="exStrip" role="group" aria-label="Choose a featured object">${shows.map(({title,item},k)=>`<button data-piece="${k}" aria-label="${e(item.title)}">
    <img src="${e(item.images[0].file.replace('objects/','thumbs/'))}" alt=""><span>${e(title)}</span></button>`).join('')}</div>`
  main.prepend(gallery)
  const get=s=>gallery.querySelector(s)
  const mount=get('.exMount'),label=get('.exLabel')
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  function show(newPiece){
    const {item:r,title,prompt,points}=shows[i],img=r.images[0]
    const detail=points[zoom]
    const count=detail?points.length:shows.length
    if(newPiece){
      get('.exRecord').href='#entry/'+r.id
      get('.exCredit').textContent=r.museum+' · '+r.accession
      mount.innerHTML=`<div class="exObject"><button class="exImage" aria-label="Enlarge ${e(r.title)}"><img src="${e(img.file)}" alt="${e(img.description)}" fetchpriority="high"></button>
        ${points.map(([x,y,name],j)=>`<button data-detail="${j}" aria-label="Study ${e(name)}">${j+1}</button>`).join('')}</div>`
      const obj=get('.exObject'),art=get('.exImage img')
      art.onload=()=>{
        const ratio=art.naturalWidth/art.naturalHeight
        obj.style.aspectRatio=ratio
        obj.style.maxWidth=100*ratio+'cqh'
        obj.classList.add('ready')
      }
      if(art.complete && art.naturalWidth)art.onload()
      for(const b of mount.querySelectorAll('[data-detail]')){
        const [x,y]=points[+b.dataset.detail]
        b.style.left=x+'%'
        b.style.top=y+'%'
      }
      for(const b of gallery.querySelectorAll('[data-piece]')){
        b.setAttribute('aria-pressed',+b.dataset.piece===i)
        if(i===+b.dataset.piece) b.parentNode.scrollTo({left:b.offsetLeft+(b.offsetWidth-b.parentNode.clientWidth)/2,behavior:reduce.matches?'instant':'smooth'})
      }
    }
    gallery.classList.toggle('looking',!!detail)
    const art=get('.exImage img')
    art.style.transform=detail?`translate(${(50-detail[0])*2.48}%,${(50-detail[1])*2.48}%) scale(2.48)`:'none'
    label.innerHTML=`<h2>${e(detail?detail[2]:title)}</h2>
      <small>${e(detail?title:r.type)} · ${e(r.date)}</small><p>${e(detail?detail[3]:prompt)}</p>`
    get('.exEyebrow span').textContent=num(i+1)+' / '+num(shows.length)
    get('.exCloseup span').textContent=detail?'Whole object':'Look closer'
    get('.exPage').textContent=(detail?'Detail ':'Object ')+num(detail?zoom+1:i+1)+' of '+num(count)
    gallery.querySelectorAll('[data-dir]').forEach(b=>b.setAttribute('aria-label',(+b.dataset.dir<0?'Previous ':'Next ')+(detail?'detail':'object')))
    if(!reduce.matches)label.animate([{opacity:.3,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:410,easing:'ease-out'})
  }
  gallery.onclick=ev=>{
    const b=ev.target.closest('button')
    if(!b)return
    if(b.matches('.exImage,.exExpand'))return inspectImage(shows[i].item.images[0])
    const prev=i
    if(b.dataset.piece!=null){i=+b.dataset.piece;zoom=-1}
    if(b.dataset.dir){
      if(zoom<0)i=(i+Number(b.dataset.dir)+shows.length)%shows.length
      else zoom=(zoom+Number(b.dataset.dir)+shows[i].points.length)%shows[i].points.length
    }
    if(b.dataset.detail!=null) {
      zoom=+b.dataset.detail
      get('.exCloseup').focus({preventScroll:true})
    }
    if(b.matches('.exCloseup'))zoom=zoom<0?0:-1
    show(i!==prev)
    save()
  }
  function save(){
    try { history.replaceState({...history.state,objectStudy:{i,zoom}},'') }catch{}
  }
  const stored=history.state?.objectStudy
  if(Number.isInteger(stored?.i) && shows[stored.i]){
    i=stored.i
    if(Number.isInteger(stored.zoom) && shows[i].points[stored.zoom])zoom=stored.zoom
  }
  show(true)
}
export function objectNav(items,r,{escape:e,icon}){
  const i=items.indexOf(r)
  const prev=items[(i+items.length-1)%items.length],next=items[(i+1)%items.length]
  return `<div class="caseNav"><a href="#entry/${prev.id}" aria-label="Previous artifact, ${e(prev.title)}">${icon('arrow-left',17)}</a>
    <span>Object ${num(i+1)} of ${items.length}</span>
    <a href="#entry/${next.id}" aria-label="Next artifact, ${e(next.title)}">${icon('arrow-right',17)}</a></div>`
}
