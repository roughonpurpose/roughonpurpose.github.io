// The air, drawn one way everywhere: as fine grains, each a short streak as long as the distance it covers in an instant.
//  1. free: grains carried along the team's calculated airflow (public/data/paths.bin).
//  2. skin: a sketch of the thin layer at the skin: the bubble on the smooth wing, and the clinging air behind the band.
//  3. wake: a sketch of the slow, curling air behind the wing.
//  4. edge: the outline of that thin layer: a plain line, dots over the bubble, a restless line once it is turbulent.
import * as THREE from 'three';
import P from '../data/paths.json';
import S from '../data/sketch.json';

export const C = 120, SPAN = 640;
export const yt = (x: number) => x <= 0 || x >= 1 ? 0 : 0.6 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
export const HIST = 16;

const at = (a: number[], x: number) => { const f = Math.min(Math.max(x, 0), 0.9999) * (a.length - 1), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); };
/** Bubble height above the skin, from the board sketch, in chords. */
const rawBubble = (x: number) => (x < 0.405 || x > 0.712 ? 0 : at(S.bubble, x));
export const bubble = (x: number) => { let s = 0; for (let i = -6; i <= 6; i++) s += rawBubble(x + i * 0.0085) * (1 - Math.abs(i) / 7); return s / 7; };
/** Thickness of the thin layer, smooth wing. Joined up across the bubble. */
const layerSmooth = (x: number) => x < 0.385 ? at(S.lam, Math.max(x, 0.002)) : x > 0.735 ? at(S.turb, x) : 0.0107 + (0.0209 - 0.0107) * ((x - 0.385) / 0.35) ** 2;
const layerBand = (x: number) => x < 0.29 ? at(S.lam, Math.max(x, 0.002)) : x > 0.31 ? at(S.bandTurb, x) : 0.0098;

