// Engine, tyres and impacts. The engine is a live simulation (../engine); the oscillators here
// fill in until it has loaded, and on devices that can't run it.
let motor, ac, out, saw, sqr, eng, low, skid, skidF, wind, silent, on = true;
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
const alive = () => window.EngineSound ? EngineSound.revive(ac) : (ac.state !== 'running' && ac.resume().catch(() => {}), 'running');
export function init() {
  claim(); if (ac) { if (alive() !== 'dead') return; ac.close().catch(() => {}); if (motor) motor.close(); ac = null; } // rebuild a context the phone has given up on
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); const cap = ac.createDynamicsCompressor(); cap.threshold.value = -14; cap.ratio.value = 8; cap.connect(ac.destination);
  const G = v => { const g = ac.createGain(); g.gain.value = v; return g; }; out = G(on ? 0.9 : 0); out.connect(cap);
  eng = G(0); eng.connect(out); low = ac.createBiquadFilter(); low.type = 'lowpass'; low.Q.value = 2; low.connect(eng);
  const curve = new Float32Array(257).map((_, i) => Math.tanh((i / 128 - 1) * 2.4)), drive = ac.createWaveShaper(); drive.curve = curve; drive.connect(low);
  saw = ac.createOscillator(); saw.type = 'sawtooth'; sqr = ac.createOscillator(); sqr.type = 'square'; const m = G(0.5); saw.connect(drive); sqr.connect(m); m.connect(drive); saw.start(); sqr.start();
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const noise = (type, f, q) => { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), g = G(0); n.buffer = b; n.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; n.connect(k); k.connect(g); g.connect(out); n.start(); return [g, k]; };
  [skid, skidF] = noise('bandpass', 1100, 5); [wind] = noise('bandpass', 500, 0.6); const block = G(1.25); block.connect(out); motor = window.EngineSound && EngineSound.create(ac, block, 'turbo-six'); ac.resume().catch(() => {});
}
export const wake = () => { if (ac && on && !document.hidden) init(); };
export const hush = () => { if (ac) ac.suspend().catch(() => {}); if (silent) silent.pause(); };
export function tone(f, t, type = 'square', v = 0.18, to = f, at = 0) { if (!ac) return; const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(0.001, s + t); o.connect(a); a.connect(out); o.start(s); o.stop(s + t); }
export const thud = v => { tone(130, 0.25, 'triangle', 0.3 + 0.5 * v, 38); tone(420, 0.09, 'sawtooth', 0.2 * v + 0.05, 90); };
let gear = 0, shifted = 0;
export function run(c, live) {
  if (!ac) return; const t = ac.currentTime, w = Math.abs(c.u), tops = [13, 21, 30, 40, 60];
  if (w > tops[gear] && gear < 4) { gear++; shifted = t; } else if (gear && w < tops[gear - 1] * 0.72) gear--;
  const rev = Math.min(1.08, Math.max(0.16 + 0.22 * c.gas, w / tops[gear])) + (Math.random() - 0.5) * 0.015, f = 38 + rev * 215;
  saw.frequency.setTargetAtTime(f, t, 0.025); sqr.frequency.setTargetAtTime(f / 2, t, 0.025); low.frequency.setTargetAtTime(500 + rev * 1500 + c.gas * 1700, t, 0.05);
  const real = motor && motor.ready; if (motor) motor.set({ rpm: motor.idle + (motor.redline - motor.idle) * Math.min(1, Math.max(0, (w / tops[gear] - 0.1) / 0.9)), throttle: t - shifted < 0.1 ? 0 : c.gas, gear: gear + 1, limiter: c.gas > 0.6 && w > tops[4] * 0.98, live });
  eng.gain.setTargetAtTime(live && !real ? 0.1 + 0.1 * c.gas : 0, t, 0.05); const s = c.off ? 0 : Math.min(1, Math.max(0, c.slipR - 2.6) / 9) * Math.min(1, w / 4 + c.speed / 5);
  skid.gain.setTargetAtTime(live ? s * 0.75 : 0, t, 0.05); skidF.frequency.setTargetAtTime(820 + s * 500 + Math.random() * 60, t, 0.03); wind.gain.setTargetAtTime(live ? Math.min(0.1, c.speed * 0.002) + (c.off ? Math.min(0.35, c.speed * 0.03) : 0) : 0, t, 0.1);
}
