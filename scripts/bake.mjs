// Turns the kit's calculated airflow into streamlines the GPU can use, and copies in the sketch data and models.
// Run once from site/ while kit/ sits beside it:  node scripts/bake.mjs   The results are committed, so the site builds without kit/.
import fs from 'node:fs';
const KIT = new URL('../../kit/', import.meta.url), OUT = new URL('../public/', import.meta.url);
const read = f => fs.readFileSync(new URL(f, KIT));
const meta = JSON.parse(read('data/flow.json'));
const b = read('data/flow.bin'), raw = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const { nx, ny, angles_deg: ANG, x_range_chords: XR, y_range_chords: YR, divide_by: DIV } = meta;
const yt = x => x <= 0 || x >= 1 ? 0 : 0.6 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);

function grid(a, x, y) {
  const fx = Math.min(Math.max((x - XR[0]) / (XR[1] - XR[0]), 0), 0.9999) * (nx - 1);
  const fy = Math.min(Math.max((y - YR[0]) / (YR[1] - YR[0]), 0), 0.9999) * (ny - 1);
  const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, o = a * nx * ny;
  const at = (ii, jj, c) => raw[(o + jj * nx + ii) * 2 + c] / DIV;
  const m = c => (at(i, j, c) * (1 - u) + at(i + 1, j, c) * u) * (1 - v) + (at(i, j + 1, c) * (1 - u) + at(i + 1, j + 1, c) * u) * v;
  return [m(0), m(1)];
}
// The grid stores zeros inside the wing, which would slow the air near the skin. Sample just outside it instead.
const CLEAR = 0.016;
function vel(a, x, y) {
  if (x > 0 && x < 1) { const s = yt(x) + CLEAR; if (Math.abs(y) < s) y = (y >= 0 ? 1 : -1) * s; }
  return grid(a, x, y);
}
const CORE = 72, LINES = 96, STEPS = 256, TIME = 3.05, DT = TIME / STEPS, SUB = 4, X0 = -0.98;
function trace(a, y0, keep) {
  let x = X0, y = y0; const h = DT / SUB;
  for (let k = 0; k < STEPS; k++) {
    keep?.(k, x, y);
    for (let s = 0; s < SUB; s++) {
      const [u1, v1] = vel(a, x, y), [u2, v2] = vel(a, x + u1 * h / 2, y + v1 * h / 2);
      x += u2 * h; y += v2 * h;
      const skin = yt(x) + 0.0035;
      if (x > 0 && x < 1 && Math.abs(y) < skin) y = (y >= 0 ? 1 : -1) * skin;
    }
    if (!keep && x > 0.12) return y > 0 ? 1 : -1;
  }
  return y > 0 ? 1 : -1;
}
const out = new Int16Array(LINES * STEPS * ANG.length * 2), SCALE = 8000;
ANG.forEach((deg, a) => {
  let lo = -0.7, hi = 0.4;                                   // find the line that splits over and under the wing
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; trace(a, m) > 0 ? hi = m : lo = m; }
  const split = (lo + hi) / 2;
  for (let l = 0; l < LINES; l++) {
    const s = ((l + 0.5) / CORE) * 2 - 1, o = l - CORE, y0 = l < CORE ? split + Math.sign(s) * (0.0006 + 0.40 * Math.abs(s) ** 1.9) : split + (o % 2 ? 1 : -1) * (0.425 + 0.028 * (o >> 1));   // the last 24 lie further out, for the grains
    trace(a, y0, (k, x, y) => { const p = ((a * LINES + l) * STEPS + k) * 2; out[p] = Math.round(x * SCALE); out[p + 1] = Math.round(y * SCALE); });
  }
  console.log(deg, 'deg: splits at', split.toFixed(4));
});
fs.writeFileSync(new URL('data/paths.bin', OUT), Buffer.from(out.buffer));
fs.writeFileSync(new URL('../src/data/paths.json', import.meta.url), JSON.stringify({ lines: LINES, core: CORE, steps: STEPS, angles: ANG, scale: SCALE, time: TIME }));

const sk = JSON.parse(read('data/section_and_sketch.json')).sketch;
fs.writeFileSync(new URL('../src/data/sketch.json', import.meta.url), JSON.stringify({ x: sk.smooth.x, lam: sk.smooth.laminar, bubble: sk.smooth.bubble, turb: sk.smooth.turbulent, bandTurb: sk.band.turbulent }));
const pr = JSON.parse(read('data/predictions.json')); delete pr.curves['100000']; for (const k of ['peak_lift_to_drag', 'names']) if (pr[k]?.W2 !== undefined) { pr[k].rough = k === 'names' ? 'Rough wing' : pr[k].W2; delete pr[k].W2; }
pr.curves['50000'] = { bare: pr.curves['50000'].bare, 30: pr.curves['50000']['30'] };
fs.writeFileSync(new URL('../src/data/predictions.json', import.meta.url), JSON.stringify(pr));
for (const f of ['aero_kit.glb']) fs.copyFileSync(new URL('models/' + f, KIT), new URL('models/' + f, OUT));
