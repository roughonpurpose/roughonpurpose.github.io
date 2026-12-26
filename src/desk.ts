
import Lenis from 'lenis';
import { World } from './engine/world';
import { KEYS, stateAt, type Key, type State } from './engine/choreo';
import { Governor } from './engine/quality';
import { scenes } from './ui/scenes'; import { content as T } from '../content';

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!, $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches, base = './';
const app = { world: undefined as World | undefined, paused: false, dirty: true, state: undefined as State | undefined, beat: 'hero', aim: 4, user: { peel: 0, rake: null as number | null }, still: still.matches };
export type App = typeof app;

// ---------- scroll ----------
let lenis: Lenis | undefined;
const startLenis = () => { lenis?.destroy(); lenis = app.still ? undefined : new Lenis({ lerp: 0.11, wheelMultiplier: 0.95, anchors: false }); };
const go = (y: number) => lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo(0, y);
startLenis(); still.addEventListener('change', () => { app.still = still.matches; startLenis(); app.dirty = true; });

// ---------- where every row of the choreography sits on the page ----------
const rows: (Key & { q: number })[] = KEYS.flatMap(k => k.q === undefined ? [{ ...k, q: 0 }, { ...k, q: 1 }] : [k as Key & { q: number }]);
// Once results.json is filled in, the wing steps aside for the table.
if (document.querySelector('#results table')) rows.filter(r => r.b === 'results').forEach(r => { r.s = { pz: 1500, ox: 0.25, oy: 0.06 }; r.m = { pz: 980, ox: 0, oy: 0.34, wing: 0, smoke: 0.2 }; });
KEYS.length = 0; KEYS.push(...rows);
interface Span { id: string; top: number; end: number; h: number; el: HTMLElement }
let ui: ReturnType<typeof scenes>;
let words: Record<string, HTMLElement | null> = {};
let spans: Span[] = [], pos: number[] = [], solids: { a: number; b: number; el: HTMLElement }[] = [], tones: { a: number; b: number; day: boolean }[] = [], vh = innerHeight, vw = innerWidth, total = 1;
const off = (el: Element) => el.getBoundingClientRect().top + scrollY;
function measure() {
  vh = innerHeight; vw = root.clientWidth; total = Math.max(root.scrollHeight - vh, 1);
  spans = $$('[data-beat]').map(el => { const top = off(el), h = el.offsetHeight; return { id: el.dataset.beat!, top, h, end: top + Math.max(h - vh, 0), el }; });
  const by = Object.fromEntries(spans.map(s => [s.id, s])); pos = rows.map(k => { const s = by[k.b]; if (!s) throw new Error('no beat ' + k.b); return s.top + (s.end - s.top) * k.q; });
  words = Object.fromEntries(spans.map(s => [s.id, s.el.querySelector<HTMLElement>('.words')])); words.hero = $('.title .say'); words.hero2 = $('.dial'); words.wake2 = $('.trace'); words.results = $('#results .frame > p'); words.results2 = $('#results h2');
  solids = $$('.solid').map(el => ({ a: off(el), b: off(el) + el.offsetHeight, el }));
  tones = $$('.scene, .solid').map(el => ({ a: off(el), b: off(el) + el.offsetHeight, day: el.classList.contains('day') }));
  app.world?.resize(vw, $('#world').clientHeight || vh, gov.dpr); ui?.resize(); app.dirty = true;
}
const gov = new Governor(() => { if (app.world) { app.world.smoke.density(gov.density); app.world.resize(vw, $('#world').clientHeight || vh, gov.dpr); } });

// ---------- header, contents, ruler ----------
const em = $('.scale'), label = $('#label'), pause = $('#pause'), menu = $('#menu'), contents = $('#contents');
const setPaused = (on: boolean) => { app.paused = on; pause.setAttribute('aria-pressed', String(on)); pause.textContent = on ? pause.dataset.on! : pause.dataset.off!; app.dirty = true; };
pause.dataset.off = pause.textContent!; pause.dataset.on = 'Let the air move'; pause.onclick = () => setPaused(!app.paused); if (app.still) setPaused(true);
const openMenu = (on: boolean) => { contents.hidden = !on; menu.setAttribute('aria-expanded', String(on)); };
menu.onclick = () => openMenu(!!contents.hidden); addEventListener('keydown', e => { if (e.key === 'Escape' && !contents.hidden) { openMenu(false); menu.focus(); } }); addEventListener('click', e => { if (!contents.hidden && !(e.target as Element).closest('#contents,#menu')) openMenu(false); });
document.addEventListener('click', e => { const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (!a || a.hash === '#text') return; const t = $(a.hash); if (!t) return; e.preventDefault(); openMenu(false); go(off(t)); history.replaceState(null, '', a.hash); t.tabIndex = -1; t.focus({ preventScroll: true }); });
$('#turn button').onclick = () => $('#turn').remove();
const ruler = $('#ruler'); const seek = (e: PointerEvent) => { const r = em.getBoundingClientRect(), f = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1); lenis ? lenis.scrollTo(f * total, { immediate: true }) : scrollTo(0, f * total); };
ruler.addEventListener('pointerdown', e => { ruler.setPointerCapture(e.pointerId); seek(e); ruler.onpointermove = seek; }); ruler.addEventListener('pointerup', () => { ruler.onpointermove = null; });