const smooth = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const SKIN_LINES = 44, SKIN_STEPS = 192;
/** Every skin filament twice: over the bare wing (row 2i) and behind the band (row 2i+1). Texel = x, height, time for the whole trip, kind. Steps are equal in time. */
function skinTexture() {
  const d = new Float32Array(SKIN_STEPS * SKIN_LINES * 2 * 4);
  const pts: number[][] = [];
  for (let l = 0; l < SKIN_LINES; l++) {
    const curls = l < 20, n = curls ? hash(l + 3) : 0.25 + 1.75 * ((l - 20) / (SKIN_LINES - 21)) ** 1.15;
    pts.length = 0;
    if (curls) {
      // Lift off, ride over, curl back and wind into the pocket.
      const reach = 0.595 + 0.06 * hash(l * 3.1), xc = 0.562 + 0.018 * (hash(l * 5.3) - 0.5), hc = bubble(xc) * 0.52;
      const N = 120;
      for (let k = 0; k <= N; k++) { const x = 0.02 + (reach - 0.02) * (k / N); pts.push([x, bubble(x) * (0.93 - 0.05 * n) + layerSmooth(x) * (0.10 + 0.30 * n) * (1 - smooth(0.5, 0.62, x) * 0.5)]); }
      const [xe, he] = pts[pts.length - 1]; let a = Math.atan2((he - hc) * 3.4, xe - xc), r = Math.hypot((he - hc) * 3.4, xe - xc);
      const turns = 1.3 + 1.1 * hash(l * 7.7), M = 200, r1 = r * 0.16;
      for (let k = 1; k <= M; k++) {
        const q = k / M, aa = a - q * turns * Math.PI * 2, rr = r + (r1 - r) * q ** 0.8;
        let x = xc + rr * Math.cos(aa) * (Math.cos(aa) < 0 ? 1.35 : 1), h = hc + rr * Math.sin(aa) / 3.4;
        x = Math.min(Math.max(x, 0.42), 0.705); h = Math.min(Math.max(h, 0.0016 + 0.002 * n), bubble(x) * 0.95 + 0.002);
        pts.push([x, h]);
      }
    } else for (let k = 0; k <= 320; k++) { const x = 0.004 + 1.03 * (k / 320); pts.push([x, bubble(Math.min(x, 1)) + layerSmooth(Math.min(x, 0.99)) * n]); }
    const write = (row: number, line: number[][], speed: (x: number, h: number, k: number) => number, kind: number) => {
      const L = [0]; for (let k = 1; k < line.length; k++) L.push(L[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]));
      const N = 900, xs: number[][] = []; let T = 0, j = 0, px = line[0][0], ph = line[0][1];
      for (let k = 0; k < N; k++) {
        const want = L[L.length - 1] * k / (N - 1); while (j < L.length - 2 && L[j + 1] < want) j++;
        const f = Math.min((want - L[j]) / Math.max(L[j + 1] - L[j], 1e-9), 1), x = line[j][0] + (line[j + 1][0] - line[j][0]) * f, h = line[j][1] + (line[j + 1][1] - line[j][1]) * f;
        T += Math.hypot(x - px, h - ph) / speed(x, h, k / (N - 1)); px = x; ph = h; xs.push([x, h, T]);
      }
      for (let k = 0, i = 0; k < SKIN_STEPS; k++) { const t = T * k / (SKIN_STEPS - 1); while (i < N - 2 && xs[i + 1][2] < t) i++; const f = Math.min(Math.max((t - xs[i][2]) / Math.max(xs[i + 1][2] - xs[i][2], 1e-9), 0), 1); d.set([xs[i][0] + (xs[i + 1][0] - xs[i][0]) * f, xs[i][1] + (xs[i + 1][1] - xs[i][1]) * f, T, kind], (row * SKIN_STEPS + k) * 4); }
    };
    // The air slows as it nears the point where it lets go.
    write(l * 2, pts, (x, _h, q) => { const lift = 1 - 0.62 * smooth(0.22, 0.42, x) * (1 - smooth(0.46, 0.66, x) * 0.6); return curls ? lift * (q > 0.45 ? 0.42 : 1) * 0.8 : lift * (0.62 + 0.3 * n); }, curls ? 1 : 0);
    const m = curls ? 0.10 + 0.95 * hash(l * 2.7) : n, cl: number[][] = [];
    for (let k = 0; k <= 320; k++) { const x = 0.004 + 1.03 * (k / 320); cl.push([x, layerBand(Math.min(x, 0.99)) * m]); }
    write(l * 2 + 1, cl, x => (x < 0.3 ? 0.75 : 0.95) * (0.6 + 0.35 * m), curls ? 1 : 0);
  }
  const t = new THREE.DataTexture(d, SKIN_STEPS, SKIN_LINES * 2, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

function pathTexture(raw: Int16Array) {
  const n = raw.length / 2, d = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { d[i * 4] = raw[i * 2] / P.scale; d[i * 4 + 1] = raw[i * 2 + 1] / P.scale; }
  const t = new THREE.DataTexture(d, P.steps, P.lines * P.angles.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

/** One flat streak per grain. inst = three numbers of its own. */
function quads(count: number, fill: (i: number) => [number, number, number]) {
  const g = new THREE.InstancedBufferGeometry(), inst = new Float32Array(count * 3); for (let i = 0; i < count; i++) inst.set(fill(i), i * 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
  g.setAttribute('inst', new THREE.InstancedBufferAttribute(inst, 3)); g.instanceCount = count; return g;
}

export const uniforms = {
  uTime: { value: 0 }, uHist: { value: new Float32Array(HIST).fill(4) }, uSize: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 }, uZoom: { value: 1 },
  uFree: { value: 1 }, uSkin: { value: 0 }, uBubble: { value: 0 }, uCling: { value: 0 }, uBandX: { value: 0.3 }, uWake: { value: 0 }, uTidy: { value: 0 },
  uFocus: { value: 0 }, uFocusZ: { value: 318 }, uInk: { value: new THREE.Color('#DCE6F5') }, uExag: { value: 1.45 }, uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, uHole2: { value: new THREE.Vector4(0, 0, 0, 0) },
};

const COMMON = /* glsl */`
  precision highp float; precision highp sampler2D;
  uniform float uTime, uHist[${HIST}], uPx, uZoom, uBubble, uCling, uBandX, uFocus, uFocusZ, uExag, uWake, uTidy; uniform vec2 uSize;
  attribute vec3 inst; varying float vA, vSide, vU;
  const float CH=${C}.0;
  float h1(float n){ return fract(sin(n*91.345+1.7)*47453.5453); }
  float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(h1(i),h1(i+1.0),f)-0.5; }
  float yt(float x){ x=clamp(x,0.0,1.0); return 0.6*(0.2969*sqrt(x)-0.126*x-0.3516*x*x+0.2843*x*x*x-0.1036*x*x*x*x); }
  vec2 nrm(float x){ x=clamp(x,0.012,0.985); float d=(yt(x+0.004)-yt(x-0.004))/0.008; return normalize(vec2(-d,1.0)); }
  float histAt(float lag){ float f=clamp(lag*10.0,0.0,${HIST - 1}.0-0.001); int i=int(f); return mix(uHist[i],uHist[i+1],f-float(i)); }
  vec2 spin(vec2 p,float deg){ float r=-radians(deg),c=cos(r),s=sin(r); p.x-=0.25; return vec2(c*p.x-s*p.y+0.25,s*p.x+c*p.y); }
  float wakeHalf(float x){ return mix(1.0,0.60,uTidy)*(12.0+0.15*max(x-CH,0.0)); }               // how wide the slow air is, in mm, x mm along
  float reach(vec3 w){ return distance(cameraPosition,w)*uZoom; }
  /** A streak from a to b, px wide and between least and most px long. */
  void streak(vec3 a, vec3 b, float px, float least, float most){
    vec4 A=projectionMatrix*viewMatrix*vec4(a,1.0), B=projectionMatrix*viewMatrix*vec4(b,1.0); vec2 sa=A.xy/A.w*uSize*0.5, sb=B.xy/B.w*uSize*0.5, d=sb-sa; float L=length(d); d=L>1e-3?d/L:vec2(1.0,0.0);
    float add=(clamp(L,least*uPx,most*uPx)-L)*0.5; sa-=d*add; sb+=d*add; vec2 q=mix(sa,sb,position.x)+vec2(-d.y,d.x)*position.y*px*0.5*uPx; vec4 c=mix(A,B,position.x); c.xy=q/(uSize*0.5)*c.w; gl_Position=(A.w<1.0||B.w<1.0)?vec4(2.0,2.0,2.0,1.0):c; vU=position.x; vSide=position.y;
  }`;
const HOLE = /* glsl */`uniform vec4 uHole, uHole2; uniform vec2 uSize; float clear(vec4 h){ if(h.z<=0.0) return 1.0; vec2 d=max(abs(gl_FragCoord.xy/uSize-h.xy)-h.zw,0.0)*vec2(uSize.x/uSize.y,1.0); return mix(0.05,1.0,smoothstep(0.0,0.09,length(d))); }   // the air parts around the words
`;
const FRAG = /* glsl */`
  precision highp float; uniform vec3 uInk; varying float vA, vSide, vU; ${HOLE}
  void main(){
    float across=1.0-vSide*vSide, along=smoothstep(0.0,0.75,vU)*smoothstep(1.0,0.90,vU), a=vA*across*(0.10+0.90*along)*clear(uHole)*clear(uHole2);
    if(a<0.004) discard; a=min(a,1.0); gl_FragColor=vec4(uInk*a,a*0.9);
    #include <colorspace_fragment>
  }`;

type Layer = THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
export class Smoke {
  free: Layer; skin: Layer; wake: Layer; edge: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; all: THREE.Mesh[];
  private full: number[];
  constructor(raw: Int16Array, small: boolean) {
    const mat = (vs: string, extra: Record<string, THREE.IUniform> = {}, fs = FRAG) => new THREE.ShaderMaterial({
      uniforms: { ...uniforms, ...extra }, vertexShader: COMMON + vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    });
    this.full = small ? [1700, 1300, 2000] : [5000, 2600, 5200]; const [nFree, nSkin, nWake] = this.full;

    this.free = new THREE.Mesh(quads(nFree, i => { // spread evenly through the air, with a few more close to the wing
      const u = hash(i * 1.31 + 0.7), up = hash(i * 7.7) < 0.5 ? -1 : 1, core = hash(i * 5.17) < 0.72, l = core ? Math.min(Math.max(Math.floor((1 + up * u ** (1 / 1.55)) / 2 * P.core), 0), P.core - 1) : P.core + Math.floor(hash(i * 9.1) * (P.lines - P.core));
      return [l, (hash(i * 3.37) - 0.5) * SPAN * 1.12, hash(i * 2.03 + 0.2) * 1000];
    }), mat(/* glsl */`
      uniform sampler2D uPaths; uniform float uFree, uSkin;
      const float L=${P.lines}.0, A=${P.angles.length}.0, N=${P.steps}.0;
      vec2 raw(float a,float k){ return texelFetch(uPaths,ivec2(int(k),int(a*L+inst.x)),0).xy; }
      vec3 at(float t){
        float deg=histAt(max(0.0,t-0.62)*2.6), a=clamp(deg/2.0,0.0,A-1.001), a0=floor(a), q=clamp(t,0.0,1.0)*(N-1.0), k=min(floor(q),N-2.0);
        vec2 p=mix(mix(raw(a0,k),raw(a0,k+1.0),q-k),mix(raw(a0+1.0,k),raw(a0+1.0,k+1.0),q-k),a-a0);
        float r=radians(deg); p+=(t-clamp(t,0.0,1.0))*${P.time.toFixed(2)}*vec2(cos(r),sin(r));
        float x=p.x;                                                     // make room for the sketched layer and bubble
        if(p.y>0.0 && x>0.3 && x<0.85){ float h=p.y-yt(x), b=0.040*smoothstep(0.40,0.54,x)*smoothstep(0.72,0.56,x); p+=nrm(x)*uExag*(b*uBubble*(1.0-uCling)+0.022*uSkin*smoothstep(0.0,0.7,x))*exp(-h/0.10); }
        return vec3(spin(p,deg)*CH,0.0);
      }
      void main(){
        float s=inst.z, a=h1(s), b=h1(s+7.0), c=h1(s+19.0), life=a+uTime*0.17, n=floor(life), f=fract(life), t=mix(-0.30,1.36,f); vec3 off=vec3(0.0,(h1(s+n*3.0)-0.5)*4.0,mix(inst.y,uFocusZ-c*c*46.0,uFocus));
        vec3 p=at(t)+off, q=at(t+0.0072+0.0075*b)+off; float dist=reach(p);
        streak(p,q,mix(1.15,2.1,c*c)*clamp(520.0/dist,0.85,1.35),2.4,mix(9.0,22.0,b));
        float near=smoothstep(24.0,120.0,dist), far=clamp(pow(640.0/dist,1.5),0.16,1.0), gone=uWake*smoothstep(CH-4.0,CH+10.0,p.x)*smoothstep(1.55,0.9,abs(p.y)/wakeHalf(p.x));
        vA=uFree*smoothstep(0.0,0.12,f)*smoothstep(1.0,0.86,f)*near*far*mix(0.26,0.95,c*c*c)*(1.0-gone);
      }`, { uPaths: { value: pathTexture(raw) } }));

    // Grains in the thin layer. The first group winds into the bubble, the rest pass over it.
    this.skin = new THREE.Mesh(quads(nSkin, i => [i % 5 < 2 ? (i * 7) % 20 : 20 + Math.floor(hash(i * 1.9) * (SKIN_LINES - 20)), i % 3 ? 317 - 16 * hash(i * 3.3) : 312 - 520 * hash(i * 3.3) ** 1.5, hash(i * 5.9) * 1000]), mat(/* glsl */`
      uniform sampler2D uSkinTex; uniform float uSkin; const float N=${SKIN_STEPS}.0; float gTurb, gX, gK;
      vec4 row(float r,float t){ float q=clamp(t,0.0,1.0)*(N-1.0),k=min(floor(q),N-2.0); ivec2 i=ivec2(int(k),int(r)); return mix(texelFetch(uSkinTex,i,0),texelFetch(uSkinTex,i+ivec2(1,0),0),q-k); }
      vec3 at(float t,float time){
        vec4 s=row(inst.x*2.0,t), c=row(inst.x*2.0+1.0,t); float k=smoothstep(0.0,1.0,(uCling*1.55-clamp(c.x-uBandX,0.0,1.0))/0.5);          // the change starts at the band and runs downstream
        float x=mix(s.x,c.x,k), h=mix(s.y*mix(0.25,1.0,uBubble),c.y,k); gTurb=mix(smoothstep(0.69,0.80,s.x)*(1.0-s.w)*uBubble,smoothstep(uBandX,uBandX+0.07,c.x),k); gX=x; gK=k;
        float f=time*7.0+inst.z; h*=1.0+gTurb*(1.1*n1(f*0.9)+0.6*n1(f*2.3+9.0)); h=max(h,0.0012); x+=gTurb*0.012*n1(f*1.7+31.0);
        h*=uExag; vec2 p=vec2(x,yt(x))+nrm(x)*h; if(x>1.0) p.y=h*0.9; return vec3(spin(p,uHist[0])*CH,inst.y+gTurb*5.0*n1(f*0.6+3.0));
      }
      void main(){
        float s=inst.z, a=h1(s), b=h1(s+5.0), trip=mix(row(inst.x*2.0,0.5).z,row(inst.x*2.0+1.0,0.5).z,uCling), life=a+uTime*0.36/trip, f=fract(life), dt=(0.024+0.018*b)/trip;
        vec3 p=at(f,uTime), q=at(min(f+dt,1.0),uTime+0.02); float dist=reach(p), kind=step(inst.x,19.5);
        streak(p,q,mix(1.1,1.9,b*b)*clamp(190.0/dist,0.6,1.25),2.0,mix(7.0,15.0,b));
        float focus=mix(1.0,exp(-pow((inst.y-uFocusZ)/22.0,2.0))*0.95+0.05,uFocus), inBub=smoothstep(0.42,0.50,gX)*smoothstep(0.74,0.66,gX)*(1.0-gK)*uBubble;
        vA=uSkin*smoothstep(0.0,0.06,f)*smoothstep(1.0,0.88,f)*focus*smoothstep(8.0,50.0,dist)*mix(0.30,0.95,b*b)*mix(mix(0.50,1.0,inBub),0.85,gTurb)*mix(1.0,mix(0.2,1.0,uBubble),kind*(1.0-gK));
      }`, { uSkinTex: { value: skinTexture() } }));

    // The wake: slow grains, short streaks, rolled into two rows of eddies that grow and drift downstream.
    this.wake = new THREE.Mesh(quads(nWake, i => [(hash(i * 1.77) + hash(i * 3.91) - 1) * 1.55, 318 - 330 * hash(i * 2.31) ** 1.6, hash(i * 4.7) * 1000]), mat(/* glsl */`
      const float FAR=430.0;
      vec3 at(float y,float x0,float t,float z){                          // y: place across the wake in half widths
        float slow=1.0-mix(0.60,0.44,uTidy)*exp(-y*y*1.3), x=x0+slow*t*118.0, X=CH+x, w=wakeHalf(X), grow=smoothstep(4.0,95.0,x), k=6.2832/72.0, ph=k*(x-t*88.0)-z*0.010+0.5*n1(z*0.05);
        float e=exp(-y*y*0.55), roll=mix(1.0,0.62,uTidy)*grow, side=y>=0.0?0.0:3.1416;
        vec2 o=vec2(0.0); o.y+=w*roll*(0.50*e*sin(ph)+0.20*sin(ph*2.1+side+y)); o.x+=15.0*roll*e*clamp(y*1.6,-1.0,1.0)*cos(ph+side*0.15)+5.0*roll*cos(ph*2.3+side);
        float s=inst.z; o+=w*0.32*grow*vec2(n1(t*2.1+s),n1(t*2.6+s*1.7));
        return vec3(X+o.x,y*w*0.68+o.y,z+7.0*grow*n1(t*1.3+s*2.3));
      }
      void main(){
        float s=inst.z, a=h1(s), b=h1(s+3.0), T=5.2, clock=uTime*0.62+a*T, n=floor(clock/T), t=clock-n*T, x0=-6.0, z=mix(inst.y,uFocusZ-(318.0-inst.y)*0.45,uFocus)+(h1(s+n)-0.5)*8.0, y=inst.x;
        // every grain keeps the wake's own clock, so neighbours turn together
        float glob=uTime*0.62; float slow=1.0-mix(0.60,0.44,uTidy)*exp(-y*y*1.3), born=x0-slow*(glob-t)*118.0; vec3 p=at(y,born,glob,z), q=at(y,born,glob+0.040+0.03*b,z); float x=p.x-CH, dist=reach(p);
        streak(p,q,mix(1.15,2.1,b*b)*clamp(520.0/dist,0.8,1.35),2.0,16.0);
        vA=uWake*smoothstep(-4.0,8.0,x)*smoothstep(FAR,FAR*0.72,x)*smoothstep(0.0,0.05,t/T)*smoothstep(1.0,0.86,t/T)*mix(0.34,1.0,b*b)*smoothstep(1.7,0.9,abs(y))*smoothstep(26.0,120.0,dist)*mix(1.0,exp(-pow((z-uFocusZ)/60.0,2.0)),uFocus)*1.15;
      }`));

    const E = 260, ep = new Float32Array((E + 1) * 6), ei: number[] = []; for (let k = 0; k <= E; k++) for (let q = 0; q < 2; q++) ep.set([k / E, q * 2 - 1, 0], (k * 2 + q) * 3); for (let k = 0; k < E; k++) { const v = k * 2; ei.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3)); eg.setIndex(ei);
    const prof = new Float32Array(256 * 4); for (let k = 0; k < 256; k++) { const x = k / 255; prof.set([bubble(x) + layerSmooth(Math.min(Math.max(x, 0.004), 0.99)) * 1.02, layerBand(Math.min(Math.max(x, 0.004), 0.99)) * 1.02, 0, 0], k * 4); } const pt = new THREE.DataTexture(prof, 256, 1, THREE.RGBAFormat, THREE.FloatType); pt.needsUpdate = true;
    this.edge = new THREE.Mesh(eg, mat(/* glsl */`
      uniform sampler2D uProf; uniform float uSkin; varying float vX, vTurb, vBub;
      vec3 at(float x){ float q=x*255.0, k=min(floor(q),254.0); vec4 v=mix(texelFetch(uProf,ivec2(int(k),0),0),texelFetch(uProf,ivec2(int(k)+1,0),0),q-k); float m=smoothstep(0.0,1.0,(uCling*1.55-clamp(x-uBandX,0.0,1.0))/0.5), h=mix(v.x*mix(0.25,1.0,uBubble),v.y,m);
        vTurb=mix(smoothstep(0.70,0.80,x)*uBubble,smoothstep(uBandX+0.01,uBandX+0.09,x),m); vBub=smoothstep(0.40,0.42,x)*smoothstep(0.735,0.715,x)*(1.0-m)*uBubble; h=h*1.10+0.0010; h*=1.0+vTurb*(0.42*n1(x*38.0-uTime*4.4)+0.30*n1(x*70.0-uTime*7.0)); return vec3(spin(vec2(x,yt(x))+nrm(x)*h*uExag,uHist[0])*CH,uFocusZ); }
      void main(){ float x=mix(0.015,1.0,position.x); vec3 b=at(min(x+0.004,1.0)), a=at(x); if(x>0.996) b=a+vec3(1.0,-0.1,0.0); vX=x;
        vec4 c=projectionMatrix*viewMatrix*vec4(a,1.0), e=projectionMatrix*viewMatrix*vec4(b,1.0); vec2 d=normalize((e.xy/e.w-c.xy/c.w)*uSize+1e-5); c.xy+=vec2(-d.y,d.x)*position.y*2.6*uPx/uSize*c.w; gl_Position=c; vSide=position.y; vU=0.5; vA=uSkin*smoothstep(0.015,0.05,x)*smoothstep(1.0,0.95,x)*uFocus; }`, { uProf: { value: pt } },
      /* glsl */`precision highp float; uniform vec3 uInk; varying float vA,vSide,vU,vX,vTurb,vBub; ${HOLE}
      void main(){ float dot=smoothstep(0.30,0.42,abs(fract(vX*120.0)-0.5)), a=vA*(1.0-vSide*vSide*0.8)*mix(1.0,dot,vBub)*mix(0.92,0.62,vTurb)*clear(uHole)*clear(uHole2); if(a<0.01) discard; gl_FragColor=vec4(uInk*a,a);
        #include <colorspace_fragment>
      }`));
    this.all = [this.free, this.skin, this.wake, this.edge]; this.all.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 4 + i; });
  }
  density(f: number) { [this.free, this.skin, this.wake].forEach((m, i) => m.geometry.instanceCount = Math.round(this.full[i] * Math.min(1, f))); }
}
