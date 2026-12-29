// Everything is synthesised: sea, wind, gulls, creaking timber, guns, coins and a plucked tune in port.
let ac, out, bed, noise, silent, on = true, seaG, windG, windF, tune = 0, next = 0, step = 0, gull = 6;
export const isOn = () => on;
export function setOn(v) { on = v; if (out) out.gain.value = on ? .9 : 0; if (ac) claim(); }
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
  ac = new A(); const cap = ac.createDynamicsCompressor(); cap.threshold.value = -14; cap.ratio.value = 6; cap.connect(ac.destination); out = ac.createGain(); out.gain.value = on ? .9 : 0; out.connect(cap);
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, f, q) => { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noise; n.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; n.connect(k); k.connect(g); g.connect(out); n.start(0, Math.random() * 2); return [g, k]; };
  [seaG] = loop('lowpass', 620, .4); [windG, windF] = loop('bandpass', 420, 1.2); bed = 0; ac.resume().catch(() => {});
}
export const wake = () => { if (ac && on && !document.hidden && ac.state !== 'running') init(); };
export const hush = () => { if (ac) ac.suspend().catch(() => {}); if (silent) silent.pause(); };
function tone(f, t, type, v, to = f, at = 0) { const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); a.gain.setValueAtTime(.0001, s); a.gain.linearRampToValueAtTime(v, s + .008); a.gain.exponentialRampToValueAtTime(.0008, s + t); o.connect(a); a.connect(out); o.start(s); o.stop(s + t); }
function hiss(t, type, f, to, v, q = 1, at = 0) { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), a = ac.createGain(), s = ac.currentTime + at; n.buffer = noise; n.loop = true; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, s); k.frequency.exponentialRampToValueAtTime(to, s + t); a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(.001, s + t); n.connect(k); k.connect(a); a.connect(out); n.start(s, Math.random() * 2); n.stop(s + t); }
const pluck = (m, v, at) => { const f = 220 * 2 ** (m / 12); tone(f, 1.1, 'triangle', v, f, at); tone(f * 2, .5, 'sine', v * .4, f * 2, at); tone(f * 3, .16, 'sine', v * .22, f * 3, at); };
const FX = {
  coin() { for (let i = 0; i < 4; i++) tone(2100 + Math.random() * 1500, .16, 'sine', .11, 2300 + Math.random() * 1200, i * .055); },
  load() { tone(120, .16, 'sine', .5, 60); hiss(.08, 'lowpass', 900, 300, .3); tone(110, .16, 'sine', .4, 55, .13); hiss(.08, 'lowpass', 800, 260, .25, 1, .13); },
  gun() { tone(95, .5, 'sine', .9, 32); hiss(.55, 'lowpass', 1700, 120, .9); }, far() { tone(75, .5, 'sine', .4, 30); hiss(.6, 'lowpass', 600, 90, .4); },
  hit() { hiss(.2, 'bandpass', 900, 260, .8, 1.4); tone(160, .14, 'square', .16, 60); }, splash() { hiss(.4, 'bandpass', 1500, 500, .22, .8); },
  bell() { for (const [f, v] of [[880, .22], [2330, .1], [3560, .05]]) { tone(f, 1.6, 'sine', v); tone(f, 1.6, 'sine', v * .8, f, .32); } }, sails() { hiss(.45, 'bandpass', 500, 1100, .3, .7); hiss(.12, 'bandpass', 900, 500, .3, 1, .36); },
  pick() { pluck(12, .2, 0); pluck(16, .2, .08); pluck(19, .22, .16); }, rank() { [0, 4, 7, 12, 16, 19].forEach((n, i) => pluck(n + 3, .24, i * .11)); }, alarm() { for (let i = 0; i < 5; i++) tone(780, .3, 'triangle', .25, 770, i * .17); }, tap() { tone(520, .05, 'sine', .09, 420); }, bump() { tone(70, .35, 'sine', .6, 40); hiss(.35, 'lowpass', 500, 120, .4); },
};
export const play = k => { if (ac && on && ac.state === 'running') FX[k]?.(); };
const TUNE = [0, null, 7, 4, 9, 7, 4, null, 2, null, 9, 5, 11, 9, 5, null, 4, null, 12, 7, 9, 7, 4, 2, 0, 2, 4, 7, 4, null, null, null], BASS = [-12, -5, -10, -3, -8, -5, -12, -12];
/** `sea` is how fast the ship runs (0 to 1), `wind` its strength, `port` true when the tune should play. */
export function mood(sea, wind, port, dt) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime; seaG.gain.setTargetAtTime(.05 + sea * .13 + Math.sin(t * .5) * .02, t, .4); windG.gain.setTargetAtTime(port ? .01 : .02 + wind * .035, t, .6); windF.frequency.setTargetAtTime(360 + Math.sin(t * .37) * 120 + wind * 120, t, .5); if (!on) return;
  if ((gull -= dt) < 0) { gull = 7 + Math.random() * 16; const n = 2 + Math.random() * 3 | 0, f = 1150 + Math.random() * 350; for (let i = 0; i < n; i++) tone(f * 1.25, .2, 'triangle', .035, f * .8, i * .26); if (!port && Math.random() < .6) tone(150, .5, 'sawtooth', .018, 105, .8); }
  tune += ((port ? 1 : 0) - tune) * Math.min(1, dt); if (!port) { next = 0; return; } if (next < t - .5) next = t + .4;
  while (next < t + .25) { const m = TUNE[step % 32], at = next - t; if (m != null && !((step >> 5) % 3 === 2 && step % 4 === 1)) pluck(m + 5, .1, at); if (step % 4 === 0) pluck(BASS[(step >> 2) % 8] + 5, .11, at); next += .27; step++; if (step % 128 === 0) next += 5; }
}
