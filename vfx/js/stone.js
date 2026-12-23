// 선돌: 볼록 다면체를 평면으로 잘라 조각을 만들고, 조각의 움직임을 미리 계산해 둔다.
import { THREE, V, rng, L, U } from './core.js';
// 다면체 = [{p:[Vector3...], n:Vector3, cut:0|1}]
function box(w, h, d) {
  const x = w / 2, z = d / 2, c = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, h, -z], [x, h, -z], [x, h, z], [-x, h, z]].map(a => V(...a));
  return [[3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4], [7, 6, 5, 4], [0, 1, 2, 3]].map(f => { const p = f.map(i => c[i].clone()); return { p, n: V(0, 0, 0).crossVectors(p[1].clone().sub(p[0]), p[2].clone().sub(p[0])).normalize(), cut: 0 }; });
}
export function clip(poly, n, d, cut = 1) {          // n·x <= d 쪽을 남긴다
  const out = [], cap = [];
  for (const f of poly) {
    const q = []; const m = f.p.length;
    for (let i = 0; i < m; i++) {
      const a = f.p[i], b = f.p[(i + 1) % m], da = n.dot(a) - d, db = n.dot(b) - d;
      if (da <= 0) q.push(a); if (da * db < 0) { const x = a.clone().lerp(b, da / (da - db)); q.push(x); cap.push(x); }
    }
    if (q.length > 2) out.push({ ...f, p: q });
  }
  if (cap.length > 2 && out.length) {
    const c = V(0, 0, 0); cap.forEach(p => c.add(p)); c.multiplyScalar(1 / cap.length);
    const u = V(0, 1, 0); if (Math.abs(n.y) > .9) u.set(1, 0, 0); u.cross(n).normalize(); const w = V(0, 0, 0).crossVectors(n, u);
    const s = cap.map(p => { const e = p.clone().sub(c); return { p, a: Math.atan2(e.dot(w), e.dot(u)) }; }).sort((a, b) => a.a - b.a).map(o => o.p);
    const e = s.filter((p, i) => p.distanceToSquared(s[(i + 1) % s.length]) > 1e-8);
    if (e.length > 2) out.push({ p: e, n: n.clone(), cut });
  }
  return out;
}
export const H = 3.3;
export function menhir() {
  const r = rng(11); let p = box(1.5, H, .95); const P = (x, y, z, d) => { const n = V(x, y, z).normalize(); p = clip(p, n, d, 0); };
  P(1, .10, .05, .78); P(-1, .13, 0, .77); P(0, .10, 1, .53); P(0, .08, -1, .52);
  P(.5, 1, .1, 3.22); P(-.35, 1, -.2, 3.2); P(.9, .55, .7, 2.18); P(-.8, .7, .6, 2.45); P(-.7, .5, -.8, 2.0);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + r() * .4; P(Math.cos(a), (r() - .4) * .5, Math.sin(a) * .9, .66 + r() * .12 + (Math.abs(Math.sin(a)) < .7 ? .07 : -.06)); }
  return p;
}
export function polyGeo(poly) {
  const P = [], N = [], C = [];
  for (const f of poly) for (let i = 1; i < f.p.length - 1; i++) for (const v of [f.p[0], f.p[i], f.p[i + 1]]) { P.push(v.x, v.y, v.z); N.push(f.n.x, f.n.y, f.n.z); C.push(f.cut); }
  const g = new THREE.BufferGeometry(); const a = (k, x, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(x, s));
  a('position', P, 3); a('normal', N, 3); a('aCut', C, 1); return g;
}
const centroid = poly => { const c = V(0, 0, 0); let n = 0; for (const f of poly) for (const p of f.p) { c.add(p); n++; } return c.multiplyScalar(1 / n); };
export function shatter(poly, n, seed) {
  const r = rng(seed), s = []; while (s.length < n) s.push(V((r() - .5) * 1.4, r() ** 1.1 * H, (r() - .5) * .9));
  return s.map((a, i) => { let q = poly; for (let j = 0; j < n && q.length; j++) if (j !== i) { const m = s[j].clone().sub(a), l = m.length(); m.multiplyScalar(1 / l); q = clip(q, m, m.dot(a.clone().add(s[j]).multiplyScalar(.5))); } return q; }).filter(q => q.length > 3);
}
export function slice(polys, planes) { for (const [n, d] of planes) polys = polys.flatMap(p => [clip(p, n, d), clip(p, n.clone().negate(), -d)]).filter(q => q.length > 3); return polys; }

