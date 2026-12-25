// The air. Two families of filaments, both moved entirely on the GPU:
//  1. Streamlines traced through the team's calculated airflow (public/data/paths.bin).
//  2. A sketch of the thin layer at the skin: the bubble on the smooth wing, and the clinging air behind the band.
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
/** Every skin filament twice: over the bare wing (row 2i) and behind the band (row 2i+1). Texel = x, height, travel time, kind. */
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
      let T = 0, j = 0, px = line[0][0], ph = line[0][1];
      for (let k = 0; k < SKIN_STEPS; k++) {
        const want = L[L.length - 1] * k / (SKIN_STEPS - 1); while (j < L.length - 2 && L[j + 1] < want) j++;
        const f = Math.min((want - L[j]) / Math.max(L[j + 1] - L[j], 1e-9), 1), x = line[j][0] + (line[j + 1][0] - line[j][0]) * f, h = line[j][1] + (line[j + 1][1] - line[j][1]) * f;
        T += Math.hypot(x - px, h - ph) / speed(x, h, k / (SKIN_STEPS - 1)); px = x; ph = h;
        d.set([x, h, T, kind], (row * SKIN_STEPS + k) * 4);
      }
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

function ribbons(count: number, seg: number, fill: (i: number) => [number, number, number]) {
  const g = new THREE.InstancedBufferGeometry(), pos = new Float32Array((seg + 1) * 2 * 3), idx: number[] = [];
  for (let k = 0; k <= seg; k++) for (let s = 0; s < 2; s++) pos.set([k / seg, s * 2 - 1, 0], (k * 2 + s) * 3);
  for (let k = 0; k < seg; k++) { const v = k * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
  const inst = new Float32Array(count * 3); for (let i = 0; i < count; i++) inst.set(fill(i), i * 3);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  g.setAttribute('inst', new THREE.InstancedBufferAttribute(inst, 3)); g.instanceCount = count;
  return g;
}

export const uniforms = {
  uTime: { value: 0 }, uHist: { value: new Float32Array(HIST).fill(4) }, uSize: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 },
  uOuter: { value: 1 }, uSkin: { value: 0 }, uBubble: { value: 0 }, uCling: { value: 0 }, uBandX: { value: 0.3 }, uThin: { value: 1 },
  uFocus: { value: 0 }, uFocusZ: { value: 318 }, uLight: { value: new THREE.Vector3(-0.25, 0.75, -0.6).normalize() }, uInk: { value: new THREE.Color('#DCE6F5') }, uReveal: { value: 1 }, uExag: { value: 1.45 }, uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
};

const COMMON = /* glsl */`
  precision highp float; precision highp sampler2D;
  uniform float uTime, uHist[${HIST}], uPx, uBubble, uCling, uBandX, uFocus, uFocusZ, uThin, uExag; uniform vec2 uSize; uniform vec3 uLight;
  attribute vec3 inst; varying float vA, vSide, vPhase, vSeed, vTurb;
  const float CH=${C}.0;
  float yt(float x){ x=clamp(x,0.0,1.0); return 0.6*(0.2969*sqrt(x)-0.126*x-0.3516*x*x+0.2843*x*x*x-0.1036*x*x*x*x); }
  vec2 nrm(float x){ x=clamp(x,0.012,0.985); float d=(yt(x+0.004)-yt(x-0.004))/0.008; return normalize(vec2(-d,1.0)); }
  float histAt(float lag){ float f=clamp(lag*10.0,0.0,${HIST - 1}.0-0.001); int i=int(f); return mix(uHist[i],uHist[i+1],f-float(i)); }
  vec2 spin(vec2 p,float deg){ float r=-radians(deg),c=cos(r),s=sin(r); p.x-=0.25; return vec2(c*p.x-s*p.y+0.25,s*p.x+c*p.y); }
  float sheen(vec3 T, vec3 w){ vec3 V=normalize(cameraPosition-w); float tl=dot(T,uLight), tv=dot(T,V); float sl=sqrt(max(0.0,1.0-tl*tl)), sv=sqrt(max(0.0,1.0-tv*tv)); return 0.55*sl+1.5*pow(max(0.0,sl*sv-tl*tv),9.0); }
  void ribbon(vec3 w, vec3 n, float px){
    vec4 c=projectionMatrix*viewMatrix*vec4(w,1.0), e=projectionMatrix*viewMatrix*vec4(n,1.0);
    vec2 d=(e.xy/e.w-c.xy/c.w)*uSize; d=length(d)>1e-4?normalize(d):vec2(1.0,0.0);
    c.xy+=vec2(-d.y,d.x)*position.y*px*uPx/uSize*c.w; gl_Position=c;
  }`;
