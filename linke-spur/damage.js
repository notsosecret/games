// What a crash leaves behind: sparks, splinters, dents in the player's car, a spin, and steam from the bonnet.
import { T } from './mats.js?v=15';
import { frame, clamp } from './geo.js?v=31';
import * as Rockets from './rockets.js?v=52';
const R = Math.random, spread = v => (R() - 0.5) * 2 * v, V = new T.Vector3(), M = new T.Matrix4(), I = new T.Matrix4(); let steam = 0, spark = 0;
export const state = { hurt: 0, whirl: 0, rate: 0 };
// Push the bodywork in. x, z: where on the car (x to the right, z to the back), hard: 0 to 1.
export function dent(me, x, z, hard) {
  if (!me || me.jet || hard < 0.08) return; state.hurt = clamp(state.hurt + hard * 0.45, 0, 1); const L = me.c.l / 2, W = me.c.w / 2, front = Math.abs(z) / L > Math.abs(x) / W, r = 0.45 + hard * 0.75, deep = 0.05 + hard * 0.3, y = 0.62, nx = front ? -Math.sign(x) * 0.25 : -Math.sign(x), nz = front ? -Math.sign(z) : 0; me.g.updateMatrixWorld(); I.copy(me.g.matrixWorld).invert();
  me.body.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || o.userData.blue || o.isInstancedMesh) return; const g = o.geometry, p = g.attributes.position, n = g.attributes.normal; if (p.isInterleavedBufferAttribute) return; M.multiplyMatrices(I, o.matrixWorld); const back = M.clone().invert(); let any = false;
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(M); const e = Math.hypot(V.x - x, (V.y - y) * 0.8, V.z - z) / r; if (e >= 1) continue; if (!any) { any = true; if (!g.userData.sound) g.userData.sound = [p.array.slice(), n && n.array.slice()]; }
      const wave = Math.sin(V.x * 5.3 + V.z * 3.1 + 1.3) * 0.6 + Math.sin(V.z * 7.7 - V.x * 4.1 + V.y * 5) * 0.4, k = (1 - e * e) ** 1.5 * deep * (1 + wave * 0.9); V.x += nx * k; V.z += nz * k; V.y -= k * 0.12 * (V.y > 0.75 ? 1 : 0); V.applyMatrix4(back); p.setXYZ(i, V.x, V.y, V.z); if (n) { const q = wave * 0.55 * (1 - e), a = n.getX(i) + q, b = n.getY(i) + q * 0.6, c = n.getZ(i) - q, l = Math.hypot(a, b, c) || 1; n.setXYZ(i, a / l, b / l, c / l); } }
    if (any) { p.needsUpdate = true; if (n) n.needsUpdate = true; } });
}
export function repair(me) { state.hurt = state.whirl = state.rate = 0; if (me && me.body) me.body.traverse(o => { const g = o.geometry, s = g && g.userData.sound; if (!s) return; g.attributes.position.array.set(s[0]); g.attributes.position.needsUpdate = true; if (s[1]) { g.attributes.normal.array.set(s[1]); g.attributes.normal.needsUpdate = true; } delete g.userData.sound; }); }
export function sparks(P, x, z, n, v = P.v) { // x, z on the car, as above
  for (let k = 0; k < n; k++) { const q = R(); Rockets.puff(P.s - z + spread(0.3), P.d + x, 0.35 + R() * 0.35, { vs: v * (0.55 + R() * 0.45), vd: -Math.sign(x || spread(1)) * R() * 5 + spread(1.5), vh: 1 + R() * 5, g: 12, r0: 0.05 + R() * 0.05, r1: 0.02, life: 0.25 + R() * 0.55, a: 2.4, c: [1, 0.55 + q * 0.35, 0.15 + q * 0.4], smoke: 0 }); }
}
export function splinters(P, x, z, hard, col) { for (let k = 0; k < 3 + hard * 16; k++) Rockets.bit({ s: P.s - z + spread(0.5), d: P.d + x + spread(0.4), h: 0.4 + R() * 0.7, vs: P.v * (0.5 + R() * 0.5) + spread(5), vd: spread(5), vh: 1 + R() * 6, x: 0.03 + R() * 0.16, y: 0.02 + R() * 0.03, z: 0.05 + R() * 0.2, r: R() * 6, w: spread(14), t: 0, c: R() < 0.4 ? col : R() < 0.5 ? [0.5, 0.55, 0.6] : [0.02, 0.02, 0.022] }); }
// One contact: dent, sparks and splinters together
export function hit(me, P, x, z, hard, col) { sparks(P, x, z, 8 + hard * 34); if (hard > 0.12) { splinters(P, x, z, hard, col); dent(me, x, z, hard); } }
export function scrape(P, side, w, dt) { if ((spark -= dt) > 0) return; spark = 0.03; sparks(P, side * w / 2, spread(1.4), 2 + Math.min(4, P.v / 14)); }
export function whirl(v, dir) { state.rate = dir * clamp(1.2 + v / 11, 1.5, 6.5); }
export function step(dt, P) { // while the car is out of control: it spins and slows down on smoking tyres
  const v = P.v; state.whirl += state.rate * dt * Math.min(1, v / 7); state.rate *= Math.exp(-dt * 0.55); if (v < 5) return; const b = 1.4, f = P.psi + state.whirl; for (const x of [-0.8, 0.8]) for (const z of [-b, b]) if (R() < dt * 26) { const c = Math.cos(f), s = Math.sin(f), q = 0.45 + R() * 0.12; Rockets.puff(P.s - z * c - x * s, P.d + x * c - z * s, 0.2, { vs: v * 0.55, vd: spread(1.5), vh: 0.6 + R(), r0: 0.4, r1: 2.2 + R(), life: 0.5 + R() * 0.6, a: 0.34, c: [q, q, q * 1.02] }); }
}
export function smoke(P, l, dt) { // from the bonnet once the car has taken a lot
  if (state.hurt < 0.55 || (steam -= dt) > 0) return; steam = 0.07; const q = state.hurt > 0.85 ? 0.12 : 0.6; Rockets.puff(P.s + l * 0.36, P.d + spread(0.35), 1, { vs: P.v * 0.86, vh: 1.2 + R(), vd: spread(0.4), r0: 0.25, r1: 1.5 + R(), life: 0.5 + R() * 0.5, a: 0.14 + state.hurt * 0.16, c: [q, q, q] });
}
