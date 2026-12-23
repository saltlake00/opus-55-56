// 공통: 렌더 순서, 노이즈, 입자, 후처리. 모든 이펙트는 시간 t만 받는 함수라서 앞뒤로 되감을 수 있다.
import * as THREE from 'three';
export { THREE };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lin = (a, b, x) => clamp((x - a) / (b - a));
export const ss = (a, b, x) => { x = lin(a, b, x); return x * x * (3 - 2 * x); };
export const mix = (a, b, k) => a + (b - a) * k;
export const outCubic = x => 1 - (1 - clamp(x)) ** 3;
export const outExpo = x => x >= 1 ? 1 : 1 - 2 ** (-10 * Math.max(0, x));
export const outBack = (x, s = 1.7) => { x = clamp(x) - 1; return 1 + (s + 1) * x * x * x + s * x * x; };
export const pulse = (t, at, decay) => t < at ? 0 : Math.exp(-(t - at) / decay);   // 순간에 켜지고 서서히 꺼짐
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// 레이어: 0 불투명(깊이 있음) · 1 이펙트 · 2 화면 왜곡 · 3 풀(깊이 없음) · 4 나타나는 중인 돌(깊이 없음)
export const L = { SOLID: 0, FX: 1, WARP: 2, GRASS: 3, GHOST: 4 };
export const U = {                       // 모든 이펙트 셰이더가 함께 쓰는 값
  uTime: { value: 0 }, uDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) },
  uNF: { value: new THREE.Vector2(.1, 200) }, uSoft: { value: 1 },
  uN: { value: null }, uN3: { value: null },
  uKeyP: { value: V(0, 2, 0) }, uKeyC: { value: new THREE.Color(0, 0, 0) },
  uMoon: { value: V(-.33, .165, -.93).normalize() },
};

export async function loadTextures() {
  const tl = new THREE.TextureLoader(), get = (f, rep = true, srgb = false) => tl.loadAsync('tex/' + f).then(t => {
    if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  });
  const [n, rock, rockN, floor, floorN, n3] = await Promise.all([get('noise.png'), get('rock.jpg', true, true), get('rock_n.jpg'),
    get('floor.jpg', false, true), get('floor_n.jpg', false), get('noise3d.png')]);
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(n3.image, 0, 0);
  const s = g.getImageData(0, 0, 512, 512).data, d = new Uint8Array(64 ** 3 * 4);
  for (let z = 0; z < 64; z++) for (let y = 0; y < 64; y++) {
    const o = ((z >> 3) * 64 + y) * 512 * 4 + (z & 7) * 64 * 4;
    d.set(s.subarray(o, o + 256), (z * 64 + y) * 256);
  }
  const t3 = new THREE.Data3DTexture(d, 64, 64, 64);
  t3.wrapS = t3.wrapT = t3.wrapR = THREE.RepeatWrapping; t3.minFilter = t3.magFilter = THREE.LinearFilter; t3.needsUpdate = true;
  U.uN.value = n; U.uN3.value = t3;
  return { noise: n, rock, rockN, floor, floorN };
}

export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D;
uniform float uTime,uSoft; uniform vec2 uRes,uNF; uniform sampler2D uN,uDepth; uniform sampler3D uN3;
uniform vec3 uKeyP,uKeyC,uMoon;
float sat(float x){return clamp(x,0.,1.);}
float eyeZ(vec2 uv){float z=texture2D(uDepth,uv).r;return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
#ifdef FRAG
float soft(float vz,float r){return uSoft<.5?1.:sat((eyeZ(gl_FragCoord.xy/uRes)-vz)/r);}
#endif
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
// 미리 곱한 알파: rgb는 더해지는 빛, a는 뒤를 가리는 양. 한 재질에서 빛과 연기를 같이 쓴다.
export const PM = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export function fxMat(uniforms, vs, fs, extra = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: COMMON + vs, fragmentShader: '#define FRAG\n' + COMMON + fs, ...PM, ...extra });
}
export const VS = /* glsl */`varying vec2 vUv;varying vec3 vW,vL,vNo;varying float vZ;
void main(){vUv=uv;vL=position;vNo=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 m=viewMatrix*w;vZ=-m.z;gl_Position=projectionMatrix*m;}`;
// 가장자리 화소에서 UV가 0~1을 살짝 벗어나 pow(음수)가 검은 점이 되므로 pw를 쓴다
export const FV = `float pw(float a,float b){return pow(max(a,0.),b);}varying vec2 vUv;varying vec3 vW,vL,vNo;varying float vZ;`;
export function mesh(geo, mat, order = 10, layer = L.FX) {
  const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.layers.set(layer); m.frustumCulled = false; return m;
}
const quad = new THREE.PlaneGeometry(1, 1);

