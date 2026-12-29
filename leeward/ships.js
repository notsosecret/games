// The ships: hulls lofted from a few numbers, sails that fill with the wind, flags, and the wake behind them.
import * as T from '../drift/lib/three.min.js';
import { Build } from './build.js';
const wood = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), cloth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x5c5546 });
const SPEC = { // length, beam, freeboard, raised stern, masts [z, height, sails]
  sloop: { L: 6, B: 1.9, F: .75, S: .45, masts: [[-.3, 6.2, 'gaff']], jib: 1 },
  brig: { L: 8, B: 2.3, F: .95, S: .55, masts: [[-1.9, 6.6, 2], [1.2, 7.2, 'both']], jib: 1 },
  fluyt: { L: 9, B: 3.1, F: 1.2, S: 1.1, masts: [[-2.6, 6.6, 2], [.3, 7.6, 2], [3, 5, 'gaff']], jib: 1 },
  frigate: { L: 10.4, B: 2.8, F: 1.2, S: .9, masts: [[-3.1, 7.8, 3], [0, 9, 3], [3.1, 6.8, 'both']], jib: 1 },
  galleon: { L: 11.6, B: 3.6, F: 1.5, S: 2, masts: [[-3.5, 8, 2], [-.2, 9.4, 3], [3.2, 7, 2]], jib: 1 },
};
export function makeShip(kind, { flag = '#c22a2a', flag2 = '#fff', sail = '#f3ead6', band = '#d8a63c', hull = '#6d4326' } = {}) {
  const s = SPEC[kind], g = new T.Group(), b = new Build(), { L, B, F, S } = s;
  const half = t => B / 2 * (t < .32 ? Math.sin((t / .32) * 1.5708) ** .72 : 1 - .26 * ((t - .32) / .68) ** 2), rail = t => F + .35 * (1 - t) ** 3 * F + S * Math.max(0, (t - .62) / .38) ** .6 * (t > .62 ? 1 : 0), z = t => (t - .5) * L - (t < .1 ? (.1 - t) * L * .5 : 0);
  // sides: t from bow to stern, q from keel to rail
  for (const e of [-1, 1]) b.sheet((t, q) => { const h = half(Math.max(t, .012)), y = -.7 + (rail(t) + .7) * q, w = h * Math.min(1, .35 + q * 1.05) * (q > .8 ? 1 - (q - .8) * .5 : 1); return [e * w, y, z(t) - (1 - q) * -(t < .12 ? .7 : 0)]; }, 16, 6, (t, q) => q > .86 ? '#3c2617' : q > .66 && q < .86 ? band : hull);
  b.quad([-half(1) * .9, rail(1), z(1)], [half(1) * .9, rail(1), z(1)], [half(1) * .7, -.3, z(1)], [-half(1) * .7, -.3, z(1)], '#7d4f2b');
  for (let i = -1; i <= 1; i++) b.box(i * half(1) * .55, rail(1) * .58, z(1) + .02, half(1) * .34, F * .34, .06, '#ffd98a');
  b.sheet((t, q) => [(q * 2 - 1) * half(Math.max(t, .012)) * .94, t < .63 ? F * .72 + .35 * (1 - t) ** 3 * F : F * .72 + S * .8, z(t)], 14, 2, (t, q) => (t * 14 | 0) % 2 ? '#c69a62' : '#bb8e57');
  b.quad([-half(.63) * .94, F * .7, z(.63)], [half(.63) * .94, F * .7, z(.63)], [half(.63) * .94, F * .72 + S * .8, z(.63)], [-half(.63) * .94, F * .72 + S * .8, z(.63)], '#7d4f2b');
  b.box(0, F * .72, z(.42), B * .34, .16, L * .1, '#5b3a22', '#3b2616'); if (L > 7) b.box(0, F * .72, z(.22), B * .3, .14, L * .07, '#5b3a22', '#3b2616');
  const guns = Math.round(L / 1.6); for (const e of [-1, 1]) for (let i = 0; i < guns; i++) { const t = .26 + .5 * i / (guns - 1), h = half(t); b.box(e * h * .99, F * .52, z(t), .24, .2, .26, '#23170f'); }
  b.pole([0, F * 1.1, z(.05)], [0, F * 1.5 + L * .1, z(0) - L * .2], .09, '#8a5a32', .05);
  const tip = [0, F * 1.45 + L * .09, z(0) - L * .18]; b.pole([0, rail(1) - .1, z(.99)], [0, rail(1) + 1.1, z(1) + .25], .04, '#5b3a22');
  const rigs = [], stripes = [];
  for (const [mz, mh, kindOf] of s.masts) {
    b.pole([0, F * .6, mz], [0, F + mh, mz + .12], .13, '#8a5a32', .06); if (kindOf !== 'gaff') b.cone(0, F + mh * .62, mz + .06, .26, .14, '#6b4527', 8, .32);
    for (const e of [-1, 1]) for (const k of [0, .5]) b.pole([e * B * .46, F * 1.02, mz + .4 + k], [0, F + mh * (kindOf === 'gaff' ? .8 : .63), mz + .06], .018, '#2c2119', .018, 3);
    const n = kindOf === 'gaff' ? 0 : kindOf === 'both' ? 2 : kindOf;
    if (n) { // square sails on yards
      const q = new T.Group(), y = new Build(), c = new Build(); q.position.set(0, F, mz); let y0 = mh * .16; const tall = mh * .82 / n;
      for (let i = 0; i < n; i++) { const w0 = B * (1.02 - i * .2) * .98, w1 = B * (1.02 - (i + 1) * .2) * .98, h = tall * .9, yy = y0;
        y.pole([-w1 * 1.1, yy + h, -.16], [w1 * 1.1, yy + h, -.16], .05, '#7a5030', .05, 4);
        c.sheet((u, v) => { const w = w0 + (w1 - w0) * v, x = (u * 2 - 1) * w, d = Math.sin(v * 3.1416) * .8 + .12; return [x * (1 - .06 * Math.sin(v * 3.14)), yy + h * v + (1 - v) * .16 * Math.sin(u * 3.14), -.2 - d * (.55 + .45 * Math.sin(u * 3.1416)) * tall * .3]; }, 6, 5, sail); y0 += tall; }
      const cm = new T.Mesh(c.geo(), cloth); q.add(new T.Mesh(y.geo(), wood), cm); g.add(q); rigs.push({ q, sail: cm, square: true });
    }
    if (kindOf === 'gaff' || kindOf === 'both') { // fore-and-aft sail on a boom
      const q = new T.Group(), y = new Build(), c = new Build(), len = kindOf === 'gaff' ? (L < 7 ? L * .56 : L * .27) : L * .3, h = mh * (kindOf === 'gaff' ? .66 : .42); q.position.set(0, F, mz + .1);
      y.pole([0, mh * .13, 0], [0, mh * .13, len], .06, '#7a5030', .04, 4); y.pole([0, mh * .13 + h, 0], [0, mh * .13 + h * 1.2, len * .68], .05, '#7a5030', .035, 4);
      c.sheet((u, v) => { const l = len * (.97 - .3 * v); return [Math.sin(u * 2.9) * Math.sin(.3 + v * 2.6) * len * .13, mh * .15 + h * v + h * .19 * u * v, u * l + .05]; }, 6, 5, sail);
      const cm = new T.Mesh(c.geo(), cloth); q.add(new T.Mesh(y.geo(), wood), cm); g.add(q); rigs.push({ q, sail: cm });
    }
    if (mz === s.masts[0][0]) { // jibs
      const q = new T.Group(), c = new Build(); q.position.set(0, tip[1], tip[2]); const top = F + mh * .84 - tip[1], back = mz - tip[2];
      c.sheet((u, v) => { const l = u * (1 - v); return [Math.sin(u * 3) * (1 - v) * .5, .1 + top * v * .96 + l * .12, back * v * .95 + l * back * .86]; }, 5, 6, sail); const cm = new T.Mesh(c.geo(), cloth); q.add(cm); g.add(q); rigs.push({ q, sail: cm, jib: true });
    }
  }
  const hm = new T.Mesh(b.geo(), wood); g.add(hm);
  const main = s.masts.reduce((a, m) => m[1] > a[1] ? m : a), flagAt = (y, zz, w) => { const q = new T.Group(), c = new Build(); q.position.set(0, y, zz); c.sheet((u, v) => [Math.sin(u * 6) * .08, (v - 1) * w * .62, u * w], 6, 3, (u, v) => v > .33 && v < .67 ? flag2 : flag); q.add(new T.Mesh(c.geo(), wood)); g.add(q); stripes.push(q); };
  flagAt(F + main[1] + .05, main[0] + .12, 1.5); flagAt(rail(1) + 1.1, z(1) + .25, 1.1);
  const lamp = new T.Mesh(new T.IcosahedronGeometry(.16, 1), new T.MeshBasicMaterial({ color: 0xffd27a })); lamp.position.set(0, rail(1) + .35, z(1) + .1); g.add(lamp);
  g.traverse(o => { if (o.isMesh && o !== lamp) { o.castShadow = true; o.receiveShadow = o === hm; } });
  let trim = 0, set = 1;
  return { g, L, B, F, lamp,
    /** `rel` is where the wind blows to, seen from the ship: 0 is straight ahead. `up` is 1 with sails set and 0 furled. */
    rig(rel, up, t, dt) {
      const side = Math.sin(rel) >= 0 ? 1 : -1, off = Math.abs(rel); trim += (side * Math.min(1, .15 + (Math.PI - off) * 0 + Math.sin(off) * .9) - trim) * Math.min(1, dt * 2); set += (up - set) * Math.min(1, dt * 1.6);
      for (const r of rigs) {
        if (r.square) { r.q.rotation.y = -trim * .62; r.sail.scale.set(1, 1, .5 + set * .55 + Math.sin(t * 2.1) * .04); r.sail.visible = set > .12; if (set < .98) { r.sail.scale.y = Math.max(.12, set); r.sail.position.y = (1 - r.sail.scale.y) * 5; } else { r.sail.scale.y = 1; r.sail.position.y = 0; } }
        else { r.q.rotation.y = r.jib ? 0 : trim * .75 * (off < 1 ? 1.5 : 1); r.sail.scale.x = (trim >= 0 ? 1 : -1) * Math.max(.25, Math.abs(trim)) * (1 + Math.sin(t * 2.4) * .05); r.sail.visible = set > .12; r.sail.scale.y = Math.max(.12, set); }
      }
      for (const [i, q] of stripes.entries()) { q.rotation.y = Math.PI - rel + Math.sin(t * 3 + i) * .16; }
    },
    free() { g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } };
}

