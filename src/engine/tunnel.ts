// The wind tunnel, drawn from the team's own photo of it. src/data/tunnel.json holds every edge, traced in the photo and sent back along the
// camera's line of sight to the plane it lies in, so that from where the photo was taken the drawing falls on the picture.
// Depths behind the picture, and what lies past its right edge, are not measured: there the frame simply fades out. It is a sketch.
import * as THREE from 'three';
import D from '../data/tunnel.json';

const LIGHT = '#DCE6F5', LOW = '#0E182B', HIGH = '#4C5E7A';
type P3 = [number, number, number];

/** Triangles and edges gathered up, each corner with its own shade and strength. */
class Pile {
  p: number[] = []; s: number[] = []; lp: number[] = []; ls: number[] = [];
  fade = (u: number, a: number) => a * (1 - Math.min(Math.max((u - D.fade[0]) / (D.fade[1] - D.fade[0]), 0), 1));
  tri(a: P3, b: P3, c: P3, shade: number, k = 1) { for (const q of [a, b, c]) { this.p.push(...q); this.s.push(shade, this.fade(q[0], k)); } }
  quad(a: P3, b: P3, c: P3, d: P3, shade: number, k = 1) { this.tri(a, b, c, shade, k); this.tri(a, c, d, shade, k); }
  edge(pts: P3[], k: number, close = false) { const n = pts.length; for (let i = 0; i < (close ? n : n - 1); i++) for (const q of [pts[i], pts[(i + 1) % n]]) { this.lp.push(...q); this.ls.push(1, this.fade(q[0], k)); } }
  /** A flat shape facing the camera, given some thickness. */
  solid(v: number, d: number, flat: number[], shade: number, k = 1) {
    const c: THREE.Vector2[] = []; for (let i = 0; i < flat.length; i += 2) c.push(new THREE.Vector2(flat[i], flat[i + 1]));
    const F = (i: number, y: number): P3 => [c[i].x, y, c[i].y], n = c.length, turn = THREE.ShapeUtils.area(c) > 0 ? 1 : -1;
    for (const [a, b, e] of THREE.ShapeUtils.triangulateShape(c, [])) this.tri(F(a, v), F(b, v), F(e, v), shade, k);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, up = -(c[j].x - c[i].x) * turn / (c[i].distanceTo(c[j]) || 1); this.quad(F(i, v), F(j, v), F(j, v + d), F(i, v + d), shade * (0.72 + 0.42 * up), k); if (n < 9) this.edge([F(i, v), F(i, v + d)], 0.35 * k); }
    this.edge(c.map((_, i) => F(i, v)), 0.75 * k, true); if (n < 9) this.edge(c.map((_, i) => F(i, v + d)), 0.35 * k, true);
  }
  /** An upright drum. */
  drum(x: number, y: number, r: number, w0: number, w1: number, shade: number, n = 64) {
    const at = (i: number, w: number): P3 => [x + r * Math.cos(i / n * 6.28319), y + r * Math.sin(i / n * 6.28319), w];
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.28319; this.tri([x, y, w1], at(i, w1), at(i + 1, w1), shade); this.quad(at(i, w0), at(i + 1, w0), at(i + 1, w1), at(i, w1), shade * (0.95 - 0.45 * Math.sin(a) * 0.6 - 0.35 * Math.cos(a))); }
    for (const w of [w0, w1]) this.edge(Array.from({ length: n + 1 }, (_, i) => at(i, w)), 0.7);
  }
  tube(shade: number, r: number, flat: number[]) {
    const c: THREE.Vector3[] = []; for (let i = 0; i < flat.length; i += 3) c.push(new THREE.Vector3(flat[i], flat[i + 1], flat[i + 2]));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 36, r, r > 8 ? 12 : 6), q = g.attributes.position, m = g.attributes.normal, ix = g.index!;
    for (let i = 0; i < ix.count; i++) { const k = ix.getX(i); this.p.push(q.getX(k), q.getY(k), q.getZ(k)); this.s.push(shade * (0.75 + 0.5 * m.getZ(k) - 0.2 * m.getY(k)), this.fade(q.getX(k), 1)); } g.dispose();
  }
}

