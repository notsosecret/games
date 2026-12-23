// Live engine sound for the driving games, built on Firing Order by Meenic (MIT, see LICENSE).
//
//   const motor = EngineSound.create(audioContext, outputNode, 'turbo-six');   // after a tap
//   motor.set({ rpm, throttle, gear, limiter, live });                          // every frame
//
// motor.ready     false until it can be heard, and false again if the device can't run it, so keep
//                 a simple sound to fall back on
// motor.idle, motor.redline   in rpm, known once ready
// motor.pick(id)  changes engine
// motor.close()   stops it for good
//
// set(): rpm is held between 0.6 x idle and 1.06 x redline and follows your value in about 30 ms.
// throttle is 0 to 1 and changes the character (load, turbo, blow-off, pops when you lift).
// gear is any number; a change clunks. limiter: true bounces on the rev limiter. live: false fades
// out and then costs no processing time.
'use strict';
window.EngineSound = (() => {
  const base = new URL('.', document.currentScript.src).href, V = '?v=1';
  const ENGINES = [
    ['muscle-v8', 'Muscle V8'], ['blown-v8', 'Supercharged V8'], ['flat-v8', 'Flat-plane V8'], ['v10', 'Exotic V10'], ['v12', 'Grand Tourer V12'], ['race-v10', 'Grand Prix V10'],
    ['flat-six', 'Air-cooled Flat-six'], ['turbo-six', 'Turbo Straight-six'], ['rally-five', 'Rally Five-cylinder'], ['hatch-four', 'Hot Hatch Four'], ['boxer-four', 'Boxer Four Turbo'],
    ['rotary', 'Twin-rotor Rotary'], ['v-twin', 'Cruiser V-twin'], ['superbike', 'Superbike Four'], ['two-stroke', 'Two-stroke Dirt Bike'], ['diesel', 'Semi-truck Diesel'],
    ['radial', 'Radial Aircraft'], ['fighter', 'Fighter-plane V12'], ['fart', 'Fart Engine'],
  ].map(([id, name], index) => ({ id, name, index }));
  const find = id => (ENGINES.find(e => e.id === id) || ENGINES[0]).index;
  let wasm; const loaded = new WeakMap();
  const bytes = () => wasm || (wasm = fetch(base + 'firing-order.wasm' + V).then(r => { if (!r.ok) throw new Error('engine sound not found'); return r.arrayBuffer(); }).catch(e => { wasm = null; throw e; }));
  function create(ac, out, id = 'turbo-six') {
    let node = null, closed = false, want = find(id); const last = { rpm: 900, throttle: 0, gear: 0, limiter: false, live: false };
    const m = {
      ready: false, idle: 0, redline: 0,
      set(s) { Object.assign(last, s); if (node) node.port.postMessage(last); },
      pick(next) { want = find(next); if (node) { m.ready = false; node.port.postMessage({ engine: want }); } },
      close() { closed = true; m.ready = false; if (node) { node.port.postMessage({ close: true }); node.disconnect(); node = null; } },
    };
    (async () => {
      if (!ac.audioWorklet || typeof WebAssembly !== 'object') return;
      if (!loaded.has(ac)) loaded.set(ac, ac.audioWorklet.addModule(base + 'worklet.js' + V));
      const [data] = await Promise.all([bytes(), loaded.get(ac)]); if (closed) return;
      const n = new AudioWorkletNode(ac, 'firing-order', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { wasm: data, engine: want } }), first = want;
      n.port.onmessage = ({ data: d }) => { if (d.slow) { m.close(); return; } if (closed || d.engine !== want) return; m.idle = d.idle; m.redline = d.redline; n.port.postMessage(last); m.ready = true; };
      n.onprocessorerror = () => m.close(); n.connect(out); node = n; if (want !== first) n.port.postMessage({ engine: want });
    })().catch(() => { m.ready = false; });
    return m;
  }
  return { ENGINES, create, preload: () => bytes().then(() => {}, () => {}) };
})();
