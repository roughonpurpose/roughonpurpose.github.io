// The air, drawn only as dots, never lines. They are scattered evenly but in no pattern, no two the same size, and brighter and fainter
// in wisps, like smoke. Each is carried by the flow and leans with its neighbours, so what you see moving is the air, not single dots.
//  1. free: the team's calculated airflow (public/data/paths.bin). Drawn before the wing, so it can never cover it.
//     The sleeve is the same airflow close to the skin, all along the wing. It is hidden behind the wing, and only its lowest layer shows, faintly, in front of it.
//     The room is the same airflow again, filling the whole tunnel around the standing wing, in place of the sheets.
//  2. skin: a sketch of the thin layer at the skin: smooth, then the bubble turning over, then unsteady. Behind the band it stays down.
//  3. wake: a sketch of the slow air behind the wing, winding up into eddies.
import * as THREE from 'three';
import P from '../data/paths.json';
import S from '../data/sketch.json';

export const C = 120, SPAN = 640;
const SLEEVE = [0.003, 0.050];                                 // heights the sleeve's rows start at, above and below, in chords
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
/** Even scatter, the same on every visit. */
let seed = 7; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function pathTexture(raw: Int16Array) {
  const n = raw.length / 2, d = new Float32Array(n * 4), out = (P.lines - P.core) / 2, from = (l: number) => l < out ? P.core + 2 * (out - 1 - l) : l < out + P.core ? l - out : P.core + 2 * (l - out - P.core) + 1;   // lowest line first
  for (let a = 0; a < P.angles.length; a++) for (let l = 0; l < P.lines; l++) for (let k = 0; k < P.steps; k++) { const i = ((a * P.lines + from(l)) * P.steps + k) * 2, o = ((a * P.lines + l) * P.steps + k) * 4; d[o] = raw[i] / P.scale; d[o + 1] = raw[i + 1] / P.scale; }
  const t = new THREE.DataTexture(d, P.steps, P.lines * P.angles.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

/** Which line, counted in fractions, starts this far above (+) or below (-) the one that splits on the wing's nose. The inverse of the spacing in scripts/bake.mjs. */
function lineAt(y: number) {
  const h = Math.abs(y), half = P.lines / 2, core = P.core / 2, q = h < 0.4 ? Math.max(Math.pow(Math.max(h - 0.0006, 0) / 0.4, 1 / 1.9) * core - 0.5, 0) : h < 0.425 ? core - 0.5 + 0.5 * (h - 0.4) / 0.025 : core + (h - 0.425) / 0.028;
  const k = Math.min(q, half - 1.001); return y > 0 ? half + k : half - 1 - k;
}


/** Heights of the paths in the thin layer, in layer thicknesses. */
const LAYER = [0.22, 0.5, 0.8, 1.15, 1.55, 2.0], STEPS = 192;
/** Each path twice: over the bare wing (row 2i) and with the band (row 2i+1). Texel = x, height, time for the whole trip, how much of the height is bubble. Steps are equal in time. */
function skinTexture() {
  const d = new Float32Array(STEPS * LAYER.length * 2 * 4);
  LAYER.forEach((n, l) => [0, 1].forEach(band => {
    const N = 900, xs: number[][] = []; let T = 0, px = 0, ph = 0;
    for (let k = 0; k < N; k++) {
      const x = 0.004 + 1.03 * k / (N - 1), h = band ? layerBand(Math.min(x, 0.99)) * n : bubble(Math.min(x, 1)) + layerSmooth(Math.min(x, 0.99)) * n;
      const slow = band ? (x < 0.3 ? 0.8 : 0.95) : 1 - 0.45 * smooth(0.22, 0.42, x) * (1 - smooth(0.46, 0.66, x) * 0.6);   // the air slows as it nears the point where it lets go
      if (k) T += Math.hypot(x - px, h - ph) / (slow * (0.62 + 0.26 * n)); px = x; ph = h; xs.push([x, h, T]);
    }
    for (let k = 0, i = 0; k < STEPS; k++) { const t = T * k / (STEPS - 1); while (i < N - 2 && xs[i + 1][2] < t) i++; const f = Math.min(Math.max((t - xs[i][2]) / Math.max(xs[i + 1][2] - xs[i][2], 1e-9), 0), 1); d.set([xs[i][0] + (xs[i + 1][0] - xs[i][0]) * f, xs[i][1] + (xs[i + 1][1] - xs[i][1]) * f, T, band ? 0 : bubble(Math.min(xs[i][0], 1))], ((l * 2 + band) * STEPS + k) * 4); }
  }));
  const t = new THREE.DataTexture(d, STEPS, LAYER.length * 2, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
function domeTexture() { const d = new Float32Array(256 * 4); for (let i = 0; i < 256; i++) d[i * 4] = bubble(i / 255); const t = new THREE.DataTexture(d, 256, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }

/**
 * Dot i of an even but irregular scatter over a square, 0..1 both ways. Any first part of the list is evenly spread too, so a crowd can be
 * thinned from the end and never show gaps, clumps or rows. (The R2 sequence, each dot nudged by about a third of the gap to its neighbours.)
 */
const spot = (i: number): [number, number] => { const q = 0.62 / Math.sqrt(i + 1); return [(i * 0.7548776662466927 + q * (rnd() - 0.5) + 1.5) % 1, (i * 0.5698402909980532 + q * (rnd() - 0.5) + 1.5) % 1]; };
/**
 * Where the smoke is, 0..1, over one sheet: u = when a dot is let go (0..1, joined end to end), v = across the sheet (0..1). Thick wisps with thinner air between them, never none,
 * several times longer than they are wide. tall = how many fit across.
 */
function wisps(tall: number, seedling: number) {
  const W = 320, H = 256, out = new Float32Array(W * H), h = (x: number, y: number, o: number) => { let n = Math.imul(x + 7919 * o + seedling * 131, 374761393) ^ Math.imul(y + 31 * o, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (u: number, v: number, along: number, o: number) => { const x = u * along, i = Math.floor(x), j = Math.floor(v), a = x - i, b = v - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b), k = (q: number) => ((q % along) + along) % along;
    return (h(k(i), j, o) * (1 - f) + h(k(i + 1), j, o) * f) * (1 - g) + (h(k(i), j + 1, o) * (1 - f) + h(k(i + 1), j + 1, o) * f) * g; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x / W, v = y / H * tall + 1.3 * noise(u, y / H * tall * 0.3, 5, 9);
    out[y * W + x] = 0.44 + 0.56 * smooth(0.40, 0.68, 0.50 * noise(u, v, 7, 1) + 0.31 * noise(u, v * 2.3 + 9, 16, 2) + 0.19 * noise(u, v * 5.5 + 40, 37, 3)); }
  return (u: number, v: number) => { const x = (u - Math.floor(u)) * W, y = Math.min(v * H, H - 1.001), i = x | 0, j = y | 0, a = x - i, b = y - j, n = (i + 1) % W; return (out[j * W + i % W] * (1 - a) + out[j * W + n] * a) * (1 - b) + (out[(j + 1) * W + i % W] * (1 - a) + out[(j + 1) * W + n] * a) * b; };
}
/** One sheet of air, with more dots where the smoke is thick. ext = place along the wing, height it starts at, how far off it is still drawn: from further away fewer show, so the smoke always looks equally thick. gap = the closest dots get, in millimetres, within reachUp of the wing. */
function field(p: number[], e: number[], z: number, gap: number, reachUp: number, tall: number) {
  const side = 2 * tall * C, long = 1.74 * P.time * C, tiles = Math.round(long / side), all = (side / Math.max(gap, 0.58)) ** 2, smoke = wisps(tall * 44, z);
  const strew = (from: number, to: number, reach: number) => { const part = reach / tall;     // a narrower strip needs fewer dots to be as thick
    for (let i = Math.round(from * part); i < to * part; i++) for (let q = 0; q < tiles; q++) {
      const [a, b] = spot(i), y = ((b + q * 0.37) % 1 * 2 - 1) * reach, u = (q + a) / tiles, w = smoke(u, y / tall / 2 + 0.5); if (rnd() > w * (part < 1 ? 1 - smooth(0.45, 1, Math.abs(y) / reach) : 1)) continue;
      p.push(lineAt(y), u, thick(w)); e.push(z, y, Math.min(side / (GAP * Math.sqrt(i / part + 1)), 99));
    } };
  strew(0, all, tall); if (gap < 0.58) strew(all, (side / gap) ** 2, reachUp);
}
/** A number of its own for each dot, higher in the thick of a wisp: those are drawn a little larger and clearer, and the thin air in between smaller and fainter. */
const thick = (w: number) => 0.4 * rnd() + 0.6 * smooth(0.44, 0.96, w);
const GAP = 0.58;                                                           // millimetres between dots in the thick of a wisp, in the opening view
function geo(p: number[], e: number[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ext', new THREE.Float32BufferAttribute(e, 3)); return g; }

export const uniforms = {
  uTime: { value: 0 }, uFlow: { value: 0 }, uHist: { value: new Float32Array(HIST).fill(4) }, uSize: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 }, uZoom: { value: 1 },
  uFree: { value: 1 }, uSkin: { value: 0 }, uBubble: { value: 0 }, uCling: { value: 0 }, uBandX: { value: 0.3 }, uWake: { value: 0 }, uRoom: { value: 0 }, uTidy: { value: 0 },
  uFocus: { value: 0 }, uFocusZ: { value: 318 }, uInk: { value: new THREE.Color('#C3D2E8') }, uExag: { value: 1.45 },
};

const COMMON = /* glsl */`
  precision highp float; precision highp sampler2D;
  uniform float uTime, uFlow, uHist[${HIST}], uPx, uZoom, uBubble, uCling, uBandX, uFocus, uFocusZ, uExag, uWake, uRoom, uTidy; uniform vec2 uSize;
  attribute vec3 ext; varying float vA, vW;
  const float CH=${C}.0;
  float h1(float n){ n=fract(n*0.1031); n*=n+33.33; n*=n+n; return fract(n); }                      // no sine: it gave thousands of grains the same number
  float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(h1(i),h1(i+1.0),f)-0.5; }
  float yt(float x){ x=clamp(x,0.0,1.0); return 0.6*(0.2969*sqrt(x)-0.126*x-0.3516*x*x+0.2843*x*x*x-0.1036*x*x*x*x); }
  vec2 nrm(float x){ x=clamp(x,0.012,0.985); float d=(yt(x+0.004)-yt(x-0.004))/0.008; return normalize(vec2(-d,1.0)); }
  float histAt(float lag){ float f=clamp(lag*10.0,0.0,${HIST - 1}.0-0.001); int i=int(f); return mix(uHist[i],uHist[i+1],f-float(i)); }
  vec2 spin(vec2 p,float deg){ float r=-radians(deg),c=cos(r),s=sin(r); p.x-=0.25; return vec2(c*p.x-s*p.y+0.25,s*p.x+c*p.y); }
  float wakeHalf(float x){ return mix(1.0,0.60,uTidy)*(12.0+0.15*max(x-CH,0.0)); }               // how wide the slow air is, in mm, x mm along
  float reach(vec3 w){ return distance(cameraPosition,w)*uZoom; }
  /** How far off a sheet is, against the opening view. */
  float away1(float z){ return clamp(reach(vec3(70.0,0.0,z))/330.0,0.3,4.5); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); float n=i.x+i.y*57.0+i.z*113.0; return mix(mix(mix(h1(n),h1(n+1.0),f.x),mix(h1(n+57.0),h1(n+58.0),f.x),f.y),mix(mix(h1(n+113.0),h1(n+114.0),f.x),mix(h1(n+170.0),h1(n+171.0),f.x),f.y),f.z); }
  /** A slow, shared sway: neighbours lean together. */
  vec2 sway(float s,float y,float z){ vec3 q=vec3(s*4.0+500.0,y*5.0+60.0,z*0.010+uTime*0.22+30.0); return vec2(n3(q),n3(q+91.0))-0.5; }
  /** Bigger, livelier turns that drift slower than the dots do, so a stream bends, stretches and folds as it goes instead of sliding by in one piece. Not on the wake screen. */
  vec2 fold(float t,float y,float z){ vec3 q=vec3((t-0.72*uFlow)*2.3+900.0,y*2.4+40.0,z*0.006+uTime*0.34+70.0), k=vec3((t-0.86*uFlow)*8.5+900.0,y*9.0+90.0,z*0.02+uTime*0.6+20.0); return (vec2(n3(q),n3(q+57.0))-0.5)+0.18*(vec2(n3(k),n3(k+57.0))-0.5); }
  /** Thicker and thinner patches that come and go. */
  float breath(float t,float y,float z){ return smoothstep(0.30,0.70,n3(vec3((t-0.66*uFlow)*5.0+900.0,y*7.0+60.0,z*0.02+uTime*0.30+50.0))); }
  /** No two dots alike: many small, a few large. */
  float grain(float r){ return mix(1.0,1.8,r*r*r); }
  void away(){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; }
  /** A round dot px across. A very small one is drawn fainter instead of smaller. Most are faint, some clear, a few bright, except on the wake screen. */
  float crowd(vec3 p){ return clamp(pow(projectionMatrix[1][1]*uSize.y*0.5/uPx/max(-(viewMatrix*vec4(p,1.0)).z,1.0)/0.69,1.5),0.14,1.15); }
  void dot1(vec3 p, float px){ gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); float d=px*uPx, s=max(d,1.6), u=fract(position.y*911.7+position.z*57.3); vA*=min(1.0,d*d/(s*s))*mix(mix(0.20,1.40,pow(u,1.7)),1.0,uWake); vW=s; gl_PointSize=s+1.0; if(gl_Position.w<1.0||vA<0.004) away(); }`;
const PAINT = /* glsl */`if(a<0.003) discard; gl_FragColor=vec4(uInk*a,a*0.95);
    #include <colorspace_fragment>
  }`;
const HEAD = /* glsl */`precision highp float; uniform float uWake; uniform vec3 uInk; varying float vA, vW;`;
const DOT = HEAD + /* glsl */`void main(){ float d=length(gl_PointCoord-0.5)*(vW+1.0), a=mix(0.52*min(vA,1.35),min(vA,1.0),uWake)*(1.0-smoothstep(vW*0.5-0.75,vW*0.5+0.35,d)); ${PAINT}`;

const FREE = /* glsl */`
  uniform sampler2D uPaths; uniform float uFree, uSkin;
  const float L=${P.lines}.0, A=${P.angles.length}.0, N=${P.steps}.0, T0=-0.34, T1=1.40;
  vec2 raw(float a,float k){ float l=floor(position.x); return mix(texelFetch(uPaths,ivec2(int(k),int(a*L+l)),0).xy,texelFetch(uPaths,ivec2(int(k),int(a*L+l+1.0)),0).xy,position.x-l); }
  vec3 at(float t){
    float deg=histAt(max(0.0,t-0.62)*2.6), a=clamp(deg/2.0,0.0,A-1.001), a0=floor(a), q=clamp(t,0.0,1.0)*(N-1.0), k=min(floor(q),N-2.0);
    vec2 p=mix(mix(raw(a0,k),raw(a0,k+1.0),q-k),mix(raw(a0+1.0,k),raw(a0+1.0,k+1.0),q-k),a-a0);
    float r=radians(deg); p+=(t-clamp(t,0.0,1.0))*${P.time.toFixed(2)}*vec2(cos(r),sin(r));
    float x=p.x;                                                           // make room for the sketched layer and bubble
    if(p.y>0.0 && x>0.02 && x<1.2){ float h=p.y-yt(x), b=0.040*smoothstep(0.40,0.54,x)*smoothstep(0.72,0.56,x); p+=nrm(x)*uExag*(b*uBubble*(1.0-uCling)+0.022*uSkin*smoothstep(0.05,0.7,x)*smoothstep(1.2,0.8,x))*exp(-h/0.10); }
    return vec3(spin(p,deg)*CH,mix(ext.x,uFocusZ,step(300.0,ext.x)));
  }
  /** ext = where the sheet stands along the wing, a number of its own, how far off it still shows. */
  float strength(vec3 p,float t){
    float dist=reach(p), front=step(300.0,ext.x), gone=uWake*smoothstep(CH-6.0,CH+10.0,p.x)*smoothstep(1.5,0.9,abs(p.y)/wakeHalf(p.x));
    return uFree*smoothstep(T0,T0+0.22,t)*smoothstep(T1,T1-0.26,t)*smoothstep(24.0,120.0,dist)*(1.0-gone)*mix(0.42*(1.0-uFocus),1.0,front)*mix(1.0,0.55,smoothstep(2.4,3.6,away1(p.z)));
  }`;
const SKIN = /* glsl */`
  uniform sampler2D uSkinTex, uDome; uniform float uSkin; const float N=${STEPS}.0, FLOW=2.7; float gTurb, gK, gX;
  vec4 one(float r,float t){ float q=clamp(t,0.0,1.0)*(N-1.0),k=min(floor(q),N-2.0); ivec2 i=ivec2(int(k),int(r)); return mix(texelFetch(uSkinTex,i,0),texelFetch(uSkinTex,i+ivec2(1,0),0),q-k); }
  float dome(float x){ float q=clamp(x,0.0,1.0)*255.0,k=min(floor(q),254.0); return mix(texelFetch(uDome,ivec2(int(k),0),0).x,texelFetch(uDome,ivec2(int(k)+1,0),0).x,q-k); }
  float swept(float x){ return smoothstep(0.0,1.0,(uCling*1.55-clamp(x-uBandX,0.0,1.0))/0.5); }                         // the change starts at the band and runs downstream
  vec3 onSkin(float x,float h){ h=max(h,0.0010)*uExag; vec2 p=vec2(x,yt(x))+nrm(x)*h; if(x>1.0) p.y=h*0.9; return vec3(spin(p,uHist[0])*CH,uFocusZ+3.0); }
  /** A path in the layer. Once the air turns unsteady the path wavers, and the waves travel with the air. */
  vec3 path(float t){
    float l=floor(position.x), b=position.x-l; vec4 s=mix(one(l*2.0,t),one(l*2.0+2.0,t),b), c=mix(one(l*2.0+1.0,t),one(l*2.0+3.0,t),b); gK=swept(c.x); float x=mix(s.x,c.x,gK), h=mix(s.y-s.w*(1.0-uBubble),c.y,gK); gX=x;
    gTurb=mix(smoothstep(0.68,0.80,x)*uBubble,smoothstep(uBandX,uBandX+0.08,x),gK); float u=x-uFlow*FLOW*0.8, r=ext.y*37.0;
    h+=min(h,0.017)*gTurb*(0.95*n1(u*30.0+r)+0.75*n1(u*74.0+uTime*0.8+r*1.7)); return onSkin(x,h);
  }
  /** Around inside the bubble: downstream along the top, back upstream along the skin. */
  vec3 loop(float q){ float a=-6.28318*q, X=0.560+position.x*(cos(a)<0.0?0.120:0.104)*cos(a), d=dome(X)*uBubble; gX=X; gTurb=0.0; gK=swept(X); return onSkin(X,d*(0.47+0.43*position.x*sin(a))); }
  float show(float dist){ return uSkin*smoothstep(8.0,50.0,dist); }`;
const WAKE = /* glsl */`
  const float FAR=430.0, GAP=74.0, SPEED=84.0;                             // mm between eddies in a row, mm a second
  /** Two sheets of slow air leave the wing and wind up into two rows of eddies, turning opposite ways, that grow as they drift off. */
  vec3 roll(float x,float y){
    float xi=x-uTime*SPEED, w=wakeHalf(CH+x), grow=smoothstep(2.0,165.0,x), calm=mix(1.0,0.55,uTidy); vec2 p=vec2(x,y*w*mix(0.16,1.0,smoothstep(-2.0,70.0,x)));
    for(int k=0;k<4;k++){                                                  // the two nearest eddies of each row
      float side=k<2?1.0:-1.0, off=side>0.0?0.0:0.5, c=floor(xi/GAP-off)+off+(k==0||k==2?0.0:1.0), wob=h1(c*3.7+50.0)-0.5; vec2 e=vec2(c*GAP+uTime*SPEED+wob*9.0,side*w*(0.46+0.12*wob)), d=p-e; float size=mix(8.0,min(0.52*w+4.0,30.0),grow);
      float turn=-side*calm*(5.4+1.4*wob)*grow*exp(-dot(d,d)/(size*size)), C=cos(turn), S=sin(turn); p=e+vec2(C*d.x-S*d.y,S*d.x+C*d.y);
    }
    return vec3(CH+p.x,p.y,uFocusZ);
  }
  float strength(float x,vec3 p){ return uWake*smoothstep(-1.0,3.0,x)*smoothstep(FAR-5.0,FAR*0.62,x)*smoothstep(26.0,120.0,reach(p)); }`;

type Dots = THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
export class Smoke {
  free: Dots; room: Dots; sleeve: Dots; skin: THREE.Group; wake: Dots; all: THREE.Object3D[];
  constructor(raw: Int16Array, small: boolean) {
    const mat = (vs: string, fs: string, extra: Record<string, THREE.IUniform>, behind = false) => new THREE.ShaderMaterial({
      uniforms: { ...uniforms, ...extra }, vertexShader: COMMON + vs, fragmentShader: fs, depthWrite: false, depthTest: !behind, side: THREE.DoubleSide,
      transparent: !behind,                                                 // false puts it in the first pass, before the wing is painted
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    }), put = <T extends THREE.Object3D>(m: T, order: number) => { m.frustumCulled = false; m.renderOrder = order; return m; };

    // 1. The calculated air: one sheet at the near end of the wing, and fainter ones further along it.
    let p: number[] = [], e: number[] = []; field(p, e, 320, small ? 0.42 : 0.26, 0.27, 0.66); for (const z of [110, -130]) field(p, e, z, small ? 1.5 : 1.1, 0.5, 0.5);
    this.free = put(new THREE.Points(geo(p, e), mat(FREE + /* glsl */`
      void main(){
        float k=away1(mix(ext.x,uFocusZ,step(300.0,ext.x))), life=fract(position.y+uFlow/(T1-T0)), t=mix(T0,T1,life); if(k>ext.z){ away(); return; }
        vec3 p=at(t); { vec2 w=spin(p.xy/CH,-uHist[0]); float off=w.x>0.0&&w.x<1.0?abs(w.y)-yt(w.x):length(w-vec2(clamp(w.x,0.0,1.0),0.0)); p.xy+=(sway(t-uFlow,ext.y,p.z)*9.0+fold(t,ext.y,p.z)*20.0*smoothstep(0.02,0.50,off)*(1.0-uWake))*smoothstep(0.01,0.16,off); } { float q=fract(position.z*91.7+position.y*313.1), far=abs(ext.y)/mix(0.5,0.66,step(300.0,ext.x))+(n3(vec3((t-0.8*uFlow)*3.0+900.0,ext.x*0.01+40.0,uTime*0.15+70.0))-0.5)*0.34; vA=mix(smoothstep(q-0.22,q+0.22,smoothstep(1.04,0.52,far)*1.44-0.22),1.0,uWake); }    // the sheet has no edge: its dots just get rarer
        vA*=strength(p,t)*(1.0-uRoom)*mix(mix(0.68,1.18,breath(t,ext.y,p.z)),1.0,uWake)*smoothstep(ext.z,ext.z*0.86,k)*mix(mix(0.46,1.0,position.z),1.35*smoothstep(0.30,0.62,position.z),uWake)*(1.0-uSkin*smoothstep(-0.002,0.004,ext.y)*smoothstep(0.022,0.010,ext.y))*(ext.x<300.0?mix(1.8,1.2,uWake)*smoothstep(125.0,180.0,abs(cameraPosition.y)):1.0); dot1(p,grain(position.z)*mix(1.12,1.0,smoothstep(0.4,1.0,k))*mix(0.85,1.0,step(300.0,ext.x)));
      }`, DOT, { uPaths: { value: pathTexture(raw) } }, true)), -5);

    // The room: a curtain of air as tall as the wing and as long as the tunnel. It meets the front edge, splits, goes round and joins up again.
    // Evenly strewn; the streams in it are drawn by how clear each dot is, so they can bend, thicken and part as they go. Also painted before the wing.
    p = []; e = []; for (let i = 0; i < (small ? 38000 : 112000); i++) { const [a, b] = spot(i), y = (rnd() * 2 - 1) ** 3 * 0.10; p.push(lineAt(y), a, rnd()); e.push(-285 + 760 * b, y, 0); }
    this.room = put(new THREE.Points(geo(p, e), mat(FREE + /* glsl */`
      const float R0=-0.95, R1=2.55;
      void main(){
        float z=ext.x, t=mix(R0,R1,fract(position.y+uFlow*(0.97+0.06*fract(position.z*7.0))/(R1-R0))); vec3 p=at(t); p.z=z; vec2 w=spin(p.xy/CH,-uHist[0]);
        float off=w.x>0.0&&w.x<1.0?abs(w.y)-yt(w.x):length(w-vec2(clamp(w.x,0.0,1.0),0.0)), past=smoothstep(0.9,2.6,w.x), s=t-0.86*uFlow;
        // Long, slow turns up and down the wing, stronger behind it.
        vec2 g=vec2(n3(vec3(s*1.7+900.0,z*0.0075+40.0,uTime*0.20+10.0)),n3(vec3(s*4.2+900.0,z*0.030+80.0,uTime*0.30+60.0)))-0.5; float lift=g.x*mix(38.0,66.0,past)+g.y*mix(5.0,10.0,past);    // gentle enough that the air never folds over itself into a bright crease
        p.xy+=fold(t,0.0,z)*mix(10.0,34.0,past)*smoothstep(0.0,0.30,off); p.z+=lift;
        float a=n3(vec3(s*1.5+900.0,z*0.034+20.0,uTime*0.12+40.0)), b=n3(vec3(s*2.8+900.0,z*0.150+50.0,uTime*0.15+90.0)), c=n3(vec3(s*5.5+900.0,z*0.36+70.0,uTime*0.22+30.0)), m=smoothstep(0.36,0.64,0.46*a+0.34*b+0.20*c);
        // No straight edge anywhere: thick streams reach further out than the thin air between them, and all of it thins away.
        float r=0.5-(a-0.5)*0.9-(b-0.5)*0.5, edge=smoothstep(R0,R0+0.40+0.60*r,t)*smoothstep(R1,R1-1.00-0.90*r,t)*smoothstep(-284.0,-215.0+130.0*r,z)*smoothstep(474.0,330.0-240.0*r,z);
        // And it goes dot by dot: towards an edge there are fewer and fewer of them.
        float q=fract(position.z*37.0); edge*=smoothstep(q-0.25,q+0.25,edge*1.5-0.25);
        // Drawn small, the same dots crowd together, so each is fainter: the air stays as light on a phone as on a laptop.
        vA=uFree*${small ? '2.4' : '2.1'}*crowd(p)*uRoom*edge*mix(0.28,1.0,m)*mix(0.6,1.0,position.z); dot1(p,mix(0.80,1.15,position.z*position.z)*mix(0.85,1.1,m));
      }`, DOT, { uPaths: this.free.material.uniforms.uPaths }, true)), -4);

    // The sleeve: one sheet that meets the front edge, splits, follows the skin above and below and closes up again, and a fainter one further out. From further away fewer show.
    p = []; e = []; const many = small ? 22000 : 46000;
    SLEEVE.flatMap(h => [h, -h]).forEach((h, j) => { const n = j > 1 ? many * 0.45 : many, smoke = wisps(34, 40 + j); for (let i = 0; i < n; i++) { const [a, b] = spot(i); const w = smoke(a, b); if (rnd() > w) continue; p.push(lineAt(h * (0.8 + 0.4 * rnd())), a, (j >> 1) + 0.99 * thick(w)); e.push((b - 0.5) * (SPAN - 6), h, Math.min(2.4 * Math.sqrt(n / (i + 1)), 12)); } });
    this.sleeve = put(new THREE.Points(geo(p, e), mat(FREE + /* glsl */`
      /** 1 if the wing is right behind this dot, as seen from here. The wing is the same all along, so it is enough to follow the line of sight across its profile. */
      float over(vec3 p){
        vec3 d=normalize(p-cameraPosition); vec2 a=spin(p.xy/CH,-uHist[0]), b=spin((p.xy+d.xy*CH)/CH,-uHist[0])-a; float far=((d.z<0.0?-320.0:320.0)-p.z)/(abs(d.z)<1e-4?1e-4:d.z)/CH, best=-1.0, s0=0.0, s1=min(far,8.0);
        if(abs(b.x)>1e-4){ float u=(0.0-a.x)/b.x, v=(1.0-a.x)/b.x; s0=max(s0,min(u,v)); s1=min(s1,max(u,v)); } if(s1<=s0) return 0.0;
        for(int i=0;i<16;i++){ vec2 q=a+b*mix(s0,s1,(float(i)+0.5)/16.0); best=max(best,yt(q.x)-abs(q.y)); } return smoothstep(-0.012,0.006,best);
      }
      void main(){
        // Fewer dots where the sheet is seen edge-on, and fainter ones at the front edge, where it splits: they would pile up into a white line.
        float t=mix(T0,T1,fract(position.y+uFlow/(T1-T0))); vec3 p=at(t); vec2 w=spin(p.xy/CH,-uHist[0]); if(w.x>0.0&&w.x<1.0) p.xy=spin(vec2(w.x,sign(ext.y)*max(abs(w.y),yt(w.x)+0.012)),uHist[0])*CH;
        vec3 look=normalize(cameraPosition-p); float k=away1(p.z)*mix(1.9,1.0,smoothstep(0.06,0.40,abs(look.y))), row=floor(position.z), rn=fract(position.z), o=over(p);
        vA=uFree*mix(1.0,min(crowd(p),1.0),uRoom)*(1.0-uFocus)*smoothstep(-0.62,-0.18,w.x)*smoothstep(1.75,1.15,w.x)*mix(0.22,1.0,smoothstep(0.012,0.06,abs(w.x-0.004)))*smoothstep(ext.z,ext.z*0.6,k)*mix(1.0,0.5,row)*0.9*(ext.y<0.0&&row<0.5?smoothstep(-0.03,0.03,w.x)*smoothstep(1.04,0.98,w.x):1.0)*mix(0.42,1.0,rn)*mix(1.0,row<0.5?0.26*(1.0-0.5*uRoom):0.0,o)*(1.0-uWake*smoothstep(1.0,1.1,w.x));
        dot1(p,grain(rn)); gl_Position.z-=0.0006*gl_Position.w;
      }`, DOT, { uPaths: this.free.material.uniforms.uPaths })), 4);

    // 2. The thin layer, the bubble and what follows it.
    p = []; e = []; const rows = 6, top = LAYER.length - 1.02, n = small ? 420 : 700;
    for (let i = 0; i < rows * n; i++) { const [a, b] = spot(i); p.push(b * top, a, rnd()); e.push(0, 0, 0); }
    for (let i = 0; i < (small ? 600 : 1000); i++) { const [a, b] = spot(i); p.push(Math.sqrt(0.03 + 0.97 * b), a, rnd()); e.push(1, 0, 0); }
    const tex = { uSkinTex: { value: skinTexture() }, uDome: { value: domeTexture() } }, fp: number[] = [], ix: number[] = []; for (let k = 0; k <= 90; k++) { fp.push(k / 90, -1, 0, k / 90, 1, 0); if (k < 90) { const v = k * 2; ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
    const fill = geo(fp, fp.map(() => 0)); fill.setIndex(ix);
    this.skin = new THREE.Group().add(put(new THREE.Mesh(fill, mat(SKIN + /* glsl */`
      void main(){ float x=mix(0.40,0.72,position.x), h=dome(x); vec3 p=onSkin(x,h*uBubble*step(0.0,position.y)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); vW=0.0; vA=show(reach(p))*0.085*uBubble*(1.0-swept(x))*smoothstep(0.0,0.012,h); }`, HEAD + /* glsl */`void main(){ float a=vA; ${PAINT}`, tex)), 5), put(new THREE.Points(geo(p, e), mat(SKIN + /* glsl */`
      void main(){
        float size=mix(1.25,2.4,position.z*position.z), lit=mix(0.55,1.0,position.z);
        if(ext.x>0.5){ vec3 p=loop(position.y+uTime*0.17); vA=lit*show(reach(p))*smoothstep(0.35,0.9,uBubble)*(1.0-gK); float g=6.28318*(position.y+0.35*position.x); vA*=mix(0.10,1.0,smoothstep(0.36,0.62,n3(vec3(cos(g)*position.x*2.6+20.0,sin(g)*position.x*2.6+20.0,uTime*0.10)))); dot1(p,size); return; }
        float l=floor(position.x), T=mix(one(l*2.0,0.5).z,one(l*2.0+1.0,0.5).z,uCling), f=fract(position.y+uFlow*FLOW/T); vec3 p=path(f);
        vA=lit*show(reach(p))*smoothstep(0.0,0.03,f)*smoothstep(1.0,0.90,f)*mix(1.0,0.7,position.x/5.0)*mix(0.12,1.0,smoothstep(0.34,0.66,0.6*n3(vec3((f-uFlow*FLOW/T)*16.0+400.0,position.x*1.7,3.0))+0.4*n3(vec3((f-uFlow*FLOW/T)*38.0+400.0,position.x*4.0,8.0)))); dot1(p,size);
      }`, DOT, tex)), 6));

    // 3. The wake. It starts thin, so only every fourth dot shows there and the rest come in as it spreads: they never pile up into a streak.
    p = []; e = []; const wn = small ? 2600 : 5200; for (let i = 0; i < wn; i++) { const [a, b] = spot(i); p.push((b * 2 - 1) * 0.56, a, rnd()); e.push(i < wn / 4 ? 0 : 1, 0, 0); }
    this.wake = put(new THREE.Points(geo(p, e), mat(WAKE + /* glsl */`
      void main(){ float x=fract(position.y+uTime*SPEED/FAR)*FAR; vec3 p=roll(x,position.x); vA=strength(x,p)*mix(0.75,1.0,smoothstep(0.0,70.0,x))*mix(1.0,smoothstep(45.0,105.0,x),ext.x); vA*=mix(0.6,1.0,position.z); dot1(p,mix(1.15,2.2,position.z*position.z)); }`, DOT, {})), 7);
    this.all = [this.free, this.room, this.sleeve, this.skin, this.wake];
  }
  /** The far sheets come last in the list, so a slower machine loses those first. */
  density(f: number) { const g = this.free.geometry; g.setDrawRange(0, Math.round(g.getAttribute('position').count * (f < 0.5 ? 0.8 : 1))); }
}
