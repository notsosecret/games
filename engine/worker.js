// Runs the engine simulation away from both the page and the audio thread. Loaded by engine.js.
let sim, engine = -1, rate = 48000, at = 0, a = [0, 0], b = [0, 0], buf, left = 0, size = 0;
const BLOCK = 128;
function pick(i) { sim.fo_create(i); engine = i; left = 0; postMessage({ engine: i, idle: sim.fo_idle(), redline: sim.fo_redline() }); }
function next() { if (!left) { buf = new Float32Array(sim.memory.buffer, sim.fo_render(BLOCK), BLOCK * 2); left = size = BLOCK; } const j = (size - left--) * 2; return [buf[j], buf[j + 1]]; }
function render(n) { // the simulation runs at 48 kHz; hand it over at the rate this device plays
  const L = new Float32Array(n), R = new Float32Array(n), step = 48000 / rate;
  if (step === 1) for (let i = 0; i < n; i++) { const s = next(); L[i] = s[0]; R[i] = s[1]; }
  else for (let i = 0; i < n; i++) { at += step; while (at >= 1) { at--; a = b; b = next(); } L[i] = a[0] + (b[0] - a[0]) * at; R[i] = a[1] + (b[1] - a[1]) * at; }
  return [L, R];
}
onmessage = async ({ data: d }) => {
  try {
    if (d.wasm) {
      rate = d.rate; const imports = {}, mod = await WebAssembly.compile(d.wasm);
      for (const i of WebAssembly.Module.imports(mod)) (imports[i.module] = imports[i.module] || {})[i.name] = () => 0;
      sim = (await WebAssembly.instantiate(mod, imports)).exports; sim._initialize(); pick(d.engine); return;
    }
    if (d.pick !== undefined) { pick(d.pick); return; }
    sim.fo_set(d.rpm, d.throttle, d.limiter ? 1 : 0, d.gear);
    const t = performance.now(), [L, R] = render(d.frames); postMessage({ L, R, engine, ms: performance.now() - t }, [L.buffer, R.buffer]);
  } catch (e) { postMessage({ failed: String(e) }); }
};
