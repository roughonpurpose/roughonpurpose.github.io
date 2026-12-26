// The phone version. One idea per screen: the 3D plays in the top part, a sentence sits at the bottom, and your thumb does the work.
import { World, TUNNEL, cover, type Photo } from './engine/world'; import { KEYS, inTunnel, rollOut, cascade, type State } from './engine/choreo'; import { Governor } from './engine/quality';
import { content as T } from '../content'; import P from './data/predictions.json';

const $ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<E>(s)!, $$ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<E>(s)];
const root = document.documentElement, box = $('#text'), calm = matchMedia('(prefers-reduced-motion: reduce)'), F = T.phone;
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b), smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* not every phone can */ } };
const mix = (a: State, b: State, t: number): State => { const o = {} as any; for (const k in a) o[k] = (a as any)[k] + ((b as any)[k] - (a as any)[k]) * t; return o; };
const PLACES = [6, 24, 36, 48, 60], PCT = ['5', '20', '30', '40', '50'], RUST = 'var(--band)';

// ---------- camera positions, borrowed from the laptop journey and reframed for a tall screen ----------
const tall = cascade(true), D = (b: string, q: number, extra: Partial<State> = {}): State => {
  const r = KEYS.flatMap((k, i) => k.b !== b ? [] : k.q === undefined ? [{ q: 0, i }, { q: 1, i }] : [{ q: k.q, i }]); let n = 0; while (n < r.length - 1 && r[n + 1].q <= q) n++;
  const a = r[n], z = r[Math.min(n + 1, r.length - 1)], t = z.q > a.q ? smooth(a.q, z.q, q) : 0; return { ...mix(tall[a.i], tall[z.i], t), ...extra };
};
const side: Partial<State> = { oy: -0.17, ox: 0, pz: 436, smoke: 0.55, skin: 0.72, focus: 1 };

// ---------- what you can touch ----------
const val: Record<string, number> = {}, used: Record<string, boolean> = {}, input = (id: string) => $<HTMLInputElement>('#' + id);
let dirty = true, paused = calm.matches, still = calm.matches; const on: Record<string, (v: number) => void> = {};
function set(id: string, v: number, user = false) { const i = input(id); i.value = String(v); val[id] = +i.value; if (user && !used[id]) { used[id] = true; i.closest('.card')?.querySelector('.hint')?.classList.add('done'); } on[id]?.(val[id]); dirty = true; }
for (const el of $$('[data-pad]')) {
  const id = el.dataset.pad!, i = input(id), lo = +i.min, hi = +i.max; val[id] = +i.value; i.addEventListener('input', () => set(id, +i.value, true)); let g: { x: number; v: number } | null = null;
  const follow = id === 'cut' || id === 'rake' || id === 'pick', gain = id === 'place' ? 1.6 : 1.25, at = (e: PointerEvent) => { const r = el.getBoundingClientRect(), f = (e.clientX - r.left) / r.width; if (id === 'pick') { let best = 0; xs.forEach((x, k) => { if (Math.abs(x - e.clientX) < Math.abs(xs[best] - e.clientX)) best = k; }); return best; } return lo + (hi - lo) * (id === 'rake' ? clamp((f - 0.08) / 0.84) : f); };
  el.addEventListener('pointerdown', e => { g = { x: e.clientX, v: val[id] }; if (follow) set(id, at(e), true); });
  el.addEventListener('pointermove', e => { if (!g || (e.pointerType === 'mouse' && !e.buttons)) return; if (!follow && Math.abs(e.clientX - g.x) < 5) return; if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId); set(id, follow ? at(e) : clamp(g.v + (e.clientX - g.x) / el.clientWidth * (hi - lo) * gain, lo, hi), true); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => g = null);
}
const press = (name: string, i: number) => $$(`[data-${name}]`).forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
const chips = (name: string, fn: (i: number) => void) => $$<HTMLButtonElement>(`[data-${name}]`).forEach((b, i) => b.onclick = () => { press(name, i); fn(i); buzz(); dirty = true; });

