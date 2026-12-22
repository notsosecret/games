// Everything is synthesised: effects, and a slow dungeon score built from plucked strings over a drone.
let ac, out, wet, music, noise, silent, on = true, timer, next = 0, step = 0, theme = 0, tense = 0;
export const isOn = () => on;
export function setOn(v) { on = v; if (out) out.gain.value = on ? 0.95 : 0; if (ac) claim(); }
// iPhones mute web audio when the ring switch is on silent unless the page asks for media playback.
function claim() {
  if (navigator.audioSession) { try { navigator.audioSession.type = on ? 'playback' : 'ambient'; } catch { /* unsupported type */ } return; }
  if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
  if (!silent) { // older iOS: a silent looping media element has the same effect
    const n = 4000, d = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true); for (let i = 0; i < n; i++) d.setUint8(44 + i, 128);
    silent = new Audio(URL.createObjectURL(new Blob([d.buffer], { type: 'audio/wav' }))); silent.loop = true; silent.setAttribute('playsinline', '');
  }
  if (on) silent.play().catch(() => {}); else silent.pause();
}
export function init() {
  claim(); if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); const cap = ac.createDynamicsCompressor(); cap.threshold.value = -16; cap.ratio.value = 7; cap.connect(ac.destination);
  const G = v => { const g = ac.createGain(); g.gain.value = v; return g; }; out = G(on ? 0.95 : 0); out.connect(cap);
  const len = ac.sampleRate * 2.2, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
  const cv = ac.createConvolver(); cv.buffer = ir; wet = G(0.5); wet.connect(cv); cv.connect(out); music = G(0.6); music.connect(out); music.connect(wet);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const dl = ac.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 320; const dg = G(0.055); dl.connect(dg); dg.connect(music); drone = [73.4, 73.9, 110].map(f => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(dl); o.start(); return o; });
  next = ac.currentTime + 0.3; timer ||= setInterval(score, 150); ac.resume().catch(() => {});
}
let drone;
export const wake = () => { if (ac && on && !document.hidden && ac.state !== 'running') init(); };
export const hush = () => { if (ac) ac.suspend().catch(() => {}); if (silent) silent.pause(); };
export const mood = (t, x) => { theme = t; tense = x; if (drone) { const r = [73.4, 82.4, 65.4][t]; drone.forEach((o, i) => o.frequency.setTargetAtTime([r, r * 1.007, r * 1.5][i], ac.currentTime, 1)); } };
const SC = [[0, 2, 3, 5, 7, 8, 11], [0, 2, 3, 6, 7, 9, 10], [0, 1, 4, 5, 7, 8, 10]], ARP = [0, 4, 2, 7, 4, 2, 9, 4, 1, 4, 6, 4, 8, 6, 4, 2]; let bar = [0, 0, 5, 4, 0, 3, 1, 4];
function score() {
  if (!ac || ac.state !== 'running' || !on) return; if (next < ac.currentTime - 1) next = ac.currentTime + 0.1; const root = [146.8, 164.8, 130.8][theme], sc = SC[theme], gap = tense ? 0.2 : 0.36;
  while (next < ac.currentTime + 0.4) {
    const b = bar[(step >> 4) % 8], n = ARP[step % 16] + b, f = root * 2 ** ((sc[n % 7] + 12 * Math.floor(n / 7)) / 12); if (step % 4 === 0 || Math.random() < (tense ? 0.85 : 0.6)) pluck(f, next, 0.15 + (step % 4 ? 0 : 0.07));
    if (step % 16 === 0) pluck(root / 2 * 2 ** (sc[b % 7] / 12), next, 0.3); if (tense && step % 4 === 0) hit(next, step % 8 ? 0.16 : 0.3);
    step++; next += gap * (0.97 + Math.random() * 0.06);
  }
}
function pluck(f, at, v) { for (const [m, k, l] of [[1, 1, 1.5], [2.002, 0.35, 0.8], [3.01, 0.14, 0.4]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f * m; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v * k, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0006, at + l); o.connect(g); g.connect(music); o.start(at); o.stop(at + l); } }
function hit(at, v) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(105, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.22); g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.3); o.connect(g); g.connect(music); o.start(at); o.stop(at + 0.32); }
function tone(f, t, type, v, to = f, at = 0, rev = 0) { const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); a.gain.setValueAtTime(0.0001, s); a.gain.linearRampToValueAtTime(v, s + 0.008); a.gain.exponentialRampToValueAtTime(0.001, s + t); o.connect(a); a.connect(out); if (rev) a.connect(wet); o.start(s); o.stop(s + t); }
function hiss(t, type, f, to, v, q = 1, at = 0, rev = 0) { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), a = ac.createGain(), s = ac.currentTime + at; n.buffer = noise; n.loop = true; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, s); k.frequency.exponentialRampToValueAtTime(to, s + t); a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(0.001, s + t); n.connect(k); k.connect(a); a.connect(out); if (rev) a.connect(wet); n.start(s, Math.random() * 0.5); n.stop(s + t); }
const FX = {
  swing: () => hiss(0.16, 'bandpass', 700, 2200, 0.35, 1.2), arrow: () => { hiss(0.12, 'bandpass', 2600, 900, 0.3, 2); tone(320, 0.09, 'triangle', 0.25, 120); }, bolt: () => { hiss(0.22, 'bandpass', 500, 1500, 0.35, 1); tone(500, 0.16, 'sawtooth', 0.07, 180); },
  hit: () => { hiss(0.09, 'lowpass', 2400, 500, 0.5); tone(170, 0.1, 'triangle', 0.4, 60); }, crit: () => { hiss(0.14, 'lowpass', 4500, 700, 0.7); tone(240, 0.2, 'square', 0.16, 55); }, bone: () => { for (let i = 0; i < 4; i++) tone(500 + Math.random() * 700, 0.05, 'triangle', 0.16, 300, i * 0.04 + Math.random() * 0.03); hiss(0.2, 'lowpass', 1500, 200, 0.3); },
  hurt: () => { tone(200, 0.18, 'sawtooth', 0.2, 85); hiss(0.12, 'lowpass', 900, 250, 0.5); }, boom: () => { hiss(0.7, 'lowpass', 1600, 70, 0.95, 1, 0, 1); tone(110, 0.5, 'sine', 0.7, 32); }, ice: () => { hiss(0.5, 'highpass', 3000, 7000, 0.25, 1, 0, 1); [1700, 2300, 2900].forEach((f, i) => tone(f, 0.35, 'sine', 0.09, f * 0.9, i * 0.04, 1)); }, zap: () => { hiss(0.25, 'bandpass', 5000, 900, 0.5, 3, 0, 1); tone(1100, 0.2, 'sawtooth', 0.12, 90); },
  gold: () => [2100, 2800].forEach((f, i) => tone(f, 0.12, 'triangle', 0.13, f, i * 0.05)), drop: () => tone(300, 0.12, 'triangle', 0.2, 150), rare: () => [660, 990].forEach((f, i) => tone(f, 0.5, 'sine', 0.16, f, i * 0.09, 1)), legend: () => [294, 440, 587, 880, 1175].forEach((f, i) => tone(f, 1.6, 'triangle', 0.2, f, i * 0.08, 1)),
  equip: () => { hiss(0.08, 'bandpass', 3000, 1200, 0.3, 2); tone(700, 0.1, 'triangle', 0.15, 350, 0.05); }, potion: () => { for (let i = 0; i < 4; i++) tone(260 + i * 90, 0.09, 'sine', 0.28, 420 + i * 90, i * 0.07); }, level: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.9, 'triangle', 0.22, f, i * 0.11, 1)), roar: () => { tone(95, 1.3, 'sawtooth', 0.4, 38, 0, 1); tone(142, 1.1, 'square', 0.12, 50, 0.05, 1); hiss(1.2, 'lowpass', 900, 150, 0.6, 1, 0, 1); },
  dash: () => hiss(0.2, 'bandpass', 400, 1400, 0.4, 0.8), chest: () => { tone(140, 0.25, 'sawtooth', 0.12, 230); hiss(0.2, 'lowpass', 800, 300, 0.4, 1, 0.1); }, smash: () => { hiss(0.22, 'lowpass', 1800, 300, 0.6); tone(150, 0.1, 'square', 0.15, 70); }, warn: () => tone(220, 0.25, 'square', 0.06, 330), die: () => [294, 277, 220, 147].forEach((f, i) => tone(f, 1.3, 'sawtooth', 0.14, f * 0.98, i * 0.28, 1)), no: () => tone(150, 0.12, 'square', 0.08, 120), shrine: () => [440, 554, 659].forEach((f, i) => tone(f, 1.2, 'sine', 0.18, f, i * 0.05, 1)), stairs: () => { for (let i = 0; i < 5; i++) hiss(0.12, 'lowpass', 700 - i * 70, 200, 0.5, 1, i * 0.17, 1); }, win: () => [294, 370, 440, 587, 740, 880].forEach((f, i) => tone(f, 2.4, 'triangle', 0.2, f, i * 0.16, 1)),
};
const last = {};
export function sfx(k) { if (!ac || !on || ac.state !== 'running') return; const t = ac.currentTime; if (t - (last[k] ?? -1) < 0.045) return; last[k] = t; FX[k](); }
