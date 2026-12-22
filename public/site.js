const menu = document.querySelector('.menu');
const nav = document.querySelector('#primary');
const lists = [...nav.querySelectorAll('details')];
const closeNav = () => {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
  lists.forEach(panel => panel.open = false);
};
menu.addEventListener('click', () => {
  if (nav.classList.contains('open')) closeNav();
  else {
    nav.classList.add('open');
    menu.setAttribute('aria-expanded','true');
  }
});
lists.forEach(panel => panel.addEventListener('toggle', () => {
  if (panel.open) lists.forEach(other => { if(other !== panel) other.open = false; });
}));
document.addEventListener('click', e => {
  if (!nav.contains(e.target) && !menu.contains(e.target)) closeNav();
});
document.addEventListener('keydown', e => {
  if(e.key !== 'Escape') return;
  const open = lists.find(p => p.open);
  if(open) open.querySelector('summary').focus();
  else if(nav.classList.contains('open')) menu.focus();
  closeNav();
});
const slides = [...document.querySelectorAll('.slide')];
if(slides.length>1) {
  const controls = document.querySelector('.slide-nav');
  controls.hidden = false;
  let i=0;
  controls.querySelectorAll('button').forEach(button => button.addEventListener('click',()=>{
    slides[i].hidden=true;
    i=(i+Number(button.dataset.direction)+slides.length)%slides.length;
    slides[i].hidden=false;
    slides[i].querySelector('figcaption').setAttribute('aria-live','polite');
  }));
}
const excerpts = document.getElementById('excerpts');
if (excerpts) {
  const target = document.getElementById('passages');
  const t = (en, ne) => document.documentElement.lang === 'ne' ? ne : en;
  excerpts.addEventListener('click', async event => {
    event.preventDefault();
    target.hidden = !target.hidden;
    excerpts.setAttribute('aria-expanded', String(!target.hidden));
    if (target.hidden) return;
    target.textContent = t('Checking sources…','स्रोत खोजिँदैछ…');
    try {
      const response = await fetch(excerpts.href);
      if (!response.ok) throw new Error();
      const {evidence, qualifications} = await response.json();
      target.replaceChildren();
      const message = document.createElement('strong');
      message.textContent = evidence.length
        ? t('Excerpts from public records','सार्वजनिक अभिलेखका अंश')
        : t('Insufficient public evidence.','पर्याप्त सार्वजनिक प्रमाण भेटिएन।');
      target.append(message);
      for (const item of evidence) {
        const p = document.createElement('p');
        const link = document.createElement('a');
        link.href = item.url;
        link.textContent = t('Source ↗','स्रोत ↗');
        p.append(item.name + ' — ' + item.description + ' ',link);
        target.append(p);
      }
      for (const note of qualifications) {
        const link = document.createElement('a');
        link.href = note.url;
        link.textContent = t('Qualification · ','सीमा · ') + note.uncertainty;
        target.append(link);
      }
    } catch {
      target.textContent = t('Evidence could not be retrieved. Try again later.','प्रमाण खोल्न सकिएन। पछि प्रयास गर्नुहोस्।');
    }
  });
}