on.tilt = v => { $('#deg').textContent = v.toFixed(1) + '°'; };
// hold: the band goes on while you press. A quick tap, Enter or Space leaves it there.
const hold = $<HTMLButtonElement>('#hold'); let banded = false, onAmt = 0, downAt = 0, latched = false;
const setBand = (b: boolean) => { if (b === banded) return; banded = b; hold.setAttribute('aria-pressed', String(b)); $('span', hold).textContent = F.hold.button[+b]; $('#holdText').textContent = F.hold.p[+b]; $('#band h2').textContent = F.hold.h[+b]; hold.classList.toggle('on', b); used.hold = true; buzz(b ? 14 : 6); dirty = true; };
hold.addEventListener('pointerdown', e => { hold.setPointerCapture(e.pointerId); downAt = performance.now(); latched = banded; setBand(true); });
hold.addEventListener('pointerup', () => { if (performance.now() - downAt < 260) { if (latched) setBand(false); } else setBand(false); }); hold.addEventListener('pointercancel', () => setBand(false));
hold.addEventListener('click', e => { if (e.detail === 0) setBand(!banded); }); hold.addEventListener('contextmenu', e => e.preventDefault());
// four steps, played like a story
const STEP = [4.2, 8.2, 4.2, 4.2]; let step = 0, stepT = 0; const segs = $$('[data-fit]'), steps = $$('.steps p'); const setStep = (i: number) => { step = clamp(i, 0, 3); stepT = 0; segs.forEach((s, k) => s.classList.toggle('past', k < step)); steps.forEach((s, k) => s.classList.toggle('on', k === step)); dirty = true; };
segs.forEach((s, i) => (s as HTMLButtonElement).onclick = () => setStep(i)); $('#fitNext').onclick = () => { setStep((step + 1) % 4); buzz(); };
// five places
let hopFrom = 36, hopT = 1; on.place = v => { press('place', v); $('#mm').textContent = PLACES[v] + ' mm'; hopFrom = bandNow; hopT = 0; if (used.place) buzz(); }; chips('place', i => set('place', i, true)); let bandNow = 36;
// microscope
const scope = $('#scope'), shots = $$('.shot', scope); on.cut = v => scope.style.setProperty('--cut', v + '%'); on.cut(50);
chips('stop', i => { shots.forEach((s, k) => s.classList.toggle('on', k === i)); scope.classList.toggle('isteeth', i === 3); $('#stopText').textContent = i < 3 ? T.microscope.stops[i][1] : T.microscope.bandStop[1]; });
// prediction
const dots = $<SVGSVGElement>('#dots'), peak = P.peak_lift_to_drag as Record<string, Record<string, number>>; let re = 're_50000', xs = [80, 130, 170, 200, 230], wingY = 300, ease5: Record<string, number> = {};
on.pick = v => { $('#score').textContent = peak[PCT[v]][re].toFixed(1); $('#scoreAt').textContent = `${F.pred.at} ${PCT[v]} %`; if (used.pick) buzz(); };
chips('re', i => { re = i ? 're_100000' : 're_50000'; $('#gain').textContent = i ? '0.6 %' : 'about 4 %'; on.pick(val.pick); });
const teeth = (x: number, y: number, w: number, n = 4) => { const s = w / n; let d = `M${x - w / 2} ${y + 8}V${y}`; for (let i = 0; i < n; i++) d += `L${x - w / 2 + s * (i + .5)} ${y - s / 2}L${x - w / 2 + s * (i + 1)} ${y}`; return d + `V${y + 8}Z`; };
function drawDots(dt: number) {
  const r = dots.getBoundingClientRect(), w = r.width, h = Math.max(wingY - r.top, 120), lo = re === 're_50000' ? 24 : 33, hi = re === 're_50000' ? 26.6 : 36.2, Y = (v: number) => h - 34 - (v - lo) / (hi - lo) * (h - 74); let moving = false;
  const y: Record<string, number> = {}; for (const k in peak) { const want = Y(peak[k][re]), was = ease5[k] ?? h; y[k] = ease5[k] = still || Math.abs(want - was) < 0.4 ? want : (moving = true, was + (want - was) * Math.min(1, dt * 7)); }
  const line = (k: string, t: string, cls: string, dy: number) => `<line x1="20" x2="${w - 26}" y1="${y[k]}" y2="${y[k]}" class="${cls}"/><text x="20" y="${y[k] + dy}">${t} ${peak[k][re].toFixed(1)}</text>`;
  dots.setAttribute('viewBox', `0 0 ${w} ${r.height}`); dots.innerHTML = line('bare', 'No band', 'bare', -8) + line('W2', T.prediction.w2, 'w2', 17) + PCT.map((k, i) => { const X = xs[i] - r.left, me = i === val.pick; return `<line x1="${X}" x2="${X}" y1="${y[k] + 8}" y2="${h}" class="${me ? 'drop on' : 'drop'}"/><path d="${teeth(X, y[k], me ? 34 : 20, me ? 4 : 3)}" fill="${RUST}"/>`; }).join(''); return moving;
}
// the wake
const trace = $<SVGSVGElement>('#trace'); let swept = 0; const deficit = (u: number) => { const d = (u - 0.5) / 0.115; return 0.62 * Math.exp(-d * d) + 0.012 * Math.sin(u * 61) + 0.008 * Math.sin(u * 23 + 2); };
on.rake = () => { const u = val.rake / 100, w = trace.clientWidth || 340, h = trace.clientHeight || 110, X = (q: number) => 20 + (w - 40) * q, Y = (q: number) => 34 + (h - 62) * deficit(q) * 1.45; swept = Math.max(swept, u); let d = ''; for (let i = 0; i <= 120 * swept; i++) d += `${i ? 'L' : 'M'}${X(i / 120).toFixed(1)} ${Y(i / 120).toFixed(1)}`;
  trace.setAttribute('viewBox', `0 0 ${w} ${h}`); trace.innerHTML = `<text x="20" y="16">${T.tunnel.b.axis}</text><line x1="20" x2="${w - 20}" y1="34" y2="34" class="g"/><path d="${d}L${X(swept)} 34L20 34Z" class="fill"/><path d="${d}" class="curve"/><circle cx="${X(u)}" cy="${Y(u)}" r="6"/>${swept > 0.62 ? `<text x="${X(0.5)}" y="${h - 4}" text-anchor="middle">${T.tunnel.b.dip}</text>` : ''}`; };
