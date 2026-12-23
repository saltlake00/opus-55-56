// 4 보호막: 육각 칸이 아래에서 위로 차오르고(0~1.0), 불덩이를 다섯 번 막고, 마지막 한 발에 금이 가며 터져 나간다.
import { THREE, V, rng, clamp, lin, ss, mix, outCubic, outExpo, outBack, pulse, fxMat, mesh, VS, FV, particles, L, U } from './core.js';
import { stoneU } from './stone.js';
const TAU = 6.28318, R = 2.55, CY = 1.15;
const HITS = [[1.55, .75, .55, .10], [2.10, -.95, .50, .12], [2.55, .10, .95, .16], [2.80, 1.45, .30, .12], [3.05, -.45, .25, .16], [4.05, .32, .52, .34]].map(([t, a, y, s]) => { const d = V(Math.sin(a) * Math.cos(y), Math.sin(y), Math.cos(a) * Math.cos(y)); return { t, d, s, p: d.clone().multiplyScalar(R).add(V(0, CY, 0)) }; });
const BREAK = 4.62;
function goldberg(detail) {       // 정이십면체를 잘게 나눈 꼭짓점마다 육각(열두 곳은 오각) 칸 하나
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, key = (x, y, z) => [x, y, z].map(v => Math.round(v * 2e3)).join(), map = new Map(), vs = [];
  for (let i = 0; i < p.count; i += 3) { const v = [0, 1, 2].map(k => V(p.getX(i + k), p.getY(i + k), p.getZ(i + k))), c = v[0].clone().add(v[1]).add(v[2]).normalize(); for (const a of v) { const k = key(a.x, a.y, a.z); let o = map.get(k); if (!o) { map.set(k, o = { c: a, t: [] }); vs.push(o); } o.t.push(c); } }
  return vs;
}
export function build(scene, ctx) {
  const G = new THREE.Group(); scene.add(G); const cells = goldberg(ctx.small ? 6 : 8), P = [], E = [], C = [], D = [], r = rng(12);
  for (const o of cells) { if (o.c.y * R + CY < -.25) continue; const u = V(0, 1, 0); if (Math.abs(o.c.y) > .9) u.set(1, 0, 0); u.cross(o.c).normalize(); const w = V(0, 0, 0).crossVectors(o.c, u), t = o.t.map(q => ({ q, a: Math.atan2(q.dot(w), q.dot(u)) })).sort((a, b) => a.a - b.a), z = [r(), r(), r()]; for (let i = 0; i < t.length; i++) { const a = t[i].q, b = t[(i + 1) % t.length].q; for (const [v, e] of [[o.c, 1], [a, 0], [b, 0]]) { P.push(v.x, v.y, v.z); E.push(e); C.push(o.c.x, o.c.y, o.c.z); D.push(...z); } } }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['aE', E, 1], ['aC', C, 3], ['aR', D, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  const u = { uUp: { value: 0 }, uHit: { value: HITS.map(h => new THREE.Vector4(h.d.x, h.d.y, h.d.z, h.s)) }, uHA: { value: HITS.map(() => -1) }, uBr: { value: -1 }, uCrk: { value: 0 }, uH5: { value: HITS[5].d }, uI: { value: 1 }, uC: { value: new THREE.Color(.10, .48, 1) } };
  const vs = /* glsl */`attribute float aE;attribute vec3 aC,aR;uniform float uUp,uBr;uniform vec4 uHit[6];uniform float uHA[6];varying float vE,vA,vHot,vZ,vF;varying vec3 vW,vR,vC2,vN2;
    void main(){vE=aE;vR=aR;vC2=aC;vec3 c=aC,p=position;float on=smoothstep(0.,.16,uUp*1.35-(aC.y*.5+.5)-aR.x*.10);vA=on;vHot=(1.-on)*step(.001,on)*2.;float sc=on;float push=(1.-on)*.35;
      for(int i=0;i<6;i++){float a=uHA[i];if(a<0.)continue;float d=acos(clamp(dot(aC,uHit[i].xyz),-1.,1.));float s=uHit[i].w;float w=d-a*3.4;vHot+=s*7.*exp(-w*w*26.)*exp(-a*2.3)+s*16.*exp(-d*d*(22.-s*30.))*exp(-a*3.2);push-=s*1.1*exp(-d*d*9.)*exp(-a*6.)*cos(a*22.)+s*.25*exp(-w*w*30.)*exp(-a*2.5);}
      vec3 q=(c+(p-c)*sc)*${R.toFixed(2)}+c*push;
      if(uBr>=0.){float a=max(0.,uBr-aR.y*.05);vec3 ax=normalize(aR-.5+1e-3);float an=a*(4.+aR.z*12.);vec3 l=(p-c)*${R.toFixed(2)}*(1.-smoothstep(.7,1.7,a+aR.x*.5));l=l*cos(an)+cross(ax,l)*sin(an)+ax*dot(ax,l)*(1.-cos(an));
        float e=(1.-exp(-1.6*a))/1.6;vec3 v=c*(4.5+aR.x*7.)+vec3(0.,1.6,0.);vec3 o=c*${R.toFixed(2)}+v*e;o.y-=3.8*a*a*(.6+aR.y*.8);float fl=-${CY.toFixed(2)}+.03;o.y=o.y<fl?fl+.02*aR.x:o.y;q=o+l;vHot+=3.*exp(-a*3.);vA=1.-smoothstep(.9,1.9,a+aR.x*.5);}
      vec4 w=modelMatrix*vec4(q,1.);vW=w.xyz;vec4 m=viewMatrix*w;vZ=-m.z;vN2=aC;gl_Position=projectionMatrix*m;}`;
  const fs = pass => /* glsl */`varying float vE,vA,vHot,vZ,vF;varying vec3 vW,vR,vC2,vN2;uniform float uBr,uCrk,uI;uniform vec3 uC,uH5;
    float crack(vec3 p){vec3 b=floor(p),f=p-b;float d1=9.,d2=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),h=b+g;h=fract(sin(vec3(dot(h,vec3(127.1,311.7,74.7)),dot(h,vec3(269.5,183.3,246.1)),dot(h,vec3(113.5,271.9,124.6))))*43758.5453);float d=length(g+h-f);if(d<d1){d2=d1;d1=d;}else d2=min(d2,d);}return d2-d1;}
    void main(){if(vA<.004||vW.y<0.)discard;vec3 v=normalize(cameraPosition-vW);float nv=abs(dot(normalize(vN2),v));float fr=pow(1.-nv,2.6);float fw=fwidth(vE);
      ${pass === 'warp' ? 'vec2 d=normalize((viewMatrix*vec4(vN2,0.)).xy+1e-4);gl_FragColor=vec4(-d*(fr*.030+vHot*.006)*vA*step(uBr,0.),0.,0.);' : `
      float e=1.-smoothstep(.045,.045+fw*1.5+.02,vE);float gl=exp(-vE*7.);float back=dot(vN2,v)<0.&&uBr<0.?.42:1.;
      float n=texture2D(uN,vC2.xy*.8+vec2(0.,-uTime*.10)+vC2.z*.3).r;float scan=.75+.25*sin(vW.y*30.-uTime*3.);float tw=smoothstep(.80,1.,sin(uTime*1.6+vR.x*40.))*.5;
      float base=.10+1.0*fr+tw*.25;vec3 c=uC*(e*(1.5*base+.22)+gl*.55*base+fr*fr*.75*(.5+n)+.03*scan+tw*.06)+vec3(.55,.85,1.)*fr*fr*fr*.9;
      c+=(uC*1.4+vec3(.25,.35,.4)*min(vHot,2.))*vHot*(e*1.6+gl*.7+.20);c+=vec3(1.,.55,.25)*max(vHot-1.6,0.)*.35;
      float ck=0.;if(uCrk>0.){vec3 cp=normalize(vW-vec3(0.,${CY.toFixed(2)},0.));float hd=acos(clamp(dot(cp,uH5),-1.,1.));vec3 q=cp*2.6+(vec3(texture2D(uN,cp.xy*.9).r,texture2D(uN,cp.yz*.9).r,texture2D(uN,cp.zx*.9).r)-.5)*.35;float e1=crack(q),e2=crack(q*2.3+4.);float w=.006+.030*exp(-hd*2.);ck=(smoothstep(w,0.,e1)+.55*smoothstep(w*1.5,0.,e2)*exp(-hd*1.1))*smoothstep(.15,-.05,hd-uCrk*2.3)*1.6;}c+=vec3(.75,.93,1.)*ck*2.4;
      if(uBr>=0.){c=uC*(e*3.5+gl*1.2+.25)+vec3(.6,.9,1.)*pow(abs(dot(normalize(cross(dFdx(vW),dFdy(vW))),normalize(v+uMoon))),24.)*3.+vec3(.5,.8,1.)*vHot*e;}
      gl_FragColor=vec4(c*vA*uI*back*soft(vZ,.12),(.04+.10*fr)*vA*back);`}}`;
  const dome = mesh(g, fxMat(u, vs, fs(''), { side: THREE.DoubleSide }), 16), dw = mesh(g, fxMat(u, vs, fs('warp'), { side: THREE.FrontSide, blending: THREE.AdditiveBlending }), 2, L.WARP);
  dome.position.y = dw.position.y = CY; G.add(dome, dw);
  // 바닥과 만나는 빛 고리
  const base = mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), fxMat({ uI: { value: 0 } }, VS, FV + `uniform float uI;void main(){vec2 p=vL.xz;float r=length(p),a=atan(p.y,p.x);float R0=${Math.sqrt(R * R - CY * CY).toFixed(3)};float d=abs(r-R0);float n=texture2D(uN,vec2(a*.96,r*.3-uTime*.12)).b;float i=exp(-d*30.)*2.2+exp(-d*4.)*.35*(.3+n)+exp(-abs(r-R0-.28)*70.)*.7*step(.5,fract(a*7.64+uTime*.2));gl_FragColor=vec4(vec3(.10,.48,1.)*i*uI*smoothstep(4.4,3.,r),0.);}`), 6); base.position.y = .035; G.add(base);
  // 날아오는 불덩이
  const bolts = HITS.map((h, k) => {
    const from = h.p.clone().add(h.d.clone().multiplyScalar(k === 5 ? 13 : 10)).add(V((r() - .5) * 4, 2 + r() * 3, 0)), T = k === 5 ? .62 : .46, big = k === 5 ? 2.1 : 1; if (from.y < 1) from.y = 1;
    const pos = a => { const q = clamp(a / T + 1); return from.clone().lerp(h.p, q * q * .35 + q * .65).add(V(0, Math.sin(q * Math.PI) * 1.1, 0)); };
    const m = mesh(new THREE.PlaneGeometry(1, 1), fxMat({ uS: { value: k } }, `varying vec2 vUv;varying float vZ;void main(){vUv=uv;vec4 m=viewMatrix*vec4(modelMatrix[3].xyz,1.);m.xy+=position.xy*${(1.7 * big).toFixed(2)};vZ=-m.z;gl_Position=projectionMatrix*m;}`, FV.replace('varying vec3 vW,vL,vNo;', '') + `uniform float uS;void main(){vec2 p=vUv*2.-1.;float r=length(p);float n=texture2D(uN,p*.4+vec2(uS*.3,uTime*1.3)).r;float i=exp(-r*r*26.)*9.+pw(1.-r,3.)*1.5*(.4+n);gl_FragColor=vec4((vec3(1.,.36,.07)*i+vec3(1.,.8,.5)*exp(-r*r*70.)*8.)*smoothstep(1.,.7,r),0.);}`), 21); G.add(m);
    const n = k === 5 ? 1300 : 700, tr = particles('ember', n, (i, q) => { const a = -T + (i / n) * T, p = pos(a); return { p: [p.x, p.y, p.z], v: [(q() - .5) * .9, (q() - .5) * .9, (q() - .5) * .9], b: h.t + a, l: .16 + q() * .5, s: (.025 + q() ** 2 * .09) * big, d: 3, g: -.6, c: q() < .3 ? [1, .7, .3] : [1, .34, .07] }; }, { I: 1.5, turb: .5 }); G.add(tr);
    const ns = k === 5 ? 700 : 190, sp = particles('spark', ns, (i, q) => { const v = V(q() - .5, q() - .5, q() - .5).normalize(); v.addScaledVector(h.d, .75 - v.dot(h.d) * .8).multiplyScalar((3 + q() * 9) * (k === 5 ? 1.5 : 1)); return { p: [h.p.x, h.p.y, h.p.z], v: [v.x, v.y, v.z], b: h.t + q() * .02, l: .25 + q() ** 2 * 1.1, s: .008 + q() * .010, d: 2, g: 8, st: .03, c: q() < .45 ? [.35, .75, 1] : [1, .5, .15] }; }, { I: 8 }); G.add(sp);
    const sm = particles('smoke', k === 5 ? 26 : 9, (i, q) => { const v = V(q() - .5, q() - .5, q() - .5); v.addScaledVector(h.d, .5).multiplyScalar(2.6 * big); return { p: [h.p.x + h.d.x * .2, h.p.y + h.d.y * .2, h.p.z + h.d.z * .2], v: [v.x, v.y + .4, v.z], b: h.t + q() * .05, l: .8 + q() * .8, s: .22 * big, d: 2.4, g: -.3, st: 2.2, w: q() - .5, c: [.42, .40, .40] }; }, { alpha: .42 }); G.add(sm);
    const fl = mesh(new THREE.PlaneGeometry(1, 1), fxMat({ uI: { value: 0 } }, VS, FV + `uniform float uI;void main(){vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x);float s=texture2D(uN,vec2(a*.95+${(k * .17).toFixed(2)},.5)).b;float i=exp(-r*r*20.)*2.5+pw(1.-r,2.5)*pw(s,3.)*4.;gl_FragColor=vec4(mix(vec3(.3,.7,1.),vec3(1.,.6,.3),exp(-r*r*9.))*i*uI*smoothstep(1.,.7,r),0.);}`, { depthTest: false }), 22); fl.position.copy(h.p); fl.lookAt(h.p.clone().add(h.d)); G.add(fl);
    return { m, tr, sp, sm, fl, pos, T, big };
  });
  const shardDust = particles('ember', 500, (i, q) => { const a = q() * TAU, y = q() * 1.3 - .35, k = Math.sqrt(Math.max(0, 1 - y * y)), s = 3 + q() * 6; return { p: [Math.sin(a) * k * R, Math.max(.05, y * R + CY), Math.cos(a) * k * R], v: [Math.sin(a) * k * s, y * s + 1, Math.cos(a) * k * s], b: BREAK + q() * .06, l: .8 + q() * 2.2, s: .013 + q() * .02, d: 1.7, g: .7, c: [.25, .65, 1] }; }, { I: 5, turb: .3 });
  G.add(shardDust);
  return {
    group: G, dur: 7.4, warm: [.1, .21, .5, .66],
    cam: [[0, { yaw: -.30, pitch: .15, dist: 8.6, y: 1.55 }], [1.4, { yaw: -.12, pitch: .17, dist: 8.9, y: 1.7 }], [3.6, { yaw: .10, pitch: .15, dist: 8.5, y: 1.7 }], [4.5, { yaw: .13, pitch: .14, dist: 7.8, y: 1.7 }], [4.95, { yaw: .14, pitch: .17, dist: 9.6, y: 1.75 }], [7.4, { yaw: .28, pitch: .16, dist: 8.4, y: 1.6 }]],
    set(t, S) {
      ctx.whole.mesh.visible = true; stoneU.uRuneC.value.setRGB(.14, .52, 1); stoneU.uRune.value = 2.2 * ss(0, .4, t) * (1 - .8 * ss(BREAK, 6.5, t)); let q = 0; for (const h of HITS) q += pulse(t, h.t, .18) * h.s * 8; stoneU.uRune.value *= 1 + q;
      u.uUp.value = outCubic(lin(.12, 1.15, t)); HITS.forEach((h, i) => u.uHA.value[i] = t >= h.t ? t - h.t : -1); u.uBr.value = t >= BREAK ? t - BREAK : -1; const w = lin(4.05, BREAK, t); u.uCrk.value = t < BREAK ? w ** 2 * 1.4 * (t > 4.05 ? 1 : 0) : 0; u.uI.value = t > 4.2 && t < BREAK ? S.soft ? .92 + .10 * Math.sin(t * 17) : .55 + .6 * (Math.sin(t * 90) * Math.sin(t * 57) > -.1 ? 1 : 0) : 1;
      dome.visible = t > .1 && t < BREAK + 2; dw.visible = t > .1 && t < BREAK; S.warp = true;
      base.material.uniforms.uI.value = (t < BREAK ? ss(0, .3, t) * (1 + q * .7) : Math.exp(-(t - BREAK) * 5)) * 1.0 + 2.5 * pulse(t, .12, .12); base.visible = t < BREAK + 1;
      let k2 = 0, kp = null, sh = 0, fl = 0; bolts.forEach((b, i) => { const h = HITS[i], a = t - h.t; b.m.visible = a > -b.T && a < 0; if (b.m.visible) { const p = b.pos(a); b.m.position.copy(p); const I = 26 * b.big * (.3 + .7 * lin(-b.T, 0, a)); if (I > k2) { k2 = I; kp = p; } } b.tr.set(t); b.sp.set(t); b.sm.set(t); b.fl.visible = a >= 0 && a < .25; b.fl.scale.setScalar((2 + 3.4 * outExpo(Math.max(0, a) / .2)) * Math.sqrt(b.big)); b.fl.material.uniforms.uI.value = (S.soft ? .75 : 1.3) * (1 - lin(0, .22, a)); if (a >= 0) { const I = 105 * b.big * Math.exp(-a * 11); if (I > k2) { k2 = I; kp = h.p; } sh += [.34, .34, .34, .34, .38, 1.0][i] * Math.exp(-a / .13); if (i === 5) fl += .5 * Math.exp(-a / .06); } });
      if (kp) S.key.set(kp.x * 1.12, Math.max(.4, kp.y * 1.05), kp.z * 1.12, 1, .55, .25, k2);
      const br = t - BREAK; S.key2.set(0, 2.1, 1.3, .16, .52, 1, (8 * ss(.1, .9, t) * (t < BREAK ? u.uI.value : 0) + q * 14) * (t < BREAK ? 1 : 0) + 150 * pulse(t, BREAK, .16)); shardDust.set(t);
      S.dim = 1 - .35 * w * (t < BREAK ? 1 : 0); S.shake = sh + .13 * w * (t < BREAK && t > 4.05 ? 1 : 0) + 1.0 * pulse(t, BREAK, .22); S.flash = [.5, .75, 1, fl * .5 + .55 * pulse(t, BREAK, .06)]; S.ca = .03 * pulse(t, BREAK, .25);
      S.ring(br, 14, 1.15, [.25, .62, 1], CY);
    },
  };
}
