/* Read-only catalogue. GET forms and relative links also work under a project path. */
(() => {
  'use strict';
  const ne = document.documentElement.lang === 'ne';
  const t = (en, np) => ne ? np : en;
  const query = new URLSearchParams(window.NCC_SEARCH ?? location.search);
  const locale = document.querySelector('a.locale');
  const otherLanguage = locale?.getAttribute('href')?.split('?')[0];

  function retainQuery(params) {
    if (!otherLanguage) return;
    const suffix = params.toString();
    locale.setAttribute('href', otherLanguage + (suffix ? '?' + suffix : ''));
  }
  retainQuery(query);

  // Fold Latin transcription marks without losing Devanagari vowel signs.
  const asciiDigits = value => value.replace(/[०-९]/gu, d => String(d.charCodeAt(0) - 0x966));
  const fold = value => asciiDigits(String(value ?? '').normalize('NFKD').toLowerCase())
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .replace(/[\u200b-\u200d\u2060]/gu, '')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
  const tokens = text => text.split(' ').filter(Boolean);

  function watch(form, refresh) {
    const categoryDefault = form.querySelector('select[name=kind] option[selected]')?.value;
    for (const field of form.querySelectorAll('input[name],select[name]')) {
      if (!query.has(field.name)) continue;
      const raw = query.get(field.name);
      if (field.name === 'q') field.value = raw.slice(0, 180);
      else if (field.type === 'number') field.value = asciiDigits(raw);
      else if (field.options && [...field.options].some(option => option.value === raw)) field.value = raw;
    }
    function update() {
      const values = new URLSearchParams(new FormData(form));
      // Clearing a preselected category must survive a switch of language.
      for (const [key, value] of [...values]) {
        if (!value && !(key === 'kind' && categoryDefault)) values.delete(key);
      }
      retainQuery(values);
      refresh(Object.fromEntries(values));
    }
    form.addEventListener('input', event => { if (!event.isComposing) update(); });
    form.addEventListener('compositionend', update);
    window.addEventListener('pageshow', event => { if (event.persisted) update(); });
    update();
  }

  function emptyState(before, text) {
    const message = document.createElement('p');
    message.hidden = true;
    message.className = 'filter-empty panel';
    message.textContent = text;
    message.setAttribute('role', 'status');
    before.before(message);
    return message;
  }

  const inRange = (year, {from, to}) =>
    (!from && !to) || (year != null && year !== '' &&
      (!from || year >= Number(from)) && (!to || year <= Number(to)));

  const catalogue = document.querySelector('form.filters');
  if (catalogue) {
    const index = JSON.parse(document.getElementById('catalog-index').textContent);
    const byId = new Map(index.map(row => [row.id, row]));
    const entries = [...document.querySelectorAll('.entry[data-id]')].map(element => {
      const row = byId.get(element.dataset.id);
      const names = [row.id, row.name, row.name_ne].map(fold).filter(Boolean);
      const aliases = (row.aliases || []).map(fold).filter(Boolean);
      const content = fold([...names, ...aliases, row.description, row.description_ne,
        row.kind, row.province, row.district, row.municipality, row.source, row.year,
        element.querySelector('.eyebrow')?.textContent, ...(row.facts || [])].join(' '));
      return {element, row, names, aliases, content};
    });
    const count = document.querySelector('.split .section-heading h2');
    count.setAttribute('aria-live', 'polite');
    count.setAttribute('aria-atomic', 'true');
    const empty = emptyState(entries[0].element, t(
      'No records match. Try a shorter name, another script or fewer filters.',
      'अभिलेख भेटिएन। छोटो नाम, अर्को लिपि वा कम फिल्टर प्रयोग गर्नुहोस्।'));

    function score({names, aliases}, term) {
      if (!term) return 0;
      if (names.includes(term)) return 5;
      if (aliases.includes(term)) return 4;
      if (names.some(name => name.startsWith(term))) return 3;
      if (names.some(name => name.includes(term))) return 2;
      if (aliases.some(name => name.includes(term))) return 1;
      return 0;
    }
    watch(catalogue, filters => {
      const term = fold(filters.q);
      const words = tokens(term);
      const matches = [];
      for (const item of entries) {
        const {element, row, content} = item;
        const visible = ['kind', 'province', 'source', 'district', 'municipality']
          .every(key => !filters[key] || filters[key] === row[key]) &&
          inRange(row.year, filters) && words.every(word => content.includes(word));
        element.hidden = !visible;
        if (visible) matches.push(item);
      }
      // A stable sort preserves the original catalogue order for ties.
      matches.sort((a,b) => score(b, term) - score(a, term));
      let previous = empty;
      for (const {element} of matches) {
        if (previous.nextElementSibling !== element) previous.after(element);
        previous = element;
      }
      count.textContent = matches.length + ' ' + t(matches.length === 1 ? 'record' : 'records', 'अभिलेख');
      empty.hidden = matches.length > 0;
    });
  }

  const timeline = document.querySelector('.time-form');
  if (timeline) {
    const periods = [...document.querySelectorAll('.period')];
    const empty = emptyState(periods[0], t('No records in this interval.', 'यस अवधिका अभिलेख भेटिएनन्।'));
    watch(timeline, filters => {
      for (const group of periods) {
        const year = Number(asciiDigits(group.querySelector('h2').textContent.trim()));
        group.hidden = !inRange(year, filters);
      }
      empty.hidden = periods.some(group => !group.hidden);
    });
  }

  const media = document.querySelector('main .section form.hero-search');
  if (media) {
    const cards = [...document.querySelectorAll('.media-card[data-kind]')];
    const terms = cards.map(card => fold(card.dataset.terms + ' ' + card.textContent));
    const empty = emptyState(cards[0].parentElement, t(
      'No media match. Try another title, creator or subject.',
      'मिडिया भेटिएन। अर्को शीर्षक, सर्जक वा विषय खोज्नुहोस्।'));
    const kind = document.createElement('input');
    kind.type = 'hidden';
    kind.name = 'kind';
    kind.value = ['image','audio'].includes(query.get('kind')) ? query.get('kind') : '';
    media.append(kind);
    media.elements.q.maxLength = 180;
    const links = [...media.nextElementSibling.querySelectorAll('a')].map(link => {
      const [path, search] = link.getAttribute('href').split('?');
      const type = new URLSearchParams(search).get('kind') || '';
      if (type === kind.value) link.setAttribute('aria-current', 'page');
      return {link, path, type};
    });
    watch(media, ({q}) => {
      const words = tokens(fold(q));
      cards.forEach((card, i) => {
        card.hidden = (kind.value && card.dataset.kind !== kind.value) ||
          !words.every(word => terms[i].includes(word));
      });
      empty.hidden = cards.some(card => !card.hidden);
      for (const {link, path, type} of links) {
        const next = new URLSearchParams();
        if (type) next.set('kind', type);
        if (q) next.set('q', q);
        link.setAttribute('href', path + (next.toString() ? '?' + next : ''));
      }
    });
  }

  const graph = document.querySelector('.graph-form');
  graph?.addEventListener('submit', event => {
    event.preventDefault();
    const selected = graph.elements.namedItem('id').value;
    if (!/^Q[0-9]+$/.test(selected)) return;
    const link = document.createElement('a');
    link.setAttribute('href', graph.getAttribute('action').replace(/index\.html$/, selected + '/index.html'));
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
  });
})();
