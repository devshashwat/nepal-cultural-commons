import { playMotion } from './motion.js?v=1'
import { openTool } from './dialogs.js?v=glide1'
import { load, normalize } from './catalog.js?v=archive2'

const province = (name) => name.replace(/ Province$/, '').replace('Sudur Paschim', 'Sudurpashchim')
const provinceNames = {
  Bagmati: 'बागमती',
  Gandaki: 'गण्डकी',
  Karnali: 'कर्णाली',
  Koshi: 'कोशी',
  Lumbini: 'लुम्बिनी',
  Madhesh: 'मधेश',
  Sudurpashchim: 'सुदूरपश्चिम Sudur Paschim',
}
const element = (tag, text, cls) => {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  if (cls) el.className = cls
  return el
}

const icon = (name, size = 19) =>
  `<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="assets/icons.svg?v=bento3#${name}"/></svg>`

export function renderAtlas(container, records, opts = {}) {
  const root = element('section', '', 'atlas')
  root.innerHTML = `
    <div class="atlas-head">
      <div><h1>Cultural map</h1>
      <p>Search for places in English or Nepali, or choose a province.</p></div>
      <div class="atlas-tools">
        <label class="atlas-search">${icon('search', 18)}<input type="search" enterkeyhint="search" placeholder="Find places" aria-label="Find a place in English or Nepali"></label>
        <label class="atlas-province"><select aria-label="Filter by province"><option value="">All provinces</option></select>${icon('chevron-down', 16)}</label>
      </div>
    </div>
    <div class="atlas-grid">
      <div class="atlas-surface">
        <button class="atlas-skip" type="button">Skip to list</button>
        <div class="atlas-canvas" aria-label="Interactive map of Nepal" role="region"></div>
        <div class="atlas-actions">
          <button class="atlas-reset" type="button" title="Reset view" aria-label="Reset view">${icon('map', 17)} Reset view</button>
          <button class="atlas-expand" type="button" title="Expand map" aria-label="Expand map" aria-haspopup="dialog">${icon('focus', 21)}</button>
        </div>
        <div class="atlas-popup leaflet-popup" hidden>
          <a aria-live="polite"></a>
          <button aria-label="Close place" type="button">${icon('x')}</button>
        </div>
      </div>
      <div class="atlas-panel">
        <div class="atlas-tally"><span class="atlas-count" role="status">Opening map…</span>
          <input class="atlas-clear" type="button" value="Clear filters" hidden>
        </div>
        <label class="atlas-scope"><input type="checkbox" class="atlas-window"> Only list places in view</label>
        <ul aria-label="Mapped records"></ul>
      </div>
    </div>
    <dialog class="atlas-expanded" aria-label="Expanded map of Nepal"></dialog>
    <p class="atlas-note">Select a numbered circle to zoom in. Locations are approximate. Administrative boundaries do not mark the limits of cultural communities.</p>
    <details><summary>Map sources and licenses</summary>
      <p>Boundaries from the Survey Department of Nepal and the UN Resident Coordinator’s Office in Nepal via
      <a href="https://data.humdata.org/dataset/cod-ab-npl">OCHA HDX, Nepal COD-AB v01</a>,
      <a href="https://creativecommons.org/licenses/by/3.0/igo/">CC BY 3.0 IGO</a>.
      Nepal Cultural Commons selected attributes, simplified outlines, reduced precision and added labels. No endorsement is implied.</p>
      <p>Relief and rivers from <a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a> (public domain).
      Map software by <a href="assets/map/Leaflet-LICENSE.txt">Leaflet</a> and
      <a href="assets/map/MarkerCluster-LICENSE.txt">Leaflet.markercluster</a>.</p>
    </details>`
  container.replaceChildren(root)
  const find = (selector) => root.querySelector(selector)
  const canvas = find('.atlas-canvas')
  const list = find('ul')
  const surface = find('.atlas-surface')
  const expanded = find('.atlas-expanded')
  const expand = find('.atlas-expand')
  const clear = find('.atlas-clear')
  const popup = find('.atlas-popup')
  const popupLink = find('.atlas-popup a')
  const status = find('.atlas-count')
  const field = find('.atlas-search input')
  const select = find('select')
  const inView = find('.atlas-window')
  const points = records.filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lon))
  points.sort((a, b) => a.title.localeCompare(b.title, 'en'))
  const entries = points.map((record) => {
    const { title, ne, tags, region, id, images } = record
    const place = province(record.province || '')
    const terms = normalize(
      [title, ne, record.province, provinceNames[place], region, ...(tags || [])].join(' '),
    )
    const row = element('li')
    const open = element('a')
    open.href = '#entry/' + encodeURIComponent(id)
    open.setAttribute('aria-label', 'Open ' + title)
    if (images?.[0]) {
      const image = element('img')
      const file = images[0].file
      image.src = file.endsWith('.webp') ? 'assets/thumbs/' + file.split('/').pop() : file
      image.alt = ''
      image.loading = 'lazy'
      open.append(image)
    }
    const label = element('span')
    const location = element('small', place)
    if (ne) {
      const local = element('span', ne)
      local.lang = 'ne'
      location.append(' · ', local)
    }
    label.append(element('strong', title), location)
    open.append(label)
    row.append(open)
    return { record, title, place, terms, row }
  })
  for (const name of [...new Set(entries.map((e) => e.place))].filter(Boolean).sort())
    select.add(new Option(name, name))

  const search = () => {
    const words = normalize(field.value).split(' ')
    return entries.filter(
      (e) => (!select.value || e.place === select.value) && words.every((w) => e.terms.includes(w)),
    )
  }
  function bindFilters(update) {
    select.onchange = field.oninput = update
    field.onkeydown = (event) => {
      if (event.key !== 'Enter' || event.isComposing) return
      const pin = list.children.length === 1 && list.querySelector('button')
      if (pin) pin.click()
      else list.querySelector('a')?.focus()
    }
    clear.onclick = () => {
      field.value = select.value = ''
      inView.checked = false
      update()
      field.focus()
    }
  }
  find('.atlas-skip').onclick = () => inView.focus()
  let map, observer, visibility, pendingPop, pendingClose, disposed
  const importOnce = () =>
    import('./assets/map/leaflet.js').then(() => import('./assets/map/leaflet.markercluster.js'))
  const leaflet = importOnce().catch(
    () =>
      new Promise((done) => setTimeout(done, 500)).then(() =>
        window.L
          ? import('./assets/map/leaflet.markercluster.js?retry=1')
          : import('./assets/map/leaflet.js?retry=1').then(() =>
              import('./assets/map/leaflet.markercluster.js?retry=1'),
            ),
      ),
  )
  Promise.all([load('geography'), leaflet])
    .then(([geo]) => {
      if (disposed) return
      const L = window.L
      map = L.map(canvas, {
        minZoom: 4,
        maxZoom: 13,
        zoomSnap: 0.1,
        scrollWheelZoom: false,
        zoomAnimation: false,
        fadeAnimation: false,
        attributionControl: false,
        maxBounds: [
          [22, 72],
          [35, 96],
        ],
        maxBoundsViscosity: 1,
      })
      L.imageOverlay(
        'assets/map/relief.webp',
        [
          [22.001575, 72],
          [35, 96],
        ],
        { opacity: 0.64 },
      ).addTo(map)
      L.polyline(L.GeoJSON.coordsToLatLngs(geo.rivers, 1), {
        interactive: false,
        weight: 1,
        color: 'var(--atlas-river)',
        opacity: 0.56,
      }).addTo(map)
      const areas = Object.entries(geo.areas)
        .filter(([id]) => id.split('.').length <= 3)
        .map(([id, [name, rings]]) => {
          const level = id.split('.').length
          const shape = L.polygon(L.GeoJSON.coordsToLatLngs(rings, 2), {
            interactive: false,
            weight: level === 1 ? 1.8 : level === 2 ? 1 : 0.65,
            color: 'var(--atlas-border)',
            opacity: level === 3 ? 0.48 : 0.84,
            dashArray: level === 3 ? '3 4' : null,
            fillOpacity: 0,
          })
          return { level, name: province(name), shape }
        })
      const country = areas.find((a) => a.level === 1)
      const provinces = areas
        .filter((a) => a.level === 2)
        .sort((a, b) => a.name.localeCompare(b.name))
      const districts = L.layerGroup(areas.filter((a) => a.level === 3).map((a) => a.shape))
      country.shape.addTo(map)
      for (const a of provinces) a.shape.addTo(map)
      const clusters = L.markerClusterGroup({
        showCoverageOnHover: false,
        animate: false,
        maxClusterRadius: 54,
        iconCreateFunction(group) {
          const count = group.getChildCount()
          const number = element('span', String(count))
          number.setAttribute('aria-label', 'Zoom to ' + count + ' records')
          return L.divIcon({ className: 'atlas-cluster', html: number, iconSize: [40, 40] })
        },
      })
      const names = L.layerGroup().addTo(map)
      clusters.on('clustermouseover', (event) => {
        event.layer.getElement()?.setAttribute('title', 'Zoom to nearby records')
      })
      let active
      function dismiss() {
        if (!active) return
        active.row.classList.remove('atlas-selected')
        active.marker.getElement()?.classList.remove('atlas-chosen')
        active = undefined
        popup.hidden = true
      }

      function reveal(entry, keyboard = false) {
        if (disposed) return
        dismiss()
        active = entry
        const { marker, row, title, place } = entry
        row.classList.add('atlas-selected')
        if (
          row.offsetTop < list.scrollTop ||
          row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight
        )
          list.scrollTop = row.offsetTop
        marker.getElement()?.classList.add('atlas-chosen')
        popupLink.href = row.querySelector('a').getAttribute('href')
        const text = element('span', 'Open entry')
        text.insertAdjacentHTML('beforeend', icon('arrow-right', 15))
        popupLink.replaceChildren(element('strong', title), text)
        popupLink.setAttribute('aria-label', 'Open entry for ' + title + ' in ' + place)
        popup.hidden = false
        playMotion(popup, [
          {opacity: .3, translate: '0 6px'},
          {opacity: 1, translate: 'none'},
        ], {duration: 195}, 'pin')
        // Reserve room for the controls and the place card, even on short screens.
        map.panInside(marker.getLatLng(), {
          paddingTopLeft: [24, 80],
          paddingBottomRight: [24, popup.offsetHeight + 36],
          animate: false,
        })
        if (keyboard) popupLink.focus({ preventScroll: true })
      }
      for (const entry of entries) {
        const { record, title, row } = entry
        const marker = L.marker([record.lat, record.lon], {
          title,
          alt: title,
          icon: L.divIcon({ className: 'atlas-pin', iconSize: [36, 36] }),
        })
        const button = element('button')
        button.type = 'button'
        button.title = 'Show on map'
        button.setAttribute('aria-label', 'Show ' + title + ' on map')
        button.innerHTML = icon('map-pin', 20)
        row.append(button)
        entry.marker = marker
        button.onclick = (event) => {
          dismiss()
          surface.scrollIntoView({ block: 'nearest' })
          clusters.unspiderfy()
          map.setView(marker.getLatLng(), 9, { animate: false })
          if (!marker.getElement()) map.setZoom(11, { animate: false })
          const group = clusters.getVisibleParent(marker)
          if (group && group !== marker) group.spiderfy()
          reveal(entry, event.detail === 0)
        }
        marker.on('click', () => reveal(entry))
        marker.on('keydown', ({ originalEvent }) => {
          if (originalEvent.key === 'Enter' || originalEvent.key === ' ') {
            originalEvent.preventDefault()
            reveal(entry, true)
          }
        })
      }
      map.on('click zoomstart dragstart', dismiss)
      clusters.on('clusterclick', dismiss)
      find('.atlas-popup button').onclick = () => {
        active?.marker.getElement()?.focus({ preventScroll: true })
        dismiss()
      }
      surface.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && active) {
          event.preventDefault()
          find('.atlas-popup button').click()
        }
      })

      function drawNames() {
        if (disposed) return
        names.clearLayers()
        const districtsVisible = map.getZoom() >= 8.5
        if (districtsVisible) districts.addTo(map)
        else districts.remove()
        const occupied = []
        clusters.eachLayer((marker) => {
          const shown = clusters.getVisibleParent(marker)
          if (shown) occupied.push(map.latLngToContainerPoint(shown.getLatLng()))
        })
        for (const area of areas) {
          if (area.level !== (districtsVisible ? 3 : 2)) continue
          const center = map.hasLayer(area.shape)
            ? area.shape.getCenter()
            : area.shape.getBounds().getCenter()
          if (!map.getBounds().contains(center)) continue
          const pos = map.latLngToContainerPoint(center)
          const size = map.getSize()
          const edge = area.name.length * 3.5 + 6
          if (pos.y < 68 || pos.y > size.y - 10 || pos.x < edge || pos.x > size.x - edge) continue
          if (occupied.some((p) => Math.abs(pos.x - p.x) < 78 && Math.abs(pos.y - p.y) < 28))
            continue
          occupied.push(pos)
          names.addLayer(
            L.marker(center, {
              interactive: false,
              keyboard: false,
              zIndexOffset: -1000,
              icon: L.divIcon({
                className: 'atlas-label',
                html: element('span', area.name),
                iconSize: [0, 0],
              }),
            }),
          )
        }
      }
      let bounds
      const fit = () =>
        map.fitBounds(bounds, {
          paddingTopLeft: [27, 68],
          paddingBottomRight: [27, 24],
          maxZoom: 11,
          animate: false,
        })
      let matches = []
      function updateList() {
        clear.hidden = !normalize(field.value) && !select.value && !inView.checked
        const view = map.getBounds()
        const visible = inView.checked
          ? matches.filter((e) => view.contains([e.record.lat, e.record.lon]))
          : matches
        list.replaceChildren(...visible.map((e) => e.row))
        status.textContent = inView.checked
          ? visible.length + ' of ' + matches.length + ' in view'
          : matches.length + ' mapped ' + (matches.length === 1 ? 'record' : 'records')
        if (!visible.length) {
          const hint = matches.length
            ? 'Zoom out or reset the view to see matching places.'
            : 'Try another place or province.'
          list.append(element('li', hint, 'atlas-empty'))
        }
        opts.onVisibleRecords?.(
          new Set(visible.map((e) => e.record.id)),
          Boolean(normalize(field.value) || select.value || inView.checked),
        )
      }
      function update() {
        dismiss()
        const query = normalize(field.value)
        const selected = provinces.find((a) => a.name === select.value)
        matches = search()
        for (const a of provinces) {
          a.shape.setStyle({
            fillColor: a === selected ? 'var(--atlas-selection)' : 'var(--atlas-land)',
            fillOpacity: a === selected ? 0.23 : 0.1,
          })
        }
        list.scrollTop = 0
        bounds =
          query && matches.length
            ? L.latLngBounds(matches.map((e) => e.marker.getLatLng()))
            : (selected || country).shape.getBounds()
        clusters.clearLayers()
        fit()
        clusters.addTo(map)
        clusters.addLayers(matches.map((e) => e.marker))
        updateList()
        drawNames()
      }
      inView.onchange = updateList
      bindFilters(update)
      find('.atlas-reset').onclick = () => {
        dismiss()
        clusters.unspiderfy()
        fit()
      }
      expanded.addEventListener('close', () => {
        if (disposed || expanded.open) return
        find('.atlas-grid').prepend(surface)
        expand.innerHTML = icon('focus', 21)
        expand.title = 'Expand map'
        expand.setAttribute('aria-label', expand.title)
        expand.focus({ preventScroll: true })
      })
      let openedFrom
      expand.onclick = () => {
        if (expanded.open) {
          expanded.close()
          return
        }
        expanded.append(surface)
        expand.innerHTML = icon('x', 21)
        expand.title = 'Close expanded map'
        expand.setAttribute('aria-label', expand.title)
        openedFrom = location.href
        openTool(expanded)
        expand.focus({ preventScroll: true })
      }
      popupLink.onclick = (event) => {
        if (!expanded.open || event.metaKey || event.ctrlKey || event.shiftKey) return
        // Let the expanded map leave the history stack before opening the entry.
        event.preventDefault()
        event.stopPropagation()
        if (pendingPop) {
          window.removeEventListener('popstate', pendingPop)
          pendingPop = undefined
        }
        if (pendingClose) {
          expanded.removeEventListener('close', pendingClose)
          pendingClose = undefined
        }
        const open = () => {
          pendingPop = undefined
          pendingClose = undefined
          if (!disposed && !expanded.open) popupLink.click()
        }
        if (openedFrom && location.href !== openedFrom) {
          pendingClose = open
          expanded.addEventListener('close', pendingClose, { once: true })
          expanded.close()
          return
        }
        pendingPop = open
        window.addEventListener('popstate', pendingPop, { once: true })
        expanded.close()
      }
      update()
      map.on('moveend', () => {
        drawNames()
        if (inView.checked) updateList()
      })
      let width = canvas.clientWidth,
        height = canvas.clientHeight
      const refreshSize = () => {
        if (disposed || !canvas.clientWidth || !canvas.clientHeight) return
        const changed =
          Math.abs(canvas.clientWidth - width) > 24 || Math.abs(canvas.clientHeight - height) > 50
        // Let the new fit settle before Leaflet enforces the map boundaries.
        // Otherwise the old viewport starts a competing pan on tall phones.
        map.invalidateSize({ animate: false, debounceMoveend: changed })
        if (changed) {
          width = canvas.clientWidth
          height = canvas.clientHeight
          if (active) reveal(active)
          else fit()
        }
      }
      observer = new ResizeObserver(refreshSize)
      observer.observe(canvas)
      visibility = new IntersectionObserver((items) => {
        if (items.some((item) => item.isIntersecting)) refreshSize()
      })
      visibility.observe(canvas)
    })
    .catch((error) => {
      if (disposed) return
      console.error(error)
      surface.hidden = true
      find('.atlas-scope').hidden = true
      find('.atlas-note').hidden = true
      find('.atlas-grid').classList.add('atlas-fallback')
      for (const { row } of entries) row.querySelector('button')?.remove()
      const update = () => {
        const matches = search()
        clear.hidden = !normalize(field.value) && !select.value
        status.textContent =
          'Map unavailable · ' + matches.length + (matches.length === 1 ? ' place' : ' places')
        list.replaceChildren(...matches.map((e) => e.row))
        if (!matches.length) list.append(element('li', 'Try another place or province.', 'atlas-empty'))
      }
      bindFilters(update)
      update()
    })
  return () => {
    disposed = true
    if (pendingPop) {
      window.removeEventListener('popstate', pendingPop)
      pendingPop = undefined
    }
    if (pendingClose) {
      expanded.removeEventListener('close', pendingClose)
      pendingClose = undefined
    }
    if (expanded.open) expanded.close()
    observer?.disconnect()
    visibility?.disconnect()
    map?.remove()
  }
}