// 돌 재질: 세 방향에서 투영한 무늬. 자른 면은 색이 다르고 뜨겁게 달아오를 수 있다.
export function rockPatch(mat, tex, u = {}, opt = {}) {
  const s = (opt.scale || .42).toFixed(3); mat.userData.u = u; mat.customProgramCacheKey = () => 'rock' + JSON.stringify(opt);
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tR: { value: tex.rock }, tRN: { value: tex.rockN }, uTime: U.uTime, tNz: { value: tex.noise } }, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vO,vON;varying mat3 vM; ${opt.stone ? 'attribute float aCut;varying float vCut;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vO=position;vON=normal;vM=normalMatrix;
      #ifdef USE_BATCHING
      vM=normalMatrix*mat3(batchingMatrix);
      #endif
      ${opt.stone ? 'vCut=aCut;' : 'vO=(modelMatrix*vec4(position,1.)).xyz;vON=mat3(modelMatrix)*normal;vM=mat3(viewMatrix);'}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vO,vON;varying mat3 vM;uniform sampler2D tR,tRN,tNz;uniform float uTime; ${opt.stone ? 'varying float vCut;uniform float uHeat,uRune,uRuneY,uDis,uCrack,uGhost;uniform vec3 uRuneC,uDisC;uniform sampler2D tRune;' : ''}
      vec3 tw(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/(w.x+w.y+w.z);}`)
      .replace('#include <map_fragment>', `vec3 oN=normalize(vON),wT=tw(oN);vec3 oP=vO*${s};
      vec3 al=texture2D(tR,oP.zy).rgb*wT.x+texture2D(tR,oP.xz).rgb*wT.y+texture2D(tR,oP.xy).rgb*wT.z;
      ${opt.stone ? 'al=mix(al,vec3(dot(al,vec3(.333)))*vec3(1.1,1.05,1.)+.05,vCut);' : ''}
      diffuseColor.rgb*=al*${opt.stone ? '1.25' : '1.'};
      ${opt.stone ? `vec2 rU=vec2(vO.x/1.0+.5,(vO.y-.55)/2.2);float rn=(oN.z>.55&&rU.x>0.&&rU.x<1.&&rU.y>0.&&rU.y<1.)?texture2D(tRune,rU).r:0.;rn*=1.-vCut;diffuseColor.rgb*=1.-.75*smoothstep(.45,.75,rn);
      if(vO.y<0.)discard;` : 'diffuseColor.rgb*=mix(.55,1.,smoothstep(0.,1.2,vO.y));'}`)
      .replace('#include <normal_fragment_maps>', `{vec3 a=texture2D(tRN,oP.zy).xyz*2.-1.,b=texture2D(tRN,oP.xz).xyz*2.-1.,c=texture2D(tRN,oP.xy).xyz*2.-1.;
      vec3 g=vec3(0.,a.y,a.x)*wT.x+vec3(b.x,0.,b.y)*wT.y+vec3(c.x,c.y,0.)*wT.z;normal=normalize(vM*(oN+g*${opt.stone ? '.75' : '.9'}));}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness-.25*al.g;')
      .replace('#include <emissivemap_fragment>', opt.stone ? `
      float nz=texture2D(tNz,vO.xy*.55+vO.z*.4).r*.6+texture2D(tNz,vO.zy*1.7).b*.4;
      totalEmissiveRadiance+=uRuneC*smoothstep(.12,.8,rn)*rn*uRune*smoothstep(uRuneY+.12,uRuneY-.12,vO.y)*(.8+.2*sin(uTime*3.+vO.y*4.));
      float hc=texture2D(tNz,vO.xy*.9+vO.z).r;totalEmissiveRadiance+=vCut*(vec3(1.,.13,.015)*2.2+vec3(1.,.5,.12)*4.*uHeat*uHeat)*pow(uHeat,1.6)*(.15+hc*hc*1.6);
      if(uCrack>0.){float v=texture2D(tNz,(oN.z*oN.z>.4?vO.xy:vO.zy)*.42+.13).b;v=smoothstep(.93-.12*uCrack,1.,v);totalEmissiveRadiance+=vec3(1.,.27,.04)*v*uCrack*uCrack*16.;}
      float dl=vO.y+(nz-.5)*.7-uDis;if(dl>0.)discard;totalEmissiveRadiance+=uDisC*(exp(dl*9.)*7.+exp(dl*2.2)*.7)*step(uDis,3.9);` : '');
  };
  return mat;
}

