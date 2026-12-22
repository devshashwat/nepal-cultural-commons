/* global L */
(() => {
  "use strict";
  const container = document.querySelector(".atlas");
  const el = (id) => document.getElementById("atlas-" + id);
  const source = el("map").dataset;
  const ne = Boolean(container.dataset.ne);
  const t = (en, np) => ne ? np : en;
  const points = JSON.parse(document.getElementById("points").textContent);
  const labels = ["कोशी", "मधेश", "बागमती", "गण्डकी", "लुम्बिनी", "कर्णाली", "सुदूरपश्चिम"];
  const fold = (value) => String(value || "").normalize("NFKC").toLowerCase().trim();
  const title = (code, name) => (ne && code.length === 7) ? labels[Number(code.slice(-3)) - 1] : name;

  // Approximate point-in-polygon for navigating the generalized map only.
  // Never attach these results to a record or publish them as geographic claims.
  function inside([x, y], ring) {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
    }
    return hit;
  }

  function start({ areas, rivers }) {
    const frame = container.querySelector(".atlas-map-frame");
    const form = container.querySelector(".atlas-filters");
    const period = form.querySelector("details");
    const items = [...el("list").querySelectorAll("li")];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    form.hidden = frame.hidden = el("reset").hidden = false;
    period.hidden = !points.some(p => p.year != null);
    container.classList.add("atlas-active");
    const map = L.map(el("map"), {
      minZoom: 5, maxZoom: 13, zoomSnap: 0.25, zoomControl: false, attributionControl: false,
      scrollWheelZoom: false, maxBounds: [[22, 72], [35, 96]], maxBoundsViscosity: 1,
      zoomAnimation: !reduced, fadeAnimation: !reduced, markerZoomAnimation: !reduced
    });
    L.control.zoom({ zoomInTitle: t("Zoom in", "ठूलो बनाउनुहोस्"), zoomOutTitle: t("Zoom out", "सानो बनाउनुहोस्") }).addTo(map);
    L.control.scale({ imperial: false, maxWidth: 90 }).addTo(map);
    L.imageOverlay(source.relief, [[22.001575, 72], [35, 96]], { className: "atlas-relief" }).addTo(map);
    L.polyline(L.GeoJSON.coordsToLatLngs(rivers, 1), {
      color: "#418193", opacity: 0.52, weight: 1.25, interactive: false
    }).addTo(map);

    const units = Object.entries(areas).map(([code, [name, polygons]]) => {
      const bounds = L.latLngBounds(L.GeoJSON.coordsToLatLngs(polygons, 2).flat(2));
      return { code, name, polygons, bounds, level: code.split(".").length - 1 };
    });
    const layers = [0, 1, 2, 3].map(level => units.filter(unit => unit.level === level));
    const contains = (unit, pos) => unit.bounds.contains(pos) && unit.polygons.some(([outer, ...holes]) =>
      inside([pos.lng, pos.lat], outer) && !holes.some(h => inside([pos.lng, pos.lat], h)));
    const bySpecificity = [...layers[3], ...layers[2], ...layers[1]];
    const polygon = (unit, style) => L.polygon(L.GeoJSON.coordsToLatLngs(unit.polygons, 2), {
      color: "#735844", weight: 1, fill: false, interactive: false, ...style
    });
    const country = layers[0][0];
    polygon(country, { color: "#76543d", weight: 1.8, fill: true, fillColor: "#cf9858", fillOpacity: 0.14 }).addTo(map);
    const districts = L.layerGroup(layers[2].map(u => polygon(u, { opacity: 0.35, weight: 0.8 })));
    const local = L.layerGroup();
    const names = L.layerGroup().addTo(map);
    const selection = L.layerGroup().addTo(map);
    L.layerGroup(layers[1].map(u => polygon(u, { opacity: 0.75, dashArray: "4 3" }))).addTo(map);
    const clusters = L.markerClusterGroup({
      maxClusterRadius: 47, showCoverageOnHover: false, animate: !reduced,
      iconCreateFunction: (cluster) => {
        const total = cluster.getChildCount();
        const number = document.createElement("span");
        number.textContent = String(total);
        number.setAttribute("aria-label", total + t(" records, zoom in", " अभिलेख, ठूलो बनाउनुहोस्"));
        return L.divIcon({ html: number, className: "atlas-cluster", iconSize: [36, 36] });
      }
    });
    const pin = L.divIcon({ className: "atlas-pin", iconSize: [28, 28] });
    const records = points.map((p, i) => {
      const pos = L.latLng(p.lat, p.lon);
      const unit = bySpecificity.find(u => contains(u, pos));
      const parents = unit ? units.filter(u => unit.code.startsWith(u.code)) : [];
      const search = fold([p.name, p.description, p.province, p.district, p.municipality, p.kind_label,
        ...(p.aliases || []), ...parents.flatMap(u => [u.name, title(u.code, u.name)])].join(" "));
      const marker = L.marker(pos, { title: p.name, alt: p.name, icon: pin, riseOnHover: true });
      const li = items[i];
      const entry = li.querySelector("div").cloneNode(true);
      const description = document.createElement("p");
      description.textContent = p.description || "";
      if (description.textContent) entry.append(description);
      marker.bindPopup(entry, {
        maxWidth: Math.min(265, frame.clientWidth - 108), maxHeight: 185,
        closeButton: true, autoPanPaddingTopLeft: [50, 55]
      });
      marker.on("popupopen", ({ popup }) => {
        li.classList.add("atlas-current");
        popup.getElement().querySelector(".leaflet-popup-close-button")
          .setAttribute("aria-label", t("Close pop-up", "बन्द गर्नुहोस्"));
      });
      marker.on("popupclose", () => li.classList.remove("atlas-current"));
      const button = li.querySelector("button");
      button.hidden = false;
      button.addEventListener("click", () => {
        frame.scrollIntoView({ block: "nearest", behavior: reduced ? "instant" : "smooth" });
        map.setView(pos, 11, { animate: false });
        clusters.zoomToShowLayer(marker, () => {
          marker.openPopup();
          entry.querySelector("a").focus({ preventScroll: true });
        });
      });
      return { p, marker, search, li, code: unit?.code || "" };
    });

    const caption = (pos, text, style) => {
      const content = document.createElement("span");
      content.textContent = text;
      L.marker(pos, { interactive: false, keyboard: false, zIndexOffset: -1000,
        icon: L.divIcon({ html: content, className: "atlas-caption " + style, iconSize: [0, 0] })
      }).addTo(names);
    };
    function drawLabels() {
      const zoom = map.getZoom();
      const view = map.getBounds().pad(0.05);
      names.clearLayers();
      local.clearLayers();
      if (zoom >= 8) districts.addTo(map);
      else districts.remove();
      if (zoom >= 10) {
        local.addTo(map);
        for (const unit of layers[3]) {
          if (view.intersects(unit.bounds)) polygon(unit, { opacity: 0.4, dashArray: "2 3" }).addTo(local);
        }
      }
      const occupied = [];
      clusters.eachLayer(marker => {
        const visible = clusters.getVisibleParent(marker);
        if (visible) occupied.push(map.latLngToContainerPoint(visible.getLatLng()));
      });
      const labelLayer = zoom >= 11 ? 3 : zoom >= 8.5 ? 2 : 1;
      for (const unit of layers[labelLayer]) {
        const center = unit.bounds.getCenter();
        if (!view.contains(center) || !contains(unit, center)) continue;
        const xy = map.latLngToContainerPoint(center);
        if (occupied.some(p => Math.abs(xy.x - p.x) < 89 && Math.abs(xy.y - p.y) < 29)) continue;
        occupied.push(xy);
        caption(center, title(unit.code, unit.name), labelLayer === 1 ? "atlas-region" : "atlas-local");
      }
      if (zoom < 8) {
        caption([26.75, 81.6], t("India", "भारत"), "atlas-country");
        caption([29.9, 86.5], t("China", "चीन"), "atlas-country");
      }
    }

    const province = el("province"), district = el("district"), area = el("area");
    function options(select, pairs) {
      select.length = 1;
      pairs.sort((a, b) => a[1].localeCompare(b[1]));
      for (const [value, text] of pairs) select.add(new Option(text, value));
    }
    function geographicalOptions(select, level, prefix) {
      options(select, layers[level].filter(u => u.code.startsWith(prefix)).map(u => {
        const name = title(u.code, u.name);
        const parent = areas[u.code.slice(0, -4)][0];
        return [u.code, level === 3 && !district.value ? name + " · " + parent : name];
      }));
    }
    geographicalOptions(province, 1, "");
    options(el("theme"), [...new Map(points.map(p => [p.kind, p.kind_label]))]);
    function adjust(changed) {
      if (changed === province) geographicalOptions(district, 2, province.value);
      if (changed === district || changed === province) geographicalOptions(area, 3, district.value || province.value);
    }

    let filtered = [], selected;
    function fit() {
      const bounds = selected?.bounds || (filtered.length && filtered.length < records.length ?
        L.latLngBounds(filtered.map(r => r.marker.getLatLng())) : country.bounds);
      map.fitBounds(bounds, { padding: [25, 30], maxZoom: 11, animate: false });
    }
    function filter() {
      const prefix = area.value || district.value || province.value;
      const query = fold(el("q").value).split(/\s+/);
      const theme = el("theme").value;
      const from = el("from").value, to = el("to").value;
      period.classList.toggle("atlas-dated", Boolean(from || to));
      selected = units.find(u => u.code === prefix);
      clusters.clearLayers();
      map.closePopup();
      selection.clearLayers();
      if (selected) polygon(selected, {
        weight: 2, color: "#922536", fill: true, fillOpacity: 0.08
      }).addTo(selection);
      filtered = records.filter(({ p, search, li, code }) => {
        li.hidden = !code.startsWith(prefix) || (theme && p.kind !== theme) ||
          !query.every(word => search.includes(word)) ||
          (from && (p.year == null || p.year < Number(from))) || (to && (p.year == null || p.year > Number(to)));
        return !li.hidden;
      });
      const count = filtered.length;
      el("listed").textContent = count + t(count === 1 ? " map entry" : " map entries", " नक्साका अभिलेख");
      el("none").hidden = Boolean(filtered.length);
      el("list").querySelector("ul").scrollTop = 0;
      fit();
      if (!map.hasLayer(clusters)) clusters.addTo(map);
      clusters.addLayers(filtered.map(r => r.marker));
      drawLabels();
    }
    el("fit").addEventListener("click", fit);
    form.addEventListener("submit", e => e.preventDefault());
    form.addEventListener("input", e => {
      adjust(e.target);
      filter();
    });
    el("reset").addEventListener("click", () => {
      form.reset();
      period.open = false;
      adjust(province);
      filter();
    });
    form.addEventListener("keydown", e => { if (e.key === "Escape") period.open = false; });
    document.addEventListener("click", e => { if (!period.contains(e.target)) period.open = false; });
    el("q").value = new URLSearchParams(location.search).get("q") || "";
    adjust(province);
    filter();
    map.on("moveend", drawLabels);
    map.on("resize", () => {
      records.forEach(({ marker }) => {
        marker.getPopup().options.maxWidth = Math.min(265, frame.clientWidth - 108);
      });
      fit();
    });
    new ResizeObserver(() => map.invalidateSize()).observe(frame);
  }

  fetch(source.geography).then(response => response.json()).then(start).catch(() => {
    el("offline").hidden = false;
    container.classList.remove("atlas-active");
    container.querySelector(".atlas-map-frame").hidden = true;
    container.querySelector(".atlas-filters").hidden = true;
    el("list").querySelectorAll("li").forEach(row => row.hidden = false);
    el("list").querySelectorAll("button").forEach(button => button.hidden = true);
  });
})();
