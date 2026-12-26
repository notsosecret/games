// Traffic lights: where they stand (tlights.js), when they change, and the posts, lamps and stop lines you see.
// Every junction has two phases that take turns, and all roads through it share one clock. A crossing for walkers is green
// for cars most of the time. With the siren on, the next lights ahead turn green, as they do for a real emergency car.
import { T, patch } from './mats.js?v=15';
import { G, frame, at, put } from './geo.js?v=31';
import { LIGHTS, PLACES } from './tlights.js?v=1';
const NONE = [], CYCLE = [46, 44], WITH = { 7: 6, 9: 8, 3: 2 }; // WITH: neighbours that change together
let time = 0, forced = -1, scene = null, origin = null, shown = new Map();
const list = () => LIGHTS[G.id] || NONE;
export const place = q => PLACES[q[2]];
// g green, y yellow, r red, o red and yellow just before green; and for how long it has been so
const AGE = { c: 'g', t: 0 };
function state(q, theirs) {
  const own = q[3 + (theirs ? 1 : 0)]; if (forced === q[2]) { AGE.c = !q[5] || own === q[3] ? 'g' : 'r'; AGE.t = 9; return AGE; }
  const c = CYCLE[q[5]], t = (time + (WITH[q[2]] ?? q[2]) * 17 + (q[5] && own ? c / 2 : 0)) % c, P = q[5] ? [18, 21, 43, 44] : [31, 34, 45, 46], k = t < P[0] ? 0 : t < P[1] ? 1 : t < P[2] ? 2 : 3; AGE.c = 'gyro'[k]; AGE.t = t - (k ? P[k - 1] : 0); return AGE;
}
// The next light for someone at s: how far it is from the front of the car to the stop line. Infinity: free to go.
export function gap(s, v, l, dir = 1) {
  for (const q of dir > 0 ? list() : [...list()].reverse()) { const e = dir > 0 ? q[0] - s - l / 2 : s - q[1] - l / 2; if (e < -0.6) continue; if (e > 260) return Infinity; const c = state(q, dir < 0).c; if (c === 'g' || c === 'o' && v > 3) return Infinity; return v > 2 && e < v * v / (2 * Math.max(3.2, c === 'y' ? v / 5.6 : 7)) ? Infinity : e; } return Infinity; // too close to stop in time: drive on
}
export const near = (s, m) => list().some(q => q[1] > s - 5 && q[0] - s < m); // lights within the next m metres
export function siren(on, s) { forced = -1; if (on) { const q = list().find(q => q[1] > s - 6 && q[0] - s < 320); if (q) forced = q[2]; } }
export function passed(a, b) { for (const q of list()) if (a < q[0] && b >= q[0]) { const c = state(q); return c.c === 'r' ? c : null; } return null; } // for how long it was red when we crossed the line
export const now = (q, theirs) => state(q, theirs).c;
// ---- what you see
let dark, on, post, white; const LENS = [['r', 0xff2a12], ['y', 0xffb000], ['g', 0x18ff7a]];
function kit() {
  const lamp = c => new T.MeshBasicMaterial({ color: c, fog: false, toneMapped: false, side: T.DoubleSide }); on = LENS.map(l => lamp(l[1])); dark = [0x2a0806, 0x2a1c04, 0x04220f].map(lamp);
  const std = (c, r) => patch(new T.MeshStandardMaterial({ color: c, roughness: r, side: T.DoubleSide }), { key: 'post' }); post = [std(0x5d6264, 0.6), std(0x0b0d0d, 0.7)]; white = std(0xc8c8c2, 0.8); white.polygonOffset = true; white.polygonOffsetFactor = white.polygonOffsetUnits = -2;
}
const box = (x, y, z, w, h, d) => { const c = []; for (const [a, b, e] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const g of [-0.5, 0.5]) { const p = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]; for (const [u, v] of g > 0 ? p : p.reverse()) { const q = []; q[a] = u; q[b] = v; q[e] = g; c.push(x + q[0] * w, y + q[1] * h, z + q[2] * d); } } return c; };
const mesh = (P, m, cast) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const q = new T.Mesh(g, m); q.castShadow = !!cast; return q; };
let disc = null; const round = () => { if (disc) return disc; const P = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, b = (i + 1) / 16 * 6.2832; P.push(0, 0, 0, Math.cos(a), Math.sin(a), 0, Math.cos(b), Math.sin(b), 0); } disc = new T.BufferGeometry(); disc.setAttribute('position', new T.Float32BufferAttribute(P, 3)); return disc; };
// One post at the roadside facing the cars that come towards it. arm: how far a second set of lamps hangs out over the lane.
function stand(g, s, d, dir, arm, q, theirs, out) {
  const v = put(s, d, undefined, {}), f = frame(s), p = new T.Group(); p.position.set(v.x - g.o.x, v.y, v.z - g.o.z); p.rotation.y = Math.atan2(-f.tx * dir, f.ty * dir); // +z faces the driver, +x is their right
  const P = box(0, 1.7, 0, 0.12, 3.4, 0.12), H = [[0, 2.95]]; if (arm) { P.push(...box(0, 4.3, 0, 0.16, 3, 0.16), ...box(-arm / 2, 5.75, 0, arm, 0.12, 0.12)); H.push([-arm, 5.5]); } p.add(mesh(P, post[0], true));
  const B = []; for (const [x, y] of H) { B.push(...box(x, y, 0.13, 0.36, 1.02, 0.2)); LENS.forEach((l, i) => { const m = new T.Mesh(round(), dark[i]); m.position.set(x, y + (1 - i) * 0.31, 0.245); m.scale.setScalar(0.125); p.add(m); out.push({ m, i, q, theirs, s }); }); } p.add(mesh(B, post[1], true)); g.add(p);
}
const flat = (P, s0, s1, d0, d1, o) => { const c = [[s0, d0], [s0, d1], [s1, d1], [s1, d0]].map(([s, d]) => { const v = put(s, d, undefined, {}); return [v.x - o.x, v.y + 0.012, v.z - o.z]; }); for (const i of [0, 1, 2, 0, 2, 3]) P.push(...c[i]); };
function make(q) {
  const g = new T.Group(), out = [], [a, b, , , , kind] = q, mid = (a + b) / 2, f = frame(mid); g.o = { x: Math.round(f.x), z: Math.round(-f.n) }; const wr = at(G.wR, a), wl = at(G.wL, b), lane = Math.max(2.6, G.LW || 3.3);
  stand(g, a + 1.2, wr + 0.9, 1, kind ? wr + 0.9 - lane / 2 : 0, q, false, out); stand(g, b - 1.2, -wl - 0.9, -1, kind ? wl + 0.9 - lane / 2 : 0, q, true, out);
  if (!kind) { stand(g, b - 0.8, -wl - 0.9, 1, 0, q, false, out); stand(g, a + 0.8, wr + 0.9, -1, 0, q, true, out); }
  const P = []; flat(P, a - 0.25, a + 0.25, 0.15, wr - 0.25, g.o); flat(P, b - 0.25, b + 0.25, -wl + 0.25, -0.15, g.o); if (!kind) for (const s of [mid - 2, mid + 2]) for (let d = -wl + 0.3; d < wr - 0.6; d += 0.9) flat(P, s - 0.06, s + 0.06, d, d + 0.5, g.o); const w = mesh(P, white); w.receiveShadow = true; g.add(w); g.lamps = out; return g;
}
export function init(sc, org) { scene = sc; origin = org; }
export function update(dt, s) {
  time += dt; if (!dark) kit(); const want = list().filter(q => q[1] > s - 120 && q[0] < s + 700); for (const [q, g] of shown) if (!want.includes(q)) { scene.remove(g); g.traverse(m => { if (m.geometry && m.geometry !== disc) m.geometry.dispose(); }); shown.delete(q); }
  for (const q of want) { let g = shown.get(q); if (!g) { g = make(q); shown.set(q, g); scene.add(g); } g.position.set(g.o.x - origin.x, 0, g.o.z - origin.z); for (const l of g.lamps) { const c = state(q, l.theirs).c, lit = l.i === 0 ? c === 'r' || c === 'o' : l.i === 1 ? c === 'y' || c === 'o' : c === 'g'; l.m.material = lit ? on[l.i] : dark[l.i]; l.m.scale.setScalar(lit ? 0.125 + Math.min(0.2, Math.max(0, Math.abs(l.s - s) - 40) * 0.0012) : 0.125); } }
}
