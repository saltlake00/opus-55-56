// 2 폭발: 금이 가며 빨아들이고(0~0.95) 숨을 멈췄다가(0.95~1.05) 터진다(1.05). 불덩이는 부피를 따라가며 그린다.
import { THREE, V, rng, clamp, lin, ss, mix, outCubic, outExpo, pulse, fxMat, mesh, VS, FV, particles, U } from './core.js';
import { stoneU } from './stone.js';
const T = 1.05, TAU = 6.28318;
export function build(scene, ctx) {
  const G = new THREE.Group(); scene.add(G); const small = ctx.small;
  const vu = { uR: { value: 1 }, uA: { value: 0 }, uHt: { value: 1 }, uEr: { value: 0 }, uC: { value: V(0, 1.4, 0) }, uDe: { value: 1 }, uB: { value: 5 } };
  const vol = mesh(new THREE.IcosahedronGeometry(1, 3), fxMat(vu, VS, FV + /* glsl */`
    uniform float uR,uA,uHt,uEr,uDe,uB;uniform vec3 uC;
    vec2 den(vec3 p,bool fine){vec3 q=p-uC;q.y+=uR*.12;float below=max(0.,-q.y);float r=length(q*vec3(1.,q.y>0.?.80:1.05,1.))/uR;if(r>1.35)return vec2(0.);
      vec3 s=q/uR*.40;s.y-=uA*.045;s+=.03*vec3(sin(uA*.7),0.,cos(uA*.6));vec4 a=texture(uN3,s*vec3(1.,1.,1.));vec4 b=texture(uN3,s*2.3+a.rgb*.10-vec3(0.,uA*.07,0.));
      float n=a.g*.62+b.g*.30+(b.r-.5)*.22;if(fine){float c=texture(uN3,s*6.1+b.rgb*.12).g;n+=(c-.5)*.16;}
      float d=1.-r+(n-.52)*1.25-uEr;float h=sat((d-.02)*1.5+(n-.5)*.9);return vec2(smoothstep(0.,.16,d),h);}
    vec3 fire(float h){return vec3(1.,.15,.018)*pw(h,1.6)*2.6+vec3(1.,.46,.11)*pw(h,4.)*5.+vec3(1.,.9,.65)*pw(h,9.)*7.;}
    void main(){vec3 ro=cameraPosition,rd=normalize(vW-ro),o=ro-uC;float b=dot(o,rd),c=dot(o,o)-uB*uB,h=b*b-c;if(h<0.)discard;h=sqrt(h);float t0=max(-b-h,0.),t1=-b+h;
      if(rd.y<0.&&ro.y>0.)t1=min(t1,-ro.y/rd.y);if(rd.y>0.&&ro.y<0.)t0=max(t0,-ro.y/rd.y);
      if(uSoft>.5){vec3 f=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);t1=min(t1,eyeZ(gl_FragCoord.xy/uRes)/dot(rd,f));}
      if(t1<=t0)discard;const int N=${small ? 34 : 60};float dt=(t1-t0)/float(N),t=t0+dt*fract(ign(gl_FragCoord.xy)+uTime*7.13);vec3 L=vec3(0.);float Tr=1.;
      float ph=pw(sat(dot(rd,uMoon)*.5+.5),4.);
      for(int i=0;i<N;i++){vec3 p=ro+rd*t;vec2 d=den(p,uSoft>.5);if(d.x>.01){
          float hot=sat(d.y*uHt*1.25-(1.-uHt)*.30);float sh=den(p+uMoon*uR*.22+vec3(0.,uR*.12,0.),false).x;float sh2=den(p+vec3(0.,-uR*.25,0.),false).y;
          vec3 sm=vec3(.10,.085,.075)*(vec3(.16,.22,.30)+vec3(1.1,1.4,1.7)*(.35+1.3*ph)*exp(-sh*2.4))+vec3(1.,.30,.06)*sh2*sh2*uHt*uHt*1.1;
          float ext=d.x*uDe*(2.6+1.8*(1.-uHt))/max(uR*.45,.5);float a=1.-exp(-ext*dt);L+=Tr*a*(sm+fire(hot)*uHt*1.15);Tr*=1.-a;if(Tr<.02)break;}
        t+=dt;}
      gl_FragColor=vec4(L,1.-Tr);}`, { side: THREE.BackSide, depthTest: false }), 13); G.add(vol);
  const sph = (r, k = 1) => { const a = r() * TAU, y = r() * 1.25 - .25, q = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.sin(a) * q * k, y * k, Math.cos(a) * q * k]; };
  const suck = particles('gather', 420, (i, r) => { const d = sph(r, 2.2 + r() * 2.6), b = .12 + r() * .55; return { p: [d[0], Math.max(.1, 1.5 + d[1]), d[2]], b, l: Math.min(.93 - b, .35 + r() * .3), s: .009 + r() * .008, st: .035, w: .5, c: [1, .42, .12] }; }, { center: V(0, 1.5, 0), I: 4 });
  const sparks = particles('spark', 1500, (i, r) => { const s = 5 + r() ** 2 * 24, d = sph(r, s); return { p: [d[0] * .03, 1.4 + d[1] * .03, d[2] * .03], v: [d[0], d[1] + 2.5, d[2]], b: T + r() * .05, l: .5 + r() ** 2 * 2.6, s: .009 + r() * .014, d: 1.5 + r(), g: 9, st: .03, c: r() < .3 ? [1, .62, .26] : [1, .30, .06] }; }, { I: 9, turb: .12 });
  const embers = particles('ember', 520, (i, r) => { const d = sph(r, 1 + r() * 4.5); return { p: [d[0] * .4, 1.5 + d[1] * .3, d[2] * .4], v: [d[0], d[1] * .8 + 1.6, d[2]], b: T + .1 + r() * .7, l: 2 + r() * 3.4, s: .016 + r() * .026, d: 1.1, g: .12, c: [1, .38, .08] }; }, { I: 5, turb: .5 });
  const ring = particles('smoke', 130, (i, r) => { const a = r() * TAU, v = 9 + r() * 7; return { p: [Math.sin(a) * .9, .2, Math.cos(a) * .9], v: [Math.sin(a) * v, .3 + r() * 1.1, Math.cos(a) * v], b: T + r() * .06, l: 1.6 + r() * 2.2, s: .38 + r() * .4, d: 2.5, g: -.12, st: 2.4, w: (r() - .5) * .7, c: [.55, .5, .44] }; }, { alpha: .62 });
  const rest = particles('smoke', 46, (i, r) => { const a = r() * TAU, d = r() * 1.6; return { p: [Math.sin(a) * d, .2, Math.cos(a) * d], v: [(r() - .5) * .5, .7 + r() * .8, (r() - .5) * .5], b: T + 1.4 + r() * 2.8, l: 2.2 + r() * 1.6, s: .3 + r() * .3, d: .5, st: 2.4, w: (r() - .5) * .5, c: [.24, .23, .23] }; }, { alpha: .42 });
  // 조각과 조각이 끄는 연기
  const F = ctx.frags, r0 = rng(9); F.simulate((i, c) => { const d = c.clone().sub(V(0, .9, -.1)), l = Math.max(.35, d.length()); d.multiplyScalar(1 / l); const s = (5.2 + r0() * 6) / (.55 + l * .5) * (.75 + .25 / Math.max(.18, F.r[i] * 2)); return { v: V(d.x * s, Math.abs(d.y) * s * .55 + 2.2 + r0() * 3.4, d.z * s), w: V(r0() - .5, r0() - .5, r0() - .5).multiplyScalar(26), hold: 0 }; }, 4.6);
  const big = F.r.map((r, i) => [r, i]).sort((a, b) => b[0] - a[0]).slice(0, 14).map(a => a[1]), trailN = 16;
  const trail = particles('smoke', big.length * trailN, (i, r) => { const f = big[i / trailN | 0], k = (i % trailN) / trailN * .85, o = (f * F.F + (k * 60 | 0)) * 7, d = F.track; return { p: [d[o], d[o + 1], d[o + 2]], v: [(r() - .5) * .3, .15, (r() - .5) * .3], b: T + k, l: .7 + r() * .9, s: (.10 + F.r[f] * .3) * (1 - k * .6), d: 1, st: 2, w: r() - .5, c: [.30, .27, .25] }; }, { alpha: .55 });
  const land = F.lands.filter(l => l.t < 2.4 && l.s > .13), puff = particles('smoke', land.length * 2, (i, r) => { const l = land[i >> 1], a = r() * TAU; return { p: [l.p.x, .08, l.p.z], v: [Math.sin(a) * .9, .4, Math.cos(a) * .9], b: T + l.t, l: .7 + r() * .6, s: .12 + l.s * .4, d: 3, st: 2, w: 0, c: [.5, .47, .42] }; }, { alpha: .45 });
  const parts = [suck, sparks, embers, ring, rest, trail, puff]; parts.forEach(p => G.add(p));
  // 처음 두어 프레임의 별 모양 섬광
  const star = mesh(new THREE.PlaneGeometry(1, 1), fxMat({ uI: { value: 0 } }, VS, FV + `uniform float uI;void main(){vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x);float s=texture2D(uN,vec2(a*.95+.2,.3)).b*.7+texture2D(uN,vec2(a*2.9,.7)).b*.4;float k=pw(1.-r,2.)*pw(s,3.)*5.+exp(-r*r*16.)*1.6;gl_FragColor=vec4(vec3(1.,.62,.28)*k*uI*smoothstep(1.,.8,r),0.);}`, { depthTest: false }), 22); G.add(star);
  return {
    group: G, dur: 6.6, lands: F.lands.map(l => [T + l.t, l.s, l.v, l.p.x]), warm: [.1, .25, .5],
    cam: [[0, { yaw: -.16, pitch: .13, dist: 7.6, y: 1.55 }], [1.0, { yaw: -.12, pitch: .11, dist: 6.9, y: 1.5 }], [1.35, { yaw: -.10, pitch: .16, dist: 9.4, y: 2.0 }], [6.6, { yaw: .12, pitch: .15, dist: 8.9, y: 1.75 }]],
    set(t, S) {
      const a = t - T; parts.forEach(p => p.set(t)); const pre = lin(0, .95, t);
      ctx.whole.mesh.visible = a < 0; ctx.frags.mesh.visible = a >= 0;
      if (a < 0) { const j = pre ** 3 * .03; ctx.whole.mesh.position.set(Math.sin(t * 190) * j, 0, Math.cos(t * 163) * j); stoneU.uCrack.value = (.15 + pre * 1.05) * (.85 + .15 * Math.sin(t * 40)); }
      else { F.at(a); stoneU.uHeat.value = 1.0 * Math.exp(-a * 1.9); }
      vol.visible = a > 0 && a < 5.3; star.visible = a > -.02 && a < .22;
      if (vol.visible) { const R = .5 + 2.35 * outExpo(a / .75) + .55 * Math.sqrt(a); vu.uR.value = R; vu.uB.value = R * 1.42; vu.uA.value = a; vu.uHt.value = clamp(1.05 * Math.exp(-a * .95)); vu.uEr.value = -.18 * (1 - lin(0, .3, a)) + .95 * lin(.7, 5.2, a) ** 1.15; vu.uC.value.set(0, 1.15 + 1.5 * outCubic(a / 3) + .32 * a, 0); vu.uDe.value = 1.25 * (1 - ss(2.6, 5.2, a)); vol.position.copy(vu.uC.value); vol.scale.setScalar(vu.uB.value * 1.04); }
      star.scale.setScalar(5 + 9 * outExpo(a / .15)); star.position.set(0, 1.4, 0); star.material.uniforms.uI.value = 3.2 * (S.soft ? .3 : 1) * (1 - lin(.02, .2, a)); star.onBeforeRender = (_, __, c) => { star.quaternion.copy(c.quaternion); star.updateMatrixWorld(); star.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse, star.matrixWorld); };
      const fl = .85 + .15 * Math.sin(t * 47) * Math.sin(t * 31); const li = a < 0 ? 22 * pre ** 2 * fl * (1 - ss(.93, 1.0, t)) : (430 * Math.exp(-a * 5.5) + 120 * Math.exp(-a * 1.25)) * fl * (1 - ss(3.4, 5, a));
      S.key.set(0, a < 0 ? 1.6 : 1.7 + Math.min(a, 1) * .9, a < 0 ? 1.2 : .1, 1, .42, .13, li);
      ctx.st.floorU.uScorch.value = ss(0, .12, a); ctx.st.floorU.uHot.value = a > 0 ? Math.exp(-a * .55) * (1 - ss(4, 5.5, a) * .6) : 0;
      S.dim = a < 0 ? 1 - .5 * ss(.35, 1.0, t) : 1; S.flash = [1, .72, .42, .75 * pulse(t, T, .075)]; S.shake = .10 * pre ** 2 * (a < 0 ? 1 : 0) + 1.5 * pulse(t, T, .32); S.ca = .03 * pulse(t, T, .3);
      S.ring(a, 17, 1.6, [1, .5, .2], .6);
    },
  };
}
