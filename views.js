import { playMotion } from './motion.js?v=1'
// Presentation changes operate on the same local catalogue and the same query.
// Only collection, illustration preference and period belong in a shared URL.
import { labels } from './discovery.js?v=guide1'
import { galleryOrder } from './exhibit.js?v=1'
import { chronology, dateLabel } from './chronology.js?v=1'
import { mountConnections } from './connections.js?v=motion1'

export const visual = lens => lens === 'gallery' || lens === 'timeline'
const extra = {all:'All collections',saved:'Saved',objects:'Museum objects',inside:'Inside books'}
const types = {...labels,...extra}
const number = n => n.toLocaleString('en-US')
const safeType = key => Object.hasOwn(types,key) ? key : 'all'

export function viewRoute(lens, {collection='all', images=false, period=''} = {}) {
  const params = new URLSearchParams()
  if (collection !== 'all') params.set('type',safeType(collection))
  if (images) params.set('images','1')
  if (lens === 'timeline' && period) params.set('period',period)
  return '#' + lens + (params.size ? '?' + params : '')
}

export function viewParams(raw) {
  const params = new URLSearchParams(raw)
  return {collection:safeType(params.get('type')), images:params.get('images') === '1',
    period:params.get('period') || ''}
}

export function fromLens({lens,category,q,view}) {
  if (visual(lens)) return view
  const scope = {artifacts:'objects',sounds:'sound',communities:'people',research:'studies',
    atlas:'places','history-recent':'history'}
  return {collection:safeType(q ? category : scope[lens] || lens)}
}