export class Tunnel {
  group = new THREE.Group(); private u = { uShow: { value: 0 }, uNear: { value: 0 } };
  constructor() {
    const back = new Pile(), front = new Pile(), lab = new Pile(), roof = new Pile(), pile = [back, front, lab];
    for (const [g, shade, v, d, p, k] of D.solids as [number, number, number, number, number[], number][]) pile[g].solid(v, d, p, shade, k);
    for (const [g, shade, p] of D.quads as [number, number, number[]][]) { const c: P3[] = []; for (let i = 0; i < p.length; i += 3) c.push([p[i], p[i + 1], p[i + 2]]); for (let i = 2; i < c.length; i++) pile[g].tri(c[0], c[i - 1], c[i], shade); pile[g].edge(c, 0.75, true); }
    for (const [g, k, p] of D.lines as [number, number, number[]][]) { const c: P3[] = []; for (let i = 0; i < p.length; i += 3) c.push([p[i], p[i + 1], p[i + 2]]); pile[g].edge(c, k); }
    for (const [g, shade, r, p] of D.tubes as [number, number, number, number[]][]) pile[g].tube(shade, r, p);
    // the floor, with the round hole the wing stands in
    const f = D.floor, [hx, hy, hr] = f.hole, rim = Array.from({ length: 65 }, (_, i): [number, number] => [hx + hr * Math.cos(-i / 64 * 6.28319), hy + hr * Math.sin(-i / 64 * 6.28319)]);
    const out = [[f.u0, f.v0], [f.fade, f.v0], [f.fade, f.v1], [f.u0, f.v1]].map(q => new THREE.Vector2(...q as [number, number])), inn = rim.slice(0, 64).map(q => new THREE.Vector2(...q)), all = [...out, ...inn];
    for (const t of THREE.ShapeUtils.triangulateShape(out, [inn])) { const [a, b, c] = t.map((i): P3 => [all[i].x, all[i].y, f.w]); back.tri(a, b, c, 0.34); }
    back.quad([f.fade, f.v0, f.w], [f.u1, f.v0, f.w], [f.u1, f.v1, f.w], [f.fade, f.v1, f.w], 0.34);
    for (let i = 0; i < 64; i++) back.quad([...rim[i], f.w], [...rim[i + 1], f.w], [...rim[i + 1], f.w - f.thick], [...rim[i], f.w - f.thick], 0.28); back.edge(rim.map((q): P3 => [...q, f.w]), 0.9); back.edge(rim.map((q): P3 => [...q, f.w - f.thick]), 0.4);
    back.quad([f.u0, f.v0, f.w], [f.u1, f.v0, f.w], [f.u1, f.v0, f.w - f.thick], [f.u0, f.v0, f.w - f.thick], 0.7);
    for (const v of [f.v0, f.v1]) back.edge([[f.u0, v, f.w], [f.u1, v, f.w]], 0.7); back.edge([[f.u0, f.v0, f.w], [f.u0, f.v1, f.w]], 0.6);
    // the turntable under it
    const t = D.table; back.drum(t.c[0], t.c[1], t.r, t.w - t.t, t.w, 0.55, 96); back.drum(t.motor[0], t.motor[1], t.motor[2], t.w, t.motor[3], 0.6, 28);
    // the roof: always an outline, filled in only as the camera settles, so it never hides the wing on the way there
    const c = D.ceil, R: P3[] = [[c.u0, c.v0, c.w[0]], [c.u1, c.v0, c.w[0]], [c.u1, c.v1, c.w[1]], [c.u0, c.v1, c.w[1]]]; roof.quad(R[0], R[1], R[2], R[3], 0.30); back.edge([R[1], R[0], R[3], R[2]], 0.55); back.edge([[c.u0, c.v1, c.w[1]], [f.u0, f.v1, f.w]], 0.5);
    // the small plate on the wing's tip
    const e = D.plate, q = (w: number): P3[] => [[e.u[0], e.v[0], w], [e.u[1], e.v[0], w], [e.u[1], e.v[1], w], [e.u[0], e.v[1], w]], top = q(e.w + 1.5); front.quad(top[0], top[1], top[2], top[3], 0.8); front.edge(top, 0.8, true);

    const A = D.axes; this.group.matrixAutoUpdate = false; this.group.matrix.set(A[0][0], A[1][0], A[2][0], 0, A[0][1], A[1][1], A[2][1], 0, A[0][2], A[1][2], A[2][2], 0, 0, 0, 0, 1);
    this.put(back, -9, 1, true); this.put(roof, -9, 0, true); this.put(lab, -8, 0, true); this.put(front, 8, 1, false);
  }
  /** behind: painted before the air, like the air is painted before the wing. always: 0 = only once the camera has settled where the photo was taken. */
  private put(q: Pile, order: number, always: number, behind: boolean) {
    const add = (pos: number[], sh: number[], line: boolean) => {
      if (!pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('sh', new THREE.Float32BufferAttribute(sh, 2));
      const m = new THREE.ShaderMaterial({ transparent: !behind, side: THREE.DoubleSide, depthWrite: !line, polygonOffset: !line, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
        uniforms: { ...this.u, uAlways: { value: always }, uLow: { value: new THREE.Color(line ? LIGHT : LOW) }, uHigh: { value: new THREE.Color(line ? LIGHT : HIGH) }, uFull: { value: line ? 0.72 : 0.96 } },
        vertexShader: 'attribute vec2 sh; varying vec2 v; void main(){ v=sh; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `uniform float uShow, uNear, uAlways, uFull; uniform vec3 uLow, uHigh; varying vec2 v; void main(){ float a=v.y*uShow*uFull*max(uAlways,uNear); if(a<0.01) discard; gl_FragColor=vec4(mix(uLow,uHigh,clamp(v.x,0.0,1.0))*a,a);
          #include <colorspace_fragment>
        }`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
      const o = line ? new THREE.LineSegments(g, m) : new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order + (line ? 0.5 : 0); this.group.add(o);
    };
    add(q.p, q.s, false); add(q.lp, q.ls, true);
  }
  show(k: number, near: number) { this.group.visible = k > 0.01; this.u.uShow.value = k; this.u.uNear.value = near; }
}
