// 효과음: 이펙트마다 소리 파일 하나. 재생 위치에 맞춰 이어 붙이므로 느리게 보기, 멈춤, 되감기에서도 화면과 맞는다
// 처음에는 음소거다. 소리를 켜기 전에는 소리 파일을 받지 않는다
const KEY = 'vfx-sound2', VOL = .4;
export function makeSound() {
  let ctx = null, gain = null, src = null, demo = null, at = 0, off = 0, key = '', vol = VOL, mute = true, beat = 0; const buf = [], load = [];
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) { vol = +o.vol; if (!(vol >= 0 && vol <= 1)) vol = VOL; mute = !!o.mute; } } catch { }
  const quiet = () => mute || vol === 0;
  const get = i => load[i] ??= fetch(`snd/${i + 1}.mp3?v=4f096c`).then(r => { if (!r.ok) throw Error('snd ' + r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(b => buf[i] = b).catch(e => { load[i] = null; console.warn('소리를 읽지 못했습니다', e); });
  const cut = s => { const g = s.g.gain, n = ctx.currentTime; g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(0, n + .03); s.stop(n + .04); };
  const stop = () => { if (!src) return; const s = src; src = null; key = ''; cut(s); }, hush = () => { if (demo?.g) cut(demo); demo = null; };
  const node = (b, speed) => { const s = ctx.createBufferSource(); s.g = ctx.createGain(); s.buffer = b; s.playbackRate.value = speed; s.connect(s.g); s.g.connect(gain); return s; };
  const wake = () => {                          // 터치나 키에서 부른다. 브라우저가 그 전에는 소리를 막는다
    if (quiet()) return;
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); gain = ctx.createGain(); gain.gain.value = vol * vol; gain.connect(ctx.destination); }
    if (ctx.state !== 'running') ctx.resume();
    for (let i = 0; i < 5; i++) get(i);
  };
  const level = () => { wake(); if (gain) gain.gain.setTargetAtTime(quiet() ? 0 : vol * vol, ctx.currentTime, .015); try { localStorage.setItem(KEY, JSON.stringify({ vol, mute })); } catch { } };
  setInterval(() => { if (src && performance.now() - beat > 450) stop(); }, 200);   // 브라우저가 화면 갱신을 멈추면(글을 내려 창이 가려짐) 소리도 멈춘다
  return {
    get vol() { return vol; }, get mute() { return quiet(); }, buf, wake, hush,
    get pos() { return src ? off + (ctx.currentTime - at) * src.playbackRate.value : null; },
    get state() { return ctx?.state; }, get out() { return gain?.gain.value; }, get demo() { return !!demo; },
    setVol(v) { vol = v; mute = false; level(); }, toggleMute() { if (vol === 0) { vol = VOL; mute = false; } else mute = !mute; level(); },
    async sample() {                            // 시작 화면에서 고른 크기를 들려준다: 마법진의 종소리 1.4초
      hush(); if (quiet() || !ctx) return; const me = demo = {}; await get(0); if (demo !== me || !buf[0]) return;
      const n = ctx.currentTime, s = demo = node(buf[0], 1); s.g.gain.setValueAtTime(0, n); s.g.gain.linearRampToValueAtTime(1, n + .01); s.g.gain.setValueAtTime(1, n + .8); s.g.gain.linearRampToValueAtTime(0, n + 1.4); s.start(n, 4.32, 1.45); s.onended = () => { if (demo === s) demo = null; };
    },
    sync(i, t, playing, speed) {                // 매 프레임. 어긋남이 0.07초를 넘으면 다시 맞춘다
      beat = performance.now(); if (!ctx || quiet() || !playing || document.hidden || ctx.state !== 'running') { stop(); return; }
      const b = buf[i]; if (!b) { stop(); return; }
      const lag = (ctx.outputLatency || ctx.baseLatency || 0) * speed, want = Math.max(0, t + lag), k = i + '/' + speed;
      if (src && k === key && Math.abs(off + (ctx.currentTime - at) * speed - want) < .07 * Math.max(speed, .4)) return;
      stop(); if (want >= b.duration) return;
      const s = node(b, speed), n = ctx.currentTime, g = s.g.gain;
      g.setValueAtTime(0, n); g.linearRampToValueAtTime(1, n + (want < .1 ? .002 : .012)); s.start(n, want); s.onended = () => { if (src === s) { src = null; key = i + '/end'; } }; src = s; at = n; off = want; key = k;
    },
  };
}
