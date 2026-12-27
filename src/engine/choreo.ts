// The whole journey as one table. Each row pins the world to a moment in the page.
// Rows inherit everything from the row above, so each lists only what changes. "m" holds changes for tall, narrow screens.
export const START = {
  px: -250, py: 175, pz: 610, tx: 85, ty: -5, tz: 60, ux: 0, uy: 1, uz: 0, fov: 28, fit: 0.55, ox: 0, oy: 0, pf: 0,
  day: 0, glow: 1, angle: 4, ptr: 0, smoke: 1, skin: 0, bubble: 0, cling: 0, focus: 0, focusZ: 316, wake: 0, tidy: 0, track: 0,
  wing: 1, rough: 0, split: 9999, explode: 0, topX: 0, tops: 1, spar: 0, floor: -7.4,
  band: 0, bX: 36, roll: 620, hover: 0, slide: 0, press: 900, peel: 0, lift: 0, gauge: 30, gIn: 0, gZ: 0,
  ghostOn: 0, ghosts: 6, tunnel: 0, lab: 0, rake: 0, rakeY: 0, kit: 0, photo: 0, flat: 0, exag: 1.45, dim: 0.62,
};
export type State = typeof START; type Part = Partial<State>;
export interface Key { b: string; q?: number; s: Part; m?: Part }

const night = { day: 0, dim: 0.62, floor: -7.4 }, day = { day: 1, dim: 0.80, smoke: 0, skin: 0, bubble: 0, cling: 0, focus: 0, angle: 0 };
/** The band hopping through its five places during one long beat. */
/** How much strip has come off the roll, in millimetres, as p goes from 0 to 1: slow while the roll is in view, quicker once it has left. */
export const rollOut = (p: number) => { p = Math.min(Math.max(p, 0), 1); return 130 + 490 * (0.25 * p * p / (p + 0.08) + 0.7685 * p ** 4); };
/** The camera of the tunnel photo, in wing millimetres. The rod stands 48 mm proud of the wing, as it does in the picture. */
export const inTunnel: Partial<State> = { px: -710.9, py: -1761.7, pz: 384.5, tx: 143.8, ty: -26, tz: 141.1, ux: 0.0573, uy: 0.1109, uz: 0.9922, pf: 1, ox: 0, oy: 0, angle: 0, spar: 48, wing: 1, band: 0, smoke: 0 };
const hops: Key[] = [6, 24, 36, 48, 60].flatMap((x, i, all) => {
  const q = 0.04 + i * 0.22, next = all[i + 1], k: Key[] = [{ b: 'hop', q, s: { bX: x, hover: 0 } }, { b: 'hop', q: q + 0.10, s: { bX: x, hover: 0 } }];
  if (next) k.push({ b: 'hop', q: q + 0.16, s: { bX: (x + next) / 2, hover: 16 } }); return k;
});