const foam = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: { value: 0 }, uL: { value: 1 } },
  vertexShader: 'attribute vec3 k; varying vec3 vK; varying vec2 vW; void main(){ vK=k; vW=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vK; varying vec2 vW; uniform float uT,uL;
  float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ float x=abs(vK.x), age=vK.y; float nn=n(vW*1.3+uT*.12)*.62+n(vW*2.9-uT*.1)*.38;
    float arm=smoothstep(.55,.88,x)*smoothstep(1.,.92,x), mid=smoothstep(.62,.1,x)*(1.-age)*(1.-age);
    float a=(arm*.85*(1.-age)+mid*.9)*vK.z; a*=smoothstep(.1+age*.42,.78+age*.3,nn+.22*(1.-age));
    gl_FragColor=vec4(vec3(.90,.97,1.)*uL,a*.8); }` });
export const wakeLight = (t, l) => { foam.uniforms.uT.value = t; foam.uniforms.uL.value = l; };
const N = 44;
export class Wake {
  constructor(scene, B, L) {
    this.B = B; this.L = L; this.pts = []; this.t = 0; const g = this.geo = new T.BufferGeometry(), idx = []; this.pos = new T.BufferAttribute(new Float32Array(N * 5 * 3), 3); this.k = new T.BufferAttribute(new Float32Array(N * 5 * 3), 3); g.setAttribute('position', this.pos); g.setAttribute('k', this.k);
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, a + 1, b, b, a + 1, b + 1); } g.setIndex(idx);
    this.mesh = new T.Mesh(g, foam); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh); this.scene = scene;
  }
  update(x, z, a, v, dt) {
    const f = { x: Math.sin(a), z: -Math.cos(a) }, bx = x + f.x * this.L * .4, bz = z + f.z * this.L * .4; this.t += dt; for (const p of this.pts) p.age += dt;
    if (this.t > .16 || !this.pts.length) { this.t = 0; this.pts.unshift({ x: bx, z: bz, a, v, age: 0 }); if (this.pts.length > N - 1) this.pts.pop(); }
    const life = 6.4; let n = 0;
    for (let i = 0; i < N; i++) {
      const p = i ? this.pts[Math.min(i - 1, this.pts.length - 1)] : { x: bx, z: bz, a, v, age: 0 }, q = Math.min(1, p.age / life), w = .15 + this.B * .62 * Math.min(1, p.age * 2.2) + p.age * .85, r = { x: Math.cos(p.a), z: Math.sin(p.a) }, s = Math.min(1, p.v / 9);
      for (let j = 0; j < 5; j++) { const u = (j - 2) / 2; this.pos.setXYZ(n, p.x + r.x * w * u, .1, p.z + r.z * w * u); this.k.setXYZ(n, u, q, s); n++; }
    }
    this.pos.needsUpdate = this.k.needsUpdate = true;
  }
  clear() { this.pts.length = 0; }
  free() { this.scene.remove(this.mesh); this.geo.dispose(); }
}