export const stoneU = { uHeat: { value: 0 }, uRune: { value: 0 }, uRuneY: { value: 9 }, uRuneC: { value: new THREE.Color(.25, 1, .8) }, uDis: { value: 9 }, uDisC: { value: new THREE.Color(.2, 1, .75) }, uCrack: { value: 0 }, uGhost: { value: 0 }, tRune: { value: null } };
export class Pieces {                        // 조각 묶음. 드로 콜 하나로 그린다
  constructor(polys, mat) {
    this.c = polys.map(centroid); this.geo = polys.map(polyGeo); this.pts = polys.map((p, i) => { const s = []; for (const f of p) for (const v of f.p) { const e = v.clone().sub(this.c[i]); if (!s.some(o => o.distanceToSquared(e) < 1e-5)) s.push(e); } return s; });
    this.r = this.pts.map(s => Math.sqrt(s.reduce((a, v) => a + v.lengthSq(), 0) / s.length));
    const nv = this.geo.reduce((a, g) => a + g.attributes.position.count, 0);
    this.mesh = new THREE.BatchedMesh(polys.length, nv, 0, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.perObjectFrustumCulled = false; this.mesh.sortObjects = false;
    this.id = this.geo.map(g => this.mesh.addInstance(this.mesh.addGeometry(g))); this.n = polys.length; this.m = new THREE.Matrix4(); this.reset();
  }
  reset() { this.m.identity(); for (const i of this.id) this.mesh.setMatrixAt(i, this.m); }
  // 강체 흉내: 바닥에 닿은 꼭짓점에서만 충격을 받는다. init(i, 중심) → {v, w, hold, slide}
  simulate(init, sec) {
    const F = 60, sub = 4, n = Math.ceil(sec * F) + 1, d = this.track = new Float32Array(this.n * n * 7); this.F = n; this.lands = [];
    const e = V(0, 0, 0), imp = V(0, 0, 0), vc = V(0, 0, 0), dq = new THREE.Quaternion();
    for (let i = 0; i < this.n; i++) {
      const s = init(i, this.c[i]), p = this.c[i].clone(), v = s.v.clone(), w = s.w.clone(), q = new THREE.Quaternion(), I = this.r[i] ** 2 * .5 + .002, h = 1 / F / sub; let hit = 0;
      for (let f = 0; f < n; f++) {
        d.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w], (i * n + f) * 7);
        const t = f / F; if (s.fixed || t < (s.hold || 0)) continue;
        const sl = s.slide && t < s.hold + s.slide.t;
        for (let k = 0; k < sub; k++) {
          if (sl) { const a = s.slide.a; v.copy(s.slide.dir).multiplyScalar(a * (t - s.hold + k * h)); p.addScaledVector(v, h); continue; }
          v.y -= 9.8 * h; v.multiplyScalar(1 - .12 * h); p.addScaledVector(v, h); dq.set(w.x * h / 2, w.y * h / 2, w.z * h / 2, 1).normalize(); q.premultiply(dq);
          let low = 0, best = null; for (const o of this.pts[i]) { e.copy(o).applyQuaternion(q); if (p.y + e.y < low) { low = p.y + e.y; best = o; } }
          if (best) {
            e.copy(best).applyQuaternion(q); p.y -= low; vc.crossVectors(w, e).add(v);
            if (vc.y < 0) {
              if (!hit) { hit = 1; this.lands.push({ t, p: p.clone(), s: this.r[i], v: -vc.y }); }
              const rest = vc.y < -1 ? .22 : 0, rn = V(e.x, e.y, e.z).cross(V(0, 1, 0)).lengthSq(), j = -(1 + rest) * vc.y / (1 + rn / I); imp.set(0, j, 0);
              const tl = Math.hypot(vc.x, vc.z); if (tl > 1e-4) { const jt = Math.min(.55 * j, tl / (1 + e.lengthSq() / I)); imp.x = -vc.x / tl * jt; imp.z = -vc.z / tl * jt; }
              v.add(imp); w.add(e.cross(imp).multiplyScalar(1 / I)); w.clampLength(0, 25);
            }
            w.multiplyScalar(1 - 3 * h); if (v.lengthSq() < .02 && w.lengthSq() < .15) { v.multiplyScalar(.9); w.multiplyScalar(.9); }
          }
        }
      }
    }
  }
  at(t) {
    const f = Math.min(this.F - 1.001, Math.max(0, t * 60)), a = f | 0, k = f - a, q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p = V(0, 0, 0), one = V(1, 1, 1), o = new THREE.Matrix4();
    for (let i = 0; i < this.n; i++) {
      const A = (i * this.F + a) * 7, B = A + 7, d = this.track; p.set(d[A], d[A + 1], d[A + 2]).lerp(V(d[B], d[B + 1], d[B + 2]), k); q.set(d[A + 3], d[A + 4], d[A + 5], d[A + 6]).slerp(q2.set(d[B + 3], d[B + 4], d[B + 5], d[B + 6]), k);
      this.m.compose(p, q, one).multiply(o.makeTranslation(-this.c[i].x, -this.c[i].y, -this.c[i].z)); this.mesh.setMatrixAt(this.id[i], this.m);
    }
  }
}
