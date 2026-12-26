import './style.css'; import './phone.css';
// Two versions share the same words, facts and 3D. A small script in index.html has already put the right one on the page.
if (document.documentElement.classList.contains('phone')) import('./phone'); else import('./desk');