// ── 입자 ──  위치를 (처음 위치, 속도, 태어난 때)에서 바로 계산한다. 저장된 상태가 없다.
const PV = kind => /* glsl */`
attribute vec3 iP,iV,iC; attribute vec4 iA,iB; uniform float uT,uTurb,uScale; uniform vec3 uC;
varying vec2 vQ; varying vec3 vCol,vW; varying float vK,vZ,vS,vAge;
vec3 at(float a,float k){
${kind === 'gather' ? `
  float e=k*k*(3.-2.*k); e=mix(e,k*k*k,.5); vec3 d=iP-uC; float g=e*iB.w; float c=cos(g),s=sin(g);
  d.xz=mat2(c,-s,s,c)*d.xz; return uC+d*(1.-e)+iV*k*(1.-k)*4.;` : `
  float d=max(iB.x,.01),e=(1.-exp(-d*a))/d; vec3 p=iP+iV*e; p.y-=iB.y/d*(a-e);
  vec3 q=iP*.7+iA.w*17.+vec3(0.,a*.6,0.);
  p+=uTurb*min(a,2.5)*vec3(sin(q.y*2.1+q.z*1.7+a*1.9),.55*sin(q.x*2.3+q.z+a*1.3),cos(q.x*1.9+q.y*2.4-a*1.6));
  ${kind === 'spark' ? `float h=.02+iA.z*.5; if(p.y<h) p.y=h+.16*abs(sin((h-p.y)*2.2))*exp((p.y-h)*.7);` : ''}
  return p;`}
}
void main(){
  float a=uT-iA.x,l=iA.y; vAge=a; vS=iA.w; vCol=iC; vK=a/l; vZ=0.; vW=vec3(0.); vQ=position.xy*2.;
  if(a<0.||a>l){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=at(a,vK); vec4 m=viewMatrix*vec4(p,1.); float s=iA.z*uScale;
${kind === 'spark' || kind === 'gather' ? `
  float dt=iB.z; float a0=max(a-dt,0.); vec4 m0=viewMatrix*vec4(at(a0,a0/l),1.);
  vec2 d=m.xy-m0.xy; float len=length(d); d=len>1e-5?d/len:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
  float w=s*(1.-.7*vK); w=max(w,-m.z*.0011);
  vec4 c=mix(m0,m,position.x+.5); c.xy+=d*w*vQ.x+n*w*vQ.y; m=c;` : `
  s*=1.+iB.z*(1.-exp(-3.*vK)); float r=iA.w*6.283+iB.w*a; float c=cos(r),q=sin(r); m.xy+=mat2(c,q,-q,c)*position.xy*s*2.;`}
  vZ=-m.z; vW=p+(${kind === 'smoke' ? 'vec3(0.,position.y*s,0.)' : 'vec3(0.)'}); gl_Position=projectionMatrix*m;
}`;
const PF = {
  spark: `void main(){float y=1.-abs(vQ.y);float x=smoothstep(-1.,.7,vQ.x)*smoothstep(1.,.8,vQ.x);
    float i=y*y*x*(1.-vK*vK)*uI;i*=.65+.35*sin(vAge*60.*(.5+vS)+vS*40.);gl_FragColor=vec4(mix(vCol,vCol*vec3(1.,.45,.25),vK*.7)*i*soft(vZ,.05),0.);}`,
  ember: `void main(){float r=length(vQ);float i=exp(-r*r*7.)+.35*exp(-r*r*40.);
    i*=smoothstep(0.,.08,vK)*(1.-vK)*uI*(.6+.4*sin(vAge*(8.+vS*14.)+vS*50.));if(r>1.)discard;gl_FragColor=vec4(vCol*i*soft(vZ,.15),0.);}`,
  smoke: `uniform float uA;void main(){ if(vW.y<-.02)discard; float r=length(vQ);
    vec2 uv=vQ*.21+vec2(vS*7.3,vS*3.1);float n=texture2D(uN,uv+vAge*.012).r*.65+texture2D(uN,uv*2.3-vAge*.02).g*.35;
    float th=.25+vK*.45;float a=smoothstep(th,th+.42,n+.42*(1.-r))*smoothstep(1.,.35,r);
    a*=smoothstep(0.,.06,vK)*pow(1.-vK,1.3)*uA*soft(vZ,.7);
    float n2=texture2D(uN,uv+vec2(.02,-.03)+vAge*.012).r;vec3 N=normalize(vec3(vQ*.8,.75)+vec3((n-n2)*3.));
    vec3 kd=uKeyP-vW;float k=1./(1.+dot(kd,kd)*.35);vec3 kv=normalize((viewMatrix*vec4(kd,0.)).xyz);
    vec3 li=vec3(.035,.05,.07)+vec3(.10,.14,.19)*sat(dot(N,normalize((viewMatrix*vec4(uMoon,0.)).xyz))*.6+.4)+uKeyC*k*(.25+.75*sat(dot(N,kv)*.6+.4));
    gl_FragColor=vec4(vCol*li*a,a);}`,
};
PF.gather = PF.spark.replace('(1.-vK*vK)', 'smoothstep(0.,.3,vK)*smoothstep(1.,.93,vK)').replace('vCol*vec3(1.,.45,.25)', 'vec3(1.)');
export function particles(kind, n, gen, o = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position; g.instanceCount = n;
  const P = new Float32Array(n * 3), W = new Float32Array(n * 3), C = new Float32Array(n * 3), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  const r = rng(o.seed || n * 7 + kind.length);
  for (let i = 0; i < n; i++) {
    const q = { p: [0, 0, 0], v: [0, 0, 0], c: [1, 1, 1], b: 0, l: 1, s: .02, d: 1, g: 0, st: .03, w: 0, ...gen(i, r) };
    P.set(q.p, i * 3); W.set(q.v, i * 3); C.set(q.c, i * 3); A.set([q.b, q.l, q.s, r()], i * 4); B.set([q.d, q.g, q.st, q.w], i * 4);
  }
  const ia = (a, k) => new THREE.InstancedBufferAttribute(a, k);
  g.setAttribute('iP', ia(P, 3)); g.setAttribute('iV', ia(W, 3)); g.setAttribute('iC', ia(C, 3)); g.setAttribute('iA', ia(A, 4)); g.setAttribute('iB', ia(B, 4));
  const u = { uT: { value: -1 }, uTurb: { value: o.turb || 0 }, uScale: { value: 1 }, uC: { value: o.center || V(0, 0, 0) }, uI: { value: o.I || 1 }, uA: { value: o.alpha || 1 } };
  const m = mesh(g, fxMat(u, PV(kind), `varying vec2 vQ;varying vec3 vCol,vW;varying float vK,vZ,vS,vAge;uniform float uI;` + PF[kind]), o.order || (kind === 'smoke' ? 12 : 20));
  m.set = t => { u.uT.value = t; }; m.u = u; return m;
}

