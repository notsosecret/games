// The sounds of the C 63 S and of the Audi R8: a simulated twin-turbo V8 and a V10 with its uneven beat, each with
// its own exhaust (src/bridge.cpp), and a voice that keeps it deep on a phone. Used like a motor of the shared engine/engine.js.
const base = new URL('.', import.meta.url).href, FRAMES = 1024, LEAD = 0.08, LEAD_MAX = 0.4; // seconds of sound kept ready
const phone = matchMedia('(pointer: coarse)').matches, clock = () => performance.now() / 1000;
let wasm; const bytes = () => wasm || (wasm = fetch(base + 'c63.wasm?v=4').then(r => { if (!r.ok) throw new Error('engine sound not found'); return r.arrayBuffer(); }).catch(e => { wasm = null; throw e; }));
// A phone speaker can't play the deep firing notes themselves. Their overtones, made here by
// overdriving the lowest band, let the ear fill in the bass.
function voice(ac, out, lift) {
  const F = (type, f, q, g = 0) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; }, G = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const S = f => { const w = ac.createWaveShaper(); w.curve = new Float32Array(2049).map((_, i) => f(i / 1024 - 1)); return w; }, chain = (...n) => n.reduce((a, b) => (a.connect(b), b));
  const input = G(1), sum = G(1), level = G(0), k = 1.6;
  if (phone) chain(input, F('lowshelf', 230, 0, -12), G(lift), sum); else input.connect(sum); // the bass it can't play makes room for the rest, whose balance stays as it is
  chain(input, F('lowpass', 240, -3), S(x => Math.tanh(8 * x + 0.4) - Math.tanh(0.4)), F('highpass', 190, -3), F('lowpass', phone ? 900 : 1500, -3), G(phone ? 0.17 : 0.05), sum);
  chain(sum, G(0.5), S(x => Math.tanh(2 * x * k) / Math.tanh(k)), G(phone ? 0.9 : 0.95), level, out); return [input, level];
}
const KINDS = { 'c63-v8': [0, 700, 7000, 4.5], 'r8-v10': [1, 850, 8700, 1.3] }; // number in src/bridge.cpp, idle, highest revs, and how much louder a phone plays what is left without the bass
export function create(ac, out, id) {
  const [kind, idle, redline, lift] = KINDS[id];
  let worker = null, closed = false, up = false, busy = 0, when = 0, lead = LEAD, tries = 0, load = 0, rest = 0, offAt = 0, seen = 0, retry = 0;
  const [input, level] = voice(ac, out, lift), last = { rpm: idle, throttle: 0, gear: 0, cabin: false, live: false };
  const m = {
    idle, redline, late: 0, get ready() { return up && clock() > rest && when > 0; }, get load() { return load; }, input, level,
    set(s) { const was = last.live; for (const k of ['rpm', 'throttle', 'gear']) if (Number.isFinite(s[k])) last[k] = s[k]; last.cabin = !!s.cabin; last.live = !!s.live; seen = clock(); if (was !== last.live) { level.gain.setTargetAtTime(last.live ? 1 : 0, ac.currentTime, 0.05); if (!last.live) offAt = clock(); } if (!worker && !closed && clock() > retry) open(); pump(); },
    close() { closed = true; stop(); input.disconnect(); level.disconnect(); },
  };
  function stop() { if (worker) worker.terminate(); worker = null; up = false; busy = 0; when = 0; }
  function fail() { stop(); retry = clock() + Math.min(30, 2 ** ++tries); } // try again a little later
  function pump() {
    if (!up || ac.state !== 'running' || clock() < rest || clock() - seen > 0.4 || (!last.live && clock() - offAt > 0.3)) return; const ahead = Math.max(0, when - ac.currentTime) + busy * FRAMES / ac.sampleRate;
    for (let n = Math.min(20 - busy, Math.ceil((lead - ahead) * ac.sampleRate / FRAMES)); n > 0; n--) { busy++; worker.postMessage({ rpm: last.rpm, throttle: last.throttle, gear: last.gear, cabin: last.cabin, frames: FRAMES }); }
  }
  function play({ L, R, ms }) {
    busy = Math.max(0, busy - 1); load += (ms / 1000 / (FRAMES / ac.sampleRate) - load) * 0.05; if (load > 0.9) { rest = clock() + 10; when = 0; load = 0.5; return; } // too slow: leave it to the simple sound for a while
    if (ac.state !== 'running') return; const rate = ac.sampleRate, now = ac.currentTime;
    if (when < now + 0.004) { if (when > now - 0.5 && when) { m.late++; lead = Math.min(LEAD_MAX, lead + 0.05); } when = Math.ceil((now + 0.02) * rate) / rate; } else lead = Math.max(LEAD, lead - 0.00004);
    const b = ac.createBuffer(2, FRAMES, rate), n = ac.createBufferSource(); b.getChannelData(0).set(L); b.getChannelData(1).set(R); n.buffer = b; n.connect(input); n.start(when); when = (Math.round(when * rate) + FRAMES) / rate; pump();
  }
  async function open() {
    if (typeof WebAssembly !== 'object' || typeof Worker !== 'function') { closed = true; return; } retry = Infinity; let data; try { data = await bytes(); } catch { fail(); return; } if (closed) return;
    try { worker = new Worker(base + 'worker.js?v=2'); } catch { closed = true; return; } const w = worker; w.onerror = () => { if (w === worker) fail(); };
    w.onmessage = ({ data: d }) => { if (w !== worker) return; if (d.failed) { fail(); return; } if (d.L) { play(d); return; } m.idle = d.idle; m.redline = d.redline; up = true; tries = 0; pump(); };
    w.postMessage({ wasm: data, kind, rate: ac.sampleRate });
  }
  open(); return m;
}
export const has = id => id in KINDS;
