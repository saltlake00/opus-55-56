// 효과음: 이펙트마다 파일 하나를 화면의 재생 시각에 맞춰 튼다. 느리게 보면 소리도 같이 느려지고 낮아진다.
export function makeSound() {
  let ctx = null, gain = null, src = null, at = 0, off = 0, key = '', vol = .8, mute = false; const raw = [], buf = [];
  try { const o = JSON.parse(localStorage.getItem('vfx-sound')); if (o) { vol = Math.min(1, Math.max(0, +o.vol)); if (!(vol >= 0)) vol = .8; mute = !!o.mute; } } catch { }
  for (let i = 0; i < 5; i++) { raw[i] = fetch(`snd/${i + 1}.mp3`).then(r => { if (!r.ok) throw Error('snd ' + r.status); return r.arrayBuffer(); }); raw[i].catch(e => console.warn('소리를 읽지 못했습니다', e)); }
  const stop = () => { if (!src) return; const s = src, g = s.g, n = ctx.currentTime; src = null; key = ''; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + .03); s.stop(n + .04); };
  const level = () => { if (gain) gain.gain.setTargetAtTime(mute ? 0 : vol * vol, ctx.currentTime, .015); try { localStorage.setItem('vfx-sound', JSON.stringify({ vol, mute })); } catch { } };
  let beat = 0; setInterval(() => { if (src && performance.now() - beat > 450) stop(); }, 200);   // 브라우저가 화면 갱신을 멈추면(글을 내려 창이 가려짐) 소리도 멈춘다
  return {
    get vol() { return vol; }, get mute() { return mute || vol === 0; }, buf,
    get pos() { return src ? off + (ctx.currentTime - at) * src.playbackRate.value : null; },
    get state() { return ctx?.state; }, get out() { return gain?.gain.value; },
    wake() {                                    // 첫 터치나 키에서 부른다. 브라우저가 그 전에는 소리를 막는다
      if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); gain = ctx.createGain(); gain.gain.value = mute ? 0 : vol * vol; gain.connect(ctx.destination); raw.forEach((r, i) => r.then(b => ctx.decodeAudioData(b)).then(b => buf[i] = b).catch(() => { })); }
      if (ctx.state !== 'running') ctx.resume();
    },
    setVol(v) { vol = v; mute = false; level(); }, toggleMute() { if (vol === 0) { vol = .8; mute = false; } else mute = !mute; level(); },
    sync(i, t, playing, speed) {                // 매 프레임. 어긋남이 0.07초를 넘으면 다시 맞춘다
      beat = performance.now(); if (!ctx || !playing || document.hidden || ctx.state !== 'running') { stop(); return; }
      const b = buf[i]; if (!b) { stop(); return; }
      const lag = (ctx.outputLatency || ctx.baseLatency || 0) * speed, want = Math.max(0, t + lag), k = i + '/' + speed;
      if (src && k === key && Math.abs(off + (ctx.currentTime - at) * speed - want) < .07 * Math.max(speed, .4)) return;
      stop(); if (want >= b.duration) return;
      const s = ctx.createBufferSource(), g = s.g = ctx.createGain(), n = ctx.currentTime; s.buffer = b; s.playbackRate.value = speed; s.connect(g); g.connect(gain);
      g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(1, n + (want < .1 ? .002 : .012)); s.start(n, want); s.onended = () => { if (src === s) { src = null; key = i + '/end'; } }; src = s; at = n; off = want; key = k;
    },
  };
}
