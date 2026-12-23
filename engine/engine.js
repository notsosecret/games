// Live engine sound for the driving games, built on Firing Order by Meenic (MIT, see LICENSE).
//
//   const motor = EngineSound.create(audioContext, outputNode, 'turbo-six');   // after a tap
//   motor.set({ rpm, throttle, gear, limiter, live });                          // every frame
//   EngineSound.revive(audioContext)                                            // on every tap
//
// motor.ready     false until it can be heard, and whenever the device can't keep up, so keep a
//                 simple sound to fall back on
// motor.idle, motor.redline   in rpm, known once ready
// motor.pick(id)  changes engine
// motor.close()   stops it for good
//
// set(): rpm is held between 0.6 x idle and 1.06 x redline. The sound follows about a tenth of a
// second later. throttle is 0 to 1 and changes the character (load, turbo, blow-off, pops when you
// lift). gear is any number; a change clunks. limiter: true bounces on the rev limiter. live: false
// fades out and then costs no processing time.
//
// The simulation runs in a worker and its output is queued as ordinary audio buffers. It used to run
// in an AudioWorklet, but Safari then renders the page's whole sound on that thread, so a busy
// phone could lose all of it, not just the engine.
'use strict';
window.EngineSound = (() => {
  const base = new URL('.', document.currentScript.src).href, WASM = 'firing-order.wasm?v=1', WORKER = 'worker.js?v=1';
  const ENGINES = [
    ['muscle-v8', 'Muscle V8'], ['blown-v8', 'Supercharged V8'], ['flat-v8', 'Flat-plane V8'], ['v10', 'Exotic V10'], ['v12', 'Grand Tourer V12'], ['race-v10', 'Grand Prix V10'],
    ['flat-six', 'Air-cooled Flat-six'], ['turbo-six', 'Turbo Straight-six'], ['rally-five', 'Rally Five-cylinder'], ['hatch-four', 'Hot Hatch Four'], ['boxer-four', 'Boxer Four Turbo'],
    ['rotary', 'Twin-rotor Rotary'], ['v-twin', 'Cruiser V-twin'], ['superbike', 'Superbike Four'], ['two-stroke', 'Two-stroke Dirt Bike'], ['diesel', 'Semi-truck Diesel'],
    ['radial', 'Radial Aircraft'], ['fighter', 'Fighter-plane V12'], ['fart', 'Fart Engine'],
  ].map(([id, name], index) => ({ id, name, index }));
  const FRAMES = 1024, LEAD = 0.08, LEAD_MAX = 0.4; // seconds of sound kept ready
  const find = id => (ENGINES.find(e => e.id === id) || ENGINES[0]).index, num = (v, d) => (Number.isFinite(v) ? v : d);
  const phone = matchMedia('(pointer: coarse)').matches;
  let wasm;
  const bytes = () => wasm || (wasm = fetch(base + WASM).then(r => { if (!r.ok) throw new Error('engine sound not found'); return r.arrayBuffer(); }).catch(e => { wasm = null; throw e; }));

  // Most of an engine's energy at cruising revs is below what a phone speaker can play. Lift the
  // part it can play, and round off the peaks this makes.
  function voice(ac, out) {
    const shelf = ac.createBiquadFilter(), round = ac.createWaveShaper(), gain = ac.createGain(), trim = ac.createGain(), k = 1.6; trim.gain.value = phone ? 0.62 : 0.9;
    shelf.type = 'highshelf'; shelf.frequency.value = 480; shelf.gain.value = phone ? 15 : 6;
    round.curve = new Float32Array(1025).map((_, i) => Math.tanh((i / 512 - 1) * k) / Math.tanh(k)); gain.gain.value = 0;
    shelf.connect(round); round.connect(trim); trim.connect(gain); gain.connect(out); return [shelf, gain];
  }

  function create(ac, out, id = 'turbo-six') {
    let worker = null, closed = false, want = find(id), have = -1, busy = 0, when = 0, lead = LEAD, tries = 0, load = 0, rest = 0, offAt = 0, seen = 0, retry = 0;
    const [input, level] = voice(ac, out), last = { rpm: 900, throttle: 0, gear: 0, limiter: false, live: false }, clock = () => performance.now() / 1000;
    const m = {
      idle: 0, redline: 0, late: 0,
      get ready() { return have === want && clock() > rest && when > 0; },
      get load() { return load; }, // share of real time the simulation needs
      set(s) {
        const was = last.live; for (const k of ['rpm', 'throttle', 'gear']) if (s[k] !== undefined) last[k] = num(s[k], last[k]); last.limiter = !!s.limiter; last.live = !!s.live; seen = clock();
        if (was !== last.live) { level.gain.setTargetAtTime(last.live ? 1 : 0, ac.currentTime, 0.05); if (!last.live) offAt = clock(); }
        if (!worker && !closed && clock() > retry) open(); pump();
      },
      pick(next) { want = find(next); if (worker && have >= 0 && have !== want) worker.postMessage({ pick: want }); },
      close() { closed = true; stop(); input.disconnect(); level.disconnect(); },
    };
    function stop() { if (worker) worker.terminate(); worker = null; have = -1; busy = 0; when = 0; }
    function fail() { stop(); retry = clock() + Math.min(30, 2 ** ++tries); } // try again a little later
    function pump() {
      if (!worker || have !== want || ac.state !== 'running' || clock() < rest || clock() - seen > 0.4 || (!last.live && clock() - offAt > 0.3)) return;
      const ahead = Math.max(0, when - ac.currentTime) + busy * FRAMES / ac.sampleRate;
      for (let n = Math.min(20 - busy, Math.ceil((lead - ahead) * ac.sampleRate / FRAMES)); n > 0; n--) { busy++; worker.postMessage({ rpm: last.rpm, throttle: last.throttle, gear: last.gear, limiter: last.limiter, frames: FRAMES }); }
    }
    function play({ L, R, ms }) {
      busy = Math.max(0, busy - 1); load += (ms / 1000 / (FRAMES / ac.sampleRate) - load) * 0.05;
      if (load > 0.9) { rest = clock() + 10; when = 0; load = 0.5; return; } // too slow: leave it to the simple sound for a while
      if (ac.state !== 'running') return;
      const rate = ac.sampleRate, now = ac.currentTime;
      if (when < now + 0.004) { if (when > now - 0.5 && when) { m.late++; lead = Math.min(LEAD_MAX, lead + 0.05); } when = Math.ceil((now + 0.02) * rate) / rate; } else lead = Math.max(LEAD, lead - 0.00004);
      const b = ac.createBuffer(2, FRAMES, rate), n = ac.createBufferSource(); b.getChannelData(0).set(L); b.getChannelData(1).set(R);
      n.buffer = b; n.connect(input); n.start(when); when = (Math.round(when * rate) + FRAMES) / rate; pump();
    }
    async function open() {
      if (typeof WebAssembly !== 'object' || typeof Worker !== 'function') { closed = true; return; }
      retry = Infinity; let data; try { data = await bytes(); } catch { fail(); return; } if (closed) return;
      try { worker = new Worker(base + WORKER); } catch { closed = true; return; }
      const w = worker, first = want; w.onerror = () => { if (w === worker) fail(); };
      w.onmessage = ({ data: d }) => {
        if (w !== worker) return; if (d.failed) { fail(); return; } if (d.L) { if (d.engine === want) play(d); else busy = Math.max(0, busy - 1); return; }
        have = d.engine; if (have !== want) { w.postMessage({ pick: want }); return; } m.idle = d.idle; m.redline = d.redline; tries = 0; pump();
      };
      w.postMessage({ wasm: data, rate: ac.sampleRate, engine: first });
    }
    open(); return m;
  }

  // Call on every tap. Phones pause a page's sound for calls, other apps and the lock screen, and
  // sometimes report it as running when it isn't. Returns 'dead' if the context has to be rebuilt.
  const pulse = new WeakMap();
  function revive(ac) {
    const now = performance.now(), p = pulse.get(ac);
    if (ac.state === 'closed') return 'dead';
    if (ac.state !== 'running') { ac.resume().catch(() => {}); const since = p && p.off || now; pulse.set(ac, { off: since, tries: (p && p.tries || 0) + 1 }); return now - since > 1500 && p.tries > 2 ? 'dead' : 'waking'; }
    if (p && !p.off && now - p.at > 400 && now - p.at < 60000 && ac.currentTime - p.t < 0.05) { pulse.delete(ac); return 'dead'; }
    if (!p || p.off || now - p.at > 400) pulse.set(ac, { at: now, t: ac.currentTime });
    return 'running';
  }
  bytes().catch(() => {}); // fetch early, so the engine is there from the first metre
  return { ENGINES, create, revive };
})();
