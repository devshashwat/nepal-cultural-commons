import { load, normalize } from './catalog.js'

const province = (name) => name.replace(/ Province$/, '').replace('Sudur Paschim', 'Sudurpashchim')
const element = (tag, text, cls) => {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  if (cls) el.className = cls
  return el
}

export function renderAtlas(container, records) {
  const root = element('section', '', 'atlas')
  root.innerHTML = `
    <div class="atlas-head">
      <div><h1>Cultural Map</h1>
      <p>Explore places, heritage sites and institutions across Nepal.</p></div>
      <div class="atlas-tools">
        <select aria-label="Filter by province"><option value="">All provinces</option></select>
        <input type="search" placeholder="Find a place…" aria-label="Find a place">
      </div>
    </div>
    <div class="atlas-grid">
      <div class="atlas-surface">
        <div class="atlas-canvas" aria-label="Interactive map of Nepal" role="region"></div>
        <button class="atlas-reset" type="button">Reset view</button>
      </div>
      <div class="atlas-panel">
        <div class="atlas-count" role="status">Opening map…</div>
        <ul aria-label="Mapped records"></ul>
      </div>
    </div>
    <p class="atlas-note">Locations are approximate. Numbered circles group nearby records. Administrative boundaries are for orientation and do not mark the limits of cultural communities.</p>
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
  const status = find('.atlas-count')
  const field = find('input')
  const select = find('select')
  const points = records.filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lon))
  let map, observer, disposed
  const leaflet = import('./assets/map/leaflet.js').then(
    () => import('./assets/map/leaflet.markercluster.js'),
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
        { opacity: 0.78 },
      ).addTo(map)
      L.polyline(L.GeoJSON.coordsToLatLngs(geo.rivers, 1), {
        interactive: false,
        weight: 1,
        color: '#769899',
        opacity: 0.56,
      }).addTo(map)
      const areas = Object.entries(geo.areas)
        .filter(([id]) => id.split('.').length <= 3)
        .map(([id, [name, rings]]) => {
          const level = id.split('.').length
          const shape = L.polygon(L.GeoJSON.coordsToLatLngs(rings, 2), {
            interactive: false,
            weight: level === 1 ? 1.8 : level === 2 ? 1 : 0.65,
            color: '#675942',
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
      for (const a of provinces) {
        select.add(new Option(a.name, a.name))
        a.shape.addTo(map)
      }
      const clusters = L.markerClusterGroup({
        showCoverageOnHover: false,
        animate: false,
        maxClusterRadius: 40,
        iconCreateFunction(group) {
          const count = group.getChildCount()
          const number = element('span', String(count))
          number.setAttribute('aria-label', 'Zoom to ' + count + ' records')
          return L.divIcon({ className: 'atlas-cluster', html: number, iconSize: [34, 34] })
        },
      })
      const names = L.layerGroup().addTo(map)
      clusters.on('clustermouseover', (event) => {
        event.layer.getElement()?.setAttribute('title', 'Zoom to nearby records')
      })
      const entries = points.map((record) => {
        const { title, ne, id, images } = record
        const place = province(record.province || '')
        const link = element('a', 'Open entry')
        link.href = '#entry/' + encodeURIComponent(id)
        const popup = element('div', '', 'atlas-popup')
        popup.append(element('strong', title), element('span', place), link)
        const marker = L.marker([record.lat, record.lon], {
          title,
          alt: title,
          icon: L.divIcon({ className: 'atlas-pin', iconSize: [24, 24], popupAnchor: [0, -12] }),
        }).bindPopup(popup, { maxWidth: 190 })
        const row = element('li')
        const button = element('button')
        button.type = 'button'
        button.title = 'Show on map'
        button.setAttribute('aria-label', 'Show ' + title + ' on map')
        if (images?.[0]) {
          const image = element('img')
          image.src = images[0].file
          image.alt = ''
          button.append(image)
        }
        const label = element('span')
        label.append(
          element('strong', title),
          element('small', [place, ne].filter(Boolean).join(' · ')),
        )
        button.append(label)
        const open = element('a')
        open.innerHTML =
          '<svg width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><use href="assets/icons.svg#arrow-up-right"/></svg>'
        open.href = link.href
        open.setAttribute('aria-label', 'Open ' + title)
        row.append(button, open)
        button.onclick = () => {
          if (matchMedia('(max-width: 800px)').matches) canvas.scrollIntoView({ block: 'center' })
          map.closePopup()
          clusters.unspiderfy()
          map.setView([record.lat, record.lon], map.getMaxZoom(), { animate: false })
          const group = clusters.getVisibleParent(marker)
          if (group && group !== marker) group.spiderfy()
          marker.openPopup()
        }
        marker.on('popupopen', () => {
          row.classList.add('atlas-selected')
          if (
            row.offsetTop < list.scrollTop ||
            row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight
          )
            list.scrollTop = row.offsetTop - 10
        })
        marker.on('popupclose', () => row.classList.remove('atlas-selected'))
        return {
          marker,
          row,
          place,
          terms: normalize([title, ne, place, ...(record.tags || [])].join(' ')),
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
      function update() {
        map.closePopup()
        const query = normalize(field.value)
        const selected = provinces.find((a) => a.name === select.value)
        const matches = entries.filter(
          (e) => (!selected || e.place === selected.name) && e.terms.includes(query),
        )
        for (const a of provinces) {
          a.shape.setStyle({
            fillColor: a === selected ? '#cd663b' : '#fff1b2',
            fillOpacity: a === selected ? 0.23 : 0.1,
          })
        }
        list.replaceChildren(...matches.map((e) => e.row))
        list.scrollTop = 0
        status.textContent =
          matches.length + ' mapped ' + (matches.length === 1 ? 'record' : 'records')
        if (!matches.length)
          list.append(element('li', 'Try another place or province.', 'atlas-empty'))
        const bounds =
          query && matches.length
            ? L.latLngBounds(matches.map((e) => e.marker.getLatLng()))
            : (selected || country).shape.getBounds()
        clusters.clearLayers()
        map.fitBounds(bounds, { padding: [26, 26], maxZoom: 11, animate: false })
        clusters.addTo(map)
        clusters.addLayers(matches.map((e) => e.marker))
        drawNames()
      }
      select.onchange = field.oninput = update
      find('.atlas-reset').onclick = () => {
        field.value = select.value = ''
        update()
      }
      update()
      map.on('moveend', drawNames)
      let width = canvas.clientWidth
      observer = new ResizeObserver(() => {
        if (disposed) return
        map.invalidateSize()
        if (Math.abs(canvas.clientWidth - width) > 100) {
          width = canvas.clientWidth
          update()
        }
      })
      observer.observe(canvas)
    })
    .catch((error) => {
      if (disposed) return
      console.error(error)
      status.textContent = 'Map unavailable. Browse places below.'
      list.replaceChildren(
        ...points.map((record) => {
          const item = element('li')
          const link = element('a', record.title)
          link.href = '#entry/' + encodeURIComponent(record.id)
          item.append(link)
          return item
        }),
      )
    })
  return () => {
    disposed = true
    observer?.disconnect()
    map?.remove()
  }
}