const FRAG = /* glsl */`
  precision highp float; uniform vec3 uInk; uniform vec4 uHole; uniform vec2 uSize; varying float vA, vSide, vPhase, vSeed, vTurb;
  float h1(float n){ return fract(sin(n*91.345)*47453.5453); }
  float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(h1(i),h1(i+1.0),f); }
  void main(){
    float s=vPhase+vSeed*37.0;
    float puff=0.22+1.05*pow(n1(s*2.1),2.0)+0.30*n1(s*7.0)*n1(s*1.3+9.0);
    float d=vSide*vSide, core=exp(-d*mix(26.0,9.0,vTurb)), halo=exp(-d*3.6)-0.027;
    float a=(core*0.85+halo*0.20)*puff*vA;
    vec2 g=gl_FragCoord.xy/uSize, hd=max(abs(g-uHole.xy)-uHole.zw,0.0)*vec2(uSize.x/uSize.y,1.0); if(uHole.z>0.0) a*=mix(0.10,1.0,smoothstep(0.0,0.13,length(hd)));   // the smoke parts around the words
    if(a<0.003) discard;
    a=1.0-exp(-a*1.35);
    gl_FragColor=vec4(uInk*a,a*0.86);
    #include <colorspace_fragment>
  }`;

export class Smoke {
  outer: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; skin: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private nOuter: number; private nSkin: number;
  constructor(raw: Int16Array, small: boolean) {
    this.nOuter = small ? 380 : 700; this.nSkin = small ? 120 : 190;
    const mat = (vs: string, extra: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
      uniforms: { ...uniforms, ...extra }, vertexShader: COMMON + vs, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    });
    const outerVS = /* glsl */`
      uniform sampler2D uPaths; uniform float uOuter, uSkin;
      const float L=${P.lines}.0, A=${P.angles.length}.0, N=${P.steps}.0;
      vec2 raw(float a,float k){ return texelFetch(uPaths,ivec2(int(k),int(a*L+inst.x)),0).xy; }
      vec3 at(float t){
        float deg=histAt(max(0.0,t-0.62)*2.6), a=clamp(deg/2.0,0.0,A-1.001), a0=floor(a), q=clamp(t,0.0,1.0)*(N-1.0), k=min(floor(q),N-2.0);
        vec2 p=mix(mix(raw(a0,k),raw(a0,k+1.0),q-k),mix(raw(a0+1.0,k),raw(a0+1.0,k+1.0),q-k),a-a0);
        float r=radians(deg); p+=(t-clamp(t,0.0,1.0))*${P.time.toFixed(2)}*vec2(cos(r),sin(r));
        float x=p.x;                                                     // make room for the sketched bubble
        if(p.y>0.0 && x>0.3 && x<0.85){ float h=p.y-yt(x), b=0.040*smoothstep(0.40,0.54,x)*smoothstep(0.72,0.56,x); p+=nrm(x)*uExag*(b*uBubble*(1.0-uCling)+0.022*uSkin*smoothstep(0.0,0.7,x))*exp(-h/0.10); }
        p=spin(p,deg); return vec3(p*CH,inst.y+(fract(inst.z*71.3)-0.5)*3.0);
      }
      void main(){
        float t=mix(-0.42,1.36,position.x); vec3 w=at(t), n=at(t+0.006); vec3 T=normalize(n-w);
        float dist=distance(cameraPosition,w);
        ribbon(w,n,mix(3.4,6.5,inst.z)*uThin*clamp(560.0/dist,0.5,1.6));
        float ends=smoothstep(-0.36,0.22,t)*smoothstep(1.34,0.70,t), near=smoothstep(14.0,90.0,dist);
        float line=abs((inst.x+0.5)/L*2.0-1.0);
        float foc=mix(1.0,exp(-pow((w.z-uFocusZ)/26.0,2.0))*0.95+0.035,uFocus);
        vA=uOuter*ends*near*foc*(0.05+0.85*inst.z*inst.z*inst.z)*mix(1.0,0.45,line)*sheen(T,w)*0.52*clamp(pow(470.0/dist,2.4),0.10,1.25);
        vSide=position.y; vSeed=inst.z; vPhase=t*5.2-uTime*0.92; vTurb=0.0;
      }`;
    this.outer = new THREE.Mesh(ribbons(this.nOuter, small ? 110 : 170, i => {
      const l = Math.floor(((i * 0.61803398875) % 1) * P.lines), cl = Math.round(hash(i * 1.7) * 22) / 22;      // loose bundles, like ports on a smoke rake
      return [l, (cl - 0.5 + (hash(i * 2.9) - 0.5) * 0.045) * SPAN * 0.98, hash(i * 4.3)];
    }), mat(outerVS, { uPaths: { value: pathTexture(raw) } }));

