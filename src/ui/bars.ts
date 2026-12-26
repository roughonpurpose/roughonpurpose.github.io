// The prediction, drawn as one picture: how much better or worse than no band, standing on the place it belongs to on the wing.
import { content as T } from '../../content'; import P from '../data/predictions.json';
export const PCT = ['5', '20', '30', '40', '50'], PEAK = P.peak_lift_to_drag as Record<string, Record<string, number>>;
export interface Spot { x: number; y: number }
/** Where the picture of the wing lies, in the chart's own pixels: the near end of each place, and the two edges. */
export interface Ground { spots: Spot[]; front: Spot; back: Spot; under: number }
const RUST = 'var(--band)', f = (n: number) => n.toFixed(1);

/** What a place means, in words. */
export function judge(i: number, re: string) {
  const v = PEAK[PCT[i]][re], d = Math.round((v - PEAK.bare[re]) * 10), W = T.prediction.say, best = PCT.every(k => PEAK[k][re] <= v);
  return { at: `${T.prediction.at} ${PCT[i]} %`, value: f(v), bare: `${T.prediction.none1}: ${f(PEAK.bare[re])}`, text: (best && d > 0 ? W.best : d > 0 ? W.more : d < 0 ? W.less : W.same) + (i === 0 ? ' ' + W.early : i === 4 ? ' ' + W.late : '') };
}
/** Keeps the bars' heights, so they glide when the speed changes. */
export class Bars {
  private shown: Record<string, number> = {}; pick = 2; re = 're_50000';
  /** Draws; returns true while something is still moving. */
  draw(svg: SVGSVGElement, w: number, h: number, top: number, floor: number, g: Ground, dt: number, small: boolean, still: boolean) {
    const unit = (floor - top - (small ? 34 : 56)) / 3.2, zero = top + (small ? 26 : 44) + unit * 1.1, B = PEAK.bare[this.re], gap = g.spots[3].x - g.spots[2].x, tight = !small && gap < 54, bw = small ? 21 : Math.min(42, gap * 0.74); let moving = false;
    const y: Record<string, number> = {}; for (const k in PEAK) { const want = -(PEAK[k][this.re] - B) * unit, was = this.shown[k] ?? 0, near = still || Math.abs(want - was) < 0.4; y[k] = this.shown[k] = near ? want : was + (want - was) * Math.min(1, dt * 6); if (!near) moving = true; }
    /** A bar ends in the band's own teeth. */
    const bar = (x: number, d: number, b: number) => { const n = 3, s = b / n, dir = d <= 0 ? -1 : 1, e = zero + d, t = Math.min(s / 2, Math.abs(d) + 2.5) * dir; let p = `M${x - b / 2} ${zero}V${e}`; for (let i = 0; i < n; i++) p += `L${x - b / 2 + s * (i + .5)} ${e + t}L${x - b / 2 + s * (i + 1)} ${e}`; return p + `V${zero}Z`; };
    const L = small ? 20 : g.front.x - 118, R = small ? w - 26 : g.back.x + 128, rx = small ? g.back.x - 38 : g.back.x + 74, rw = small ? 24 : 42, ry = y.rough;
    let o = `<defs><pattern id="lay" width="8" height="${small ? 4 : 6}" patternUnits="userSpaceOnUse"><rect width="8" height="${small ? 4 : 6}" fill="var(--plastic)"/><path d="M0 .7H8" stroke="var(--night)" stroke-width="1.4" opacity=".55"/></pattern></defs>`;
    PCT.forEach((k, i) => { const s = g.spots[i], me = i === this.pick, from = Math.max(zero, zero + y[k]) + (me ? 0 : 4); o += `<path d="M${s.x} ${from}V${s.y - (me ? 8 : 0)}" class="stem${me ? ' on' : ''}"/><ellipse cx="${s.x}" cy="${s.y}" rx="${me ? 5 : 3.5}" ry="${me ? 3.4 : 2.4}" class="pin${me ? ' on' : ''}"/>`; });
    o += `<rect x="${rx - rw / 2}" y="${Math.min(zero, zero + ry)}" width="${rw}" height="${Math.abs(ry)}" fill="url(#lay)"/>`;
    o += PCT.map((k, i) => `<path d="${bar(g.spots[i].x, y[k], i === this.pick ? bw * 1.12 : bw)}" fill="${RUST}" class="bar${i === this.pick ? ' on' : ''}"/>`).join('');
    o += `<path d="M${L} ${zero}H${R}" class="zero"/>`;
    o += PCT.map((k, i) => { const me = i === this.pick, d = y[k], up = d <= 0, x = g.spots[i].x; return ((small || (tight && Math.abs(i - this.pick) === 1)) && !me ? '' : `<text x="${x}" y="${up ? zero + d - (small ? 12 : 17) : zero + d + (small ? 24 : 34)}" text-anchor="middle" class="${me ? 'v' : 'vs'}">${f(PEAK[k][this.re])}</text>`) + `<text x="${x}" y="${g.under + (small ? 17 : 24)}" text-anchor="middle" class="k${me ? ' on' : ''}">${k}${(small || tight) && i ? '' : ' %'}</text>`; }).join('');
    o += `<text x="${rx}" y="${zero + ry + (small ? 16 : 22)}" text-anchor="middle" class="t">${small ? T.prediction.rough1 : T.prediction.rough1}</text><text x="${rx}" y="${zero + ry + (small ? 31 : 41)}" text-anchor="middle" class="${small ? 't' : 'vs'}">${f(PEAK.rough[this.re])}</text>`;
    o += small ? `<text x="${R}" y="${zero - 9}" text-anchor="end" class="t">${T.prediction.none1} ${f(B)}</text>`
      : `<text x="${R}" y="${zero - 13}" text-anchor="end" class="t">${T.prediction.bare}: <tspan class="b">${f(B)}</tspan></text><text x="${L}" y="${zero - 13}" class="t soft">${T.prediction.up}</text><text x="${L}" y="${zero + 25}" class="t soft">${T.prediction.down}</text>`;
    o += `<text x="${small ? 20 : g.front.x - 22}" y="${small ? g.under + 17 : g.front.y + 5}" text-anchor="${small ? 'start' : 'end'}" class="t soft">${small ? '' : T.prediction.front}</text>${small ? '' : `<text x="${g.back.x + 18}" y="${g.back.y + 5}" class="t soft">${T.prediction.back}</text>`}`;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = o; return moving;
  }
}