// when does a difference count?
const rule = $<SVGSVGElement>('#rule2'), gap = $<HTMLInputElement>('#gap'), scat = $<HTMLInputElement>('#scat'), verdict = $('#verdict');
function drawRule() {
  const w = rule.clientWidth || 340, h = 170, k = w / 200, g = +gap.value * 0.9, s = +scat.value * 0.55, a = 100 - g / 2, b = 100 + g / 2, need = 2 * s, yes = g > need, X = (v: number) => v * k; rule.setAttribute('viewBox', `0 0 ${w} ${h}`); // two repeats s apart scatter by s/√2, so 2√2 times that is 2s
  const ring = (x: number) => `<circle cx="${X(x)}" cy="44" r="10" class="ring"/>`, tooth = (x: number) => `<path d="${teeth(X(x), 42, 26, 3)}" fill="${RUST}"/>`, near = X(b) - X(a) < 170;
  rule.innerHTML = `<text x="${clamp(X(a), 76, w - 76)}" y="${near ? 12 : 22}" text-anchor="middle">${T.tunnel.c.setA}</text><text x="${clamp(X(b), 76, w - 76)}" y="${near ? 76 : 22}" text-anchor="middle">${T.tunnel.c.setB}</text>${ring(a - s / 2)}${ring(a + s / 2)}${tooth(b - s / 2)}${tooth(b + s / 2)}<path d="M${X(a)} 90v10H${X(b)}v-10" class="br"/><text x="${X(100)}" y="117" text-anchor="middle">difference</text><rect x="${X(100 - need / 2)}" y="132" width="${X(need)}" height="11" class="${yes ? 'met' : 'need'}"/><text x="${X(100)}" y="162" text-anchor="middle">2√2 × scatter, ${T.tunnel.c.need}</text>`;
  const t = yes ? T.tunnel.c.yes : T.tunnel.c.no; if (verdict.textContent !== t) { if (verdict.textContent) buzz(12); verdict.textContent = t; } verdict.classList.toggle('yes', yes);
}
gap.oninput = scat.oninput = drawRule;
// three people
let who = 0, whoFrom = 0, whoT = 1; const people = $$('.people .one'); chips('who', i => { if (i === who) return; whoFrom = who; who = i; whoT = 0; people.forEach((x, k) => x.classList.toggle('on', k === i)); $('#team').classList.toggle('showcurve', i === 2); });
const curve = $<SVGSVGElement>('#curve2'), C = P.curves['50000'] as Record<string, number[][]>;
function drawCurve(q: number) {
  const w = curve.clientWidth || 350, h = curve.clientHeight || 250, L = 30, R = w - 8, top = 34, bot = h - 26, X = (a: number) => L + (R - L) * a / 10, Y = (v: number) => bot - (bot - top) * v / 28, upto = 0.4 + 9.6 * q, line = (k: string) => C[k].filter(d => d[0] >= 0 && d[0] <= Math.min(upto, 10) && d[1] >= 0).map(d => `${X(d[0]).toFixed(1)},${Y(d[1]).toFixed(1)}`).join(' '); curve.setAttribute('viewBox', `0 0 ${w} ${h}`);
  curve.innerHTML = [0, 10, 20].map(v => `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('') + [0, 5, 10].map(a => `<text x="${X(a)}" y="${bot + 20}" text-anchor="${a === 10 ? 'end' : 'middle'}">${a}°</text>`).join('') + `<text x="0" y="14">Lift-to-drag against wing angle, Re 50,000</text><polyline points="${line('bare')}" class="cbare"/><polyline points="${line('30')}" class="cband"/><path d="M${R - 140} ${bot - 42}h26" class="cband"/><text x="${R - 106}" y="${bot - 38}">${T.team.curveBand}</text><path d="M${R - 140} ${bot - 20}h26" class="cbare"/><text x="${R - 106}" y="${bot - 16}">${T.team.curveBare}</text>`;
}

// ---------- the picture for each screen. t is how long you have been looking at it, in seconds. ----------
const LOW: Record<string, number> = { open: 0.24, prediction: 0.32, results: 0.2, wake: 0.12 }; /* how far down the 3D sits when the phone is sideways */ let hoverNow = 0; const strip = D('band0', 0.5), fits = ['fit1', 'fit2', 'fit3', 'fit4'];
const scene: Record<string, (t: number) => State> = {
  open: () => D('hero', 0, { oy: 0.075, pz: 600, ptr: 1, angle: val.tilt }),
  bubble: t => D('cling', 0, { ...side, pz: 620 - 184 * smooth(0, 3, t), band: 0, bubble: smooth(0.2, 2.4, t), angle: 4 }),
  band: () => { const p = 1 - onAmt; return D('cling', 0, { ...side, pz: 424, bubble: 1, band: 1 - smooth(0.96, 1, p), peel: p, lift: 60 * smooth(0.92, 1, p), cling: 1 - smooth(0.12, 0.62, p), bX: 36, roll: 620, press: 900, hover: 0, slide: 0, angle: 4 }); },
  strip: t => ({ ...strip, oy: -0.08, ox: -0.22, roll: 100 + 46 * smooth(0, 5, t), px: strip.px + 10 * Math.sin(t * 0.35) }),
  fit: () => { const up = { oy: -0.05 }; if (still) return D(fits[step], 1, up); if (step !== 1) return D(fits[step], smooth(0, 1.7, stepT), up);
    return { ...mix(mix(D('fit2', 0, up), D('fit2', 0.62, up), smooth(0, 5.4, stepT)), D('fit2', 1, up), smooth(5.3, 6.6, stepT)), roll: rollOut(stepT / 5.4) }; }, // the strip rolls out slowly, then slides up to the gauge
  places: () => D('hop', 0.5, { oy: -0.2, ox: -0.03, px: -222, py: 281, pz: 610, bX: bandNow, hover: hoverNow, press: hoverNow > 0.5 ? 0 : 900, band: 1 }),
  one: t => D('ghosts', 0.12 + 0.8 * smooth(0.7, 3.6, t), { oy: -0.24 }),
  inside: () => D('explode', 0.75, { oy: -0.17, ox: -0.05, px: -416, py: 389, pz: 854, explode: val.open3d / 100, spar: 96 * val.open3d / 100, floor: -7.4 - 32.6 * val.open3d / 100, tops: 1, wing: 1 }),
  prediction: () => D('pred', 0.5, { oy: -0.035, px: 41, tx: 41, pz: 646, bX: PLACES[val.pick], band: 1 }),
  wake: () => D('wake', 0.5, { oy: -0.1, rakeY: -92 + 1.84 * val.rake }),
  tunnel: () => D('tun1', 0, { oy: -0.15 }),
  fitcheck: t => ({ ...D('tun1', 0), ...inTunnel, tunnel: 0.45 * (1 - smooth(0.5, 1.6, t)) }),
  results: () => D('results', 0.5, { oy: -0.08, band: 0 }),
  team: () => { const g = [D('team1', 0.5, { oy: -0.17 }), D('team2', 0.6, { oy: -0.16 }), D('team3', 0.5, { oy: -0.02, wing: 0 })]; return whoT >= 1 ? g[who] : mix(g[whoFrom], g[who], smooth(0, 1, whoT)); },
  kit: t => D('kit', 0.7 * smooth(0, 2.2, t + 0.25), { oy: -0.25, px: -560, py: 1040, pz: 6, tx: 44, tz: 6 }),
  thanks: () => D('end', 0.5, { oy: -0.13 }),
};
/** Still pictures of these same screens, for phones without WebGL. Made by scripts/phone-stills.mjs. FLAT is where the band positions fall in them. */
const FLAT = { x: [0.182, 0.359, 0.478, 0.596, 0.715], y: 0.43 }, variant: Record<string, () => number> = { band: () => +banded, fit: () => step, places: () => val.place, team: () => who };
const flatPic = (el: HTMLElement, id: string) => { if (!scene[id] || id === 'fitcheck') return; const n = `./img/phone/${id}${variant[id] ? '-' + variant[id]() : ''}.webp`; if (el.dataset.pic !== n && Math.abs(el.getBoundingClientRect().top) < H * 1.5) { el.dataset.pic = n; el.style.backgroundImage = `url(${n})`; } };
/** The tunnel photo comes up through the 3D wing once you arrive, and gives way to it again as you leave. */
const shot = document.querySelector<HTMLElement>('.photo-all .pic'), shotTag = shot?.parentElement?.querySelector('.tag'); let shown = -1;
const tunnelPhoto = (): Photo | undefined => { if (!shot) return; const [ax, ay] = getComputedStyle(shot.firstElementChild!).objectPosition.split(' ').map(v => parseFloat(v) / 100); return { ...TUNNEL, rect: cover(TUNNEL, shot.offsetLeft, shot.offsetTop, shot.offsetWidth, shot.offsetHeight, ax, ay) }; };
const showPhoto = (v: number) => { if (!shot || Math.abs(v - shown) < 0.004) return; shown = v; shot.style.opacity = String(v); shotTag!.textContent = v < 0.5 ? T.ui.cad : T.ui.photo; };
/** Little shows that play by themselves until you take over. */
const demo: Record<string, (t: number) => void> = {
  open: t => set('tilt', 4 + 2.6 * Math.sin(t * 0.9)), inside: t => set('open3d', 100 * smooth(0.5, 2.6, t)), rake: () => { }, microscope: t => { if (t < 4.2) set('cut', 50 + 32 * Math.sin(t * 1.5)); },
  wake: t => set('rake', 100 * smooth(0.5, 5, t)), places: t => { const i = t < 0.9 ? 0 : t < 1.9 ? 1 : 2; if (i !== val.place) set('place', i); }, prediction: t => { const i = t < 0.8 ? 0 : t < 1.5 ? 1 : 2; if (i !== val.pick) set('pick', i); },
};
const knob: Record<string, string> = { open: 'tilt', inside: 'open3d', microscope: 'cut', wake: 'rake', places: 'place', prediction: 'pick' };

// ---------- a slow drag still turns the page. Phones only do that by themselves after a quick flick. ----------
{ let y0 = 0, trail: [number, number][] = []; box.addEventListener('touchstart', () => { y0 = Math.round(box.scrollTop / H) * H; trail = []; }, { passive: true }); box.addEventListener('touchmove', e => { trail.push([e.timeStamp, e.touches[0].clientY]); if (trail.length > 6) trail.shift(); }, { passive: true });
  box.addEventListener('touchend', e => { const d = box.scrollTop - y0, a = trail[0], z = trail[trail.length - 1]; if (!a || Math.abs(d) < H * 0.1 || Math.abs(d) > H * 0.6) return; const v = e.timeStamp - z[0] > 90 ? 0 : (a[1] - z[1]) / Math.max(z[0] - a[0], 1); if (Math.abs(v) < 0.7 && v * d >= 0) box.scrollTo({ top: y0 + Math.sign(d) * H, behavior: still ? 'instant' : 'smooth' }); }, { passive: true }); }

// ---------- frame ----------
const cards = $$('.card').map(el => ({ el, bh: 0, id: el.dataset.card!, body: $('.body', el), full: el.classList.contains('full'), day: el.classList.contains('day') })), clock: Record<string, number> = {}; let H = 1, W = 1, world: World | undefined, last = 0, lastTop = -1, now = -1;
const gov = new Governor(() => { world?.smoke.density(gov.density); world?.resize(W, H, gov.dpr); }), scrim = document.createElement('div'); scrim.id = 'scrim'; box.before(scrim);
const rail = document.createElement('div'); rail.id = 'rail'; rail.setAttribute('aria-hidden', 'true'); rail.innerHTML = cards.map(() => '<i></i>').join('') + '<em></em>'; document.body.append(rail);
const measure = () => { W = box.clientWidth; H = box.clientHeight; for (const c of cards) c.bh = c.body.offsetHeight; world?.resize(W, H, gov.dpr); drawRule(); on.rake(0); dirty = true; };
const settle = (id: string) => { if (id === 'fit') setStep(0); if (id === 'band') { setBand(false); onAmt = 0; } if (id === 'wake') swept = 0; if (knob[id]) used[knob[id]] = false; };
function frame(ms: number) {
  requestAnimationFrame(frame); const raw = (ms - last) / 1000, dt = Math.min(raw, 0.05); last = ms; if (document.visibilityState !== 'visible' || !H) return;
  const top = box.scrollTop, moved = Math.abs(top - lastTop) > 0.4, f = clamp(top / H, 0, cards.length - 1), a = Math.min(Math.floor(f + 0.001), cards.length - 1), b = Math.min(a + 1, cards.length - 1), s = f - a, near = Math.round(f), live = !paused; lastTop = top;
  if (near !== now) { now = near; const c = cards[near]; clock[c.id] ??= 0; $$('i', rail).forEach((x, i) => x.classList.toggle('past', i <= near)); (rail.lastElementChild as HTMLElement).style.setProperty('--at', String(near / (cards.length - 1))); root.dataset.foot = c.day ? 'day' : 'night'; $$('#contents a').forEach(l => (l as HTMLAnchorElement).hash === '#' + c.id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')); if (c.id === 'team' || c.id === 'trust') { drawRule(); } dirty = true; }
  if (moved || dirty) { root.dataset.top = cards[clamp(Math.floor((top + 34) / H), 0, cards.length - 1)].day ? 'day' : 'night'; for (let i = Math.max(a - 1, 0); i <= Math.min(b + 1, cards.length - 1); i++) { const c = cards[i]; if (!c.full) c.el.style.setProperty('--fade', String(clamp(1 - Math.abs(f - i) * 2.4))); } }
  for (const i of new Set([a - 1, a, b, b + 1])) { const c = cards[i]; if (c && Math.abs(f - i) >= 0.995 && clock[c.id]) { clock[c.id] = 0; settle(c.id); } }
  const id = cards[near].id, t = clock[id] = (clock[id] ?? 0) + (live && Math.abs(f - near) < 0.4 ? dt : 0);
  if (world && live && knob[id] && !used[knob[id]] && Math.abs(f - near) < 0.05) demo[id]?.(t);
  const want = banded ? 1 : 0; if (onAmt !== want) { onAmt = still ? want : clamp(onAmt + Math.sign(want - onAmt) * dt * 2.1); dirty = true; }
  if (!world && root.classList.contains('no-webgl')) for (const c of cards) flatPic(c.el, c.id);
  if (hopT < 1) { hopT = still ? 1 : Math.min(1, hopT + dt * 2.6); dirty = true; } bandNow = hopFrom + (PLACES[val.place] - hopFrom) * smooth(0, 1, hopT); hoverNow = hopT < 1 ? 15 * Math.sin(Math.PI * hopT) : 0;
  if (whoT < 1) { whoT = still ? 1 : Math.min(1, whoT + dt * 1.5); dirty = true; }
  if (id === 'fit' && live) { stepT += dt; segs.forEach((g, k) => g.style.setProperty('--p', String(k === step ? clamp(stepT / STEP[step]) : 0))); if (stepT > STEP[step] && step < 3) setStep(step + 1); }
  const A = cards[a], B = cards[b], hidden = (A.full && s < 0.002) || (A.full && B.full) || (id === 'fitcheck' && shown > 0.996);
  if (world && !hidden && (live || moved || dirty)) {
    const time = (c: string) => still ? 99 : clock[c] ?? 0, sa = scene[A.id]?.(time(A.id)), sb = scene[B.id]?.(time(B.id)), st = sa && sb ? mix(sa, sb, still ? Math.round(s) : smooth(0, 1, s)) : (sa ?? sb)!;
    if (st && W > H) { st.fov = 2 * Math.atan(Math.tan(st.fov * Math.PI / 360) * (1.75 - 0.75 * st.pf)) * 180 / Math.PI; st.ox -= 0.25; st.oy = (LOW[A.id] ?? 0.04) + ((LOW[B.id] ?? 0.04) - (LOW[A.id] ?? 0.04)) * s; }
    if (st) { const bh = A.full ? B.bh : B.full ? A.bh : A.bh + (B.bh - A.bh) * s; scrim.style.transform = W > H ? '' : `translateY(${H - bh - 96}px)`; scrim.className = st.day > 0.5 ? 'day' : ''; world.apply(st, live ? dt : -1, st.ptr > 0.5 ? val.tilt : st.angle, st.pf > 0 ? tunnelPhoto() : undefined); world.render(); if (live && ms > 3000) gov.tick(raw); }
  }
  if (Math.abs(f - idx.prediction) < 1) { if (world && scene.prediction) { const nx = PLACES.map(m => world!.project(m + 2.75, 0, 640).x); if (Math.abs(f - idx.prediction) < 0.02) { xs = nx; wingY = world.project(36, 6, 640).y - cards[idx.prediction].el.getBoundingClientRect().top + 0; } } else if (!world) { const k = Math.max(W / 390, H / 664); xs = FLAT.x.map(x => W / 2 + (x - 0.5) * 390 * k); wingY = H / 2 + (FLAT.y - 0.5) * 664 * k; } if (drawDots(dt)) dirty = true; }
  if (id === 'results' && world) { const sl = $$('.slots2 i'); if (sl.length && Math.abs(s) < 0.02) sl.forEach((e, i) => { const q = world!.project(PLACES[i] + 2.75, 6, 640); e.style.left = q.x + 'px'; e.parentElement!.style.height = Math.max(60, q.y - 8) + 'px'; }); }
  if (shot) showPhoto(!world || still ? 1 : smooth(0.4, 2.2, clock.fitcheck ?? 0) * smooth(0.45, 0.04, Math.abs(f - idx.fitcheck)));
  if (id === 'team' && who === 2) drawCurve(still ? 1 : smooth(0, 1, whoT));
  dirty = false;
}
const idx = Object.fromEntries(cards.map((c, i) => [c.id, i])) as Record<string, number>;

// ---------- header, sheets, links ----------
const pause = $('#pause'), menu = $('#menu'), contents = $('#contents'); const setPaused = (x: boolean) => { paused = x; pause.setAttribute('aria-pressed', String(x)); pause.textContent = F.pause[+x]; dirty = true; }; pause.onclick = () => setPaused(!paused); setPaused(paused);
calm.addEventListener('change', () => { still = calm.matches; setPaused(still); });
const openMenu = (x: boolean) => { contents.hidden = !x; menu.setAttribute('aria-expanded', String(x)); }; menu.onclick = () => openMenu(!!contents.hidden); addEventListener('keydown', e => { if (e.key === 'Escape' && !contents.hidden) { openMenu(false); menu.focus(); } });
document.addEventListener('click', e => {
  const t = e.target as Element, a = t.closest<HTMLAnchorElement>('a[href^="#"]'), o = t.closest<HTMLElement>('[data-sheet]');
  if (!contents.hidden && !t.closest('#contents,#menu')) openMenu(false);
  if (o) { const d = $<HTMLDialogElement>('#sheet-' + o.dataset.sheet); d.showModal(); d.scrollTop = 0; } if (t.closest('.close')) t.closest('dialog')!.close(); if (t instanceof HTMLDialogElement) t.close();
  if (a) { const c = document.getElementById(a.hash.slice(1)); if (c?.classList.contains('card')) { e.preventDefault(); openMenu(false); const far = Math.abs(idx[c.id] - now) > 2; box.scrollTo({ top: idx[c.id] * H, behavior: far || still ? 'instant' : 'smooth' }); history.replaceState(null, '', a.hash); c.tabIndex = -1; c.focus({ preventScroll: true }); } }
});
$('#turn').remove(); // this version has a sideways layout of its own

async function start() {
  const canvas = $<HTMLCanvasElement>('#world'), load = $('#load'); measure(); on.place(2); on.pick(2); if (still) { set('open3d', 100); set('rake', 100); } $('#text').tabIndex = -1;
  const flat = (e: unknown) => { console.info('Showing the still version:', (e as Error).message); world = undefined; root.classList.add('no-webgl'); canvas.hidden = true; pause.hidden = true; const n = document.createElement('span'); n.className = 'stillnote'; n.textContent = $('#stillnote').textContent; pause.after(n); set('rake', 100); };
  try {
    if (new URLSearchParams(location.search).has('nowebgl')) throw new Error('WebGL switched off');
    const w = new World(canvas, true); await w.load('./', f => load.style.setProperty('--p', String(f * 100))); world = w; w.smoke.density(gov.density); measure(); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); flat(new Error('the 3D stopped')); });
    setTimeout(async () => { for (const i of $$<HTMLImageElement>('.pic img, .scope img')) { i.loading = 'eager'; await i.decode().catch(() => { }); } for (const c of cards) if (scene[c.id] && world) { dirty = true; await w.warm(scene[c.id](2), true).catch(() => { }); dirty = true; await new Promise(r => setTimeout(r, 90)); } }, 400);
  } catch (e) { flat(e); }
  root.classList.add('ready'); if (location.hash && idx[location.hash.slice(1)]) box.scrollTo({ top: idx[location.hash.slice(1)] * H, behavior: 'instant' });
}
new ResizeObserver(measure).observe(box); document.fonts?.ready.then(() => { dirty = true; });
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) (window as any).aero = { cards: cards.map(c => c.id), go: (id: string, s = 0) => box.scrollTo({ top: (idx[id] + s) * H, behavior: 'instant' }), set, gov, world: () => world, clock, spots: () => ({ x: xs.map(x => x / W), y: wingY / H }) };
requestAnimationFrame(frame); start();
