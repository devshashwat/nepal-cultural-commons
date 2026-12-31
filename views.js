import { playMotion } from './motion.js?v=1'
// Presentation changes operate on the same local catalogue and the same query.
// Only collection, illustration preference and period belong in a shared URL.
import { labels } from './discovery.js?v=glide1'
import { galleryOrder } from './exhibit.js?v=1'
import { chronology, dateLabel } from './chronology.js?v=1'
import { mountConnections, prepareConnections } from './connections.js?v=glide1'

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
  let scrubFrame = 0
  function cancelScrub() {
    if (scrubFrame) cancelAnimationFrame(scrubFrame)
    scrubFrame = 0
  }
  function change(patch, direction = 0) {
    cancelScrub()
    filter = {...filter,period:'',...patch}
    if (!patch.period) {
      cache = null
      window.scrollTo({top:0,behavior:'instant'})
    }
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
    $('.periodBars .here')?.classList.remove('here')
    $('.periodBars').children[i]?.classList.add('here')
  }
  function jump(i, direction = Math.sign(i - index)) {
    if (!periods[i] || controls.hidden || dialog.open) return
    // Avoid moving the entire bar a few pixels on each change. From deep
    // in the list (or below a search answer), bring just the new stop up.
    const first = $('#mosaic .periodTitle')
    if (first) {
      const gap = first.getBoundingClientRect().top - controls.getBoundingClientRect().bottom
      if (gap < 0 || gap > 40) first.scrollIntoView({block:'start',behavior:'instant'})
    }
    selectPeriod(i)
    change({period:periods[i].id}, direction)
  }
  // Label, thumb and histogram follow the finger immediately. Render only
  // the last requested stop in a frame, and flush it on release.
  let scrubStart
  function commitScrub() {
    if (scrubFrame) jump(index, Math.sign(index - scrubStart))
    cancelScrub()
  }
  slider.oninput = () => {
    if (!scrubFrame) {
      scrubStart = index
      scrubFrame = requestAnimationFrame(commitScrub)
    }
    selectPeriod(Number(slider.value))
  }
  slider.onchange = commitScrub
  picker.onchange = () => jump(picker.selectedIndex)
  $('#priorPeriod').onclick = () => jump(index-1)
  $('#nextPeriod').onclick = () => jump(index+1)
  let frame
  window.addEventListener('scroll',()=>{
    if (controls.hidden || frame || dialog.open) return
    frame = requestAnimationFrame(()=>{
      frame = 0
      if (controls.hidden || scrubFrame) return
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
  function periodTitle(i, help = '') {
    const group = periods[i]
    return {kind:'period',key:'period:'+group.id,html:
      '<header class="periodTitle" data-period="'+i+'"><h2>'+e(group.label)+'</h2><span>'+number(group.rows.length)+
      (group.rows.length===1?' record':' records')+'</span>'+
      (help?'<p id="dateHelp">'+help+'</p>':'')+'</header>'}
  }

  // A period jump keeps the same results, counts, chronological order and
  // reader navigation. Reuse the descriptors and change the first heading.
  function timelineFrom(start) {
    const stream = cache.full.slice(cache.offsets[start])
    const group = periods[start]
    const help = group.id === 'undated' ? 'These records have no single catalogue date.' :
      group.rows.every(x=>x.area) ? 'Population from the 2021 census. Each chart uses its own scale.' :
      'Dates follow the sources. Ranges and periods are placed approximately.'
    stream[0] = periodTitle(start,help)
    if (cache.notice) stream.unshift(cache.notice)
    cache.period = filter.period
    cache.stream = stream
    return stream
  }
  function build(lens,db,results,ready,failed) {
    cancelScrub()
    const active = visual(lens)
    const dated = lens === 'timeline'
    document.documentElement.classList.toggle('viewing',active)
    $('#viewTools').hidden = !active
    if (!active) {
      controls.hidden = true
      cache = null
      return
    }
    if (cache && cache.lens === lens && cache.db === db && cache.results === results) {
      if (dated && cache.period !== filter.period) return timelineFrom(index)
      return cache.stream
    }
    controls.hidden = true
    if (!ready && !failed) {
      total.textContent = 'Loading…'
      select.disabled = imagesButton.disabled = true
      return waiting('Opening the archive…')
    }
    if (ready) prepareConnections(db)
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
    const notice = failed && waiting('Showing the local collection only','<p>Reload to retry the full index.</p>')[0]
    const append = (row,date) => stream.push({row, href:row.href, key:'exhibit:'+row.href, kind:'exhibit', date})
    if (dated) {
      periods = chronology(matches)
      const start = Math.max(0,periods.findIndex(g=>g.id===filter.period))
      controls.hidden = periods.length < 2
      setupDates(start)
      rows = periods.flatMap(g=>g.rows)
      const offsets = []
      for (const [i,g] of periods.entries()) {
        offsets.push(stream.length)
        stream.push(periodTitle(i))
        for (const x of g.rows) append(x,dateLabel(x)||'Undated')
      }
      cache = {full:stream, offsets, notice, lens, db, results}
      return timelineFrom(start)
    } else {
      rows = galleryOrder(matches,{ranked:!!results})
      for(const x of rows) append(x,'')
    }
    if (notice) stream.unshift(notice)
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
    // Keep keyboard activation on the arrow, even though opening a record
    // normally moves focus to its heading. At an end, leave a way back.
    const control = document.activeElement?.closest('#viewNext,#viewBack')
    actions.navigate(row.href)
    if (control && dialog.open) {
      const target = control.disabled ? $(delta>0 ? '#viewBack' : '#viewNext') : control
      target.focus({preventScroll:true})
    }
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
