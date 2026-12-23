// 시작 화면: 첫 이펙트 전에 소리를 정한다. 처음 온 사람에게는 음소거다. 소리 단추와 막대는 시작한 뒤 아래 단추 줄로 옮겨 그대로 쓴다
import { makeSound } from './sound.js';
const $ = id => document.getElementById(id);
export const snd = makeSound();
export const showSound = () => { $('mute').setAttribute('aria-pressed', snd.mute); $('sound').classList.toggle('off', snd.mute); if (document.activeElement !== $('vol')) $('vol').value = snd.vol * 100; };
let go, begun = false; export const started = new Promise(r => go = r);        // 「시작」을 누르면 풀린다. 글에 끼운 판은 이때 main.js를 부른다
$('mute').onclick = () => { snd.toggleMute(); showSound(); if (!begun) snd.sample(); };
$('vol').oninput = () => { snd.setVol($('vol').value / 100); showSound(); };
$('vol').onchange = () => { if (!begun) snd.sample(); };
$('start').onclick = () => { if (begun) return; begun = true; snd.hush(); if (!document.body.classList.contains('loaded')) { $('start').textContent = '준비되면 바로 시작합니다'; document.body.classList.add('waiting'); } go(); };
for (const k of ['pointerup', 'click', 'touchend', 'keydown']) addEventListener(k, () => snd.wake(), true);
showSound();
