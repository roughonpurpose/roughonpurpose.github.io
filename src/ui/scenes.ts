// The parts of the page you can play with. Each works by pointer, touch and keyboard, because each is a real input.
import type { App } from '../desk'; import { TUNNEL, cover, type World } from '../engine/world'; import { rollOut, type State } from '../engine/choreo';
import { content as T } from '../../content'; import P from '../data/predictions.json';

const $ = <E extends Element = HTMLElement>(s: string) => document.querySelector<E>(s)!, $$ = <E extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<E>(s)];
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b), smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const RUST = 'var(--band)', teeth = (x: number, y: number, w: number, n = 4) => { const s = w / n; let d = `M${x - w / 2} ${y + 7}V${y}`; for (let i = 0; i < n; i++) d += `L${x - w / 2 + s * (i + .5)} ${y - s / 2}L${x - w / 2 + s * (i + 1)} ${y}`; return d + `V${y + 7}Z`; };
const LE = 0.2069, TE = 0.7833, MIC0 = 0.3831, MIC1 = 0.9473; // chord ends in the still pictures, measured by scripts/stills.mjs
interface Env { go: (y: number) => void; spans: () => { id: string; top: number; end: number; el: HTMLElement }[]; vh: () => number; vw: () => number }

export function scenes(app: App, env: Env) {
  /** Without WebGL the chart and lens line up with the still picture instead, which is 16:9 and fills the screen. */
  const still = (f: number) => { const W = env.vw() < 821 ? env.vw() * 1.5 : Math.max(env.vw(), env.vh() * 16 / 9); return env.vw() / 2 + (f - 0.5) * W; };
  const span = (id: string) => env.spans().find(s => s.id === id)!, at = (id: string, y: number) => { const s = span(id); return clamp((y - s.top) / Math.max(s.end - s.top, 1)); };
  const near = (id: string, y: number) => { const s = span(id); return y > s.top - env.vh() * 0.9 && y < s.end + env.vh() * 0.9; };

  // --- peel the band ---
  const peel = $<HTMLInputElement>('#peel'), peelOut = $('#peelOut'); let peelShown = 0;
  peel.oninput = () => { peelOut.textContent = +peel.value < 8 ? T.band.play.on : +peel.value > 60 ? T.band.play.off : T.band.play.mid; peel.setAttribute('aria-valuetext', peelOut.textContent); app.dirty = true; const im = stage.previousElementSibling as HTMLImageElement; if (!im.hidden) { const f = +peel.value > 50 ? 'peeloff' : 'peel'; if (!im.src.includes(f + '.webp')) im.src = im.dataset.src!.replace('peel.webp', f + '.webp'); } };
  // You can also drag up and down anywhere on the wing in that scene.
  const stage = peel.closest<HTMLElement>('.stage')!; stage.classList.add('grab'); let grab: { x: number; v: number } | null = null; stage.style.touchAction = 'pan-y'; stage.style.pointerEvents = 'auto';
  stage.addEventListener('pointerdown', e => { if ((e.target as Element).closest('.words')) return; grab = { x: e.clientX, v: +peel.value }; stage.setPointerCapture(e.pointerId); stage.classList.add('grabbing'); });
  stage.addEventListener('pointermove', e => { if (grab) { peel.value = String(grab.v + (e.clientX - grab.x) / env.vw() * 170); peel.oninput!(e as any); } });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => { grab = null; stage.classList.remove('grabbing'); });

  // --- five places ---
  const hops = $$<HTMLButtonElement>('[data-hop]'); hops.forEach((b, i) => b.onclick = () => { const s = span('hop'); env.go(s.top + (s.end - s.top) * (0.09 + i * 0.22)); });
  let hopNow = 0;

  // --- microscope ---
  const micWords = $('#microscope .words'), micStage = $('#microscope .stage'); const lens = $('#lens'), slides = $$('#lens .slide'), cmp = $<HTMLInputElement>('#cmp'), where = $('#where'), STOPS = [18, 48, 84, 60]; let stop = -1;
  cmp.oninput = () => { lens.style.setProperty('--cut', cmp.value + '%'); app.dirty = true; }; cmp.oninput(null as any);
  const setStop = (i: number) => { if (i === stop) return; stop = i; slides.forEach((s, k) => s.classList.toggle('on', k === i)); where.textContent = i < 3 ? T.microscope.stops[i][1] : T.microscope.bandStop[1]; lens.classList.toggle('band', i === 3); };
  setStop(0);
  const glass = $('#lens .glass'); let cutting = false; const cut = (e: PointerEvent) => { const r = glass.getBoundingClientRect(); cmp.value = String(clamp((e.clientX - r.left) / r.width) * 100); cmp.oninput!(e as any); };
  glass.addEventListener('pointerdown', e => { if (stop === 3) return; cutting = true; glass.setPointerCapture(e.pointerId); cut(e); }); glass.addEventListener('pointermove', e => { if (cutting) cut(e); }); glass.addEventListener('pointerup', () => cutting = false);

  // --- the prediction, drawn on the wing ---
  const chart = $('#chart'), svg = $<SVGSVGElement>('#chart svg'), gain = $('#gain'), bar = $('#gainbar'), D = P.peak_lift_to_drag as Record<string, Record<string, number>>; let re = 're_50000', airNow = 1, pick = 2, xs = [0, 0, 0, 0, 0], dirtyChart = true, shownY: Record<string, number> = {};
  const G = [[0, 0], [4.3, 0.6], [20.1, 5.2]], SAY = [[T.prediction.none, T.prediction.none], ['about 4 %', '0.6 %'], ['up to 20 %', 'up to 5.2 %']];
  const setGain = () => { const r = re === 're_50000' ? 0 : 1; gain.textContent = SAY[airNow][r]; bar.style.setProperty('--g', String(G[airNow][r] / 20.1)); chart.classList.toggle('dim', airNow !== 1); app.dirty = dirtyChart = true; };
  $$<HTMLInputElement>('input[name=re]').forEach(i => i.onchange = () => { re = i.value; setGain(); }); $$<HTMLInputElement>('input[name=air]').forEach(i => i.onchange = () => { airNow = +i.value; setGain(); }); setGain();
  const PL = ['5', '20', '30', '40', '50'];
  function drawChart(w: number, h: number, left: number, right: number, dt: number) {
    const small = w < 700, lo = re === 're_50000' ? 24 : 33, hi = re === 're_50000' ? 27 : 36.5, top = 34, bot = h - 34, Y = (v: number) => bot - (v - lo) / (hi - lo) * (bot - top);
    const v: Record<string, number> = {}; let moving = false; for (const k in D) { const want = Y(D[k][re]), was = shownY[k] ?? bot; v[k] = shownY[k] = Math.abs(want - was) < 0.4 || app.paused ? want : (moving = true, was + (want - was) * Math.min(1, dt * 7)); }
    const grid = Array.from({ length: Math.floor(hi - lo) + 1 }, (_, i) => lo + i).map(n => `<line x1="${left}" x2="${right}" y1="${Y(n)}" y2="${Y(n)}" class="g"/><text x="${left - 10}" y="${Y(n) + 4}" class="n" text-anchor="end">${n}</text>`).join('');
    const flat = (k: string, label: string, cls: string, dy: number) => `<line x1="${left}" x2="${right}" y1="${v[k]}" y2="${v[k]}" class="${cls}"/><text x="${right}" y="${v[k] + dy}" text-anchor="end" class="t">${label} ${D[k][re].toFixed(1)}</text>`;
    const lineEnd = Y(D.bare[re]);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = grid + `<text x="${small ? 20 : left}" y="14" class="t">${T.prediction.axisY}</text>` + flat('bare', T.prediction.bare, 'bare', -8) + flat('W2', T.prediction.w2, 'w2', -8)
      + `<polyline class="curve" points="${PL.map((k, i) => `${xs[i]},${v[k]}`).join(' ')}"/>`
      + PL.map((k, i) => `<g class="pt${i === pick ? ' on' : ''}"><line x1="${xs[i]}" x2="${xs[i]}" y1="${v[k] + 8}" y2="${h}" class="drop"/><path d="${teeth(xs[i], v[k], (i === pick ? 34 : 22) * (small ? 0.72 : 1), i === pick ? 4 : 3)}" fill="${RUST}"/><text x="${xs[i]}" y="${v[k] - (i === pick ? 18 : 13)}" text-anchor="middle" class="${i === pick ? 'v' : 'vs'}">${D[k][re].toFixed(1)}</text><text x="${xs[i]}" y="${h - 12}" text-anchor="middle" class="n k">${k}${small ? '' : ' %'}</text></g>`).join('');
    void lineEnd; return moving;
  }
  const hits = document.createElement('div'); hits.className = 'hits'; hits.setAttribute('role', 'group'); hits.setAttribute('aria-label', T.prediction.axisX); chart.append(hits);
  PL.forEach((k, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Band at ${k} %`); b.onclick = b.onmouseenter = b.onfocus = () => { pick = i; app.dirty = dirtyChart = true; hits.childNodes.forEach((n, j) => (n as HTMLElement).setAttribute('aria-pressed', String(j === i))); }; hits.append(b); });
  let lastT = performance.now();

  // --- the rake and its trace ---
  const rake = $<HTMLInputElement>('#rake'), trace = $<SVGSVGElement>('#trace'); let rakeUser: number | null = null, swept = 0, lastWakeY = -1;
  rake.oninput = () => { rakeUser = +rake.value / 100; app.dirty = true; };
  const deficit = (u: number) => { const d = (u - 0.5) / 0.115; return 0.62 * Math.exp(-d * d) + 0.012 * Math.sin(u * 61) + 0.008 * Math.sin(u * 23 + 2); };
  function drawTrace(u: number) {
    const w = trace.clientWidth || 300, h = trace.clientHeight || 220, L = 12, R = w - 12, top = 46, bot = h - 30, X = (q: number) => L + (R - L) * q, Y = (q: number) => top + (bot - top) * deficit(q) * 1.25; swept = Math.max(swept, u); trace.setAttribute('viewBox', `0 0 ${w} ${h}`);
    let d = ''; const n = 140; for (let i = 0; i <= n * swept; i++) d += `${i ? 'L' : 'M'}${X(i / n).toFixed(1)} ${Y(i / n).toFixed(1)}`;
    trace.innerHTML = `<text x="${L}" y="18" class="t">${T.tunnel.b.axis}</text><line x1="${L}" x2="${R}" y1="${top}" y2="${top}" class="g dash"/><path d="${d}L${X(swept)} ${top}L${L} ${top}Z" class="fill"/><path d="${d}" class="curve"/><line x1="${X(u)}" x2="${X(u)}" y1="${top - 8}" y2="${bot}" class="g"/><circle cx="${X(u)}" cy="${Y(u)}" r="6" class="dot"/>${swept > 0.62 ? `<text x="${X(0.5)}" y="${bot + 20}" text-anchor="middle" class="t">${T.tunnel.b.dip}</text>` : ''}`;
  }

  // --- when does a difference count? ---
  const ruleSvg = $<SVGSVGElement>('#ruleSvg'), gap = $<HTMLInputElement>('#gap'), scat = $<HTMLInputElement>('#scat'), verdict = $('#verdict');
  function drawRule() {
    const w = ruleSvg.clientWidth || 600, h = 250, u = w / 200, g = +gap.value * 0.9, s = +scat.value * 0.55, a = 100 - g / 2, b = 100 + g / 2, need = 2 * Math.SQRT2 * s * 0.5 * Math.SQRT2, ok = g > need, y1 = 92, y2 = 92;
    // two repeats per set, each s apart: the scatter of a pair is s/sqrt(2)
    const sd = s / Math.SQRT2, req = 2 * Math.SQRT2 * sd; void need; const yes = g > req, X = (v: number) => v * u;
    ruleSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const ring = (x: number, y: number, set: string) => set === 'a' ? `<circle cx="${X(x)}" cy="${y}" r="11" class="pa" data-set="a"/>` : `<path d="${teeth(X(x), y, 28, 3)}" fill="${RUST}" data-set="b"/>`;
    ruleSvg.innerHTML = `<line x1="0" x2="${w}" y1="124" y2="124" class="g"/>` + ring(a - s / 2, y1, 'a') + ring(a + s / 2, y1, 'a') + ring(b - s / 2, y2, 'b') + ring(b + s / 2, y2, 'b')
      + `<text x="${clamp(X(a), 84, w - 250)}" y="44" text-anchor="middle" class="t">${T.tunnel.c.setA}</text><text x="${clamp(X(b), 250, w - 78)}" y="${Math.abs(X(b) - X(a)) < 175 ? 22 : 44}" text-anchor="middle" class="t">${T.tunnel.c.setB}</text>`
      + `<path d="M${X(a)} 140v14H${X(b)}v-14" class="br"/><text x="${X(100)}" y="172" text-anchor="middle" class="t">difference</text><rect x="${X(100 - req / 2)}" y="194" width="${X(req)}" height="12" class="${yes ? 'needok' : 'need'}"/><text x="${X(100)}" y="228" text-anchor="middle" class="t">2√2 × scatter, ${T.tunnel.c.need}</text>`; void ok;
    const t = yes ? T.tunnel.c.yes : T.tunnel.c.no; if (verdict.textContent !== t) verdict.textContent = t; verdict.classList.toggle('yes', yes);
  }
  gap.oninput = scat.oninput = drawRule; drawRule(); let pull: { x: number; v: number; set: string } | null = null; ruleSvg.style.touchAction = 'pan-y';
  ruleSvg.addEventListener('pointerdown', e => { const r = ruleSvg.getBoundingClientRect(); pull = { x: e.clientX, v: +gap.value, set: e.clientX < r.left + r.width / 2 ? 'a' : 'b' }; ruleSvg.setPointerCapture(e.pointerId); }); ruleSvg.addEventListener('pointermove', e => { if (!pull) return; const d = (e.clientX - pull.x) / ruleSvg.clientWidth * 200 * 2 / 0.9; gap.value = String(pull.v + (pull.set === 'a' ? -d : d)); drawRule(); }); for (const n of ['pointerup', 'pointercancel']) ruleSvg.addEventListener(n, () => pull = null);

  // --- Shaurya's curve ---
  const curve = $<SVGSVGElement>('#curve'), C = P.curves['50000'] as Record<string, number[][]>;
  function drawCurve(q: number) {
    const w = curve.clientWidth || 600, h = curve.clientHeight || 380, small = w < 500, L = 34, R = w - 14, top = 40, bot = h - 40, X = (a: number) => L + (R - L) * a / 10, Y = (v: number) => bot - (bot - top) * v / 28; curve.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const upto = 0.4 + 9.6 * clamp(q * 1.25), line = (k: string) => { const p = C[k].filter(d => d[0] >= 0 && d[0] <= 10 && d[1] >= 0), o: string[] = []; for (const d of p) { if (d[0] > upto) break; o.push(`${X(d[0]).toFixed(1)},${Y(d[1]).toFixed(1)}`); } return o.join(' '); };
    curve.innerHTML = [0, 5, 10, 15, 20, 25].map(v => `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" class="n">${v}</text>`).join('') + [0, 2, 4, 6, 8, 10].map(a => `<text x="${X(a)}" y="${bot + 22}" text-anchor="middle" class="n">${a}°</text>`).join('')
      + `<text x="0" y="16" class="t">${small ? T.team.curve.replace(', at', ',').split(',')[0] + ', Re 50,000' : T.team.curve}</text><polyline points="${line('bare')}" class="cbare"/><polyline points="${line('30')}" class="cband"/><g><line x1="${R - 150}" x2="${R - 122}" y1="${bot - 46}" y2="${bot - 46}" class="cband"/><text x="${R - 114}" y="${bot - 41}" class="t">${T.team.curveBand}</text><line x1="${R - 150}" x2="${R - 122}" y1="${bot - 22}" y2="${bot - 22}" class="cbare"/><text x="${R - 114}" y="${bot - 17}" class="t">${T.team.curveBare}</text></g>`;
  }

  // --- photos that dissolve into the 3D, and the click-to-load video ---
  const slots = document.querySelector<HTMLElement>('.slots'), match = $('#matchPhoto'); const video = document.querySelector<HTMLButtonElement>('#video');
  if (video) video.onclick = () => { const id = /(?:v=|be\/|embed\/|shorts\/)([\w-]{11})/.exec(video.dataset.video ?? '')?.[1]; if (!id) return; const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`; f.allow = 'autoplay; fullscreen'; f.title = T.who.videoH; video.replaceWith(f); };
  const tp = document.querySelector<HTMLElement>('#tunnelPhoto'), tunWords = $('[data-beat=tun1] .words'); let depth: import('./depth').Depth | undefined; if (tp) import('./depth').then(m => m.Depth.make(tp).then(d => { depth = d; app.dirty = true; }));

  return {
    /** Which of the team's photos the 3D camera is standing in for, and where that photo lies on the screen. */
    photo(y: number) { if (!tp || y < span('tun1').top - env.vh()) return { fov: 66.03, w: 1536, h: 2048 }; const st = getComputedStyle(tp.querySelector('img')!).objectPosition.split(' ').map(v => parseFloat(v) / 100); return { ...TUNNEL, rect: cover(TUNNEL, tp.offsetLeft, tp.offsetTop, tp.offsetWidth, tp.offsetHeight, st[0], st[1], depth ? 1.05 + 0.05 * (app.still ? 0.5 : at('tun1', y)) : 1) }; },
    override(s: State, y: number) {
      if (app.beat === 'fit2') { const q = at('fit2', y); if (q < 0.62) s.roll = app.still ? s.roll : rollOut(q / 0.62); }
      if (app.beat === 'peel' || peelShown > 0) { const k = clamp(1 - Math.abs(y - (span('peel').top + span('peel').end) / 2) / (env.vh() * 1.1)), p = +peel.value / 100 * smooth(0, 0.35, k); peelShown = p; if (near('peel', y)) { s.peel = Math.max(s.peel, p); s.lift += 60 * smooth(0.92, 1, p); s.band *= 1 - smooth(0.96, 1, p); s.cling = Math.min(s.cling, 1 - smooth(0.12, 0.62, p)); } }
      if (near('mic', y)) { s.rough = smooth(0.2, 0.8, 1 - +cmp.value / 100) * (at('mic', y) < 0.72 ? 1 : 0); }
      if (near('pred', y) && y < span('pred').end + env.vh() * 0.4 && s.day < 0.5) s.bX = [6, 24, 36, 48, 60][pick], s.band = 1;
      if (rakeUser !== null && near('wake', y)) s.rakeY = -92 + 184 * rakeUser;
    },
    after(w: World | undefined, s: State | undefined, y: number) {
      const now = performance.now(), dt = Math.min((now - lastT) / 1000, 0.05); lastT = now; const vw = env.vw(), vh = env.vh(), tall = vw < 821;
      if (near('hop', y)) { const q = at('hop', y), i = clamp(Math.round((q - 0.09) / 0.22), 0, 4); if (i !== hopNow) { hopNow = i; hops.forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); } }
      if (near('match', y)) match.style.opacity = String(s ? s.photo : 1);
      if (tp && near('tun1', y)) { const q = at('tun1', y); tp.style.opacity = String(s ? s.photo : smooth(0.5, 0.62, q)); tunWords.style.opacity = String(1 - smooth(0.34, 0.46, q)); }
      if (near('mic', y)) {
        const q = at('mic', y), i = q < 0.24 ? 0 : q < 0.47 ? 1 : q < 0.72 ? 2 : 3; setStop(i);
        const X = [18, 48, 84, 60], e = q < 0.2 ? 0 : q < 0.28 ? smooth(0.2, 0.28, q) : q < 0.43 ? 1 : q < 0.51 ? 1 + smooth(0.43, 0.51, q) : q < 0.68 ? 2 : q < 0.76 ? 2 + smooth(0.68, 0.76, q) : 3, a = Math.floor(Math.min(e, 2.999)), mm = X[a] + (X[a + 1] - X[a]) * (e - a);
        const p = w ? w.project(mm, 7, 320) : { x: still(MIC0 + (MIC1 - MIC0) * mm / 118), y: vh * 0.55 }, r = lens.offsetWidth / 2, m = tall ? 40 : 12; lens.style.transform = tall && vw <= 820 ? `translate(${vw / 2 - r}px,${micWords.getBoundingClientRect().bottom - micStage.getBoundingClientRect().top + 12}px)` : `translate(${clamp(p.x, r + m, vw - r - m) - r}px,${p.y - (tall ? 170 : lens.offsetWidth / 2)}px)`; lens.style.setProperty('--dot', `${p.x - clamp(p.x, r + 12, vw - r - 12)}px`); lens.style.setProperty('--turn', `${(q - 0.5) * 6}deg`);
      }
      if (near('pred', y)) {
        const r = svg.getBoundingClientRect(), le = w ? w.project(0, 0, 640).x : still(LE), te = w ? w.project(118, 0, 640).x : still(TE); const nx = PL.map(k => (w ? w.project([6, 24, 36, 48, 60][PL.indexOf(k)] + 2.75, 0, 640).x : le + (te - le) * (+k + 2) / 100) - r.left);
        if (nx.some((x, i) => Math.abs(x - xs[i]) > 0.3)) { xs = nx; dirtyChart = true; hits.childNodes.forEach((b, i) => (b as HTMLElement).style.left = xs[i] + 'px'); }
        if (dirtyChart) dirtyChart = drawChart(r.width, r.height, Math.max(le - r.left, 30), te - r.left, dt);
      }
      if (near('wake', y)) { const u = rakeUser ?? clamp((at('wake', y) - 0.12) / 0.78); if (rakeUser === null) rake.value = String(u * 100); if (Math.abs(u - lastWakeY) > 0.001) { lastWakeY = u; if (u < 0.01) swept = 0; drawTrace(app.still ? 1 : u); } } else if (rakeUser !== null) { rakeUser = null; swept = 0; }
      if (near('team3', y)) drawCurve(app.still ? 1 : at('team3', y));
      if (slots && near('results', y)) { const box = slots.getBoundingClientRect(); [6, 24, 36, 48, 60].forEach((mm, i) => (slots.children[i] as HTMLElement).style.setProperty('--sx', (w ? w.project(mm + 2.75, 0, 640).x : still(LE + (TE - LE) * (mm + 2.75) / 118)) + 'px')); slots.style.setProperty('--sh', Math.max(40, (w ? w.project(36, 8, 640).y : (() => { const q = slots.closest('.beat')?.querySelector('.poster')?.getBoundingClientRect(); return q ? q.top + q.height * 0.71 : vh * 0.7; })()) - 6 - box.top) + 'px'); }
      if (near('trust', y) && !ruleSvg.innerHTML) drawRule();
      if (depth && near('tun1', y)) depth.frame(at('tun1', y), clamp(1 - Math.abs(y - span('tun1').top) / vh), app.still);
    },
    resize() { dirtyChart = true; lastWakeY = -1; if (ruleSvg.innerHTML) drawRule(); },
  };
}
