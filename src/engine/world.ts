import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Tunnel } from './tunnel';
import { Smoke, uniforms as air, C, SPAN, HIST, yt } from './smoke';
import { plastic, carbon, print, bandMaterial, bandDepth, bandUniforms } from './materials';
import type { State } from './choreo'; import { RAKE_X, speedAt } from '../ui/bars';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const ease = (t: number) => t * t * (3 - 2 * t);
export const PLACES = [6, 24, 36, 48, 60];
/** A photo the 3D camera can stand in for. cy: where the lens axis meets the picture, as a fraction of its height. rect: where the whole picture lies on the screen. */
export interface Photo { fov: number; w: number; h: number; cy?: number; rect?: { x: number; y: number; w: number; h: number } }
/** Where a picture lands when it fills a box, like CSS object-fit: cover. */
export const cover = (p: { w: number; h: number }, x: number, y: number, w: number, h: number, ax = 0.5, ay = 0.5, zoom = 1) => { const k = Math.max(w / p.w, h / p.h), pw = p.w * k, ph = p.h * k; return { x: x + (w - pw) * ax - pw * (zoom - 1) / 2, y: y + (h - ph) * ay - ph * (zoom - 1) / 2, w: pw * zoom, h: ph * zoom }; };
/** The team's tunnel photo. Camera solved from the wing's own corners and joints in it: six matched points, about 1 px of error on a 2102 px picture. */
export const TUNNEL: Photo = { fov: 50.3, w: 1400, h: 2102, cy: 0.3903 };

/** The colour of the air: soft, and clearer on the wake screen, where the eddies are the point. */
const SOFT = new THREE.Color('#C3D2E8'), CLEAR = new THREE.Color('#DCE6F5');
export class World {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(28, 1, 2, 9000);
  smoke!: Smoke; parts: Record<string, THREE.Mesh> = {}; band = bandUniforms(); bandReady = false;
  time = 0; angle = 4; w = 1; h = 1; small: boolean;
  private rig = new THREE.Group(); private wing = new THREE.Group(); private bandMesh = new THREE.Group();
  private matWing = plastic('#C9CCCD'); private matSpar = carbon(); private matGauge = new THREE.MeshStandardMaterial({ color: '#4A5A72', roughness: 0.62, transparent: true, emissive: '#3C4A5E', emissiveIntensity: 0.16 });
  private key: THREE.DirectionalLight; private rim: THREE.DirectionalLight; private fill = new THREE.DirectionalLight('#c9d8f2', 0.55); private hemi: THREE.HemisphereLight; private floor: THREE.Mesh; private bg: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private ghosts!: THREE.InstancedMesh; private ghostA!: THREE.InstancedBufferAttribute; private tunnel!: THREE.Group; private lab = new Tunnel(); private rake!: THREE.Group; private kit?: THREE.Group; private lineMats: THREE.LineBasicMaterial[] = []; private rakeMat!: THREE.MeshStandardMaterial; private prof!: THREE.InstancedMesh; private profMat!: THREE.MeshBasicMaterial; private tipGeo = new THREE.BufferGeometry(); private tip!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private hist = new Float32Array(HIST).fill(4); private histClock = 0; private day = -1;

