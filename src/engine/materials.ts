import * as THREE from 'three';
import { C } from './smoke';

/** Printed plastic, modelled on the team's own wing photos and microscope pictures. Every mark follows how the part was made:
 *  each half is printed flat, so the skin is a staircase in height whose treads widen into stripes near the thickest point;
 *  each layer is laid in 0.42 mm lines at 45 degrees, turning the other way on the next layer; the three sections meet in fine joints;
 *  the cut end shows its outline walls, its fill lines and the dark seam between the two halves. */
export const print = { uRough: { value: 0 }, uSplit: { value: 9999 }, uDim: { value: 1 }, uOpen: { value: 0 }, uShade: { value: new THREE.Vector2(36, 0) }, uHaze: { value: 1 }, uZoom: { value: 1 } };
export function plastic(color: string) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, specularIntensity: 0.75, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#dfe6f2'), transparent: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, print);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vObjN, vXV, vYV, vZV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position; vObjN=normal; vXV=normalize(normalMatrix*vec3(1.0,0.0,0.0)); vYV=normalize(normalMatrix*vec3(0.0,1.0,0.0)); vZV=normalize(normalMatrix*vec3(0.0,0.0,1.0));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj, vObjN, vXV, vYV, vZV; uniform float uRough,uSplit,uDim,uOpen,uHaze,uZoom; uniform vec2 uShade;
      float ph(float n){ return fract(sin(n*91.345+3.1)*47453.5453); }
      float ph2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float pn1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(ph(i),ph(i+1.0),f); }
      float pn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(ph2(i),ph2(i+vec2(1,0)),f.x),mix(ph2(i+vec2(0,1)),ph2(i+vec2(1,1)),f.x),f.y); }
      float skinAt(float x){ x=clamp(x/120.0,0.0,1.0); return 72.0*(0.2969*sqrt(x)-0.126*x-0.3516*x*x+0.2843*x*x*x-0.1036*x*x*x*x); }
      float keep(float w){ return 1.0-smoothstep(0.30,0.85,w); }               // a pattern finer than a pixel fades to its average
      float pTone, pGloss; vec3 pBump;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 O=vObj, N0=normalize(vObjN); float ay=abs(O.y), sd=O.y>=0.0?1.0:-1.0, rg=max(uRough,step(uSplit,O.z));
        float deep=skinAt(O.x)-ay, endF=smoothstep(0.80,0.95,abs(N0.z)), inner=smoothstep(0.35,0.75,deep)*(1.0-endF), outer=(1.0-inner)*(1.0-endF);
        float sec=O.z<200.0?0.0:O.z<440.0?1.0:2.0, sid=sec*7.0+sd*2.0; pTone=1.0; pGloss=0.0; pBump=vec3(0.0);
        // the skin: treads, their edges, and the lines each tread is laid in
        float lay=mix(0.10,0.28,rg), q=ay/lay, wq=fwidth(q), id=floor(q), f=fract(q), kq=keep(wq);
        float edge=smoothstep(max(0.16,wq*1.6),0.0,min(f,1.0-f)); float tread=ph(id+sid*13.7)-0.5;
        float alt=mod(id,2.0)<0.5?1.0:-1.0, g=(O.x+alt*O.z)*0.7071/0.42, wg=fwidth((O.x+O.z)*0.7071/0.42)+fwidth((O.x-O.z)*0.7071/0.42), kg=keep(wg*0.7);
        float rib=sin(g*6.2832), streak=pn1(ay*3.1+sid*5.0)-0.5+0.6*(pn1(ay*9.0+sid*3.0)-0.5)*keep(fwidth(ay*9.0));
        float dust=pn2(vec2(O.x*1.3,O.z*1.1)+sid)-0.5, wear=pn2(vec2(O.x*0.055,O.z*0.028)+sid*3.0)-0.5, sc=O.z*5.0+pn1(O.x*0.4)*2.0, scr=(pn2(vec2(sc,O.x*0.35))-0.5)*keep(fwidth(sc));
        pTone+=outer*(tread*kq*mix(0.10,0.17,rg)-edge*kq*mix(0.07,0.26,rg)+streak*mix(0.09,0.12,rg)+rib*kg*mix(0.012,0.075,rg)+scr*mix(0.07,0.0,rg)+wear*0.10+dust*0.03+(ph(sid)-0.5)*0.07);
        pGloss+=outer*(tread*kq*0.22+streak*0.16+scr*mix(0.20,0.0,rg)+wear*0.14+mix(-0.03,0.10,rg)+(ph(sid+4.0)-0.5)*0.10);
        pBump+=outer*(vYV*sd*(f-0.5+edge*sign(f-0.5)*0.4)*kq*mix(0.07,0.42,rg)+(vXV+vZV*alt)*0.7071*cos(g*6.2832)*kg*mix(0.018,0.16,rg)+vYV*sd*streak*mix(0.05,0.09,rg)*smoothstep(0.0,1.0,ay));
        // joints between the three sections
        float jd=min(abs(O.z-200.0),abs(O.z-440.0)), wj=fwidth(O.z), jl=(1.0-smoothstep(0.10,0.16+wj,jd))*min(1.0,0.34/max(wj,0.2)); pTone*=1.0-outer*(jl*0.62+0.10*exp(-jd*1.1))*(1.0-uOpen);
        // the cut ends: outline walls, then fill lines, and the seam where the halves meet
        float wl=deep/0.42, ww=fwidth(wl), wall=step(wl,3.0), fil=(O.x+O.y*sd)*0.7071/0.42, wf=fwidth(fil); float ln=mix(cos(fil*6.2832)*keep(wf),cos(wl*6.2832)*keep(ww),wall);
        pTone*=1.0+endF*(ln*0.085+(pn2(O.xy*0.9)-0.5)*0.10+wall*0.05+0.22*(1.0-smoothstep(0.0,0.35+fwidth(deep),deep))); pBump+=endF*vYV*ln*0.10; pGloss+=endF*0.16;
        float wy=fwidth(O.y), seam=(1.0-smoothstep(0.07,0.12+wy,ay))*min(1.0,0.26/max(wy,0.15)); pTone*=1.0-(endF*0.85+outer*0.30)*seam*(1.0-uOpen);
        // holes go dark as they run in
        float in0=min(O.z,640.0-O.z); pTone*=mix(1.0,0.04+0.30*exp(-in0*0.42),inner*(1.0-uOpen)*step(in0,150.0));
        // the band leaves a thin soft shadow where it meets the skin
        float bd=max(uShade.x-O.x,O.x-uShade.x-5.5); pTone*=1.0-uShade.y*outer*step(0.0,O.y)*step(9.5,O.z)*step(O.z,630.5)*0.42*exp(-max(bd,0.0)*0.9);
        diffuseColor.rgb*=uDim*clamp(pTone,0.02,1.5);
      }`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n{ float far=smoothstep(520.0,1150.0,length(vViewPosition)*uZoom); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(0.018,0.034,0.075),far*uHaze*0.42); }')   // night air between you and the far end
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+pGloss,0.22,0.95);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+pBump-normal*dot(pBump,normal)*0.5);');
  };
  return m;
}
export const carbon = () => {
  const m = new THREE.MeshStandardMaterial({ color: '#17181c', roughness: 0.42, metalness: 0.35, transparent: true });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vON;').replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec2 wv=vec2(atan(vO.y,vO.x-36.0)*5.0+vO.z,atan(vO.y,vO.x-36.0)*5.0-vO.z)*0.9; float ck=step(0.0,sin(wv.x)*sin(wv.y)), cap=step(0.9,abs(vON.z)), rr=length(vO.xy-vec2(36.0,0.0)); roughnessFactor=mix(mix(0.30,0.62,ck),0.7,cap); diffuseColor.rgb*=mix(mix(0.8,1.5,ck),mix(0.10,1.3,smoothstep(3.7,4.05,rr)),cap);`);   // cut end: a ring, dark inside
  };
  return m;
};