// ---------- wing angle: pointer, slider or phone tilt ----------
const angle = $<HTMLInputElement>('#angle'), angleOut = $('#angleOut'), tilt = $('#tilt'); let userAngle = 4;
const setAngle = (d: number) => { userAngle = Math.min(Math.max(d, 0), 8); angle.value = String(userAngle); angleOut.textContent = userAngle.toFixed(1) + '°'; app.dirty = true; };
angle.oninput = () => setAngle(+angle.value);
if (!touch) addEventListener('pointermove', e => { if (app.beat === 'hero' && e.pointerType === 'mouse' && !(e.target as Element).closest?.('input,#ruler,.top')) setAngle(8 * (1 - Math.min(Math.max((e.clientY / vh - 0.12) / 0.76, 0), 1))); }, { passive: true });
if (touch) {
  $('#hint').textContent = 'Slide to tilt the wing.';
  if ('DeviceOrientationEvent' in window) { tilt.hidden = false; tilt.onclick = async () => { const D = DeviceOrientationEvent as any; try { if (D.requestPermission && await D.requestPermission() !== 'granted') return; } catch { return; }
    let b0: number | null = null; addEventListener('deviceorientation', e => { if (e.beta === null) return; b0 ??= e.beta; if (app.beat === 'hero') setAngle(4 + (e.beta - b0) * 0.25); }); tilt.textContent = 'Following the phone'; (tilt as HTMLButtonElement).disabled = true; }; }
}

// ---------- frame ----------
ui = scenes(app, { go, spans: () => spans, vh: () => vh, vw: () => vw });
let last = 0, lastY = -1, shown = '';
function frame(ms: number) {
  requestAnimationFrame(frame); lenis?.raf(ms); const raw = (ms - last) / 1000, dt = Math.min(raw, 0.05); last = ms; const y = scrollY, moved = Math.abs(y - lastY) > 0.2; 
  if (moved || app.dirty) {
    em.style.setProperty('--s', String(y / total));
    const mid = y + vh * 0.5; let cur = spans[0]; for (const s of spans) if (s.top <= mid) cur = s; app.beat = cur?.id ?? 'hero';
    const tone = (at: number) => { let d = false; for (const t of tones) if (at >= t.a && at < t.b) d = t.day; return d ? 'day' : 'night'; };
    root.dataset.top = tone(y + 30); root.dataset.foot = tone(y + vh - 24);
    const text = cur?.el.dataset.label ?? '', covered = solids.some(s => s.a < y + vh - 60 && s.b > y + vh - 60); if (text !== shown && text) label.textContent = shown = text; label.classList.toggle('on', !!text && !covered);
  }
  const w = app.world; if (w && document.visibilityState === 'visible') {
    const hidden = solids.some(s => s.a <= y && s.b >= y + vh), live = !app.paused; 
    if (!hidden && (live || moved || app.dirty)) {
      const s = stateAt(y, pos, vw / vh < 0.8, app.still); ui.override(s, y); app.state = s; if (app.beat === 'match' || (app.beat === 'tun1' && $('#tunnelPhoto'))) { const t = s.photo < 0.5 ? T.ui.cad : T.ui.photo; if (label.textContent !== t) label.textContent = t; shown = ''; } const wd = words[app.beat], dark = s.day < 0.5; w.hole(dark && wd ? wd.getBoundingClientRect() : null, dark ? words[app.beat + '2']?.getBoundingClientRect() ?? null : null);
      const aim = s.angle + (userAngle - s.angle) * s.ptr; w.apply(s, live ? dt : (app.dirty || moved ? -1 : 0), aim, s.pf > 0 ? ui.photo(y) : undefined); w.render(); ui.after(w, s, y); if (live && ms > 3000) gov.tick(raw);
    }
  } else if (!w) { ui.after(undefined, undefined, y); const tp = $('#tunnelPhoto'); if (tp && app.beat === 'tun1') { label.textContent = +tp.style.opacity < 0.5 ? T.ui.cad : T.ui.photo; shown = ''; } }
  lastY = y; app.dirty = false;
}

async function start() {
  const canvas = $<HTMLCanvasElement>('#world'), load = $('#load'); measure();
  try {
    if (new URLSearchParams(location.search).has('nowebgl')) throw new Error('WebGL switched off');
    const w = new World(canvas, touch || Math.min(screen.width, screen.height) < 700); await w.load(base, f => load.style.setProperty('--p', String(f * 100)));
    app.world = w; w.smoke.density(gov.density); measure();
    setTimeout(async () => { for (const id of ['bub2', 'band0', 'ghosts', 'explode', 'mic', 'tun1', 'wake', 'team1', 'team2', 'kit']) { const i = rows.findIndex(r => r.b === id && r.q > 0.3); if (!app.world) return; const s = { ...stateAt(pos[i], pos, vw / vh < 0.8) }; if (id === 'band0' || id === 'mic') s.band = 1; app.dirty = true; await w.warm(s).catch(() => {}); app.dirty = true; await new Promise(r => setTimeout(r, 120)); } }, 500);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); app.world = undefined; fallback(); });
  } catch (e) { console.info('Showing the still version:', (e as Error).message); fallback(); }
  root.classList.add('ready');
}
function fallback() { root.classList.add('no-webgl'); $('#world').hidden = true; pause.hidden = true; const note = document.createElement('span'); note.className = 'stillnote'; note.textContent = $('#stillnote').textContent; pause.after(note); for (const i of $$<HTMLImageElement>('.poster')) { i.hidden = false; i.loading = 'lazy'; i.src = i.dataset.src!; } measure(); }
new ResizeObserver(() => measure()).observe(document.body); addEventListener('resize', measure); document.fonts?.ready.then(measure);
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) (window as any).aero = { app, spans: () => spans, gov, measure };
requestAnimationFrame(frame); start();