export const KEYS: Key[] = [
  { b: 'hero', s: { px: -112, py: 62, pz: 560, tx: 58, ty: 4, tz: 170, fov: 30, ptr: 1, ox: 0.03, oy: 0.175 }, m: { px: -130, py: 84, pz: 660, tx: 60, ty: 0, tz: 150, ox: 0, oy: 0.23 } },
  // the bubble
  { b: 'bub1', s: { px: 20, py: 26, pz: 520, tx: 62, ty: 6, tz: 310, fov: 28, ptr: 0, ox: 0.07, oy: 0.25, smoke: 0.5, focus: 0.62 }, m: { px: 30, py: 30, pz: 600, ox: 0, oy: 0.16 } },
  { b: 'bub2', q: 0, s: { dim: 0.40, px: 62, py: 3, pz: 440, tx: 66, ty: 13, tz: 318, fov: 25, ox: -0.04, oy: 0.13, smoke: 0.6, skin: 1, bubble: 0.0, focus: 1 }, m: { px: 66, pz: 440, ox: 0, oy: 0.14 } },
  { b: 'bub2', q: 1, s: { bubble: 1, pz: 412 } },
  { b: 'bub3', q: 0, s: { px: 66, py: 3, pz: 424, tx: 71, ty: 12, ox: 0.05 }, m: { ox: 0 } },
  { b: 'bub3', q: 1, s: { px: 68, pz: 418, tx: 72 } },
  // the band goes on
  { b: 'band0', q: 0, s: { dim: 0.62, px: -92, py: 84, pz: -40, tx: 40, ty: 14, tz: -216, fov: 30, ox: 0.25, oy: 0.06, smoke: 0, skin: 0, focus: 0, angle: 0, band: 1, roll: 96, hover: 12, slide: 18, press: 0 }, m: { ox: -0.26, oy: -0.17 } },
  { b: 'band0', q: 1, s: { px: -84, py: 72, pz: -56, roll: 130 } },
  { b: 'fit1', q: 0, s: { px: -118, py: 92, pz: 46, tx: 34, ty: 6, tz: -104, fov: 26, ox: 0.10, oy: 0.03, gIn: 0.0 }, m: { ox: 0, oy: 0.10 } },
  { b: 'fit1', q: 1, s: { gIn: 1, px: -112, py: 82, pz: 40 } },
  { b: 'fit2', q: 0, s: {} },
  { b: 'fit2', q: 0.62, s: { roll: 620, px: -74, py: 104, pz: 34 } },
  { b: 'fit2', q: 1, s: { slide: 0, hover: 7 } },
  { b: 'fit3', q: 0, s: { px: -58, py: 96, pz: 40, tx: 38 } },
  { b: 'fit3', q: 1, s: { press: 700, px: -70, py: 84, pz: 52 } },
  { b: 'fit4', q: 0, s: { hover: 0 } },
  { b: 'fit4', q: 1, s: { gIn: 0, px: -96, py: 74, pz: 70, tz: -90 } },
  { b: 'cling', q: 0, s: { dim: 0.40, px: 62, py: 9, pz: 440, tx: 64, ty: 13, tz: 318, fov: 25, ox: 0.04, oy: 0.14, angle: 4, smoke: 0.6, skin: 1, bubble: 1, cling: 0, focus: 1 }, m: { pz: 440, ox: 0, oy: 0.15 } },
  { b: 'cling', q: 0.75, s: { cling: 1 } },
  { b: 'cling', q: 1, s: {} },
  { b: 'peel', s: { focus: 0.35, dim: 0.62, exag: 0.72, px: 92, py: 42, pz: 452, tx: 64, ty: 12, tz: 300, fov: 28, ox: 0.10, oy: 0.17 }, m: { px: 34, py: 50, pz: 470, ox: 0 } },
  // five places
  { b: 'hop', q: 0, s: { exag: 1.45, px: -186, py: 196, pz: 470, tx: 66, ty: 0, tz: 60, fov: 31, ox: 0.24, oy: 0.09, smoke: 0.62, skin: 0, bubble: 0, cling: 0, focus: 0, bX: 6, press: 0 }, m: { ox: 0, oy: 0.10, px: -200, py: 260, pz: 560 } },
  ...hops,
  { b: 'hop', q: 1, s: { hover: 0 } },
  { b: 'ghosts', q: 0, s: { px: -430, py: 300, pz: 720, tx: 120, ty: 96, tz: 0, fov: 31, ox: 0.13, oy: 0.05, smoke: 0.16, ghostOn: 1, ghosts: 6, bX: 36 }, m: { ox: 0, oy: 0.05, px: -470, py: 330, pz: 740 } },
  { b: 'ghosts', q: 0.12, s: {} },
  { b: 'ghosts', q: 0.92, s: { ghosts: 0, smoke: 0.55 } },
  { b: 'ghosts', q: 1, s: {} },
  // daylight
  { b: 'bench', q: 0, s: {} },
  { b: 'bench', q: 1, s: { ...day, floor: -7.4, ghostOn: 0, band: 0, px: -250, py: 210, pz: 470, tx: 62, ty: 0, tz: 20, fov: 30, ox: 0.12, oy: 0.03 }, m: { ox: 0, oy: -0.12, px: -290, py: 270, pz: 560 } },
  { b: 'explode', q: 0.05, s: {} },
  { b: 'explode', q: 0.75, s: { explode: 1, spar: 96, floor: -40, px: -390, py: 340, pz: 720, tx: 56, ty: 6, tz: 0, ox: 0.10, oy: 0.0 }, m: { px: -330, py: 320, pz: 700 } },
  { b: 'explode', q: 1, s: {} },
  // Camera solved from the bench photo itself: seven matched points, about 9 px of error on a 2048 px picture.
  { b: 'match', q: 0.25, s: { explode: 0, tops: 0, spar: 0, dim: 0.42, floor: -7.4, pf: 1, ox: 0, oy: 0, px: -78.97, py: 418.82, pz: 37.69, tx: 18.75, ty: 0, tz: 120.91, ux: 0.6181, uy: 0.2894, uz: 0.7309 } },
  { b: 'match', q: 0.38, s: {} },
  { b: 'match', q: 0.66, s: { photo: 1 } },
  { b: 'match', q: 1, s: {} },
  { b: 'mic', q: 0, s: { photo: 0, pf: 0, tops: 1, dim: 0.8, px: 60, py: 236, pz: 96, tx: 60, ty: 0, tz: 0, ux: 0, uy: 0.55, uz: -0.83, fov: 26, fit: 0.9, ox: 0.195, oy: 0.06 }, m: { ox: 0, oy: 0.10 } },
  { b: 'mic', q: 0.70, s: { band: 0, bX: 60, lift: 14 } },
  { b: 'mic', q: 0.78, s: { band: 1, lift: 0 } },
  { b: 'mic', q: 1, s: {} },
  // night again: the prediction
  { b: 'dusk', q: 0, s: {} },
  { b: 'dusk', q: 1, s: { ...night, dim: 0.7, px: 58, py: 84, pz: 640, tx: 58, ty: 0, tz: 320, ux: 0, uy: 1, uz: 0, fov: 28, fit: 0.95, ox: 0.155, oy: 0.20, track: 1, angle: 0, smoke: 0.28, focus: 0, bX: 36, lift: 0, glow: 0.8 }, m: { ox: 0, oy: 0.2, fov: 16.5, py: 50 } },
  { b: 'pred', s: {} },
  { b: 'predmore', q: 0, s: {} },
  // the tunnel: the wing stands on its tip
  { b: 'predmore', q: 1, s: { px: 60, py: -60, pz: 1000, fit: 0.5, ox: 0, oy: 0.1, track: 0, band: 0, smoke: 0.2 } },
  // then the camera settles exactly where the team's photo was taken from (see TUNNEL in world.ts), and the photo comes up through the drawing
  { b: 'tun1', q: 0, s: { px: -930, py: -2700, pz: 640, tx: 40, ty: 0, tz: -40, ux: 0, uy: 0, uz: 1, fov: 37, ox: 0.18, oy: 0, tunnel: 1, lab: 1, smoke: 0.5, focus: 0, angle: 0 }, m: { ox: 0, oy: -0.14 } },
  { b: 'tun1', q: 0.14, s: {} },
  { b: 'tun1', q: 0.48, s: { ...inTunnel, tunnel: 0.45, smoke: 0 } },
  { b: 'tun1', q: 0.68, s: { photo: 1, tunnel: 0, lab: 0 } },
  { b: 'tun1', q: 0.84, s: {} },
  { b: 'tun1', q: 0.98, s: { photo: 0, tunnel: 0.45, lab: 1 } },
  { b: 'tun1', q: 1, s: {} },
  { b: 'wake', q: 0, s: { pf: 0, spar: 0, px: 330, py: -300, pz: 760, tx: 236, ty: 0, tz: 100, ux: 0, uy: 1, uz: 0.35, fov: 45, ox: 0.165, oy: -0.12, rake: 1, rakeY: -70, smoke: 0.8, wake: 1, focus: 0.8, focusZ: 112, tunnel: 0.5, lab: 0 }, m: { ox: 0.02, oy: 0.08, fov: 50 } },
  { b: 'wake', q: 0.12, s: {} },
  { b: 'wake', q: 0.9, s: { rakeY: 70, px: 350, py: -270 } },
  { b: 'wake', q: 1, s: {} },
  { b: 'trust', q: 0, s: {} },
  { b: 'trust', q: 1, s: { px: 60, py: 5, pz: 850, tx: 60, ty: 0, tz: 320, ux: 0, uy: 1, uz: 0, fov: 12.4, fit: 0.95, ox: 0, oy: 0.27, tunnel: 0, rake: 0, wake: 0, smoke: 0.55, focus: 0.4, focusZ: 316 }, m: { oy: 0.25, pz: 868 } },
  { b: 'results', s: {} },
  // daylight: the team
  { b: 'dawn', q: 0, s: {} },
  { b: 'dawn', q: 1, s: { ...day, wing: 0, gauge: 30, gIn: 1, floor: -4.2, fit: 0.55, px: -96, py: 44, pz: 6, tx: 16, ty: 2, tz: -95, fov: 24, ox: 0.17, oy: 0.02 }, m: { ox: 0, oy: -0.18 } },
  { b: 'team1', q: 0, s: {} },
  { b: 'team1', q: 1, s: { px: 26, py: 60, pz: 46 } },
  { b: 'team2', q: 0, s: { gIn: 0, flat: 1, floor: 0, band: 1, roll: 30, hover: 0, press: 900, px: -92, py: 52, pz: -118, tx: 4, ty: 8, tz: -236, fov: 26, ox: -0.12, oy: 0.04 }, m: { ox: 0, oy: -0.16 } },
  { b: 'team2', q: 1, s: { roll: 330, px: -110, py: 66, pz: 60, tz: -60 } },
  { b: 'team3', q: 0, s: { flat: 0, band: 0, wing: 1, gIn: 0, px: 60, py: 12, pz: 980, tx: 60, ty: 0, tz: 320, fov: 16, ox: 0.18, oy: 0.30, floor: -600, angle: 0 }, m: { ox: 0, oy: 0.02 } },
  { b: 'team3', q: 1, s: { angle: 8 } },
  { b: 'mvv', q: 0, s: {} },
  { b: 'mvv', q: 1, s: { wing: 0, kit: 0.001, floor: -8, angle: 0, px: -140, py: 640, pz: 520, tx: 40, ty: 0, tz: 10, fov: 34, ox: -0.17, oy: 0.03 }, m: { ox: 0, oy: -0.27 } },
  { b: 'kit', q: 0, s: { kit: 0.12 } },
  { b: 'kit', q: 0.7, s: { kit: 1, px: -60, py: 790, pz: 520, tz: 0 }, m: { py: 1640, pz: 1000 } },
  { b: 'kit', q: 1, s: {} },
  { b: 'credits', q: 0, s: {} },
  { b: 'credits', q: 1, s: { ...night, kit: 0, wing: 1, band: 1, bX: 36, roll: 620, press: 900, px: 250, py: 118, pz: 560, tx: 66, ty: 4, tz: 120, fov: 30, ox: -0.02, oy: 0.14, smoke: 0.5, skin: 0, angle: 4, glow: 1 }, m: { ox: 0, oy: 0.10 } },
  { b: 'end', s: {} },
];
export const cascade = (tall: boolean) => { let cur: State = { ...START }; return KEYS.map(k => (cur = { ...cur, ...k.s, ...(tall ? k.m : {}) })); };
let tables: Record<string, State[]> | undefined;
const mixed: State = { ...START };

/** pos: scroll position of each row, ascending. Returns the blended state for a scroll position. */
export function stateAt(y: number, pos: number[], tall: boolean, snap = false): State {
  tables ??= { tall: cascade(true), wide: cascade(false) }; const T = tables[tall ? 'tall' : 'wide'];
  let i = 0; while (i < pos.length - 1 && pos[i + 1] <= y) i++;
  const a = T[i], b = T[Math.min(i + 1, T.length - 1)], span = Math.max((pos[i + 1] ?? pos[i]) - pos[i], 1); let t = Math.min(Math.max((y - pos[i]) / span, 0), 1);
  t = snap ? Math.round(t) : t * t * (3 - 2 * t); for (const k in a) (mixed as any)[k] = (a as any)[k] + ((b as any)[k] - (a as any)[k]) * t; return mixed;
}
