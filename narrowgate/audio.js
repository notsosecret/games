// Everything is synthesised: battle sounds and a marching drum.
let ac, out, music, noise, silent, on = true, timer, next = 0, step = 0, heat = 0;
export const isOn = () => on;
export function setOn(v) { on = v; if (out) out.gain.value = on ? 0.9 : 0; if (ac) claim(); }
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
  out = ac.createGain(); out.gain.value = on ? 0.9 : 0; out.connect(cap); music = ac.createGain(); music.gain.value = 0.55; music.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  timer ||= setInterval(march, 120); ac.resume().catch(() => {});
}
export const wake = () => { if (ac && on && !document.hidden && ac.state !== 'running') init(); };
export const hush = () => { if (ac) ac.suspend().catch(() => {}); if (silent) silent.pause(); };
/** 0 is silence, above 0 the drums play, and 1 is the fullest. */
export const mood = v => { heat = v; };
const DRUM = [3, 0, 1, 1, 2, 0, 1, 0, 3, 0, 1, 1, 2, 1, 2, 1], HORN = [0, 0, 3, 0, -2, -2, 5, 3];
function march() {
  if (!ac || ac.state !== 'running' || !on || !heat) return; if (next < ac.currentTime - 0.5) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.3) {
    const at = next - ac.currentTime, k = DRUM[step % 16]; if (k === 3) { tone(92, 0.3, 'sine', 0.8, 45, at, music); hiss(0.05, 'lowpass', 900, 200, 0.4, 1, at, music); } if (k === 2) hiss(0.13, 'highpass', 1500, 2600, 0.3, 1, at, music); if (k === 1 && heat > 0.3) hiss(0.045, 'highpass', 2600, 3600, 0.15, 1, at, music);
    if (step % 16 === 0) { const f = 98 * 2 ** (HORN[(step >> 4) % 8] / 12); for (const m of heat > 0.55 ? [1, 1.5, 2] : [1, 1.5]) tone(f * m, 1.9, 'sawtooth', 0.045, f * m, at, music); }
    step++; next += 0.165 - 0.025 * heat;
  }
}
function tone(f, t, type, v, to = f, at = 0, bus = out) { const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); a.gain.setValueAtTime(0.0001, s); a.gain.linearRampToValueAtTime(v, s + 0.008); a.gain.exponentialRampToValueAtTime(0.001, s + t); o.connect(a); a.connect(bus); o.start(s); o.stop(s + t); }
function hiss(t, type, f, to, v, q = 1, at = 0, bus = out) { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), a = ac.createGain(), s = ac.currentTime + at; n.buffer = noise; n.loop = true; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, s); k.frequency.exponentialRampToValueAtTime(to, s + t); a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(0.001, s + t); n.connect(k); k.connect(a); a.connect(bus); n.start(s, Math.random() * 0.5); n.stop(s + t); }
let run = 0, runAt = 0;
const FX = {
  shot: [0.055, () => { hiss(0.07, 'bandpass', rnd(1800, 2600), 800, 0.13, 2); }],
  kill: [0.05, () => { tone(rnd(170, 260), 0.09, 'triangle', 0.17, 70); hiss(0.05, 'bandpass', rnd(900, 1500), 500, 0.16); }],
  fall: [0.07, () => { tone(150, 0.16, 'sawtooth', 0.14, 60); hiss(0.1, 'lowpass', 1200, 250, 0.35); }],
  gain: [0.04, () => { run = ac.currentTime - runAt < 0.9 ? Math.min(run + 1, 12) : 0; runAt = ac.currentTime; const f = 523 * 2 ** ([0, 2, 4, 7, 9][run % 5] / 12 + Math.floor(run / 5)); tone(f, 0.16, 'triangle', 0.24); tone(f * 2, 0.1, 'sine', 0.1, f * 2, 0.02); }],
  big: [0.05, () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.22, f, i * 0.045))],
  trap: [0.1, () => { tone(240, 0.3, 'square', 0.13, 80); hiss(0.2, 'lowpass', 1500, 200, 0.4); }],
  volley: [0.1, () => [392, 587, 784, 1175].forEach((f, i) => tone(f, 0.3, 'square', 0.08, f * 1.02, i * 0.05))],
  chip: [0.07, () => { hiss(0.05, 'bandpass', rnd(500, 900), 300, 0.32, 1.5); tone(rnd(180, 230), 0.05, 'square', 0.05, 110); }],
  smash: [0.1, () => { hiss(0.45, 'lowpass', 2600, 150, 0.9); tone(130, 0.3, 'triangle', 0.6, 40); for (let i = 0; i < 5; i++) hiss(0.06, 'bandpass', rnd(600, 1500), 300, 0.35, 2, i * 0.06); }],
  clang: [0.08, () => { tone(rnd(900, 1300), 0.12, 'square', 0.035, 700); hiss(0.04, 'highpass', 4000, 3000, 0.16); }],
  giant: [0.5, () => { tone(82, 1.2, 'sawtooth', 0.36, 40); hiss(1, 'lowpass', 700, 120, 0.5); }],
  slam: [0.1, () => { tone(110, 0.5, 'sine', 0.9, 30); hiss(0.4, 'lowpass', 1300, 90, 0.9); }],
  fell: [0.1, () => { tone(100, 0.9, 'sine', 0.8, 28); hiss(0.8, 'lowpass', 1800, 80, 0.8); [392, 523, 659].forEach((f, i) => tone(f, 0.5, 'triangle', 0.2, f, 0.15 + i * 0.07)); }],
  won: [0.1, () => [392, 523, 659, 784, 1047].forEach((f, i) => { tone(f, 1.3, 'triangle', 0.22, f, i * 0.12); tone(f / 2, 1.3, 'sawtooth', 0.05, f / 2, i * 0.12); })],
  lost: [0.1, () => [294, 277, 220, 147].forEach((f, i) => tone(f, 1, 'sawtooth', 0.13, f * 0.98, i * 0.24))],
  start: [0.1, () => { [196, 294].forEach(f => tone(f, 1.1, 'sawtooth', 0.12, f)); [392, 588].forEach(f => tone(f, 0.8, 'sawtooth', 0.06, f, 0.25)); }],
  buy: [0.05, () => { tone(660, 0.12, 'triangle', 0.25); tone(990, 0.2, 'triangle', 0.22, 990, 0.08); }],
  tap: [0.05, () => tone(420, 0.06, 'triangle', 0.2, 300)],
};
FX.burst = FX.smash; const rnd = (a, b) => a + Math.random() * (b - a), last = {};
export function sfx(k) { const f = FX[k]; if (!f || !ac || !on || ac.state !== 'running') return; const t = ac.currentTime; if (t - (last[k] ?? -1) < f[0]) return; last[k] = t; f[1](); }
