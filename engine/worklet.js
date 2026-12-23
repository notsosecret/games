// Runs the engine simulation on the audio thread. Loaded by engine.js.
class FiringOrder extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) {
    super();
    const mod = new WebAssembly.Module(o.wasm), imports = {};
    for (const i of WebAssembly.Module.imports(mod)) (imports[i.module] = imports[i.module] || {})[i.name] = () => 0;
    this.sim = new WebAssembly.Instance(mod, imports).exports; this.sim._initialize();
    this.live = false; this.gain = 0; this.dead = false; this.hot = 0; this.spent = 0; this.blocks = 0;
    // The simulation always runs at 48 kHz; read it back at the speed this device needs.
    this.ratio = 48000 / sampleRate; this.at = 0; this.a = [0, 0]; this.b = [0, 0]; this.left = 0; this.ptr = 0;
    this.pick(o.engine);
    this.port.onmessage = ({ data: d }) => {
      if (d.engine !== undefined) this.pick(d.engine);
      if (d.close) this.dead = true;
      if (d.rpm !== undefined) { this.sim.fo_set(d.rpm, d.throttle, d.limiter ? 1 : 0, d.gear); this.live = d.live; }
    };
  }
  pick(i) { this.sim.fo_create(i); this.left = 0; this.port.postMessage({ ready: true, engine: i, idle: this.sim.fo_idle(), redline: this.sim.fo_redline() }); }
  refill(n) { this.ptr = this.sim.fo_render(n); this.buf = new Float32Array(this.sim.memory.buffer, this.ptr, n * 2); this.left = n; this.n = n; }
  process(_, [out]) {
    if (this.dead) return false;
    const L = out[0], R = out[1] || out[0], N = L.length;
    if (!this.live && this.gain < 0.001) { this.gain = 0; return true; } // silent: spend nothing
    const t0 = Date.now(), k = 1 - Math.exp(-1 / (sampleRate * 0.05)), to = this.live ? 1 : 0;
    for (let i = 0; i < N; i++) {
      this.gain += (to - this.gain) * k;
      if (this.ratio === 1) { if (!this.left) this.refill(N); const j = (this.n - this.left--) * 2; L[i] = this.buf[j] * this.gain; R[i] = this.buf[j + 1] * this.gain; continue; }
      this.at += this.ratio;
      while (this.at >= 1) { this.at--; if (!this.left) this.refill(128); const j = (this.n - this.left--) * 2; this.a = this.b; this.b = [this.buf[j], this.buf[j + 1]]; }
      L[i] = (this.a[0] + (this.b[0] - this.a[0]) * this.at) * this.gain; R[i] = (this.a[1] + (this.b[1] - this.a[1]) * this.at) * this.gain;
    }
    // Phones too slow for this should fall back to a simpler sound rather than crackle.
    this.spent += Date.now() - t0;
    if (++this.blocks * N >= sampleRate) { this.hot = this.spent > 750 ? this.hot + 1 : 0; if (this.hot > 2) { this.port.postMessage({ slow: true }); this.dead = true; } this.spent = this.blocks = 0; }
    return true;
  }
}
registerProcessor('firing-order', FiringOrder);