  constructor(canvas: HTMLCanvasElement, small: boolean) {
    this.small = small;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = true;
    this.scene.environment = this.studio(); this.scene.environmentIntensity = 0.3;
    this.key = new THREE.DirectionalLight('#fff', 1); this.rim = new THREE.DirectionalLight('#8fb4ff', 1); this.hemi = new THREE.HemisphereLight('#fff', '#8a8576', 0);
    this.key.castShadow = true; this.key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); this.key.shadow.radius = 5; this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.35;
    Object.assign(this.key.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 50, far: 1800 });
    this.scene.add(this.key, this.key.target, this.rim, this.fill, this.hemi, this.rig); this.fill.position.set(-120, 60, 700); this.rig.add(this.wing); this.wing.position.z = -SPAN / 2; this.wing.add(this.bandMesh);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.ShadowMaterial({ opacity: 0.22, color: '#2b2417' })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { day: { value: 0 }, asp: { value: 1 }, night: { value: new THREE.Color('#0D1524') }, navy: { value: new THREE.Color('#1F2F4D') }, bench: { value: new THREE.Color('#ECEBE6') }, glow: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,1.0,1.0); }',
      fragmentShader: `varying vec2 v; uniform float day,asp,glow; uniform vec3 night,navy,bench;
        void main(){ vec2 p=(v-vec2(0.12,0.10))*vec2(min(asp,1.5),1.0); float g=exp(-dot(p,p)*1.5)*0.55*glow; vec3 c=mix(mix(night,navy,g),bench,day);
          gl_FragColor=vec4(c,1.0); 
          #include <colorspace_fragment>
          gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0*(1.0-day); }`,
    })); this.bg.renderOrder = -10; this.bg.frustumCulled = false; this.scene.add(this.bg);
  }

  /** A small photo-studio surround, so the plastic has something to reflect. */
  private studio() {
    const s = new THREE.Scene(), box = (c: string, i: number, w: number, h: number, p: [number, number, number]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color('#10151f'); box('#ffffff', 13, 9, 1.6, [1, 6, -5]); box('#c6d8ff', 7, 1.4, 9, [-7, 2.4, 0]); box('#ffeedb', 5, 4, 1.6, [5, 4, 6]); box('#dfe8ff', 3, 3, 3, [-3, 7, 3]); box('#6f7a90', 0.8, 14, 14, [0, -7, 0]); box('#05070b', 0, 5, 5, [7, 1, 0]);
    const p = new THREE.PMREMGenerator(this.renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
  }

  async load(base: string, progress: (f: number) => void) {
    let done = 0; const step = <T>(p: Promise<T>) => p.then(v => { progress(++done / 3); return v; });
    const buf = fetch(base + 'data/paths.bin').then(r => { if (!r.ok) throw new Error('paths'); return r.arrayBuffer(); });
    const [raw, gltf] = await Promise.all([step(buf), step(new GLTFLoader().loadAsync(base + 'models/aero_kit.glb'))]);
    this.smoke = new Smoke(new Int16Array(raw), this.small); this.scene.add(...this.smoke.all);
    gltf.scene.traverse(o => {
      if (!(o as THREE.Mesh).isMesh) return; const m = o as THREE.Mesh, n = m.name; if (/^band/.test(n)) return;
      m.geometry = toCreasedNormals(m.geometry, 0.45); m.castShadow = m.receiveShadow = true; m.material = /^wing/.test(n) ? this.matWing : n === 'spar' ? this.matSpar : this.matGauge; this.parts[n] = m;
    });
    for (const n in this.parts) this.wing.add(this.parts[n]);
    this.bandMesh.visible = false; this.makeBand();
    this.makeGhosts(); this.makeTunnel(); progress(1);
  }
  /** The band, built from its real dimensions and cut every half millimetre or so, so it can roll and peel:
   *  0.60 mm thick, 5.5 mm wide, 90-degree teeth every 5.0 mm, 620 mm long. */
  private makeBand() {
    const step = 0.625, n = Math.round(620 / step), pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) { const z = i * step, tip = Math.abs((z % 5) - 2.5); for (const [x, y] of [[tip, 0], [tip, 0.6], [5.5, 0.6], [5.5, 0]]) pos.push(x, y, z); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); }
    const e = n * 4; idx.push(0, 1, 2, 0, 2, 3, e, e + 2, e + 1, e, e + 3, e + 2);
    const three = this.bandGeo = new THREE.BufferGeometry(); three.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); three.setIndex(idx);
    const m = new THREE.Mesh(three, bandMaterial(this.band)); m.customDepthMaterial = bandDepth(this.band); m.castShadow = true; m.frustumCulled = false; m.renderOrder = 8; this.bandMesh.add(m); this.bandReady = true;
  }
  private bandGeo?: THREE.BufferGeometry;

  private makeGhosts() {
    const N = 40, pos: number[] = [], idx: number[] = [], xs = Array.from({ length: N + 1 }, (_, i) => (1 - Math.cos(Math.PI * i / N)) / 2 * 0.98);
    const ring = [...xs.map(x => [x, yt(x)]), ...xs.slice(0, -1).reverse().map(x => [x, -yt(x)])];
    for (const z of [0, SPAN]) for (const [x, y] of ring) pos.push(x * C, y * C, z);
    const n = ring.length; for (let i = 0; i < n - 1; i++) idx.push(i, i + n, i + 1, i + 1, i + n, i + 1 + n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.ghostA = new THREE.InstancedBufferAttribute(new Float32Array(6), 1); g.setAttribute('ga', this.ghostA);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: air.uTime },
      vertexShader: 'attribute float ga; varying float a; varying vec3 n,v,o; void main(){ a=ga; o=position; vec4 w=modelViewMatrix*instanceMatrix*vec4(position,1.0); v=normalize(-w.xyz); n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*w; }',
      fragmentShader: `varying float a; varying vec3 n,v,o; uniform float t;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float d=ns(o.xz*0.05)*0.65+ns(o.xz*0.19)*0.35; float e=smoothstep(d-0.10,d+0.10,a*1.25-0.12); if(e<0.01) discard;
          float f=pow(1.0-abs(dot(n,v)),2.2); float end=smoothstep(3.0,0.0,min(o.z,640.0-o.z)); gl_FragColor=vec4(vec3(0.80,0.87,0.96),(0.07+0.55*f+0.5*end+0.5*e*(1.0-e))*e*0.75); 
        #include <colorspace_fragment>
        }` });
    this.ghosts = new THREE.InstancedMesh(g, m, 6); this.ghosts.frustumCulled = false; this.ghosts.renderOrder = 3; const M = new THREE.Matrix4();
    for (let i = 0; i < 6; i++) { this.ghosts.setMatrixAt(i, M.makeTranslation(34 * (i + 1), 38 * (i + 1), -SPAN / 2)); }
    this.scene.add(this.ghosts);
  }

  private makeTunnel() {
    const line = (pts: THREE.Vector3[], loop = false, o = 0.55) => { const m = new THREE.LineBasicMaterial({ color: '#DCE6F5', transparent: true, opacity: o }); m.userData.o = o; this.lineMats.push(m); const g = new THREE.BufferGeometry().setFromPoints(loop ? [...pts, pts[0]] : pts); const l = new THREE.Line(g, m); l.frustumCulled = false; return l; };
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), T = this.tunnel = new THREE.Group();
    // A drawn test section. The wing stands on its tip, so z is up here.
    const X0 = -330, X1 = 620, Y = 300, Z0 = -345, Z1 = 430;
    for (const x of [X0, 145, X1]) T.add(line([V(x, -Y, Z0), V(x, Y, Z0), V(x, Y, Z1), V(x, -Y, Z1)], true));
    for (const [y, z] of [[-Y, Z0], [Y, Z0], [Y, Z1], [-Y, Z1]]) T.add(line([V(X0, y, z), V(X1, y, z)]));
    T.add(line(Array.from({ length: 73 }, (_, i) => V(45 + 125 * Math.cos(i / 72 * 6.2832), 125 * Math.sin(i / 72 * 6.2832), Z0)), false, 0.5));
    for (let i = 1; i < 8; i++) T.add(line([V(X0, -Y + i * 75, Z0), V(X1, -Y + i * 75, Z0)], false, 0.10));
    for (let i = 1; i < 13; i++) T.add(line([V(X0 + i * 73, -Y, Z0), V(X0 + i * 73, Y, Z0)], false, 0.10));
    const R = this.rake = new THREE.Group(), mat = this.rakeMat = new THREE.MeshStandardMaterial({ color: '#8f98a5', metalness: 0.55, roughness: 0.38, transparent: true });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(26, 176, 5), mat); bar.position.x = 34; const stem = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 420, 20), mat); stem.rotation.x = Math.PI / 2; stem.position.set(38, 0, -210);
    const tube = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 0.9, 32, 8).rotateZ(Math.PI / 2), mat, 25), M = new THREE.Matrix4();
    for (let i = 0; i < 25; i++) tube.setMatrixAt(i, M.makeTranslation(8, (i - 12) * 7, 0)); tube.frustumCulled = false;
    R.add(bar, stem, tube); this.scene.add(T, R, this.lab.group);
    // What each tube reads: a streak as long as the air there is fast, and a line through their tips.
    const pm = this.profMat = new THREE.MeshBasicMaterial({ color: '#DCE6F5', transparent: true, depthWrite: false }); this.prof = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.5, 0.4), pm, 25); this.prof.frustumCulled = false; this.prof.renderOrder = 9;
    this.tipGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(121 * 6), 3)); const ti: number[] = []; for (let i = 0; i < 120; i++) { const v = i * 2; ti.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } this.tipGeo.setIndex(ti); this.tip = new THREE.Mesh(this.tipGeo, new THREE.MeshBasicMaterial({ color: '#DCE6F5', transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.tip.frustumCulled = false; this.tip.renderOrder = 9; this.scene.add(this.prof, this.tip);
  }

  /** Ten bands and five gauges, laid out on the bench. */
  private makeKit() {
    if (this.kit || !this.bandGeo) return; const K = this.kit = new THREE.Group();
    for (let i = 0; i < 10; i++) { const u = bandUniforms(); u.bFlat.value = 1; const m = new THREE.Mesh(this.bandGeo, bandMaterial(u)); m.customDepthMaterial = bandDepth(u); m.castShadow = true; m.frustumCulled = false; m.position.set(-55 + i * 12.2, 0, -300); m.userData.u = u; K.add(m); }
    ['05', '20', '30', '40', '50'].forEach((n, i) => { const g = new THREE.Mesh(this.parts['gauge_' + n].geometry, this.matGauge); g.castShadow = g.receiveShadow = true; g.position.set(110, 4, -520 + i * 118); K.add(g); });
    K.position.y = -8; this.scene.add(K);
  }

  resize(w: number, h: number, dpr: number) { this.w = w; this.h = h; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); air.uSize.value.set(w * dpr, h * dpr); air.uPx.value = dpr; this.bg.material.uniforms.asp.value = w / h; }

  /** Where a point on the wing lands on the screen, in CSS pixels. */
  project(x: number, y: number, z: number, world = false) { const v = new THREE.Vector3(x, y, world ? z : z - SPAN / 2); if (!world) v.applyMatrix4(this.rig.matrixWorld); v.project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }

  apply(s: State, dt: number, aim: number, photo?: Photo) {
    // angle, with a short memory so a change washes downstream
    this.angle = dt < 0 ? aim : lerp(this.angle, aim, 1 - Math.exp(-dt * 5.5)); this.histClock += Math.max(dt, 0);
    if (dt < 0) this.hist.fill(this.angle); while (this.histClock > 0.1) { this.histClock -= 0.1; this.hist.copyWithin(1, 0); this.hist[1] = this.angle; } this.hist[0] = this.angle; air.uHist.value = this.hist;
    this.time += Math.max(dt, 0); air.uTime.value = this.time;
    const a = -this.angle * Math.PI / 180, p = 0.25 * C; this.rig.rotation.z = a; this.rig.position.set(p - p * Math.cos(a), -p * Math.sin(a), 0);

    // camera
    const asp = this.w / this.h, c = this.cam; c.aspect = asp; c.up.set(s.ux, s.uy, s.uz).normalize(); c.position.set(lerp(s.px, s.bX + 2.75, s.track), s.py, s.pz);
    let tan = Math.tan(s.fov * Math.PI / 360) * (asp < 1.5 ? (1.5 / asp) ** s.fit : 1);
    let sx = 0, sy = 0; if (photo && s.pf > 0) { const r = photo.rect ?? cover(photo, 0, 0, this.w, this.h); tan = lerp(tan, Math.tan(photo.fov * Math.PI / 360) * this.h / r.h, s.pf); sx = s.pf * (r.x + r.w / 2 - this.w / 2); sy = s.pf * (r.y + r.h * (photo.cy ?? 0.5) - this.h / 2); }
    c.near = Math.max(2, Math.hypot(s.px - s.tx, s.py - s.ty, s.pz - s.tz) * 0.02); c.fov = Math.atan(tan) * 360 / Math.PI; c.lookAt(lerp(s.tx, s.bX + 2.75, s.track), s.ty, s.tz); const k = 1 - s.pf;
    // track: the camera lines up with the band, so it runs straight away from you, while the near end of the wing stays put on the screen
    if (s.track > 0) sx += s.track * (s.bX + 2.75 - s.tx) * this.h / (2 * tan * Math.hypot(s.py - s.ty, s.pz - SPAN / 2)) * k;
    c.setViewOffset(this.w, this.h, -s.ox * this.w * k - sx, -s.oy * this.h * k - sy, this.w, this.h); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.fill.position.set(s.px, s.py, s.pz).multiplyScalar(2); this.fill.intensity = lerp(0.6, 0, s.day) + s.tunnel * (3.6 - 1.5 * s.lab); this.rig.updateMatrixWorld(true);

    // light
    if (s.day !== this.day) {
      const d = this.day = s.day; this.bg.material.uniforms.day.value = d; this.key.intensity = lerp(1.35, 1.75, d); this.key.color.set('#cfe0ff').lerp(new THREE.Color('#fff4e2'), d);
      this.key.position.set(lerp(-260, -330, d), lerp(420, 620, d), lerp(-240, 260, d)); this.rim.intensity = lerp(1.7, 0.2, d); this.rim.position.set(420, 90, -300); this.hemi.intensity = lerp(0.05, 0.42, d); this.scene.environmentIntensity = lerp(0.26, 0.36, d); print.uHaze.value = 1 - d;
      this.key.castShadow = d > 0.5; this.floor.visible = d > 0.5; this.renderer.shadowMap.enabled = true;
    }
    this.floor.position.y = s.floor; (this.bg.material.uniforms.glow.value as number) = s.glow;

    // wing
    print.uDim.value = s.dim; print.uOpen.value = clamp(s.explode * 4 + (1 - s.tops)); print.uShade.value.set(s.bX + s.slide, s.band * clamp(1 - s.hover / 5) * clamp(1 - s.lift / 5) * (s.peel > 0.02 || s.roll < 600 ? 0 : 1)); print.uRough.value = s.rough; print.uSplit.value = s.split; const fade = (m: THREE.Material, o: number) => { m.opacity = o; const t = o < 0.999; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } };
    fade(this.matWing, s.wing); fade(this.matSpar, s.wing);
    for (const n in this.parts) {
      const m = this.parts[n];
      if (n.startsWith('wing')) { const side = n.includes('left') ? -1 : n.includes('right') ? 1 : 0, top = n.endsWith('top'); m.position.set(top ? s.topX * s.explode : 0, (top ? 58 : -30) * s.explode, side * 46 * s.explode); m.visible = s.wing > 0.01 && !(top && s.tops < 0.01); if (top) m.position.y += (1 - s.tops) * 260; }
      else if (n === 'spar') { m.visible = s.wing > 0.01; m.position.set(0, 8 * s.explode, s.spar); }
      else { const on = n === 'gauge_' + String(Math.round(s.gauge)).padStart(2, '0'); m.visible = on && s.gIn > 0.001; if (on) { const q = 1 - ease(clamp(s.gIn)); m.position.set(-120 * q * q - 14 * q, 78 * q, s.gZ); m.rotation.z = 0.75 * q; } }
    }
    // band
    const b = this.band; this.bandMesh.visible = this.bandReady && s.band > 0.01; b.bX.value = s.bX; b.bRoll.value = s.roll; b.bHover.value = s.hover; b.bSlide.value = s.slide; b.bPress.value = s.press; b.bPeel.value = s.peel; b.bLift.value = s.lift; b.bAlpha.value = s.band; b.bFlat.value = s.flat;
    // air. It has its own clock: slower close up, so a dot never crosses more than a fraction of a gap between two frames and the eye can follow each one
    air.uFree.value = s.smoke; air.uZoom.value = print.uZoom.value = tan / 0.2493; air.uFlow.value += Math.max(dt, 0) * 0.165 * Math.min(Math.max(Math.hypot(s.px - 70, s.py, s.pz - s.focusZ) * air.uZoom.value / 330, 0.3), 2); air.uWake.value = s.wake; air.uRoom.value = Math.min(s.tunnel * 1.6, 1) * Math.max(1 - 2 * s.wake, 0); air.uInk.value.lerpColors(SOFT, CLEAR, s.wake); air.uTidy.value = s.tidy; air.uSkin.value = s.skin; air.uBubble.value = s.bubble; air.uCling.value = s.cling; air.uBandX.value = (s.bX + 1) / C; air.uFocus.value = s.focus; air.uFocusZ.value = s.focusZ; air.uExag.value = s.exag;
    this.smoke.free.visible = s.smoke > 0.01 && air.uRoom.value < 0.99; this.smoke.room.visible = s.smoke > 0.01 && air.uRoom.value > 0.01; this.smoke.sleeve.visible = s.smoke > 0.01 && s.focus < 0.99; this.smoke.skin.visible = s.skin > 0.01; this.smoke.wake.visible = s.wake > 0.01;
    // props
    this.ghosts.visible = s.ghostOn > 0.01; if (this.ghosts.visible) { for (let i = 0; i < 6; i++) this.ghostA.setX(i, clamp(s.ghosts - i) * s.ghostOn); this.ghostA.needsUpdate = true; }
    this.tunnel.visible = s.tunnel > 0.01; for (const m of this.lineMats) m.opacity = m.userData.o * s.tunnel * (1 - s.lab); this.lab.show(s.lab, clamp((s.pf - 0.5) * 2));
    this.rake.visible = s.rake > 0.01; this.rake.position.set(RAKE_X + (1 - s.rake) * 260, s.rakeY, 100); fade(this.rakeMat, clamp(s.rake * 1.4)); this.prof.visible = this.tip.visible = s.rake > 0.6;
    if (this.prof.visible) { // the readings shiver a little inside the wake, as a live gauge does
      const M = new THREE.Matrix4(), x0 = RAKE_X + 56, read = (y: number) => { const v = speedAt(y, s.tidy), q = (1 - v) * 1.6; return 104 * (v + q * 0.065 * (Math.sin(this.time * 5.1 + y * 0.31) + 0.6 * Math.sin(this.time * 8.3 - y * 0.53))); }, a = clamp((s.rake - 0.6) * 2.5);
      for (let i = 0; i < 25; i++) { const y = s.rakeY + (i - 12) * 7, L = read(y); M.makeScale(L, 1, 1).setPosition(x0 + L / 2, y, 100); this.prof.setMatrixAt(i, M); } this.prof.instanceMatrix.needsUpdate = true; this.profMat.opacity = 0.62 * a; this.tip.material.opacity = a;
      const P = this.tipGeo.attributes.position as THREE.BufferAttribute; for (let i = 0; i <= 120; i++) { const y = s.rakeY - 84 + 168 * i / 120, L = x0 + read(y); P.setXYZ(i * 2, L - 0.9, y, 100.5); P.setXYZ(i * 2 + 1, L + 1.1, y, 100.5); } P.needsUpdate = true;
    }
    if (s.kit > 0.01) this.makeKit(); if (this.kit) { this.kit.visible = s.kit > 0.01; this.kit.children.forEach((m, i) => { if (m.userData.u) { const u = m.userData.u as ReturnType<typeof bandUniforms>, t = clamp(s.kit * 1.9 - i * 0.09); u.bRoll.value = 620 * ease(t); u.bAlpha.value = clamp(s.kit * 8); } }); }
  }
  /** Compile a later scene's shaders early, so arriving there does not stutter. Leaves the air exactly as it was. */
  async warm(s: State, draw = false) { let a = this.angle, h = this.hist.slice(); this.apply(s, -1, s.angle); const p = this.renderer.compileAsync(this.scene, this.cam); this.angle = a; this.hist.set(h); await p;
    if (draw) { a = this.angle; h = this.hist.slice(); this.apply(s, -1, s.angle); this.render(); this.angle = a; this.hist.set(h); } } // drawn once and painted over before the screen updates, so its shapes are already on the graphics chip
  render() { this.renderer.render(this.scene, this.cam); }
}