/** The band: one strip that can sit in a coil, unroll, hover, slide, press down and peel. All in the vertex shader. */
export function bandUniforms() {
  return { bX: { value: 36 }, bRoll: { value: 620 }, bHover: { value: 0 }, bSlide: { value: 0 }, bPress: { value: 900 }, bPeel: { value: 0 }, bLift: { value: 0 }, bFlat: { value: 0 }, bAlpha: { value: 1 }, bWave: { value: 0 } };
}
const DEFORM = /* glsl */`
  uniform float bX,bRoll,bHover,bSlide,bPress,bPeel,bLift,bFlat,bWave; varying float vS;
  float skinY(float x){ x=clamp(x/${C}.0,0.0,1.0); return ${C}.0*0.6*(0.2969*sqrt(x)-0.126*x-0.3516*x*x+0.2843*x*x*x-0.1036*x*x*x*x); }
  vec3 bandAt(vec3 p){
    float s=p.z, z=s, y=0.0, a=0.0; vS=s;
    float zf=620.0*(1.0-bPeel);
    if(s>bRoll){ float e=s-bRoll, rem=620.0-bRoll, th=2.1, R0=sqrt(70.0+rem*th/3.14159), R=sqrt(max(R0*R0-e*th/3.14159,1.0)); a=(R0-R)*6.28318/th; z=bRoll+R*sin(a); y=R0-R*cos(a); }
    else if(s>zf && bPeel>0.0001){ float e=s-zf, R=34.0+26.0*bPeel, am=2.35; a=min(e/R,am); z=zf+R*sin(a); y=R*(1.0-cos(a)); float r=max(e-R*am,0.0); z+=r*cos(a); y+=r*sin(a); y=min(y,1e4); }
    float pressed=smoothstep(0.0,70.0,bPress-s);
    y+=bHover*(1.0-pressed)+bLift+bWave*sin(3.14159*clamp(s/620.0,0.0,1.0))*0.4;
    y+=p.y*cos(a)+0.05; z-=p.y*sin(a);
    if(bFlat>0.5) return vec3(p.x,y,z);
    float xc=bX+bSlide+2.75, d=(skinY(xc+1.0)-skinY(xc-1.0))*0.5; vec2 n=normalize(vec2(-d,1.0));
    float x=bX+bSlide+p.x; return vec3(vec2(x,skinY(x))+n*y,z+10.0);
  }`;
export function bandMaterial(u: ReturnType<typeof bandUniforms>) {
  const m = new THREE.MeshStandardMaterial({ color: '#C4492A', roughness: 0.82, envMapIntensity: 0.15, flatShading: true, transparent: true, side: THREE.DoubleSide, emissive: '#C4492A', emissiveIntensity: 0.22 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DEFORM).replace('#include <begin_vertex>', 'vec3 transformed=bandAt(position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float bAlpha; varying float vS;').replace('#include <color_fragment>', '#include <color_fragment>\nif(vS>620.01) discard; diffuseColor.a*=bAlpha;');
  };
  return m;
}
export function bandDepth(u: ReturnType<typeof bandUniforms>) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DEFORM).replace('#include <begin_vertex>', 'vec3 transformed=bandAt(position);'); };
  return m;
}