// ── 후처리 ──
const TV = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const fsMat = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: TV, fragmentShader: 'precision highp float;varying vec2 vUv;' + f, depthTest: false, depthWrite: false });
export class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.scale = 1;
    const H = THREE.HalfFloatType, rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, ...o });
    this.depth = rt({ type: THREE.UnsignedByteType, depthBuffer: true }); this.depth.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.main = rt({ depthBuffer: true, samples: 4 }); this.refl = rt({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.warp = rt(); this.mips = Array.from({ length: 6 }, () => rt()); this.ups = Array.from({ length: 5 }, () => rt());
    U.uDepth.value = this.depth.depthTexture;
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.q);
    const px = { value: new THREE.Vector2() }, t = { value: null };
    this.down = fsMat({ t, px, uFirst: { value: 0 } }, `uniform sampler2D t;uniform vec2 px;uniform float uFirst;
      vec3 s(float x,float y){vec3 c=min(texture2D(t,vUv+vec2(x,y)*px).rgb,vec3(40.));return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.12):c;}
      void main(){vec3 c=s(0.,0.)*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125;
      if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.35,1.5,l);}gl_FragColor=vec4(c,1.);}`);
    this.up = fsMat({ t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, w: { value: 1 } }, `uniform sampler2D t,b;uniform vec2 px;uniform float w;
      vec3 s(float x,float y){return texture2D(t,vUv+vec2(x,y)*px).rgb;}
      void main(){vec3 c=s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*w,1.);}`);
    this.fu = { t: { value: null }, b: { value: null }, w: { value: null }, uE: { value: 1 }, uF: { value: new THREE.Color(0, 0, 0) }, uT: { value: 0 }, uAsp: { value: 1 }, uB: { value: .075 }, uCA: { value: 0 }, uV: { value: 1 } };
    this.fin = fsMat(this.fu, `uniform sampler2D t,b,w;uniform float uE,uT,uAsp,uB,uCA,uV;uniform vec3 uF;
      vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;
        return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      void main(){vec2 d=texture2D(w,vUv).rg;vec2 c=vUv-.5;vec2 uv=vUv+d;vec2 ca=c*dot(c,c)*uCA+d*.05;
        vec3 x=vec3(texture2D(t,uv+ca).r,texture2D(t,uv).g,texture2D(t,uv-ca).b);
        x+=texture2D(b,uv).rgb*uB; x+=uF; x*=uE*(1.-uV*.75*smoothstep(.25,1.05,length(c*vec2(min(uAsp,1.5),1.))));
        x=max(vec3(0.),mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.22))*1.3;float mx=max(x.r,max(x.g,x.b))+1e-5;x=mix(aces(x),x/mx*aces(vec3(mx)),.72*smoothstep(16.,1.5,mx)+.1); x=pow(x,vec3(1./2.2));
        float n=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453);
        gl_FragColor=vec4(x+(n-.5)*.022*(1.-x),1.);}`);
    this.vcam = new THREE.PerspectiveCamera(); this.reflM = new THREE.Matrix4();
  }
  size(w, h) {
    this.w = w; this.h = h; const W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h));
    this.depth.dispose(); this.depth.depthTexture.dispose(); this.depth = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); U.uDepth.value = this.depth.depthTexture; this.main.setSize(W, H); this.refl.setSize(W * .45 | 0 || 1, H * .45 | 0 || 1); this.warp.setSize(W >> 1, H >> 1);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1)));
    this.ups.forEach((m, i) => m.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1)));
    U.uRes.value.set(W, H); this.fu.uAsp.value = W / H;
  }
  full(mat, target) { this.q.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.cam); }
  mirror(cam) {                       // 바닥(y=0)에 비친 카메라
    const v = this.vcam, p = cam.position, d = cam.getWorldDirection(V(0, 0, 0));
    const up = V(0, 1, 0).applyQuaternion(cam.quaternion); v.position.set(p.x, -p.y, p.z); v.up.set(up.x, -up.y, up.z);
    v.lookAt(p.x + d.x, -(p.y + d.y), p.z + d.z); v.near = cam.near; v.far = cam.far; v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    v.updateMatrixWorld();
    this.reflM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
  }
  render(scene, cam, floor, warpOn) {
    const r = this.r; U.uNF.value.set(cam.near, cam.far); cam.updateMatrixWorld();
    U.uSoft.value = 0; this.mirror(cam); floor.visible = false; this.vcam.layers.mask = 0b10011;
    r.setRenderTarget(this.refl); r.setClearColor(0, 1); r.clear(); r.render(scene, this.vcam); floor.visible = true;
    cam.layers.mask = 1; scene.overrideMaterial = this.depthMat; r.setRenderTarget(this.depth); r.clear(); r.render(scene, cam); scene.overrideMaterial = null;
    U.uSoft.value = 1; cam.layers.mask = 0b11011; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    r.setClearColor(0, 0); r.setRenderTarget(this.warp); r.clear();
    if (warpOn) { U.uRes.value.set(this.warp.width, this.warp.height); cam.layers.mask = 0b0100; r.render(scene, cam); U.uRes.value.set(this.main.width, this.main.height); }
    let src = this.main; this.mips.forEach((m, i) => { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : 1; this.full(this.down, m); src = m; });
    for (let i = 4; i >= 0; i--) { const u = this.up.uniforms; u.t.value = src.texture; u.b.value = this.mips[i].texture; u.px.value.set(1 / src.width, 1 / src.height); u.w.value = 1; this.full(this.up, this.ups[i]); src = this.ups[i]; }
    this.fu.t.value = this.main.texture; this.fu.b.value = src.texture; this.fu.w.value = this.warp.texture; this.fu.uT.value = U.uTime.value; this.full(this.fin, null);
  }
}
