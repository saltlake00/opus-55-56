// 3 검기: 가벼운 두 번(0.55, 0.95), 숨 고르기, 무거운 한 번(1.95). 마지막에 화면이 0.11초 멎고, 돌은 한 박자 늦게 갈라진다.
import { THREE, V, rng, clamp, lin, ss, mix, outCubic, outExpo, pulse, fxMat, mesh, VS, FV, particles, L, U } from './core.js';
import { stoneU } from './stone.js';
const TAU = 6.28318, HIT = [.55, .95, 1.95], SPLIT = 2.38;
const NN = [[.50, .72, .48], [-.52, .70, .49], [.17, .84, .52]].map(a => V(...a).normalize()), PY = [2.28, 1.72, 1.12];
export const planes = () => NN.map((n, i) => [n, n.dot(V(0, PY[i], 0))]);
export function build(scene, ctx) {
  const G = new THREE.Group(); scene.add(G); const col = new THREE.Color(1, .045, .10);
  const arcs = NN.map((n, k) => {
    const big = k === 2, r0 = big ? 1.5 : 1.35, r1 = big ? 4.1 : 3.05, span = big ? 4.6 : 3.9, N = 160, M = 10, P = [], uv = [], ix = [];
    const f = V(0, 0, 1).addScaledVector(n, -n.z).normalize(), s = V(0, 0, 0).crossVectors(n, f), c = V(0, PY[k], 0).addScaledVector(f, big ? -1.7 : -1.25), dir = k === 1 ? -1 : 1;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const u = i / N, v = j / M, a = (u - .5) * span * dir, r = mix(r0, r1, v) * (1 - .10 * Math.cos(a * .9)); const p = c.clone().addScaledVector(f, Math.cos(a) * r).addScaledVector(s, Math.sin(a) * r); P.push(p.x, p.y, p.z); uv.push(u, v); if (i < N && j < M) { const q = i * (M + 1) + j; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const u = { uH: { value: 0 }, uTl: { value: 1 }, uEr: { value: 0 }, uI: { value: 1 }, uS: { value: k * .37 }, uC: { value: col } };
    const SHAPE = `uniform float uH,uTl,uEr,uI,uS;uniform vec3 uC;float x,body,core;float n;
      void shape(){x=(uH-vUv.x-pow(max(1.-vUv.y,0.),1.5)*.13)/uTl;float lead=smoothstep(0.,.035,x);float th=mix(.80,.0,pw(sin(3.1416*sat(x*.86+.05)),.8));float w=sat((vUv.y-th)/max(1.-th,.02));
      n=texture2D(uN,vec2(vUv.x*.55+uS-uEr*.10,vUv.y*1.5+uS)).b*.62+texture2D(uN,vec2(vUv.x*1.7+uS,vUv.y*4.3)).r*.38;
      float er=smoothstep(uEr*1.25-.25,uEr*1.25+.02,n*.75+w*.42-x*.22);body=lead*smoothstep(1.,.75,x)*step(0.,x)*smoothstep(0.,.10,w)*er*smoothstep(1.,.985,vUv.y);core=pw(w,big?9.:7.);}`.replace(/big\?9\.:7\./, big ? '20.' : '15.');
    const m = mesh(g, fxMat(u, VS, FV + SHAPE + `void main(){shape();if(body<=0.)discard;float str=smoothstep(.38,.75,n);float w=vUv.y;
      vec3 c=uC*(.18+2.3*str*str)*pw(w,1.8)*2.4+vec3(1.,.20,.15)*pw(w,7.)*2.*str+vec3(1.,.90,.88)*core*7.*smoothstep(1.,.2,x);gl_FragColor=vec4(c*body*uI,body*(.35+.5*(1.-str))*(1.-core)*smoothstep(1.,.3,x));}`, { side: THREE.DoubleSide }), 19); G.add(m);
    const w = mesh(g, fxMat(u, VS, FV + SHAPE + `void main(){shape();vec2 d=normalize((viewMatrix*vec4(vW-vec3(0.,1.6,0.),0.)).xy+1e-4);gl_FragColor=vec4(d*body*(n-.25)*.05*(1.-uEr),0.,0.);}`, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 2, L.WARP); G.add(w);
    const an = (u, v) => { const i = Math.round(u * N) * (M + 1) + Math.round(v * M); return [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; };
    return { m, w, u, an, f, s, c, dir, span, r1 };
  });
  const sweep = [.10, .10, .085], life = [.42, .42, .75];
  // 칼끝에서 날리는 불티와 붉은 먹 자국
  const spk = particles('spark', 1100, (i, r) => { const k = i < 220 ? 0 : i < 440 ? 1 : 2, A = arcs[k], u = .12 + r() * .8, p = A.an(u, .9 + r() * .1), q = A.an(Math.min(1, u + .02), 1), d = V(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), s = 2 + r() ** 2 * (k === 2 ? 15 : 9); return { p, v: [d.x * s + (r() - .5) * 2, d.y * s + (r() - .5) * 2 + .6, d.z * s + (r() - .5) * 2], b: HIT[k] + u * sweep[k] + r() * .03, l: .25 + r() ** 2 * 1.3, s: .007 + r() * .010, d: 3, g: 3, st: .03, c: r() < .3 ? [1, .75, .7] : [1, .07, .10] }; }, { I: 8, turb: .2 });
  const cutS = particles('spark', 520, (i, r) => { const k = i < 130 ? 0 : i < 260 ? 1 : 2, A = arcs[k], x = (r() - .5) * 1.1, y = PY[k] - (NN[k].x * x + NN[k].z * .52) / NN[k].y, s = 3 + r() * 9; return { p: [x, y, .54], v: [A.dir * s * (.3 + r()), (r() - .3) * 4, 1 + r() * 5], b: HIT[k] + sweep[k] * .5 + r() * .03, l: .3 + r() * .7, s: .008 + r() * .01, d: 1.4, g: 9.8, st: .025, c: [1, .62, .30] }; }, { I: 10 });
  const ink = particles('ember', 300, (i, r) => { const k = r() < .3 ? 0 : r() < .5 ? 1 : 2, p = arcs[k].an(.1 + r() * .8, .5 + r() * .5); return { p, v: [(r() - .5) * 1.4, r() * .7, (r() - .5) * 1.4], b: HIT[k] + r() * .15, l: 1 + r() * 2, s: .014 + r() * .02, d: 1.2, g: -.05, c: [1, .10, .10] }; }, { I: 4, turb: .4 });
  // 미끄러져 떨어지는 조각
  const C = ctx.cut, P = ctx.planes, r = rng(8), above = c => P.map(([n, d]) => n.dot(c) > d);
  C.simulate((i, c) => {
    const a = above(c); if (!a[2]) return { fixed: 1, v: V(0, 0, 0), w: V(0, 0, 0) };
    const top = a[0] && a[1], k = top ? 0 : a[0] ? 0 : a[1] ? 1 : 2, n = NN[k], down = V(0, -1, 0).addScaledVector(n, n.y).normalize();
    const hold = SPLIT - HIT[2] + (top ? 0 : k === 2 ? .52 : .20 + r() * .1); return { v: V(0, 0, 0), w: V((r() - .2) * 1.6 + 1.0, (r() - .5) * 1.4, -down.x * 1.6), hold, slide: { dir: down, a: top ? 4.6 : k === 2 ? 2.4 : 3.6, t: k === 2 ? .62 : .46 } };
  }, 4.6);
  const land = C.lands.filter(l => l.s > .1), dust = particles('smoke', land.length * 9, (i, r) => { const l = land[i / 9 | 0], a = r() * TAU, s = .8 + l.s * 2.4; return { p: [l.p.x + (r() - .5) * .3, .1, l.p.z + (r() - .5) * .3], v: [Math.sin(a) * s, .3 + r() * .5, Math.cos(a) * s], b: HIT[2] + l.t, l: .9 + r() * 1.1, s: .14 + l.s * .35, d: 2.6, st: 2.2, w: r() - .5, c: [.55, .52, .47] }; }, { alpha: .5 });
  const slip = particles('smoke', 60, (i, r) => { const k = i % 3, x = (r() - .5) * 1.1, z = (r() - .5) * .8; return { p: [x, PY[k] - (NN[k].x * x + NN[k].z * z) / NN[k].y, z], v: [(r() - .5) * .8, -.1, .3 + r() * .8], b: SPLIT + r() * .6, l: .7 + r() * .8, s: .07 + r() * .08, d: 2, g: .5, st: 2.4, w: 0, c: [.6, .55, .5] }; }, { alpha: .5 });
  const parts = [spk, cutS, ink, dust, slip]; parts.forEach(p => G.add(p));
  // 베인 자리에 남는 가는 선
  const line = NN.map((n, k) => { const m = mesh(new THREE.PlaneGeometry(1, 1), fxMat({ uI: { value: 0 } }, VS, FV + `uniform float uI;void main(){vec2 p=vUv*2.-1.;float y=abs(p.y);float w=pw(1.-abs(p.x),.6);float c=smoothstep(.16*w,.0,y)*3.+exp(-y*y*30./max(w*w,.01))*.8;gl_FragColor=vec4(vec3(1.,${k === 2 ? '.55,.5' : '.25,.25'})*c*w*uI,0.);}`, { depthTest: false }), 21); m.scale.set(k === 2 ? 11 : 3.4, .13, 1); m.position.set(0, PY[k] - n.z * .5 / n.y, .62); m.rotation.z = Math.atan2(-n.x, n.y); G.add(m); return m; });
  const stops = [[.60, .035], [1.0, .035], [1.995, .115]];        // [이펙트 시각, 멈춤 길이]
  return {
    group: G, dur: 6.2, lands: C.lands.map(l => [HIT[2] + l.t, l.s, l.v, l.p.x]), warm: [.1, .33, .5],
    map(t) { for (const [a, d] of stops) { if (t <= a) return t; if (t < a + d) return a + (t - a) * .04; t -= d * .96; } return t; },
    cam: [[0, { yaw: .34, pitch: .20, dist: 7.9, y: 1.5 }], [1.4, { yaw: .20, pitch: .17, dist: 7.3, y: 1.55 }], [1.95, { yaw: .12, pitch: .20, dist: 6.7, y: 1.5 }], [2.3, { yaw: .08, pitch: .22, dist: 7.9, y: 1.45 }], [6.2, { yaw: -.16, pitch: .24, dist: 7.3, y: 1.1 }]],
    set(t, S) {
      parts.forEach(p => p.set(t)); let li = 0, lp = arcs[0].an(.5, 1);
      arcs.forEach((A, k) => { const a = t - HIT[k], u = A.u, h = clamp(a / sweep[k]); A.m.visible = A.w.visible = a > 0 && a < life[k]; u.uH.value = .03 + 1.18 * (h * h * (3 - 2 * h) * .4 + h * .6); u.uTl.value = mix(.30, 1.02, h) ; u.uEr.value = ss(sweep[k] * .9, life[k], a); u.uI.value = (k === 2 ? 1.25 : 1) * (1 + 1.2 * pulse(t, HIT[k], .06));
        if (a > 0) { li = Math.max(li, (k === 2 ? 120 : 48) * Math.min(1, a / .03) * Math.exp(-a * (k === 2 ? 5 : 9))); if (a < .5) lp = A.an(clamp(h, .05, .95), .9); }
        line[k].material.uniforms.uI.value = (k === 2 ? 1.7 : 1.2) * lin(.03, .06, a) * Math.exp(-Math.max(0, a - .06) * (k === 2 ? 9 : 7)); line[k].visible = a > .02 && a < .8; });
      const s = t >= HIT[2] + .04; ctx.whole.mesh.visible = !s; ctx.cut.mesh.visible = s;
      if (s) { C.at(t - HIT[2]); stoneU.uHeat.value = 1.0 * Math.exp(-(t - HIT[2]) * 1.1); }
      ctx.st.floorU.uCut.value = s ? .02 + Math.exp(-(t - HIT[2]) * 1.4) : 0;
      S.key.set(lp[0], Math.max(.5, lp[1]), lp[2], 1, .16, .16, li);
      const a = t - HIT[2]; S.dim = 1 - .38 * ss(1.35, 1.9, t) * (1 - ss(1.95, 1.97, t)) - .55 * (a > .04 && a < .056 ? 1 : 0); S.flash = [.9, .22, .22, .45 * pulse(t, HIT[2] + .03, .05)];
      S.shake = .22 * pulse(t, HIT[0] + .03, .10) + .22 * pulse(t, HIT[1] + .03, .10) + .95 * pulse(t, HIT[2] + .06, .20); for (const l of C.lands) S.shake += Math.min(.30, l.s * .4) * pulse(t, HIT[2] + l.t, .10); S.ca = .03 * pulse(t, HIT[2], .2);
      S.ring(a - .03, 12, .75, [1, .12, .14]); S.warp = true;
    },
  };
}
