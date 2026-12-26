// Rockets: while they are switched on, whatever blocks the lane ahead is blown off the road.
// Everything moves in route coordinates (s metres along, d metres across, h metres above the road).
import { T, patch } from './mats.js?v=14';
import { G, at, frame, clamp, lerp } from './geo.js?v=30';
import * as World from './world.js?v=38';
import * as Tr from './traffic.js?v=40';
import * as Snd from './audio.js?v=13';
const MAX = 420, BITS = 72, R = Math.random, spread = v => (R() - 0.5) * 2 * v;
export const wrecks = []; const shots = [], puffs = [], bits = [], O = new T.Object3D(), pos = {}; let points, chunks, pool, wait = 0, side = 1; O.rotation.order = 'YXZ';
const spot = (s, d, h) => { const f = frame(s); pos.x = f.x + f.ty * d - World.origin.x; pos.z = -(f.n - f.tx * d) - World.origin.z; pos.y = f.h + h; pos.pitch = Math.atan(f.grade); pos.yaw = Math.atan2(-f.tx, f.ty); return pos; };
export function init(scene) {
  const g = new T.BufferGeometry(), add = (n, k) => { const a = new T.BufferAttribute(new Float32Array(MAX * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); }; add('position', 3); add('aC', 4); add('aS', 2); g.setDrawRange(0, 0);
  // Colours are multiplied by their opacity already, so one draw can mix glowing fire (aS.y = 0) and dark smoke (aS.y = 1).
  points = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: 5, blendSrc: 201, blendDst: 205, uniforms: { uH: { value: 900 } },
    vertexShader: 'attribute vec4 aC;attribute vec2 aS;varying vec4 vC;varying float vS;uniform float uH;void main(){vC=aC;vS=aS.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(500.,aS.x*uH*projectionMatrix[1][1]*.5/max(.5,-p.z));}',
    fragmentShader: 'varying vec4 vC;varying float vS;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float a=vC.a*(1.-r)*(1.-r*.4);gl_FragColor=vec4(vC.rgb*a,a*vS);}' })); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
  chunks = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), patch(new T.MeshStandardMaterial({ roughness: 0.7 }), { key: 'bits' }), BITS); chunks.frustumCulled = false; chunks.count = 0; chunks.instanceMatrix.setUsage(T.DynamicDrawUsage); chunks.setColorAt(0, new T.Color(0, 0, 0)); scene.add(chunks);
  const white = patch(new T.MeshStandardMaterial({ color: 0xd9dcdc, roughness: 0.4 }), { key: 'rocket' }), red = patch(new T.MeshStandardMaterial({ color: 0xc01018, roughness: 0.4 }), { key: 'rocket' });
  pool = Array.from({ length: 8 }, () => { const r = new T.Group(), add = (g, m, y) => { const q = new T.Mesh(g, m); q.position.y = y; r.add(q); return q; }; add(new T.CylinderGeometry(0.13, 0.13, 1.2, 10), white, 0); add(new T.CylinderGeometry(0, 0.13, 0.4, 10), red, 0.8); add(new T.BoxGeometry(0.6, 0.3, 0.03), red, -0.5); add(new T.BoxGeometry(0.03, 0.3, 0.6), red, -0.5); r.rotation.order = 'YXZ'; r.scale.setScalar(1.5); r.visible = false; scene.add(r); return r; });
}
export function clear() { shots.length = puffs.length = bits.length = wrecks.length = 0; wait = 0.4; }
export const puff = (s, d, h, o) => { if (puffs.length < MAX) puffs.push({ s, d, h, vs: 0, vd: 0, vh: 0, t: 0, life: 1, a: 1, r0: 1, r1: 2, c: [1, 1, 1], smoke: 1, ...o }); };
export const bit = b => { if (bits.length >= BITS) bits.shift(); bits.push(b); };
function boom(c, P) {
  const i = Tr.cars.indexOf(c); if (i >= 0) Tr.cars.splice(i, 1); const v = c.v, big = c.big ? 1.7 : 1, L = c.l / 2;
  puff(c.s, c.d, 1.2, { vs: v, r0: 9 * big, r1: 17 * big, life: 0.22, a: 1.6, c: [1, 0.86, 0.6], smoke: 0 });
  for (let k = 0; k < 22 * big; k++) puff(c.s + spread(L), c.d + spread(1), 0.6 + R() * 1.6, { vs: v * 0.75 + spread(9), vd: spread(6), vh: 2 + R() * 8, r0: 1.2 * big, r1: (3 + R() * 2.4) * big, life: 0.45 + R() * 0.5, a: 1.1, c: [1, 0.3 + R() * 0.3, 0.05], smoke: 0.25 });
  for (let k = 0; k < 14 * big; k++) { const q = 0.03 + R() * 0.07; puff(c.s + spread(L), c.d + spread(1.2), 1 + R() * 2, { vs: v * 0.35 + spread(6), vd: spread(3), vh: 3 + R() * 5, r0: 2 * big, r1: (6 + R() * 4) * big, life: 1.4 + R() * 1.2, a: 0.62, c: [q, q, q] }); }
  for (let k = 0; k < 16 * big; k++) { if (bits.length >= BITS) bits.shift(); const paint = R() < 0.6; bits.push({ s: c.s + spread(L), d: c.d + spread(0.9), h: 0.6 + R() * 1.2, vs: v * 0.8 + spread(14), vd: spread(8), vh: 4 + R() * 11, x: 0.15 + R() * 0.7, y: 0.05 + R() * 0.12, z: 0.2 + R() * 0.8, r: R() * 6, w: spread(12), t: 0, c: paint ? c.col : [0.02, 0.02, 0.022] }); }
  // The burnt-out body flips off the road, to the side it is nearer to.
  const w = at(G.wR, c.s), right = c.d > G.LW * 0.9 || w < G.LW * 1.5; wrecks.push({ k: c.k, l: c.l, s: c.s, d: c.d, h: 0.2, vs: v * 0.8, vh: c.big ? 5 : 9, vd: (right ? 1 : -1) * (c.big ? 4 : 6), to: right ? w + 5 + c.w / 2 : G.rural ? -at(G.wL, c.s) - 4 : -2.6, yaw: c.yaw || 0, x: 0, z: 0, wx: c.big ? 0.25 : -2.2 - R() * 2, wz: spread(c.big ? 0.8 : 3), t: 0, col: [0.018, 0.016, 0.015], fire: 0 });
  Snd.boom(clamp(1.25 - (c.s - P.s) / 420, 0.45, 1));
}
// on: rockets are switched on. want: the speed the driver is after. Returns the number of cars hit, and pushes a shake through hit().
export function update(dt, P, on, want, hit) {
  wait -= dt; let n = 0;
  if (on && wait <= 0 && shots.length < pool.length) {
    let best, gap = 1e9; const lane = Math.floor(P.d / G.LW);
    for (const c of Tr.cars) { if (c.dir < 0 || c.loop || c.s <= P.s || shots.some(q => q.c === c)) continue; const g = c.s - P.s - (c.l + P.l) / 2, near = Math.abs(c.d - P.d) < (c.w + P.w) / 2 + 0.35 || (c.lane === lane && g < 200); if (near && g < gap && c.v < want - 1 && g < clamp((want - c.v) * 4.5 + 45, 70, 460)) { gap = g; best = c; } }
    if (best) { side = -side; shots.push({ c: best, s: P.s + 1, d: P.d + side * 0.75, h: P.top + 0.15, v: Math.max(P.v, 20) + (gap < 60 ? 40 : 10), a: gap < 60 ? 230 : 85, from: P.s, d0: P.d + side * 0.75, h0: P.top + 0.15, len: Math.max(8, best.s - P.s) }); wait = gap < 60 ? 0.12 : 0.4; Snd.launch(); for (let k = 0; k < 3; k++) puff(P.s, P.d + side * 0.75, P.top + 0.1, { vs: P.v * 0.7, vd: spread(2), vh: R() * 2, r0: 0.4, r1: 1.8, life: 0.3, a: 0.14, c: [0.6, 0.6, 0.6] }); }
  }
  for (let i = shots.length - 1; i >= 0; i--) { const q = shots[i], c = q.c, gone = !Tr.cars.includes(c); q.v = Math.min(q.v + q.a * dt, Math.max(P.v, 30) + 130); const ds = q.v * dt; q.s += ds; const u = clamp((q.s - q.from) / Math.max(8, c.s - q.from), 0, 1); q.d = lerp(q.d0, c.d, u * u * (3 - 2 * u)); const h1 = c.big ? 1.8 : 0.8, old = q.h; q.h = lerp(q.h0, h1, u) + Math.sin(u * Math.PI) * 1.5; q.up = (q.h - old) / Math.max(ds, 0.01);
    for (let k = 0; k < 2; k++) puff(q.s - 1 - k * ds / 2, q.d, q.h, { vs: q.v * 0.12, vh: 0.4, vd: spread(0.5), r0: 0.35, r1: 1.4, life: 0.5, a: 0.24, c: [0.62, 0.62, 0.62] }); puff(q.s - 0.9, q.d, q.h, { vs: q.v, r0: 1.8, r1: 0.9, life: 0.05, a: 1.6, c: [1, 0.62, 0.2], smoke: 0 });
    if (gone) shots.splice(i, 1); else if (q.s >= c.s - c.l / 2) { shots.splice(i, 1); boom(c, P); n++; hit(clamp(1 - (c.s - P.s) / 220, 0.12, 0.8)); } }
  for (let i = wrecks.length - 1; i >= 0; i--) { const w = wrecks[i]; w.t += dt; w.s += w.vs * dt; const side = Math.sign(w.to - w.d); if (side === Math.sign(w.vd)) w.d += w.vd * dt; w.vh -= 9.81 * dt; w.h += w.vh * dt; if (w.h > 0) { w.x += w.wx * dt; w.z += w.wz * dt; } else { w.h = 0; if (w.vh < -4) { w.vh *= -0.28; w.wx *= 0.5; w.wz *= 0.5; } else { w.vh = 0; const f = a => lerp(a, Math.round(a / Math.PI) * Math.PI, Math.min(1, dt * 5)); w.x = f(w.x); w.z = f(w.z); } w.vs *= Math.exp(-dt * 1.6); }
    if ((w.fire -= dt) < 0 && w.t < 7) { w.fire = 0.07; puff(w.s, w.d, w.h + 1, { vs: w.vs * 0.6, vh: 2.5, vd: spread(0.6), r0: 1, r1: 2.2, life: 0.4, a: 0.8, c: [1, 0.35, 0.06], smoke: 0.2 }); puff(w.s, w.d, w.h + 1.6, { vs: w.vs * 0.4, vh: 4, vd: spread(1), r0: 1.4, r1: 5, life: 1.5, a: 0.45, c: [0.04, 0.04, 0.042] }); } if (w.s < P.s - 80 || w.t > 14) wrecks.splice(i, 1); }
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.vh -= 9.81 * dt; b.s += b.vs * dt; b.d += b.vd * dt; b.h += b.vh * dt; b.r += b.w * dt; if (b.h < 0.05) { b.h = 0.05; b.vh *= -0.35; b.vs *= 0.7; b.vd *= 0.6; b.w *= 0.6; } if (b.t > 4 || b.s < P.s - 40) bits.splice(i, 1); }
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; if (p.t >= p.life) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; } p.s += p.vs * dt; p.d += p.vd * dt; if (p.g) p.vh -= p.g * dt; p.h = Math.max(0.2, p.h + p.vh * dt); const k = Math.exp(-dt * 1.8); p.vs *= p.smoke === 1 ? k : 1; p.vd *= k; }
  return n;
}
export function draw(height, bright) {
  points.visible = puffs.length > 0; if (points.visible) { const A = points.geometry.attributes, a = A.position.array, c = A.aC.array, s = A.aS.array; puffs.forEach((p, i) => { const u = p.t / p.life, q = spot(p.s, p.d, p.h), l = p.smoke === 1 ? bright : 1; a[i * 3] = q.x; a[i * 3 + 1] = q.y; a[i * 3 + 2] = q.z; c[i * 4] = p.c[0] * l; c[i * 4 + 1] = p.c[1] * l * (p.smoke < 1 ? 1 - u * 0.6 : 1); c[i * 4 + 2] = p.c[2] * l; c[i * 4 + 3] = p.a * (1 - u) * (p.smoke === 1 ? Math.min(1, u * 8) : 1); s[i * 2] = lerp(p.r0, p.r1, Math.sqrt(u)); s[i * 2 + 1] = p.smoke; }); points.geometry.setDrawRange(0, puffs.length); A.position.needsUpdate = A.aC.needsUpdate = A.aS.needsUpdate = true; points.material.uniforms.uH.value = height; }
  chunks.count = bits.length; chunks.visible = bits.length > 0; if (chunks.visible) { const col = new T.Color(); bits.forEach((b, i) => { const q = spot(b.s, b.d, b.h); O.position.set(q.x, q.y, q.z); O.rotation.set(b.r, b.r * 0.7, b.r * 0.4); O.scale.set(b.x, b.y, b.z); O.updateMatrix(); chunks.setMatrixAt(i, O.matrix); chunks.setColorAt(i, col.setRGB(b.c[0], b.c[1], b.c[2])); }); chunks.instanceMatrix.needsUpdate = chunks.instanceColor.needsUpdate = true; }
  pool.forEach((r, i) => { const q = shots[i]; r.visible = !!q; if (!q) return; const p = spot(q.s, q.d, q.h); r.position.set(p.x, p.y, p.z); r.rotation.set(-Math.PI / 2 + p.pitch + Math.atan(clamp(q.up || 0, -0.4, 0.4)), p.yaw, 0); });
}
