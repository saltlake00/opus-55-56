// 달밤의 원형 폐허. 젖은 돌바닥이 이펙트를 되비춘다.
import { THREE, V, rng, L, U, fxMat, mesh, VS, FV, particles, COMMON } from './core.js';
import { rockPatch, stoneU } from './stone.js';
const FOG = new THREE.Color(.018, .034, .05);

export function runeCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; draw(g, w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }
export function glyph(g, r, s) {         // 획 몇 개로 만드는 지어낸 문자
  const y = [-1, -.5, 0, .5, 1], x = [-.55, 0, .55], pick = a => a[r() * a.length | 0];
  g.beginPath(); const st = r() < .5 ? 0 : r() < .5 ? -.55 : .55; g.moveTo(st * s, -s); g.lineTo(st * s, s);
  for (let i = 0; i < 3; i++) { const a = pick(y), b = a + (r() < .5 ? .5 : -.5); g.moveTo(st * s, a * s); g.lineTo((st === 0 ? (r() < .5 ? .55 : -.55) : -st * (r() < .4 ? 0 : 1)) * s, Math.max(-1, Math.min(1, b)) * s); }
  if (r() < .3) { const c = pick(x) * s; g.moveTo(c + .18 * s, .6 * s); g.arc(c, .6 * s, .18 * s, 0, 6.3); }
  g.stroke();
}