    const skinVS = /* glsl */`
      uniform sampler2D uSkinTex; uniform float uSkin; 
      const float N=${SKIN_STEPS}.0;
      vec4 row(float r,float t){ float q=clamp(t,0.0,1.0)*(N-1.0),k=min(floor(q),N-2.0); ivec2 i=ivec2(int(k),int(r)); return mix(texelFetch(uSkinTex,i,0),texelFetch(uSkinTex,i+ivec2(1,0),0),q-k); }
      float h1(float n){ return fract(sin(n*91.345)*47453.5453); }
      float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(h1(i),h1(i+1.0),f)-0.5; }
      float gK, gTurb, gPhase, gX, gKind;
      vec3 at(float t){
        vec4 s=row(inst.x*2.0,t), c=row(inst.x*2.0+1.0,t);
        float k=smoothstep(0.0,1.0,(uCling*1.55-clamp(c.x-uBandX,0.0,1.0))/0.5);          // the change starts at the band and runs downstream
        float x=mix(s.x,c.x,k), h=mix(s.y*mix(0.25,1.0,uBubble),c.y,k);
        gTurb=mix(smoothstep(0.69,0.80,s.x)*(1.0-s.w)*uBubble,smoothstep(uBandX,uBandX+0.07,c.x),k); gPhase=mix(s.z,c.z,k); gX=x; gK=k; gKind=s.w;
        float f=x*30.0-uTime*3.4+inst.z*4.0, g=x*17.0-uTime*2.5+inst.z*9.0;
        h*=1.0+gTurb*(0.95*n1(f*0.55+inst.z*50.0)+0.55*n1(g*1.9+inst.z*170.0)+0.22*n1(f*2.1)); h=max(h,0.0012);
        x+=gTurb*0.006*sin(g*2.1);
        h*=uExag; vec2 p=vec2(x,yt(x))+nrm(x)*h; if(x>1.0) p.y=h*0.9;
        p=spin(p,uHist[0]); return vec3(p*CH,inst.y+gTurb*(1.8*sin(f*0.8+2.0)+1.2*sin(g)));
      }
      void main(){
        float t=position.x; vec3 n=at(min(t+0.004,1.0)), w=at(t>0.996?0.996:t); if(t>0.996) n=at(1.0); vec3 T=normalize(n-w+1e-6);
        w=at(t); if(t>0.996) n=w+T;
        float dist=distance(cameraPosition,w);
        ribbon(w,n,mix(3.0,6.5,inst.z)*mix(1.0,1.25,gTurb)*clamp(170.0/dist,0.5,1.35));
        float foc=mix(1.0,exp(-pow((inst.y-uFocusZ)/26.0,2.0))+0.05,uFocus);
        float ends=smoothstep(0.0,0.10,t)*mix(smoothstep(1.0,0.86,t),smoothstep(1.0,0.80,t),gKind);
        vA=uSkin*ends*foc*(0.10+0.72*inst.z*inst.z)*mix(mix(0.15,0.62,smoothstep(0.32,0.52,gX)*(1.0-gK)),0.34,gTurb)*(0.45+0.55*sheen(T,w))*smoothstep(8.0,50.0,dist);
        vSide=position.y; vSeed=inst.z; vPhase=gPhase*8.5-uTime*1.5; vTurb=gTurb*0.7;
      }`;
    this.skin = new THREE.Mesh(ribbons(this.nSkin, 190, i => [i < 52 ? (i * 17) % SKIN_LINES : Math.floor(((i * 0.61803398875) % 1) * SKIN_LINES), i < 52 ? 317 - 7 * hash(i * 3.3) : 312 - 560 * hash(i * 3.3) ** 1.7, i < 52 ? 0.35 + 0.65 * hash(i * 5.9) : hash(i * 5.9) * 0.7]), mat(skinVS, { uSkinTex: { value: skinTexture() } }));
    this.outer.frustumCulled = this.skin.frustumCulled = false; this.outer.renderOrder = 5; this.skin.renderOrder = 6;
  }
  density(f: number) { this.outer.geometry.instanceCount = Math.round(this.nOuter * f); this.skin.geometry.instanceCount = Math.round(this.nSkin * Math.min(1, f * 1.2)); }
}
