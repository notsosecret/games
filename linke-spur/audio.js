// Engine (the shared Firing Order simulation, or the C 63 S's own V8 and the R8's own V10), wind, tyres, passing cars and rain.
import * as V8 from './v8/motor.js?v=4';
let ac, out, eng, motor, wind, windF, tyre, tyreF, pass, rain, fall, fallO, horn, hornO, silent, on = true, id = 'turbo-six';
function claim() { // play with the ring switch on silent, as in the other games
  if (navigator.audioSession) { const want = on ? 'playback' : 'ambient'; try { if (navigator.audioSession.type !== want) navigator.audioSession.type = want; } catch { /* unsupported type */ } return; } if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
  if (!silent) { const n = 4000, d = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true); for (let i = 0; i < n; i++) d.setUint8(44 + i, 128); silent = new Audio(URL.createObjectURL(new Blob([d.buffer], { type: 'audio/wav' }))); silent.loop = true; silent.setAttribute('playsinline', ''); }
  if (on) silent.play().catch(() => {}); else silent.pause();
}
// The electric cars: four motors on a fixed gear, so the pitch follows the road speed. 30,000 rpm at top speed.
function electric(ac, out) {
  const g = (v, to) => { const q = ac.createGain(); q.gain.value = v; q.connect(to); return q; }, all = g(0, out);
  const V = [[1, 'sine', 0.5], [2, 'triangle', 0.34], [4.03, 'sine', 0.2], [6, 'sawtooth', 0.045], [6.05, 'sawtooth', 0.04], [0.25, 'triangle', 0.5]].map(([k, type, v]) => { const o = ac.createOscillator(), a = g(0, all); o.type = type; o.connect(a); o.start(); return { k, v, o, a }; }); // k: tones per turn of the motor
  return { ready: true, idle: 0, redline: 30000, pick() {}, close() { for (const q of V) { try { q.o.stop(); } catch { /* already stopped */ } } all.disconnect(); },
    set({ rpm, throttle, live, cabin }) { const t = ac.currentTime, f = rpm / 60, r = rpm / 30000, on = live ? Math.min(1, r * 14) * (0.16 + 0.62 * throttle ** 0.7) * (cabin ? 0.6 : 1) : 0; all.gain.setTargetAtTime(on * 0.85, t, 0.05); const cut = cabin ? 1500 + 1800 * r : 3500 + 3500 * r; for (const q of V) { const h = Math.max(20, f * q.k); q.o.frequency.setTargetAtTime(h, t, 0.03); q.a.gain.setTargetAtTime(q.v / (1 + (h / 2200) ** 2) / Math.sqrt(1 + (h / cut) ** 4), t, 0.05); } } };
}
// Two jet engines: a roar of filtered noise, the whine of the fans, and a crackling rumble when the afterburner is lit.
function jet(ac, out) {
  const g = (v, to) => { const q = ac.createGain(); q.gain.value = v; q.connect(to); return q; }, all = g(0, out), len = ac.sampleRate * 3, buf = (f) => { const b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); f(d); return b; }, parts = [];
  const pink = buf(d => { let a = 0, b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; a = 0.985 * a + 0.15 * w; b = 0.86 * b + 0.35 * w; d[i] = (a + b * 0.7) * 0.55; } }), crack = buf(d => { let v = 0, e = 0; for (let i = 0; i < len; i++) { if (Math.random() < 0.0045) e = 0.4 + Math.random() * 0.9; e *= 0.9965; v = 0.93 * v + 0.07 * (Math.random() * 2 - 1); d[i] = Math.max(-1, Math.min(1, v * 6 * e * (0.5 + e))); } });
  const noise = (b, type, f, q) => { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), a = g(0, all); n.buffer = b; n.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; n.connect(k); k.connect(a); n.start(); parts.push(n); return [a, k]; }, [roar, roarF] = noise(pink, 'lowpass', 500, 0.3), [hiss, hissF] = noise(pink, 'bandpass', 2600, 0.6), [burn] = noise(crack, 'lowpass', 900, 0.4), [low] = noise(pink, 'lowpass', 95, 0.8);
  const tones = [[1, 0.5], [1.013, 0.4], [2.7, 0.16]].map(([k, v]) => { const o = ac.createOscillator(), a = g(0, all); o.type = k > 2 ? 'sine' : 'triangle'; o.connect(a); o.start(); parts.push(o); return { o, a, k, v }; });
  return { ready: true, idle: 0, redline: 100, pick() {}, close() { for (const p of parts) { try { p.stop(); } catch { /* already stopped */ } } all.disconnect(); },
    set({ rpm, throttle, live, cabin, burn: ab = 0 }) { const t = ac.currentTime, r = rpm / 100, S = (p, v, k = 0.12) => p.setTargetAtTime(v, t, k), q = 0.25 + 0.75 * throttle; S(all.gain, live ? (cabin ? 0.5 : 0.85) : 0, 0.08); S(roar.gain, 0.95 * q); S(roarF.frequency, (cabin ? 300 : 480) + 1100 * throttle * r); S(hiss.gain, cabin ? 0.12 : 0.1 + 0.32 * throttle * r); S(hissF.frequency, 1700 + 2200 * r); S(low.gain, 0.5 * q + 1.5 * ab); S(burn.gain, 1.5 * ab); for (const n of tones) { S(n.o.frequency, (700 + 1900 * r) * n.k); S(n.a.gain, n.v * (cabin ? 0.05 : 0.075) * (1 - 0.6 * ab)); } } };
}
const OWN = { electric, jet };
const alive = () => window.EngineSound ? EngineSound.revive(ac) : (ac.state !== 'running' && ac.resume().catch(() => {}), 'running');
function start() { if (motor) motor.close(); motor = OWN[id] ? OWN[id](ac, eng) : V8.has(id) ? V8.create(ac, eng, id) : window.EngineSound ? EngineSound.create(ac, eng, id) : null; }
// Everything below is made of recordings computed once and plain volume controls. Filters and compressors that run
// live remember what went through them, and on an iPhone one bad value can leave them silent for good.
function filtered(type, f, q, secs, R, sweep) { // looping noise, or with a sweep [to, length] a puff that changes pitch and dies away
  const n = Math.round(R * secs), over = sweep ? 0 : Math.round(R * 0.1), d = new Float32Array(n + over); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
  for (let i = 0; i < d.length; i++) {
    if (i % 64 === 0) { const u = sweep ? Math.min(1, i / R / sweep[1]) : 0, w = Math.PI * 2 * f * (sweep ? (sweep[0] / f) ** u : 1) / R, c = Math.cos(w), al = Math.sin(w) / (2 * (type === 'bandpass' ? q : 10 ** (q / 20))), a0 = 1 + al; a1 = -2 * c / a0; a2 = (1 - al) / a0; if (type === 'bandpass') { b0 = al / a0; b1 = 0; b2 = -b0; } else { const k = type === 'lowpass' ? 1 - c : 1 + c; b0 = b2 = k / 2 / a0; b1 = (type === 'lowpass' ? k : -k) / a0; } }
    const x = Math.random() * 2 - 1, y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = sweep ? y * 0.001 ** (i / R / sweep[1]) : y;
  }
  for (let i = 0; i < over; i++) { const u = i / over; d[i] = d[i] * Math.sqrt(u) + d[n + i] * Math.sqrt(1 - u); } return d.subarray(0, n); // the end runs into the start
}
const made = {}; function clip(name, R, make) { const k = name + R; if (!made[k]) made[k] = make(); const b = ac.createBuffer(1, made[k].length, R); b.getChannelData(0).set(made[k]); return b; }
const mix = (...L) => { const d = new Float32Array(Math.max(...L.map(q => q[0].length))); for (const [q, v] of L) for (let i = 0; i < q.length; i++) d[i] += q[i] * v; return d; };
let cap, meter, heal = 0, reason = '';
function build() { // the whole chain, into the context there is
  const R = ac.sampleRate, G = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }, round = ac.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 4, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); } round.curve = curve; round.connect(ac.destination);
  cap = G(0.25, round); level = 1; out = G(on ? 0.9 : 0, cap); eng = G(1.15, out); meter = ac.createAnalyser(); meter.fftSize = 2048; out.connect(meter);
  if (motor) { try { motor.close(); } catch { /* already gone */ } motor = null; } start();
  const osc = (h, to) => { const o = ac.createOscillator(); o.setPeriodicWave(ac.createPeriodicWave(new Float32Array(h.length), new Float32Array(h))); o.connect(to); o.start(); return o; };
  fall = G(0, out); fallO = osc([0, 0.6, 0.3, 0.18, 0.1, 0.05, 0.03], fall); horn = G(0, out); hornO = osc([0, 1.2, 0, 0.36, 0, 0.12, 0, 0.05], horn); // the two notes of a German police horn
  const noise = (name, type, f, q) => { const n = ac.createBufferSource(), g = G(0, out); n.buffer = clip(name, R, () => filtered(type, f, q, 2, R)); n.loop = true; n.connect(g); n.start(); return [g, n.playbackRate]; };
  [wind, windF] = noise('wind', 'bandpass', 700, 0.5); [tyre, tyreF] = noise('tyre', 'lowpass', 700, 0.4); [pass] = noise('pass', 'bandpass', 330, 0.7); [rain] = noise('rain', 'highpass', 2600, 0.3);
}
export function init(engine) { // from a tap
  claim(); if (ac) { if (!sick && alive() !== 'dead') { if (engine !== id) { const own = [id, engine].some(q => V8.has(q) || OWN[q]); id = engine; if (own) start(); else if (motor) motor.pick(id); } return; } ac.onstatechange = null; ac.close().catch(() => {}); if (motor) motor.close(); motor = null; ac = null; sick = false; } // rebuild a context the phone has given up on
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; id = engine; ac = new A(); const me = ac; heal = 0; moved = [0, performance.now()]; build(); ac.onstatechange = () => { if (ac === me && on && !document.hidden && me.state !== 'running' && me.state !== 'closed') me.resume().catch(() => {}); }; ac.resume().catch(() => {});
}
export const setOn = v => { const again = v && !on && ac; on = v; if (out) out.gain.value = on ? 0.9 : 0; if (again) { sick = true; init(id); } else if (ac) claim(); }, wake = () => { if (ac && on && !document.hidden) init(id); }, hush = () => { if (ac) ac.suspend().catch(() => {}); if (silent) silent.pause(); };
export const tap = () => { if (!ac || !cap) return null; const d = ac.createMediaStreamDestination(); cap.connect(d); return d.stream; }; // for a video clip
export const status = () => !on ? 'Sound is switched off in the menu.' : !ac || ac.state !== 'running' ? 'Your phone is holding the sound back. Tap Resume to bring it back.' : motor && motor.ready ? (reason && `Sound restarted by itself: ${reason}.`) : 'The engine sound is still loading, so you hear a simpler one.';
export const red = () => motor && motor.ready ? [motor.idle, motor.redline] : [850, 6800];
let slip = null; function squeal(x, inside) { // tyres sliding: a recording made once, so nothing has to be filtered live (that can silence an iPhone for good)
  if (!slip || slip.ac !== ac) { if (x < 0.01) return; const R = ac.sampleRate, n = R * 2, b = ac.createBuffer(1, n, R), d = b.getChannelData(0), q = Math.PI * 2; let w = 0; for (let i = 0; i < n; i++) { const t = i / R; w = w * 0.9 + (Math.random() * 2 - 1) * 0.1; const a = q * 930 * t + 9 * Math.sin(q * 3 * t) + 2.2 * Math.sin(q * 11 * t), c = q * 1410 * t + 7 * Math.sin(q * 4 * t + 1) + 1.6 * Math.sin(q * 17 * t); d[i] = (Math.sin(a) * 0.5 + Math.sin(c) * 0.28) * (0.55 + 0.45 * Math.sin(q * 6.5 * t) * Math.sin(q * 2 * t)) * (0.7 + w) + w * 0.5; }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(out); s.start(); slip = { ac, g }; }
  slip.g.gain.setTargetAtTime(x * (inside ? 0.06 : 0.11), ac.currentTime, 0.09);
}
// Keeps the loudness even, and watches that something still comes out. A chain that has broken is replaced on the spot;
// if that doesn't bring the sound back, the next tap starts afresh.
let sick = false, level = 1, checked = 0, quiet = 0, moved = [0, 0], wave = new Float32Array(2048);
function check(loud) {
  const now = performance.now(); if (now - checked < 30) return; const dt = (now - checked) / 1000; checked = now; if (dt > 0.8) { moved = [ac.currentTime, now]; quiet = 0; return; } // just back from a pause
  if (ac.currentTime > moved[0]) moved = [ac.currentTime, now]; else if (now - moved[1] > 1500) { moved[1] = now; reason = 'the phone had paused it'; sick = true; ac.resume().catch(() => {}); return; }
  meter.getFloatTimeDomainData(wave); let p = 0, bad = false; for (let i = 0; i < 2048; i += 2) { const x = Math.abs(wave[i]); if (x > p) p = x; else if (!(x >= 0)) bad = true; } if (!Number.isFinite(p)) bad = true;
  quiet = loud && on && p < 1e-4 ? quiet + dt : 0; if (bad || quiet > 1.5) { reason = bad ? 'a filter had failed' : 'it had gone silent'; quiet = 0; try { cap.disconnect(); out.disconnect(); } catch { /* already gone */ } if (++heal > 2) sick = true; build(); return; }
  const want = Math.min(2.2, 0.75 / Math.max(p, 0.05)); level += (want - level) * (1 - Math.exp(-dt / (want < level ? 0.03 : 0.5))); cap.gain.setTargetAtTime(level / 4, ac.currentTime, 0.02);
}
export function run(c, live, inside, near, wet) { if (!ac) return; check(live && c.v > 15); squeal(live && !wet && !c.air ? Math.min(1, Math.max(0, Math.abs(c.drift || 0) - 0.07) * 6) || 0 : 0, inside); const t = ac.currentTime, v = c.v, [idle, rl] = red(), rpm = idle + c.rev * (rl - idle), S = (p, x, k = 0.08) => p.setTargetAtTime(x, t, k); if (motor) motor.set({ rpm, throttle: c.gas, gear: c.gear, limiter: false, live, cabin: inside, burn: c.burn || 0 }); const fb = live && !(motor && motor.ready); S(fall.gain, fb ? 0.05 + 0.06 * c.gas : 0); S(fallO.frequency, rpm / 60 * 3); S(horn.gain, live && c.siren ? (inside ? 0.07 : 0.11) : 0, 0.03); S(hornO.frequency, t / 0.7 % 2 < 1 ? 440 : 587, 0.004); S(wind.gain, live ? Math.min(0.5, (v / 70) ** 1.6 * 0.6) * (inside ? 0.7 : 1) : 0); S(windF, (360 + Math.min(v, 140) * 10) / 700); S(tyre.gain, live && !c.air ? Math.min(0.5, v / 60 * 0.45) + (c.rough ? 0.5 : 0) : 0, 0.05); S(tyreF, (420 + v * 7 + (wet ? 900 : 0)) / 700); S(pass.gain, live ? Math.min(0.4, near) : 0, 0.05); S(rain.gain, live && wet ? 0.05 : 0); }
export function tone(f, len, type = 'triangle', v = 0.2, to = f, at = 0) { if (!ac) return; const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + len); a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(0.001, s + len); o.connect(a); a.connect(out); o.start(s); o.stop(s + len); }
function play(name, v, make) { if (!ac) return; const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = clip(name, ac.sampleRate, () => make(ac.sampleRate)); g.gain.value = v; n.connect(g); g.connect(out); n.onended = () => g.disconnect(); n.start(); }
const puff = (R, type, f, to, len) => filtered(type, f, 0.6, len, R, [to, len]);
export const launch = () => play('launch', 1, R => mix([puff(R, 'bandpass', 900, 3200, 0.7), 0.55], [puff(R, 'lowpass', 500, 120, 0.3), 0.5])), boom = v => { play('boom', v, R => mix([puff(R, 'lowpass', 2600, 140, 1.5), 1.3], [puff(R, 'bandpass', 700, 180, 0.5), 0.9])); tone(130, 0.7, 'sine', 0.7 * v, 34); tone(260, 0.25, 'triangle', 0.4 * v, 70); };
export const thud = v => { tone(120, 0.3, 'triangle', 0.3 + 0.5 * v, 36); tone(420, 0.1, 'sawtooth', 0.08 + 0.2 * v, 80); }, chime = () => { tone(880, 0.14, 'sine', 0.12); tone(660, 0.2, 'sine', 0.12, 660, 0.14); };
