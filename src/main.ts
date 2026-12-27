import './style.css'; import './phone.css';
// Two versions share the same words, facts and 3D. A small script in index.html has already put the right one on the page.
const phone = document.documentElement.classList.contains('phone');
const started = phone ? import('./phone') : import('./desk');
// Arriving from the other version (see below): a reload does not follow the # link by itself.
if (history.state?.swap) started.then(() => document.fonts.ready).then(() => { if (!phone) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }); history.replaceState(null, ''); history.scrollRestoration = 'auto'; });
// If the window is made wider or narrower than the version on the page was built for, load the other one, at the same part of the story.
let wait = 0, look = 0, at = '';
addEventListener('scroll', () => { if (look || wait) return; look = window.setTimeout(() => { look = 0; if (wait) return;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('#contents a[href^="#"]')) { const s = document.getElementById(a.hash.slice(1)); if (s && s.getBoundingClientRect().top <= innerHeight / 2) at = a.hash; }
}, 200); }, { capture: true, passive: true });
addEventListener('resize', () => { clearTimeout(wait); wait = window.setTimeout(() => { wait = 0;
  if ((window as unknown as { isPhone(): boolean }).isPhone() === phone) return;
  if (at) history.replaceState({ swap: true }, '', at); history.scrollRestoration = 'manual'; location.reload();
}, 300); });
