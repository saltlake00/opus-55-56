import { THREE, V, U, L, clamp, mix, ss, outCubic, outExpo, loadTextures, Pipeline, fxMat, mesh, VS, FV } from './core.js';
import { buildStage } from './stage.js';
import { menhir, shatter, slice, Pieces, rockPatch, stoneU } from './stone.js';
import { snd, started, showSound } from './start.js';
import * as summon from './fx-summon.js';
import * as blast from './fx-blast.js';
import * as slash from './fx-slash.js';
import * as shield from './fx-shield.js';
import * as portal from './fx-portal.js';
const $ = id => document.getElementById(id), mods = [summon, blast, slash, shield, portal];
const Q = new URLSearchParams(location.search), CAP = Q.has('cap');
const small = matchMedia('(max-width:700px)').matches || /Mobi|Android/i.test(navigator.userAgent), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = (n, s) => { $('bar').style.width = n + '%'; $('what').textContent = s; return new Promise(r => setTimeout(r, 20)); };

async function main() {
  const canvas = $('c'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAP }); } catch (e) { $('what').textContent = '이 브라우저에서는 WebGL 2를 쓸 수 없어 화면을 띄우지 못했습니다.'; return; }
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  await step(10, '돌과 노이즈를 읽는 중'); const tex = await loadTextures();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 200), pipe = new Pipeline(renderer);
  await step(35, '폐허를 세우는 중'); const st = buildStage(scene, tex, pipe, { grass: small ? 9000 : 26000 });

  await step(50, '선돌을 깎고 쪼개는 중');
  const M = menhir(), mat = rockPatch(new THREE.MeshStandardMaterial({ color: new THREE.Color(.78, .77, .74), roughness: .95 }), tex, stoneU, { stone: 1, scale: .45 });
  const planes = slash.planes(); const ctx = { tex, st, small, planes, whole: new Pieces([M], mat), frags: new Pieces(shatter(M, small ? 40 : 72, 4), mat), cut: new Pieces(slice([M], planes), mat) };
  for (const k of ['whole', 'frags', 'cut']) { scene.add(ctx[k].mesh); ctx[k].mesh.visible = false; }

  // 충격파: 화면을 일그러뜨리는 구와 바닥 고리
  const shock = mesh(new THREE.SphereGeometry(1, 48, 32), fxMat({ uK: { value: 0 } }, VS, FV + `uniform float uK;void main(){vec3 v=normalize(cameraPosition-vW);float f=1.-abs(dot(normalize(vNo),v));float a=smoothstep(.45,.93,f)*smoothstep(1.,.95,f);if(eyeZ(gl_FragCoord.xy/uRes)<vZ-.2&&vW.y>.1)a*=.4;vec2 d=normalize((viewMatrix*vec4(vNo,0.)).xy+1e-5);gl_FragColor=vec4(d*a*uK,0.,0.);}`, { blending: THREE.AdditiveBlending }), 1, L.WARP); scene.add(shock);
  const wave = mesh(new THREE.RingGeometry(.80, 1, 128, 1).rotateX(-Math.PI / 2), fxMat({ uK: { value: 0 }, uC: { value: new THREE.Color() } }, VS, FV + `uniform float uK;uniform vec3 uC;void main(){float r=length(vL.xz);float x=(r-.8)/.2;float n=texture2D(uN,vec2(atan(vL.z,vL.x)*.95,r*.6)).b;gl_FragColor=vec4(uC*pow(x,3.)*smoothstep(1.,.96,x)*(.4+n)*uK,0.);}`, { side: THREE.DoubleSide }), 9); wave.position.y = .06; scene.add(wave);

  const S = {
    key: { set(x, y, z, r, g, b, i) { st.key.position.set(x, y, z); st.key.color.setRGB(r, g, b); st.key.intensity = Math.max(0, i); } },
    key2: { set(x, y, z, r, g, b, i) { st.key2.position.set(x, y, z); st.key2.color.setRGB(r, g, b); st.key2.intensity = Math.max(0, i); } },
    ring(age, R = 12, a = 1, c = [1, 1, 1], y = 0) {
      if (age < 0 || age > 1.8 || a <= 0) return; const r = R * (1 - Math.exp(-age * 2.6)), k = Math.exp(-age * 3.2) * a;
      st.floorU.uRing.value.set(r, k, .5 + r * .08, 0); shock.visible = wave.visible = true; shock.position.y = y; shock.scale.setScalar(Math.max(.01, r * .9)); shock.material.uniforms.uK.value = .075 * k; this.warp = true;
      wave.scale.setScalar(Math.max(.01, r)); wave.material.uniforms.uK.value = 2.2 * k; wave.material.uniforms.uC.value.setRGB(...c);
    },
  };
  const fx = []; for (let i = 0; i < 5; i++) { await step(58 + i * 6, ['마법진', '폭발', '검기', '보호막', '포털'][i] + '을 준비하는 중'); fx.push(mods[i].build(scene, ctx)); }

  let cur = -1, t = 0, playing = false, speed = 1, amb = 40, dip = 0, tour = false, softFlash = true, lastDim = 1; const off = { yaw: 0, pitch: 0, zoom: 1, y2: 0, p2: 0, z2: 1 };
  function apply(i, tt) {
    fx.forEach((f, k) => f.group.visible = k === i); for (const k of ['whole', 'frags', 'cut']) ctx[k].mesh.visible = false; ctx.whole.mesh.position.set(0, 0, 0); ctx.whole.mesh.layers.set(L.SOLID);
    Object.assign(st.floorU, {}); st.floorU.uScorch.value = st.floorU.uHot.value = st.floorU.uCut.value = 0; st.floorU.uRing.value.set(0, 0, 1, 0); shock.visible = wave.visible = false;
    stoneU.uHeat.value = stoneU.uCrack.value = 0; stoneU.uRune.value = 0; stoneU.uRuneY.value = 9; stoneU.uDis.value = 9; stoneU.uRuneC.value.setRGB(.2, 1, .74);
    S.soft = softFlash; S.dim = 1; S.flash = null; S.shake = 0; S.ca = 0; S.warp = false; S.key.set(0, 2, 2, 1, 1, 1, 0); S.key2.set(0, 2, 2, 1, 1, 1, 0);
    const f = fx[i]; S.play = tt; f.set(f.map ? f.map(tt) : tt, S);
  }
  const keyAt = (ks, x) => { let a = 0; while (a < ks.length - 2 && x > ks[a + 1][0]) a++; const [t0, A] = ks[a], [t1, B] = ks[a + 1], k = ss(t0, t1, x), o = {}; for (const n in A) o[n] = mix(A[n], B[n], k); return o; };
  const n1 = (x, s) => Math.sin(x * 1.0 + s) * .5 + Math.sin(x * 2.3 + s * 2.1) * .3 + Math.sin(x * 4.1 + s * 3.7) * .2;
  function frame(i, tt) {
    apply(i, tt); const f = fx[i], c = keyAt(f.cam, tt), asp = canvas.clientWidth / canvas.clientHeight || 1.77;
    const yaw = c.yaw + off.yaw + .02 * Math.sin(amb * .23), pitch = clamp(c.pitch + off.pitch, .015, 1.35), dist = c.dist * off.zoom * Math.max(1, (1.25 / asp) ** .8), ty = c.y;
    cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.max(.25, ty + Math.sin(pitch) * dist), Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(0, ty, 0);
    const k = S.shake * (calm ? .15 : 1), x = tt * 27; cam.position.x += n1(x, 1) * k * .13; cam.position.y = Math.max(.2, cam.position.y + n1(x, 5) * k * .15); cam.rotateZ(n1(x, 9) * k * .018); cam.rotateX(n1(x, 13) * k * .010); cam.rotateY(n1(x, 17) * k * .008);
    // 단추에 가리지 않게 장면을 조금 위로 올린다
    if (cam.aspect !== asp) { cam.aspect = asp; if (!CAP) cam.setViewOffset(1000 * asp, 1000, 0, 60, 1000 * asp, 1000); cam.updateProjectionMatrix(); }
    U.uTime.value = amb; U.uKeyP.value.copy(st.key.position); U.uKeyC.value.copy(st.key.color).multiplyScalar(st.key.intensity * .055); st.tick(cam, amb);
    st.moon.shadow.needsUpdate = true; st.key.shadow.needsUpdate = st.key.intensity > .5;
    const u = pipe.fu; u.uE.value = S.dim * (1 - dip); u.uCA.value = S.ca * (calm ? 0 : 1); u.uF.value.setRGB(0, 0, 0); if (S.flash) { const g = S.flash[3] * (softFlash ? .35 : 1.5); u.uF.value.setRGB(S.flash[0] * g, S.flash[1] * g, S.flash[2] * g); }
    pipe.render(scene, cam, st.floor, S.warp);
  }

  let pr = Math.min(devicePixelRatio || 1, small ? 1.1 : 1.5); const fit = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(1); const k = CAP ? 1 : pr; renderer.setSize(Math.round(w * k), Math.round(h * k), false); pipe.size(w * k, h * k); };
  addEventListener('resize', fit); fit();
  await step(90, '셰이더를 데우는 중');                    // 첫 재생에서 끊기지 않게 미리 한 번씩 그린다
  { const W = pipe.w, H = pipe.h; pipe.size(96, 54); for (let i = 0; i < 5; i++) { for (const x of fx[i].warm || [.4, .7]) frame(i, fx[i].dur * x); await step(90 + i * 2, '셰이더를 데우는 중'); } pipe.size(W, H); }

  const btn = [...document.querySelectorAll('[data-fx]')], seek = $('seek');
  const mark = () => { btn.forEach((b, i) => b.setAttribute('aria-pressed', i === cur)); $('pause').textContent = playing ? '멈춤' : t >= fx[cur].dur ? '다시' : '이어서'; $('slow').setAttribute('aria-pressed', speed < 1); $('tour').setAttribute('aria-pressed', tour); $('flash').setAttribute('aria-pressed', !softFlash); showSound(); };
  const play = (i, keep) => { if (!keep) tour = false; cur = i; t = 0; playing = true; dip = calm ? 0 : .8; seek.max = fx[i].dur; mark(); };
  const toggle = () => { if (!playing && t >= fx[cur].dur) return play(cur, tour); playing = !playing; mark(); };
  btn.forEach((b, i) => b.onclick = () => play(i)); $('pause').onclick = toggle; $('slow').onclick = () => { speed = speed < 1 ? 1 : .25; mark(); }; $('tour').onclick = () => { tour = !tour; if (tour) play(0, true); else mark(); };
  $('flash').onclick = () => { softFlash = !softFlash; mark(); };
  seek.oninput = () => { t = +seek.value; playing = false; dip = 0; mark(); };
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || !document.body.classList.contains('ready') && e.code !== 'KeyM') return; const n = '12345'.indexOf(e.key); if (n >= 0 && e.key) { play(n); } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); toggle(); } else if (e.code === 'KeyS') $('slow').click(); else if (e.code === 'KeyA') $('tour').click(); else if (e.code === 'KeyM') $('mute').click(); else if (e.code === 'KeyH') document.body.classList.toggle('bare'); });
  const pt = new Map(); let pinch = 0;
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); };
  canvas.onpointerup = canvas.onpointercancel = e => { pt.delete(e.pointerId); pinch = 0; };
  canvas.onpointermove = e => { const p = pt.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (pt.size === 1) { off.y2 -= dx * .0045; off.p2 = clamp(off.p2 + dy * .0035, -.3, 1.0); } else { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) off.z2 = clamp(off.z2 * pinch / d, .5, 1.6); pinch = d; } };
  const low = matchMedia('(max-height:600px)');   // 글에 끼운 창에서는 휠과 세로 밀기를 글 스크롤에 넘긴다
  canvas.addEventListener('wheel', e => { if (low.matches && !e.ctrlKey) return; e.preventDefault(); off.z2 = clamp(off.z2 * Math.exp(e.deltaY * .0009), .5, 1.6); }, { passive: false });
  canvas.ondblclick = () => { off.y2 = off.p2 = 0; off.z2 = 1; };

  let seen = true; new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; }).observe(canvas);   // 글을 내려 창이 안 보이면 멈춘다
  let last = performance.now(), acc = [];
  const loop = now => {
    requestAnimationFrame(loop); if (!seen) { last = now; snd.sync(cur, t, false, speed); return; } const raw = Math.max(0, now - last) / 1000, dt = Math.min(.1, raw); last = now; amb += dt * (playing ? speed : t >= fx[cur].dur ? 1 : .15); dip = Math.max(0, dip - dt * 7);
    if (playing) { t += dt * speed; if (t >= fx[cur].dur) { t = fx[cur].dur; if (tour) { play((cur + 1) % 5, true); } else { playing = false; mark(); } } seek.value = t; }
    const e = 1 - Math.exp(-dt * 9); off.yaw += (off.y2 - off.yaw) * e; off.pitch += (off.p2 - off.pitch) * e; off.zoom += (off.z2 - off.zoom) * e;
    frame(cur, t); snd.sync(cur, t, playing, speed);
    if (raw < .25 && !document.hidden) acc.push(raw); if (acc.length >= 50) { acc.sort((a, b) => a - b); const m = acc[25]; acc = []; if (m > .024 && pr > .6) { pr = Math.max(.6, pr * (m > .04 ? .7 : .85)); fit(); } }   // 느린 기기에서는 해상도를 내린다
  };
  window.__vfx = { snd, get t() { return t; }, frame(i, tt) { cur = i; t = tt; amb = 40 + i * 9 + tt; dip = 0; frame(i, tt); }, durs: fx.map(f => f.dur), lands: fx.map(f => f.lands || []), off, info: renderer.info, get pr() { return pr; }, gl: renderer.getContext() };
  const begin = () => { $('opt').insertBefore($('sound'), $('opt').querySelector('span')); $('load').classList.add('gone'); document.body.classList.add('ready'); };
  if (CAP) { begin(); fit(); return; }
  // 다 읽으면 멈춘 장면 하나를 뒤에 깔고, 「시작」을 누를 때까지 아무것도 재생하지 않는다
  const still = () => { amb = 50; frame(4, 3); }; still(); addEventListener('resize', still); $('what').textContent = '준비됐습니다.'; document.body.classList.add('loaded');
  await started; removeEventListener('resize', still); begin(); snd.wake(); play(0); last = performance.now(); requestAnimationFrame(loop);
}
main().catch(e => { console.error(e); $('what').textContent = '불러오다가 멈췄습니다: ' + e.message; });