// ---------- the wake ----------
export const RAKE_X = 300, wide = (x: number, tidy: number) => (1 - 0.40 * tidy) * (12 + 0.15 * Math.max(x - 120, 0));
/** Air speed behind the wing, as a share of the full speed, y mm off the middle. The same rule moves the grains. */
export const speedAt = (y: number, tidy: number) => { const q = y / (wide(RAKE_X, tidy) * 0.62); return 1 - (0.60 - 0.16 * tidy) * Math.exp(-q * q * 1.3); };
/** The readout: speed across the wake, filled in as the rake passes. Once the band is on, the first dip stays behind as a dotted line. */
export function drawWake(svg: SVGSVGElement, w: number, h: number, u: number, seen: number, tidy: number, pad: number) {
  const top = 40, bot = h - 30, L = pad, R = w - pad, X = (q: number) => L + (R - L) * q, Y = (v: number) => bot - (bot - top) * (v - 0.25) / 0.75, y = (q: number) => -70 + 140 * q, line = (t: number, to: number) => { let d = ''; for (let i = 0; i <= 150 * to; i++) d += `${i ? 'L' : 'M'}${X(i / 150).toFixed(1)} ${Y(speedAt(y(i / 150), t)).toFixed(1)}`; return d; };
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); const d = line(tidy, seen), W = T.tunnel.b;
  svg.innerHTML = `<text x="${L}" y="18" class="t">${W.axis}</text><path d="M${L} ${top}H${R}" class="g dash"/>${tidy > 0.02 ? `<path d="${line(0, 1)}" class="was"/>` : ''}<path d="${d}V${top}H${L}Z" class="fill"/><path d="${d}" class="curve"/><path d="M${X(u)} ${top - 7}V${bot}" class="g"/><circle cx="${X(u)}" cy="${Y(speedAt(y(u), tidy))}" r="6" class="dot"/>${seen > 0.62 ? `<text x="${X(0.5)}" y="${h - 8}" text-anchor="middle" class="t">${tidy > 0.5 ? W.less : W.dip}</text>` : ''}`;
}

// ---------- names for the parts of the thin layer ----------
export class Notes {
  private el = document.createElement('div'); private s: HTMLElement[];
  constructor(host: Element) { this.el.id = 'notes'; this.el.setAttribute('aria-hidden', 'true'); this.el.innerHTML = '<span></span><span></span><span></span>'; this.s = [...this.el.children] as HTMLElement[]; host.after(this.el); }
  place(w: { project(x: number, y: number, z: number): Spot } | undefined, skin: number, bubble: number, cling: number, vw: number) {
    const on = w ? Math.min(1, Math.max(0, (skin - 0.6) / 0.12)) : 0; this.el.hidden = on < 0.02; if (!w || on < 0.02) return;
    const N = T.notes, band = cling > 0.5, bub = Math.max(0, bubble * 2.2 - 0.6) * (1 - Math.min(1, cling * 2)), P = band ? [[24, 13.5, N.laminar, 1], [66, 13.6, N.clings, Math.min(1, (cling - 0.5) * 4)], [0, 0, '', 0]] : [[24, 13.5, N.laminar, 1 - cling * 2], [66, 17.6, N.bubble, bub], [101, 12.2, N.turbulent, bub]];
    P.forEach(([x, y, t, a], i) => { const e = this.s[i], p = w.project(x as number, y as number, 638), half = (t as string).length * 3.9 + 10; if (e.textContent !== t) e.textContent = t as string; e.style.opacity = String((a as number) * on); e.style.transform = `translate(${Math.min(Math.max(p.x, half + 6), vw - half - 16).toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; });
  }
}
