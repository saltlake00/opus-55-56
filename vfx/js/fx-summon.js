// 1 마법진 소환: 그려지고(0~1.5) 모이고(1.5~2.6) 터지며(2.7) 돌이 솟는다(2.7~4.2)
import { THREE, V, rng, clamp, lin, ss, mix, outCubic, outExpo, pulse, fxMat, mesh, VS, FV, particles, L, U } from './core.js';
import { runeCanvas, glyph } from './stage.js';
import { stoneU } from './stone.js';
const N = 1024, TAU = 6.28318;
const ringTex = [
  g => { const r = rng(31); g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 492, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 474, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 392, 0, 7); g.stroke(); g.lineWidth = 5; for (let i = 0; i < 28; i++) { g.save(); g.rotate(i / 28 * TAU); g.translate(0, -433); glyph(g, r, 25); g.restore(); } g.lineWidth = 2.5; for (let i = 0; i < 112; i++) { g.save(); g.rotate(i / 112 * TAU); g.beginPath(); g.moveTo(0, -474); g.lineTo(0, i % 4 ? -480 : -488); g.stroke(); g.restore(); } },
  g => { const r = rng(77); g.lineWidth = 5; const R = 372; for (const k of [0, 1]) { g.beginPath(); for (let i = 0; i <= 4; i++) { const a = i / 4 * TAU + k * TAU / 8; g.lineTo(Math.sin(a) * R, -Math.cos(a) * R); } g.stroke(); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.save(); g.translate(Math.sin(a) * R, -Math.cos(a) * R); g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); g.lineWidth = 4; g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 33, 0, 7); g.stroke(); g.rotate(a); g.lineWidth = 4; glyph(g, r, 17); g.restore(); } g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 262, 0, 7); g.stroke(); },
  g => { const r = rng(55); g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 232, 0, 7); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 176, 0, 7); g.stroke(); g.lineWidth = 4; for (let i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * TAU); g.translate(0, -204); glyph(g, r, 16); g.restore(); } g.lineWidth = 4; for (let k = 0; k < 3; k++) { g.save(); g.rotate(k * TAU / 6); g.beginPath(); g.ellipse(0, 0, 168, 62, 0, 0, 7); g.stroke(); g.restore(); } g.beginPath(); g.arc(0, 0, 40, 0, 7); g.stroke(); },
];
export function build(scene, ctx) {
  const G = new THREE.Group(); scene.add(G); const col = new THREE.Color(.16, 1, .72);
  const rings = ringTex.map((d, i) => {
    const t = runeCanvas(N, N, g => { g.translate(N / 2, N / 2); d(g); });
    const b = runeCanvas(256, 256, g => { g.filter = 'blur(4px)'; g.drawImage(t.image, 0, 0, 256, 256); });
    const m = mesh(new THREE.PlaneGeometry(7.2, 7.2).rotateX(-Math.PI / 2), fxMat({ t: { value: t }, b: { value: b }, uP: { value: 0 }, uI: { value: 1 }, uE: { value: 0 }, uC: { value: col } }, VS, FV + /* glsl */`
      uniform sampler2D t,b;uniform float uP,uI,uE;uniform vec3 uC;void main(){vec2 p=vUv-.5;float r=length(p)*2.;if(r>1.)discard;float a=atan(p.y,p.x)/6.2832+.5;a=fract(a*${i === 1 ? '4.' : i === 2 ? '2.' : '1.'});
      float q=uP*1.12-a;float on=smoothstep(0.,.02,q);float head=exp(-max(q,0.)*22.)*on*step(uP,.999);
      float l=texture2D(t,vUv).r,g=texture2D(b,vUv).r;float n=texture2D(uN,vUv*2.3).r*.7+texture2D(uN,vUv*7.).g*.3;
      float e=smoothstep(uE-.02,uE+.05,n);float ed=smoothstep(uE+.12,uE,n)*step(.01,uE)*e;float fl=.85+.15*sin(uTime*9.+r*20.);
      vec3 c=(uC*l*2.6+vec3(.75,1.,.92)*l*l*1.2*uI+uC*g*.9)*on*fl*uI+vec3(.8,1.,.95)*(l*9.+g*2.5)*head+uC*l*ed*8.;gl_FragColor=vec4(c*e,0.);}`), 6 + i);
    m.position.y = .03 + i * .012; G.add(m); return m;
  });
  const lift = [1, 2, 0].map((k, i) => { const m = rings[k].clone(); m.material = rings[k].material.clone(); Object.assign(m.material.uniforms, U, { t: rings[k].material.uniforms.t, b: rings[k].material.uniforms.b }); m.renderOrder = 15; G.add(m); return m; });
  // 빛기둥: 겹친 원통 둘
  const pil = [1.05, 1.7, 3.35].map((r, i) => { const m = mesh(new THREE.CylinderGeometry(r * (i == 2 ? 1.0 : 1.12), r, 1, 72, 1, true).translate(0, .5, 0), fxMat({ uI: { value: 0 }, uC: { value: col }, uH: { value: 1 } }, VS, FV + /* glsl */`
      uniform float uI,uH;uniform vec3 uC;void main(){vec3 v=normalize(cameraPosition-vW);float f=abs(dot(normalize(vNo.xz),normalize(v.xz)));f=${i == 2 ? '.5+.5*(1.-f)' : 'smoothstep(.0,.75,f)'};
      vec2 q=vec2(vUv.x*${i == 2 ? '9.' : '4.'},vUv.y*uH*.09-uTime*${i == 2 ? '.5' : '1.5'});float n=texture2D(uN,q).b*.6+texture2D(uN,q*vec2(2.,.7)+.4).r*.6;n=pw(n,${i == 2 ? '3.' : '2.2'});
      float y=pw(1.-vUv.y,${i == 2 ? '2.6' : '1.5'})*smoothstep(0.,.02,vUv.y);vec3 c=(uC*n*2.4+vec3(.7,1.,.9)*n*n*n*${i == 2 ? '.3' : '1.5'})*f*y*uI;gl_FragColor=vec4(c*soft(vZ,.4),0.);}`, { side: THREE.DoubleSide }), 14 + i); G.add(m); return m; });
  // 나선 리본: 앞은 진하고 뒤는 옅다
  const rib = [0, 1, 2].map(i => {
    const n = 220, P = [], uv = [], ix = []; for (let k = 0; k <= n; k++) { const u = k / n, a = u * TAU * 1.9 + i * TAU / 3, r = mix(3.1, .85, Math.pow(u, .7)), y = Math.pow(u, 1.35) * 4.6, w = .34 * Math.sin(Math.PI * u) ** .7 + .02; for (const s of [0, 1]) { P.push(Math.sin(a) * r, y + s * w, Math.cos(a) * r); uv.push(u, s); } if (k < n) { const b = k * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = mesh(g, fxMat({ uH: { value: 0 }, uI: { value: 1 }, uC: { value: col } }, VS, FV + /* glsl */`uniform float uH,uI;uniform vec3 uC;void main(){float x=uH-vUv.x;float a=smoothstep(0.,.03,x)*smoothstep(.62,.05,x);
      float n=texture2D(uN,vec2(vUv.x*1.6-uTime*.9,vUv.y*.35+${(i * .3).toFixed(1)})).b;float e=pw(1.-abs(vUv.y*2.-1.),1.6);float c=smoothstep(.25,.9,n*1.1*e+.25*e);float fr=smoothstep(-1.4,1.4,dot(vW.xz,normalize(cameraPosition.xz)));
      gl_FragColor=vec4((uC*c*3.+vec3(.8,1.,.95)*exp(-max(x,0.)*30.)*e*5.*step(0.,x))*a*uI*mix(.22,1.,fr)*soft(vZ,.2),0.);}`, { side: THREE.DoubleSide }), 18); G.add(m); return m;
  });
  const gather = particles('gather', 900, (i, r) => { const a = r() * TAU, d = 3.2 + r() * 4.5, b = 1.1 + r() * 1.05; return { p: [Math.sin(a) * d, r() ** 2 * 3.6 + .05, Math.cos(a) * d], v: [0, r() * .8, 0], b, l: Math.min(2.72 - b, .7 + r() * .5), s: .008 + r() * .012, st: .05, w: 2.2 + r() * 2, c: r() < .25 ? [.85, 1, .95] : [.18, 1, .72] }; }, { center: V(0, 1.1, 0), I: 5 });
  const burst = particles('spark', 700, (i, r) => { const a = r() * TAU, up = r(); return { p: [Math.sin(a) * .8, .1, Math.cos(a) * .8], v: [Math.sin(a) * (3 + r() * 9) * (1.1 - up), 2 + up * 13, Math.cos(a) * (3 + r() * 9) * (1.1 - up)], b: 2.7 + r() * .1, l: .6 + r() * 1.3, s: .009 + r() * .012, d: 1.8, g: 7, st: .035, c: r() < .3 ? [.9, 1, .95] : [.18, 1, .7] }; }, { I: 7, turb: .15 });
  const rise = particles('ember', 420, (i, r) => { const a = r() * TAU, d = r() < .6 ? 3.3 + r() * .2 : r() * 3.3; return { p: [Math.sin(a) * d, .03, Math.cos(a) * d], v: [0, .5 + r() * 1.6, 0], b: .5 + r() * 5.6, l: 1.2 + r() * 1.6, s: .02 + r() * .03, d: .5, c: [.2, 1, .75] }; }, { I: 3, turb: .22 });
  const dust = particles('smoke', 90, (i, r) => { const a = r() * TAU, f = i < 55; return { p: [Math.sin(a) * .9, .15, Math.cos(a) * .7], v: [Math.sin(a) * (f ? 6 + r() * 4 : 1.2), f ? .4 + r() * .6 : .6 + r(), Math.cos(a) * (f ? 6 + r() * 4 : 1.2)], b: f ? 2.72 + r() * .08 : 2.8 + r() * 1.3, l: 1.5 + r() * 1.6, s: .32 + r() * .3, d: 3.2, g: -.1, st: 2.2, w: (r() - .5) * .6, c: [.62, .6, .55] }; }, { alpha: .5 });
  const chips = particles('spark', 160, (i, r) => { const a = r() * TAU; return { p: [Math.sin(a) * .8, .05, Math.cos(a) * .6], v: [Math.sin(a) * (1 + r() * 3), 2 + r() * 4, Math.cos(a) * (1 + r() * 3)], b: 2.75 + r() * 1.3, l: .9 + r() * .5, s: .02, d: .3, g: 9.8, st: .004, c: [.12, .14, .13] }; }, { I: 1 });
  const parts = [gather, burst, rise, dust, chips]; parts.forEach(p => G.add(p));
  return {
    group: G, dur: 7.6,
    cam: [[0, { yaw: .10, pitch: .34, dist: 9.6, y: 1.25 }], [2.6, { yaw: -.02, pitch: .23, dist: 7.9, y: 1.35 }], [2.85, { yaw: -.03, pitch: .17, dist: 8.9, y: 1.7 }], [7.6, { yaw: -.16, pitch: .13, dist: 8.2, y: 1.65 }]],
    set(t, S) {
      const spin = t * .22 + 1.9 * lin(1.5, 2.7, t) ** 3 * 1.6 + outCubic(lin(2.7, 4.2, t)) * 1.3, e = 1.1 * ss(5.1, 6.9, t), I = 1 + 1.3 * ss(1.5, 2.6, t) + 1.5 * pulse(t, 2.7, .3) - .35 * ss(3.4, 4.5, t);
      rings.forEach((m, i) => { const u = m.material.uniforms; u.uP.value = outCubic(lin([.15, .65, 1.0][i], [1.15, 1.45, 1.7][i], t)); u.uI.value = I * (.75 + .25 * outCubic(lin(0, 1.6, t))); u.uE.value = e; m.rotation.y = spin * [1, -1.35, 2.1][i]; m.visible = t > 0 && t < 7; });
      lift.forEach((m, i) => { const k = outCubic(lin(1.45 + i * .16, 2.5 + i * .1, t)), d = lin(2.7, 3.25 + i * .12, t); m.visible = k > 0 && d < 1; m.position.y = .05 + k * [.75, 1.7, 2.75][i] + outExpo(d) * 1.2; m.scale.setScalar([.62, .7, .34][i] * (1 - .25 * k) * (1 + outExpo(d) * 1.5)); m.rotation.y = spin * [-2.2, 3, -1.8][i]; const u = m.material.uniforms; u.uP.value = 1; u.uI.value = k * (1 - d) ** 1.5 * 1.2; u.uE.value = 0; });
      const pi = t < 2.7 ? .10 * ss(1.7, 2.65, t) : outCubic(lin(2.68, 2.74, t)) * (.16 + .84 * Math.exp(-(t - 2.7) * 2.6)) * (1 - ss(4, 5.2, t));
      pil.forEach((m, i) => { m.scale.set(1, [11, 7, 2.6][i] * (t < 2.7 ? .35 : outExpo(lin(2.68, 3.1, t))), 1); const w = 1 - .45 * ss(3, 5, t); if (i < 2) m.scale.x = m.scale.z = w; m.material.uniforms.uI.value = i == 2 ? .8 * ss(.6, 1.4, t) * (1 - ss(4.8, 6, t)) * (1 + 1.5 * pulse(t, 2.7, .4)) : pi * [1.25, .5][i]; m.material.uniforms.uH.value = m.scale.y; m.visible = m.material.uniforms.uI.value > .002; });
      rib.forEach((m, i) => { m.material.uniforms.uH.value = lin(2.62 + i * .09, 4.1 + i * .12, t) * 1.7; m.visible = t > 2.6 && t < 4.6; m.rotation.y = t * .8; m.material.uniforms.uI.value = 1.3 * (1 - ss(3.8, 4.5, t)); });
      parts.forEach(p => p.set(t));
      // 돌
      const up = outCubic(lin(2.74, 4.15, t)); ctx.whole.mesh.visible = t > 2.74; ctx.whole.mesh.layers.set(t < 4.25 ? L.GHOST : L.SOLID); ctx.whole.mesh.position.set(Math.sin(t * 71) * .012 * (1 - up), 0, 0);
      stoneU.uDis.value = t < 4.4 ? mix(-.4, 4.1, ss(2.74, 4.2, t)) : 9; stoneU.uRune.value = 3.2 * ss(3.7, 4.4, t) * (1 + 1.6 * pulse(t, 4.35, .3)); stoneU.uRuneY.value = mix(.2, 3.6, ss(3.6, 4.4, t)); stoneU.uRuneC.value.setRGB(.2, 1, .74);
      const li = 9 * ss(.2, 1.4, t) * (1 - .92 * ss(2.4, 2.66, t) * (t < 2.7 ? 1 : 0)) + 24 * ss(1.6, 2.4, t) * (t < 2.7 ? .5 : 0) + 150 * pulse(t, 2.7, .22) + 26 * (t > 2.7 ? 1 - ss(3.5, 6, t) : 0) + 14 * pulse(t, 4.35, .4) + 2.5 * ss(5, 6, t);
      S.key.set(0, t < 2.7 ? .55 : mix(1, 2.6, up), t < 2.7 ? 0 : 1.6, .22, 1, .76, li);
      S.dim = 1 - .45 * ss(1.7, 2.6, t) * (t < 2.7 ? 1 : 1 - ss(2.7, 2.8, t)); S.flash = [.3, .75, .62, .55 * pulse(t, 2.7, .07)]; S.shake = .10 * ss(1.8, 2.7, t) * (t < 2.7 ? 1 : 0) + .85 * pulse(t, 2.7, .3) + .16 * (t > 2.7 ? 1 - ss(3.7, 4.2, t) : 0) + .30 * pulse(t, 4.18, .12);
      S.ring(t - 2.7, 13, 1, [.4, 1, .85]); S.ca = .02 * pulse(t, 2.7, .25);
    },
  };
}