export function buildStage(scene, tex, pipe, q) {
  const S = {}, r = rng(5);
  scene.fog = new THREE.FogExp2(FOG, .028);
  scene.add(new THREE.HemisphereLight(new THREE.Color(.30, .45, .62), new THREE.Color(.05, .06, .06), .55));
  const moon = new THREE.DirectionalLight(new THREE.Color(.62, .80, 1), 2.1); moon.position.set(-13, 11, -25); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 5, far: 60 }); moon.shadow.bias = -.0006; moon.shadow.normalBias = .03; moon.shadow.autoUpdate = false; scene.add(moon);
  const front = new THREE.DirectionalLight(new THREE.Color(.35, .5, .7), .32); front.position.set(6, 7, 12); scene.add(front);
  const key = new THREE.PointLight(0xffffff, 0, 0, 1.7); key.castShadow = true; key.shadow.mapSize.set(512, 512); key.shadow.camera.near = .15; key.shadow.camera.far = 26; key.shadow.bias = -.004; key.shadow.normalBias = .05; key.shadow.radius = 3; key.shadow.autoUpdate = false; scene.add(key);
  const key2 = new THREE.PointLight(0xffffff, 0, 0, 1.8); scene.add(key2);
  Object.assign(S, { moon, key, key2 });

  // 하늘
  const sky = mesh(new THREE.SphereGeometry(90, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, uFog: { value: FOG } }, vertexShader: COMMON + VS, fragmentShader: '#define FRAG\n' + COMMON + FV + /* glsl */`
    uniform vec3 uFog;float h1(float a,float f,float s){return texture2D(uN,vec2(a*f,s)).r;}
    void main(){vec3 d=normalize(vL);float y=d.y;float az=atan(d.x,-d.z)/6.2832;
      vec3 c=mix(vec3(.040,.078,.105),vec3(.0035,.009,.022),pow(sat(y*1.5),.55));
      float m=dot(d,uMoon);c+=vec3(.12,.19,.25)*pow(sat(m),10.)+vec3(.35,.45,.5)*pow(sat(m),160.);
      vec2 su=d.xz/(abs(y)+.12);float st=texture2D(uN,su*1.7).g*texture2D(uN,su*3.9+.3).g;c+=vec3(.7,.85,1.)*smoothstep(.80,.93,st)*sat(y*4.-.3)*.8;
      float disc=smoothstep(.99885,.99905,m);vec3 mm=normalize(cross(uMoon,vec3(0.,1.,0.)));vec2 mu=vec2(dot(d,mm),dot(d,cross(mm,uMoon)))*7.;c=mix(c,vec3(2.3,2.45,2.4)*(.55+.6*texture2D(uN,mu+.2).r),disc);
      vec2 cu=su*.055+vec2(uTime*.0009,0.);float cl=texture2D(uN,cu).r*.62+texture2D(uN,cu*3.1+uTime*.0006).r*.3+texture2D(uN,cu*9.).r*.1;cl=smoothstep(.50,.82,cl)*sat(y*7.);
      c=mix(c,vec3(.012,.02,.03)+vec3(.30,.38,.42)*pow(sat(m),14.)*(1.2-cl)+vec3(.03,.045,.055)*(1.-cl),cl*.85);
      float a=az*1.;float h=.02+.09*h1(a,1.,.13)+.04*h1(a,5.,.4)+.012*h1(a,21.,.7);c=mix(c,vec3(.022,.042,.058)+vec3(.05,.08,.1)*pow(sat(m),6.),smoothstep(h+.002,h-.002,y));
      h=-.01+.065*h1(a+.37,2.,.63)+.03*h1(a,9.,.2)+.02*h1(a,40.,.9);c=mix(c,uFog*.8,smoothstep(h+.002,h-.002,y));
      c=mix(c,uFog*1.15,smoothstep(.055,-.02,y)*.8);gl_FragColor=vec4(c,1.);}` }), -10, L.SOLID); scene.add(sky);

  // 바닥: 돌판 + 웅덩이 + 되비침
  const fm = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 });
  const fu = S.floorU = { tF: { value: tex.floor }, tFN: { value: tex.floorN }, tRk: { value: tex.rock }, tRN: { value: tex.rockN }, tNz: { value: tex.noise }, tRefl: { value: pipe.refl.texture }, uRM: { value: pipe.reflM }, uTime: U.uTime, uRing: { value: new THREE.Vector4(0, 0, 0, 0) }, uScorch: { value: 0 }, uHot: { value: 0 }, uCut: { value: 0 } };
  fm.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, fu);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vO;uniform sampler2D tF,tFN,tRk,tRN,tNz,tRefl;uniform mat4 uRM;uniform float uTime,uScorch,uHot,uCut;uniform vec4 uRing;float gWet;vec3 gN;`)
      .replace('#include <map_fragment>', `float rr=length(vO.xz);vec2 fuv=vO.xz/22.+.5;fuv.y=1.-fuv.y;float pl=smoothstep(10.62,10.56,rr);
      vec4 fn=texture2D(tFN,fuv);vec3 al=texture2D(tF,fuv).rgb*(.72+.6*texture2D(tRk,vO.xz*.9).r);
      vec3 dirt=texture2D(tRk,vO.xz*.21).rgb*vec3(.30,.32,.22);al=mix(dirt*.55,al,pl);
      float n0=texture2D(tNz,vO.xz*.045+.31).r*.75+texture2D(tNz,vO.xz*.17).r*.25;
      gWet=smoothstep(.40,.60,n0+(.62-fn.b)*.34)*pl;float damp=smoothstep(.22,.55,n0+(.6-fn.b)*.3)*pl;
      al*=mix(1.,.45,max(damp*.75,gWet));
      float an=atan(vO.z,vO.x);float sn=texture2D(tNz,vO.xz*.16).r*.55+texture2D(tNz,vec2(an*.955,rr*.09)).b*.45;
      float sc=uScorch*smoothstep(3.6,.4,rr-(sn-.5)*3.4);al*=1.-.93*sc;gWet*=1.-sc;
      diffuseColor.rgb*=al;`)
      .replace('#include <normal_fragment_maps>', `{vec3 a=mix(vec3(0.,0.,1.),fn.xyz*2.-1.,pl);a.z=1.;vec2 d1=texture2D(tRN,vO.xz*.8).xy*2.-1.,d2=texture2D(tRN,vO.xz*.21).xy*2.-1.;
      vec2 g=a.xy*vec2(1.,-1.)*1.1+d1*.45+d2*(1.-pl)*.8;g*=1.-.93*gWet;
      vec2 q=vO.xz;float w=uRing.y*exp(-pow((rr-uRing.x)/uRing.z,2.))*sin((rr-uRing.x)*9.);g+=normalize(q+1e-4)*w*.35;
      g+=(texture2D(tNz,q*.35+uTime*.02).rg-.5)*.03*gWet;
      gN=normalize(vec3(g.x,1.,g.y));normal=normalize((viewMatrix*vec4(gN,0.)).xyz);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.92-.32*damp,.09,gWet);')
      .replace('#include <emissivemap_fragment>', `{float v=1.-smoothstep(.0,.085,abs(texture2D(tNz,vO.xz*.34+texture2D(tNz,vO.xz*.9).rg*.03).g-.55));float gp=smoothstep(.55,.25,fn.b);
      float ht=uHot*smoothstep(2.9,.2,rr-(sn-.5)*2.);totalEmissiveRadiance+=(vec3(1.,.23,.03)*3.+vec3(1.,.6,.2)*3.*uHot)*ht*ht*max(gp*1.1,v*.8);
      if(uCut>0.){vec2 e=vO.xz-vec2(.15,1.);e=mat2(.985,-.17,.17,.985)*e;float g1=abs(e.y+ (texture2D(tNz,vec2(e.x*.5,.2)).r-.5)*.12-e.x*e.x*.045);float w=.035*smoothstep(3.4,.4,abs(e.x));
      diffuseColor.rgb*=1.-.9*step(.001,uCut)*smoothstep(w*2.,w*.6,g1);totalEmissiveRadiance+=vec3(1.,.10,.06)*7.*uCut*smoothstep(w,0.,g1);}}`)
      .replace('#include <opaque_fragment>', `{vec4 rc=uRM*vec4(vO,1.);vec2 ru=rc.xy/rc.w+gN.xz*vec2(.22,.30)*mix(.8,.55,gWet);vec3 vd=normalize(cameraPosition-vO);
      float fr=.045+.955*pow(1.-max(dot(gN,vd),0.),5.);float rg=mix(4.2,.4,gWet);vec3 rf=textureLod(tRefl,clamp(ru,.002,.998),rg).rgb;rf=min(rf,vec3(14.));
      outgoingLight+=rf*mix(fr*(.30+.55*damp)*pl,fr*1.15+.05,gWet);}
      #include <opaque_fragment>`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140, 1, 1).rotateX(-Math.PI / 2), fm); floor.receiveShadow = true; scene.add(floor); S.floor = floor;

  // 기둥 열 개. 몇은 부러졌고, 뒤쪽 세 개 위에는 들보가 남아 있다.
  const col = rockPatch(new THREE.MeshStandardMaterial({ color: new THREE.Color(.62, .62, .60), roughness: .95 }), tex, {}, { scale: .5 });
  const add = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { const m = new THREE.Mesh(g, col); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const shaft = (h, seed, broken) => {
    const seg = 80, hs = Math.max(6, h * 5 | 0), g = new THREE.CylinderGeometry(1, 1, 1, seg, hs, false), p = g.attributes.position, q = rng(seed), o = q() * 9;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i) + .5, z = p.getZ(i); const a = Math.atan2(z, x), rr = Math.hypot(x, z);
      const fl = 1 - .075 * Math.pow(Math.abs(Math.sin(a * 10)), .6), tp = .56 - .09 * y; let yy = y * h;
      if (broken && y > .5) { const t = (y - .5) * 2; yy += t * (Math.sin(a * 1. + o) * .42 + Math.sin(a * 3 + o * 2) * .16 + Math.sin(a * 7 + o) * .08) * (rr > .01 ? 1 : .2); }
      const chip = Math.max(0, Math.sin(a * 2 + o + y * 4) * Math.sin(y * h * 2.3 + o * 3) - .72) * .8, joint = Math.abs((y * h / 1.25 + .5) % 1 - .5) < .03 && !broken ? .015 : 0;
      p.setXYZ(i, x * tp * fl * (1 - chip) * (1 - joint), yy, z * tp * fl * (1 - chip) * (1 - joint));
    }
    g.computeVertexNormals(); return g;
  };
  const slab = (w, h, d, seed) => { const g = new THREE.BoxGeometry(w, h, d, 10, 4, 6), p = g.attributes.position, k = seed; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const e = (Math.abs(x) > w * .49) + (Math.abs(y) > h * .49) + (Math.abs(z) > d * .49); const s = e > 1 ? .955 - .03 * Math.sin(x * 9 + k) * Math.sin(z * 7 + y * 5) : 1; p.setXYZ(i, x * s + .02 * Math.sin(y * 9 + k), y * s + .025 * Math.sin(x * 5 + z * 4 + k), z * s); } g.computeVertexNormals(); return g; };
  const Hc = [6.4, 6.4, 6.4, 3.1, 6.2, 1.5, 4.4, 2.2, 5.6, 4.9], full = [1, 1, 1, 0, 1, 0, 0, 0, 1, 0], R0 = 9.7;
  S.cols = [];
  for (let i = 0; i < 10; i++) {
    const a = (i - 1) / 10 * 6.2832 + .02, x = Math.sin(a) * R0, z = -Math.cos(a) * R0, h = Hc[i]; S.cols.push([x, z]);
    if (i === 6) continue;                 // 카메라 쪽은 비워 둔다
    add(slab(1.75, .34, 1.75, i), x, .17, z, -a); add(new THREE.CylinderGeometry(.68, .74, .24, 48), x, .45, z);
    add(shaft(h - (full[i] ? .5 : 0), i + 3, !full[i]), x, .55, z, r() * 6);
    if (full[i]) { add(new THREE.CylinderGeometry(.80, .47, .34, 48), x, h + .2, z); add(slab(1.65, .3, 1.65, i + 20), x, h + .52, z, -a); }
  }
  for (const [i, j] of [[0, 1], [1, 2]]) { const [x1, z1] = S.cols[i], [x2, z2] = S.cols[j]; add(slab(Math.hypot(x2 - x1, z2 - z1) - .06, .85, 1.15, i + 40), (x1 + x2) / 2, 7.48, (z1 + z2) / 2, -Math.atan2(z2 - z1, x2 - x1)); }
  add(shaft(2.6, 31, true), 7.0, .5, -5.2, .7, 0, Math.PI / 2 - .02); add(shaft(1.5, 37, true), -8.4, .48, 1.4, 2.2, 0, Math.PI / 2); add(slab(2.4, .8, 1.1, 51), -7.1, .34, -6.0, .6, .1, .12);
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 8.1 + r() * 4.5, s = .07 + r() ** 3 * .5; if (Math.cos(a) > .55 && d < 10) continue; const g = new THREE.DodecahedronGeometry(s, 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const f = 1 + .22 * Math.sin(p.getX(k) * 9 / s + i) * Math.cos(p.getZ(k) * 6 / s + i); p.setXYZ(k, p.getX(k) * f * 1.25, p.getY(k) * f * .75, p.getZ(k) * f); } g.computeVertexNormals(); add(g, Math.sin(a) * d, s * .35, Math.cos(a) * d, r() * 6); }

  // 풀: 충격파가 지나가면 눕는다
  const N = q.grass, bl = new THREE.PlaneGeometry(1, 1, 1, 4).translate(0, .5, 0), gg = new THREE.InstancedBufferGeometry(); gg.index = bl.index; gg.attributes.position = bl.attributes.position; gg.instanceCount = N;
  const ip = new Float32Array(N * 4), iq = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const cl = r() < .7, a = r() * 6.283, d = 10.5 + (r() ** 1.7) * 17 + (cl ? 0 : 1); const c = Math.sin(a * 13) * Math.sin(a * 7 + d) * .5 + .5; ip.set([Math.sin(a) * d, -Math.cos(a) * d, r() * 6.28, (.25 + r() * .5) * (.5 + c * .9)], i * 4); iq.set([r(), r()], i * 2); }
  gg.setAttribute('iP', new THREE.InstancedBufferAttribute(ip, 4)); gg.setAttribute('iQ', new THREE.InstancedBufferAttribute(iq, 2));
  const gm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uRing: fu.uRing, uFog: { value: FOG } }, vertexShader: COMMON + /* glsl */`attribute vec4 iP;attribute vec2 iQ;uniform vec4 uRing;varying vec3 vC,vW;varying float vY;
    void main(){float y=position.y;float r=length(iP.xy);float c=cos(iP.z),s=sin(iP.z);vec2 out2=iP.xy/r;
      float wind=(texture2D(uN,iP.xy*.03+vec2(uTime*.05,0.)).r-.42)*1.3;vec2 b=vec2(.7,.3)*wind+vec2(s,c)*(.15+iQ.x*.35);
      float d=uRing.x-r;float hit=uRing.y*(d>0.?exp(-d*.45)*(1.+.35*sin(d*5.)):exp(d*3.));b+=out2*hit*1.5;
      float l=length(b);b/=max(1.,l);float h=iP.w;vec3 p=vec3(iP.x,0.,iP.y);p.xz+=vec2(c,-s)*position.x*.028*(1.-y*.85)+b*y*y*h*.9;p.y=y*h*sqrt(max(.08,1.-min(l,1.)*y*.75));
      vW=p;vY=y;vC=mix(vec3(.05,.075,.028),vec3(.12,.115,.05),iQ.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: '#define FRAG\n' + COMMON + /* glsl */`uniform vec3 uFog;varying vec3 vC,vW;varying float vY;void main(){vec3 k=uKeyP-vW;float a=1./(1.+dot(k,k)*.18);vec3 v=normalize(vW-cameraPosition);
      vec3 c=vC*(.25+vY)*(vec3(.16,.24,.32)+vec3(.8,1.05,1.3)*(.25+pow(sat(dot(v,uMoon)),4.))+uKeyC*a*1.4);float f=1.-exp(-pow(length(vW-cameraPosition)*.028,2.));gl_FragColor=vec4(mix(c,uFog,f),1.);}` });
  const grass = mesh(gg, gm, 0, L.GRASS); scene.add(grass);

  // 낮은 안개와 떠다니는 먼지
  S.mist = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.283 + r(), d = i < 4 ? 5 + r() * 3 : 9.5 + r() * 8, m = mesh(new THREE.PlaneGeometry(13, 3.6), fxMat({ uS: { value: r() * 9 }, uG: { value: 1 } }, VS, FV + /* glsl */`uniform float uS,uG;void main(){vec2 q=vUv*vec2(.55,.22)+vec2(uS+uTime*.004,uS*.7);
      float n=texture2D(uN,q).r*.6+texture2D(uN,q*2.7-uTime*.006).r*.4;float a=smoothstep(.36,.8,n)*smoothstep(0.,.3,vUv.x)*smoothstep(1.,.7,vUv.x)*smoothstep(1.,.25,vUv.y)*smoothstep(0.,.1,vUv.y);a*=.34*soft(vZ,1.8)*smoothstep(1.,4.,vZ);
      vec3 k=uKeyP-vW;float m=pow(sat(dot(normalize(vW-cameraPosition),uMoon)),5.);vec3 c=vec3(.045,.075,.10)+vec3(.20,.28,.33)*m+uKeyC*.55/(1.+dot(k,k)*.22);gl_FragColor=vec4(c*a,a);}`), 5);
    m.position.set(Math.sin(a) * d, 1.2, -Math.cos(a) * d); m.onBeforeRender = (_, __, c) => { }; m.userData.face = 1; scene.add(m); S.mist.push(m);
  }
  const motes = particles('ember', 160, (i, q) => ({ p: [(q() - .5) * 16, .3 + q() * 4, (q() - .5) * 16], v: [(q() - .5) * .12, .05, (q() - .5) * .12], b: -q() * 30, l: 1e4, s: .012 + q() * .012, d: .001, c: [.5, .65, .75] }), { I: .55, turb: .25, seed: 3 });
  scene.add(motes); S.motes = motes;
  S.runes = runeCanvas(256, 512, (g, w, h) => { const q = rng(21); g.lineWidth = 9; g.filter = 'blur(1.2px)'; for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, 52 + i * 102); glyph(g, q, 36); g.restore(); } g.filter = 'none'; });
  stoneU.tRune.value = S.runes;
  S.tick = (cam, t) => { for (const m of S.mist) m.rotation.y = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z); motes.set(t % 600); };
  return S;
}
