// Smoke, sparks and tyre marks.
import * as T from './lib/three.min.js';
import { canvasTex, rng } from './world.js';

export class Puffs {
  constructor(max, additive) {
    this.max = max; this.next = 0; this.p = Array.from({ length: max }, () => ({ t: 0, life: 1 }));
    const g = this.geo = new T.BufferGeometry(); this.pos = new Float32Array(max * 3); this.dat = new Float32Array(max * 4); this.col = new Float32Array(max * 3);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('dat', new T.BufferAttribute(this.dat, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(this.col, 3).setUsage(T.DynamicDrawUsage));
    const r = rng(77), tex = canvasTex(128, 128, c => { if (additive) { const s = c.createRadialGradient(64, 64, 0, 64, 64, 60); s.addColorStop(0, '#fff'); s.addColorStop(0.3, 'rgba(255,255,255,.7)'); s.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = s; c.fillRect(0, 0, 128, 128); return; } for (let i = 0; i < 46; i++) { const a = r() * 7, d = r() * 34, q = 12 + r() * 20, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, v = 205 + Math.floor(r() * 50), s = c.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, `rgba(${v},${v},${v},.2)`); s.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = s; c.fillRect(0, 0, 128, 128); } });
    this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true, blending: additive ? T.AdditiveBlending : 1, uniforms: { map: { value: tex }, k: { value: 900 } },
      vertexShader: 'uniform float k;attribute vec4 dat;varying vec3 c;varying vec2 q;void main(){c=color;q=dat.yz;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(k*dat.x/-p.z,512.);}',
      fragmentShader: 'uniform sampler2D map;varying vec3 c;varying vec2 q;void main(){vec2 u=gl_PointCoord-.5;float s=sin(q.y),o=cos(q.y);u=vec2(u.x*o-u.y*s,u.x*s+u.y*o)+.5;vec4 t=texture2D(map,u);gl_FragColor=vec4(c*t.rgb,t.a*q.x);if(gl_FragColor.a<.004)discard;\n#include <colorspace_fragment>\n}' });
    this.mesh = new T.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  add(o) { Object.assign(this.p[this.next], { x: 0, y: 0.3, z: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 3, a: 0.4, r: Math.random() * 6, w: (Math.random() - 0.5) * 1.6, t: 0, life: 1, drag: 1.8, c: [1, 1, 1] }, o); this.p[this.next].t = this.p[this.next].life; this.next = (this.next + 1) % this.max; }
  step(dt) {
    for (let i = 0; i < this.max; i++) { const p = this.p[i]; if (p.t <= 0) { this.dat[i * 4] = 0; this.dat[i * 4 + 1] = 0; this.pos[i * 3 + 1] = -50; continue; }
      p.t -= dt; const q = Math.exp(-p.drag * dt); p.vx *= q; p.vz *= q; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; const u = 1 - Math.max(0, p.t) / p.life;
      this.pos.set([p.x, p.y, p.z], i * 3); this.dat.set([p.s0 + (p.s1 - p.s0) * Math.sqrt(u), p.a * Math.min(1, u * 8) * (1 - u) ** 1.4, p.r, 0], i * 4); this.col.set(p.c, i * 3); }
    for (const k of ['position', 'dat', 'color']) this.geo.attributes[k].needsUpdate = true;
  }
  clear() { this.p.forEach(p => { p.t = 0; }); }
}

export class Marks {
  constructor(max) {
    this.max = max; this.n = 0; this.pen = [];
    const g = this.geo = new T.BufferGeometry(); this.pos = new Float32Array(max * 12); this.col = new Float32Array(max * 16); const idx = new Uint32Array(max * 6);
    for (let i = 0; i < max; i++) idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6);
    g.setAttribute('position', this.pa = new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', this.ca = new T.BufferAttribute(this.col, 4).setUsage(T.DynamicDrawUsage)); g.setIndex(new T.BufferAttribute(idx, 1));
    this.mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -5;
  }
  // One pen per wheel; alpha 0 lifts it off the ground.
  draw(pen, x, z, alpha, width = 0.23) {
    const q = this.pen[pen]; if (alpha < 0.03) { this.pen[pen] = null; return; }
    if (!q) { this.pen[pen] = { x, z, a: 0, edge: null }; return; }
    const dx = x - q.x, dz = z - q.z, l = Math.hypot(dx, dz); if (l < 0.32) return; if (l > 4) { this.pen[pen] = null; return; }
    const nx = dz / l * width / 2, nz = -dx / l * width / 2, e = [x + nx, z + nz, x - nx, z - nz], o = q.edge || [q.x + nx, q.z + nz, q.x - nx, q.z - nz], i = this.n % this.max; this.n++;
    this.pos.set([o[0], 0.02, o[1], o[2], 0.02, o[3], e[0], 0.02, e[1], e[2], 0.02, e[3]], i * 12); this.col.set([0.01, 0.01, 0.012, q.a, 0.01, 0.01, 0.012, q.a, 0.01, 0.01, 0.012, alpha, 0.01, 0.01, 0.012, alpha], i * 16);
    this.pa.addUpdateRange(i * 12, 12); this.ca.addUpdateRange(i * 16, 16); this.pa.needsUpdate = this.ca.needsUpdate = true; this.pen[pen] = { x, z, a: alpha, edge: e };
  }
  flushed() { this.pa.clearUpdateRanges(); this.ca.clearUpdateRanges(); }
}