export function createViews(ui, thumb, actions) {
  const $ = selector => document.querySelector(selector)
  const {escape:e, icon} = ui
  const dialog = $('#viewReader')
  const select = $('#viewCollection')
  const imagesButton = $('#illustrated')
  const controls = $('#periodNav')
  const picker = $('#periodChoice')
  const slider = $('#periodSlider')
  const total = $('#viewCount')
  let filter = {}, periods = [], index = -1, rows = [], cache
  let position = -1, currentRecord = null
  const reader = $('#viewReader .readerNav')
  const snapshot = () => ({...filter})
  const restore = state => {
    filter = {collection:safeType(state?.collection), images:!!state?.images, period:state?.period || ''}
    cache = null
  }
  restore()
  function change(patch, direction = 0) {
    filter = {...filter,period:'',...patch}
    cache = null
    window.scrollTo({top:0,behavior:'instant'})
    actions.refresh(direction)
    ui.updateViewURL()
  }
  select.onchange = () => change({collection:select.value})
  imagesButton.onclick = () => change({images:!filter.images})
  function selectPeriod(i) {
    const group = periods[i]
    if (!group || index === i) return
    index = i
    picker.value = group.id
    slider.value = i
    slider.setAttribute('aria-valuetext', group.label)
    $('#periodName').textContent = group.label
    $('#priorPeriod').disabled = !i
    $('#nextPeriod').disabled = i === periods.length-1
    for (const [n,bar] of [...$('.periodBars').children].entries())
      bar.classList.toggle('here', n === i)
  }
  function jump(i) {
    if (!periods[i]) return
    change({period:periods[i].id}, Math.sign(i - index))
    const first = $('#mosaic .periodTitle')
    if (first) first.scrollIntoView({block:'start',behavior:'instant'})
  }
  slider.oninput = () => jump(Number(slider.value))
  picker.onchange = () => jump(picker.selectedIndex)
  $('#priorPeriod').onclick = () => jump(index-1)
  $('#nextPeriod').onclick = () => jump(index+1)
  let frame
  window.addEventListener('scroll',()=>{
    if (controls.hidden || frame || dialog.open) return
    frame = requestAnimationFrame(()=>{
      frame = 0
      if (controls.hidden) return
      const y = Math.min(innerHeight * .45, controls.getBoundingClientRect().bottom + 120)
      let visible
      for (const node of document.querySelectorAll('#mosaic .periodTitle')) {
        if (visible && node.getBoundingClientRect().top > y) break
        visible = node
      }
      if (visible) selectPeriod(Number(visible.dataset.period))
    })
  },{passive:true})

  function setupDates(start) {
    index = -1
    const options = periods.map(g => '<option value="'+e(g.id)+'">'+e(g.label)+' · '+number(g.rows.length)+'</option>').join('')
    if (picker.innerHTML !== options) {
      picker.innerHTML = options
      const max = Math.max(...periods.map(g=>g.rows.length))
      $('.periodBars').innerHTML = periods.map(g=>{
        const h = 4 + Math.round(22 * Math.sqrt(g.rows.length/max))
        return '<svg viewBox="0 0 10 30" preserveAspectRatio="none"><rect x="2" y="'+(30-h)+'" width="6" height="'+h+'" rx="2"/></svg>'
      }).join('')
    }
    slider.max = periods.length-1
    slider.disabled = periods.length < 2
    selectPeriod(start)
  }
  const waiting = (title, copy='') => [{kind:'notice',key:'view-notice',html:
    '<div role="status"><h2>'+e(title)+'</h2>'+copy+'</div>'}]
  function build(lens,db,results,ready,failed) {
    const active = visual(lens)
    const dated = lens === 'timeline'
    document.documentElement.classList.toggle('viewing',active)
    $('#viewTools').hidden = !active
    if (!active) {
      controls.hidden = true
      cache = null
      return
    }
    if (cache && cache.lens === lens && cache.db === db && cache.results === results) return cache.stream
    controls.hidden = true
    if (!ready && !failed) {
      total.textContent = 'Loading…'
      select.disabled = imagesButton.disabled = true
      return waiting('Opening the archive…')
    }
    select.disabled = imagesButton.disabled = false
    const list = galleryOrder(results || db.rows,{ranked:true})
    const counts = new Map()
    const matches = []
    const add = name => counts.set(name,(counts.get(name)||0)+1)
    for (const x of list) {
      const keys = ['all',x.type]
      if (x.r?.category==='artifact') keys.push('objects')
      if (x.passage || x.scans?.length) keys.push('inside')
      if (ui.savedSet.has(x.r?.id || x.href)) keys.push('saved')
      if (filter.images && !x.picture) continue
      keys.forEach(add)
      if (keys.includes(filter.collection)) matches.push(x)
    }
    const menu = ['all','saved','objects',...(counts.has('inside') || filter.collection==='inside' ? ['inside'] : []),
      ...Object.keys(labels).filter(k=>k!=='all').sort((a,b)=>labels[a].localeCompare(labels[b]))]
    const options = menu.map(k=>'<option value="'+e(k)+'">'+e(types[k])+' ('+number(counts.get(k)||0)+')</option>').join('')
    if (select.innerHTML !== options) select.innerHTML = options
    select.value = filter.collection
    $('#collectionName').textContent = filter.collection === 'all' ? 'Collections' : types[filter.collection]
    imagesButton.setAttribute('aria-pressed', String(filter.images))
    total.textContent = number(matches.length)+(matches.length===1?' record':' records')
    if (!matches.length) {
      rows = []
      if (!list.length && results) return []
      const saved = filter.collection==='saved' && !ui.savedSet.size
      return waiting(saved ? 'Your reading list is empty' : 'No records match these filters',
        (saved?'<p>Open a record and choose the bookmark to save it here.</p>':'')+
        '<button type="button" data-view-reset>Show all collections '+icon('arrow-right',16)+'</button>')
    }
    const stream = []
    const append = (row,date) => stream.push({row, href:row.href, key:'exhibit:'+row.href, kind:'exhibit', date})
    if (dated) {
      periods = chronology(matches)
      const start = Math.max(0,periods.findIndex(g=>g.id===filter.period))
      controls.hidden = periods.length < 2
      setupDates(start)
      rows = periods.flatMap(g=>g.rows)
      for(let i=start;i<periods.length;i++) {
        const g = periods[i]
        const help = g.id === 'undated' ? 'These records have no single catalogue date.' :
          g.rows.every(x=>x.area) ? 'Population from the 2021 census. Each chart uses its own scale.' :
          'Dates follow the sources. Ranges and periods are placed approximately.'
        stream.push({kind:'period',key:'period:'+g.id,html:
          '<header class="periodTitle" data-period="'+i+'"><h2>'+e(g.label)+'</h2><span>'+number(g.rows.length)+
          (g.rows.length===1?' record':' records')+'</span>'+
          (i===start?'<p id="dateHelp">'+help+'</p>':'')+'</header>'})
        for (const x of g.rows) append(x,dateLabel(x)||'Undated')
      }
    } else {
      rows = galleryOrder(matches,{ranked:!!results})
      for(const x of rows) append(x,'')
    }
    if(failed) stream.unshift(...waiting('Showing the local collection only','<p>Reload to retry the full index.</p>'))
    cache = {stream,lens,db,results}
    return stream
  }

  function close() {
    currentRecord = null
    dialog.close()
  }

  // An opening follows the originating card by a few pixels. When stepping,
  // only replace the page below the pinned toolbar, preserving its hit targets.
  function present(host, trigger, i, opening) {
    const record = host.firstElementChild
    if (!opening && currentRecord === record) return
    currentRecord = record
    if (opening) {
      const source = trigger?.closest('.exhibitLink')?.getBoundingClientRect()
      const x = source ? (source.left + source.width / 2 - innerWidth / 2) * .045 : 0
      const y = source ? (source.top + source.height / 2 - innerHeight / 2) * .045 : 12
      playMotion(dialog, [
        {opacity:.32, transform:`translate(${x}px,${y}px) scale(.955)`},
        {opacity:1, transform:'none'},
      ], {duration:285}, 'reader-open')
    } else {
      const direction = i < 0 ? 1 : Math.sign(i - position)
      playMotion(host, [
        {opacity:.45, transform:`translateX(${14 * direction}px)`},
        {opacity:1, transform:'none'},
      ], {duration:210}, 'reader-step')
    }
  }

  // A visual record uses the same detail renderer and permalinks as Discover.
  // Keep the wall mounted behind the dialog so Back can recover the exact tile.
  function open(host, x, db, recommendations, opts) {
    const opening = !dialog.open
    if (opening) {
      // A live region outside a modal is inert, including to assistive technology.
      dialog.append(host,$('#toast'))
      dialog.showModal()
    }
    const i = rows.findIndex(item=>item.href===host.dataset.expandedHref)
    const list = i<0 ? [] : rows
    $('#viewBack').disabled = i<=0
    $('#viewNext').disabled = i<0 || i===list.length-1
    $('#viewPosition').textContent = i<0 ? 'Related record' : number(i+1)+' of '+number(rows.length)
    reader.classList.toggle('outside',i<0)
    if (x && !host.querySelector('.connections')) {
      const target = document.createElement('div')
      target.className = 'connections'
      const copy = host.querySelector('.tileDetailCopy')
      const existing = copy?.querySelector('.tileRelatedSection')
      if (existing) existing.replaceWith(target)
      else if (copy) copy.querySelector('.tileSources')?.before(target)
      if (!target.parentElement) host.querySelector('.tileExpanded')?.append(target)
      mountConnections(target, x, db, recommendations, ui, thumb,opts.connection)
    }
    if (opts.tab) host.querySelector('[data-studio-tab="'+CSS.escape(opts.tab)+'"]')?.click()
    if (opts.scroll != null) dialog.scrollTop = opts.scroll
    present(host, opts.trigger, i, opening)
    position = i
  }
  $('#mosaic').addEventListener('click',ev=>{
    if(ev.target.closest('[data-view-reset]'))change({collection:'all',images:false})
  })
  function move(delta) {
    const row = rows[position+delta]
    if(!row || reader.classList.contains('outside'))return
    actions.navigate(row.href)
  }
  $('#viewBack').onclick = ()=>move(-1)
  $('#viewNext').onclick = ()=>move(1)
  $('#exitView').onclick = actions.close
  dialog.addEventListener('close',()=>{
    if (!dialog.open) document.body.append($('#toast'))
  })
  dialog.addEventListener('cancel',ev=>{ev.preventDefault();actions.close()})
  dialog.addEventListener('click',ev=>{if(ev.target===dialog) actions.close()})
  dialog.addEventListener('keydown',ev=>{
    if(ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey ||
      ev.target.closest('input,select,textarea,[role=tab],.tileReader,.leaflet-container,[contenteditable]'))return
    if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){
      ev.preventDefault()
      move(ev.key==='ArrowLeft'?-1:1)
    }
  })
  return {
    build, open, close, restore, snapshot, dialog,
    chooseCollection(key){
      change({collection:safeType(key),images:false})
      select.focus({preventScroll:true})
      $('#mosaic > :first-child')?.scrollIntoView({block:'start',behavior:'instant'})
    },
    get readerState(){
      return {
        tab:dialog.querySelector('[data-studio-tab][aria-selected=true]')?.dataset.studioTab,
        connection:dialog.querySelector('.connections')?.dataset.connection,
        scroll:dialog.scrollTop,
      }
    },
    resetPeriod(){filter.period='';cache=null},
    invalidate(){cache=null},
  }
}
