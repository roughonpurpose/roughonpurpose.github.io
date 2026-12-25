import * as THREE from 'three';
import { C } from './smoke';

/** Printed plastic. The ridges are real geometry: a flat-printed half wing is a staircase in height,
 *  so the steps crowd at the edges and widen near the thickest point, as they do on the bench. */
export const print = { uRough: { value: 0 }, uSplit: { value: 9999 }, uDim: { value: 1 } };
export function plastic(color: string, layers = true) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0, transparent: true });
  if (layers) m.onBeforeCompile = s => {
    Object.assign(s.uniforms, print);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vUpV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position; vUpV=normalize(normalMatrix*vec3(0.0,1.0,0.0));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vUpV; uniform float uRough,uSplit,uDim;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=uDim;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float isB=step(uSplit,vObj.z); float rg=max(uRough,isB);
        float lay=mix(0.10,0.28,rg), q=abs(vObj.y)/lay, w=fwidth(q); float f=fract(q)-0.5;
        float vis=(1.0-smoothstep(0.35,0.9,w));
        vec3 up=vUpV*(vObj.y>=0.0?1.0:-1.0); vec3 tang=up-normal*dot(up,normal); float tl=length(tang); tang=tl>1e-4?tang/tl:vec3(0.0);
        float edge=smoothstep(0.5-max(w*1.5,0.10),0.5,abs(f));
        normal=normalize(normal+tang*(f*mix(0.10,0.55,rg)+edge*sign(f)*mix(0.05,0.35,rg))*vis*step(0.05,abs(vObj.y)));
        diffuseColor.rgb*=1.0-edge*vis*mix(0.04,0.20,rg)*step(0.05,abs(vObj.y));`);
  };
  return m;
}
export const carbon = () => {
  const m = new THREE.MeshStandardMaterial({ color: '#17181c', roughness: 0.42, metalness: 0.35, transparent: true });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec2 wv=vec2(atan(vO.y,vO.x-36.0)*5.0+vO.z,atan(vO.y,vO.x-36.0)*5.0-vO.z)*0.9; float ck=step(0.0,sin(wv.x)*sin(wv.y)); roughnessFactor=mix(0.30,0.62,ck); diffuseColor.rgb*=mix(0.8,1.5,ck);`);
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
  const m = new THREE.MeshStandardMaterial({ color: '#C4492A', roughness: 0.82, envMapIntensity: 0.4, flatShading: true, transparent: true, side: THREE.DoubleSide, emissive: '#C4492A', emissiveIntensity: 0.22 });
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
