// Everyone else on the road. They follow the car in front (intelligent driver model), overtake on the left and move back right.
import { G, frame, at, put, bend, lanesAt, limitAt, clamp, lerp, rng } from './geo.js?v=2';
import { SIZE } from './cars.js?v=3';
const LW = 3.75, KINDS = ['sedan', 'estate', 'hatch', 'suv', 'coupe', 'van', 'truck', 'coach'], COL = [[0.55, 0.56, 0.57], [0.5, 0.51, 0.53], [0.016, 0.017, 0.02], [0.02, 0.02, 0.024], [0.62, 0.62, 0.6], [0.1, 0.105, 0.115], [0.12, 0.13, 0.14], [0.02, 0.05, 0.14], [0.03, 0.09, 0.24], [0.28, 0.014, 0.018], [0.05, 0.085, 0.07], [0.2, 0.17, 0.13]], TARP = [[0.55, 0.55, 0.53], [0.03, 0.1, 0.3], [0.4, 0.03, 0.03], [0.05, 0.2, 0.1], [0.5, 0.3, 0.03], [0.1, 0.11, 0.13]];
export const cars = []; let R = Math.random, density = 1, id = 0;
const pickKind = slow => { const r = R(); return slow ? (r < 0.86 ? 'truck' : r < 0.93 ? 'coach' : 'van') : r < 0.24 ? 'sedan' : r < 0.52 ? 'estate' : r < 0.71 ? 'hatch' : r < 0.9 ? 'suv' : r < 0.94 ? 'coupe' : 'van'; };
function make(s, dir, lane, n) {
  const slow = lane === n - 1 && R() < 0.5, k = pickKind(slow), z = SIZE[k], big = k === 'truck' || k === 'coach', v0 = (k === 'truck' ? 83 + R() * 6 : k === 'coach' ? 98 + R() * 4 : 112 + R() * 34 + (R() < 0.18 ? 30 + R() * 45 : 0)) / 3.6;
  return { id: id++, s, dir, lane, d: 0, k, l: z[0], w: z[1], v0, v: v0 * 0.9, a: 0, big, col: (k === 'truck' ? TARP : COL)[Math.floor(R() * (k === 'truck' ? TARP.length : COL.length))], push: 0.98 + R() * 0.16, wait: R() * 2, blink: 0, flash: 0, yaw: 0, off: (R() - 0.5) * 0.3, near: 0, spin: 0, seen: 0 };
}
const centre = (dir, lane, s) => dir > 0 ? (lane + 0.5) * LW : -at(G.med, s) - (lane + 0.5) * LW;
const oppLanes = s => Math.max(2, Math.round(at(G.olw, s) / LW));
export function reset(s, dens, seed) { cars.length = 0; density = dens; R = seed ? rng(seed) : Math.random; for (let i = 0; i < 26 * dens; i++) spawn(s, s - 700 + R() * 2100, 1, 130); for (let i = 0; i < 26 * dens; i++) spawn(s, s - 500 + R() * 2100, -1, 0); }
function spawn(ps, s, dir, clear) { if (s < 80 || s > G.L - 80 || Math.abs(s - ps) < clear) return; const n = dir > 0 ? lanesAt(s) : oppLanes(s), lane = Math.min(n - 1, R() < 0.55 ? n - 1 : Math.floor(R() * n)); for (const c of cars) if (c.dir === dir && c.lane === lane && Math.abs(c.s - s) < 45 + c.l) return; const c = make(s, dir, lane, n); if (dir > 0) { const l = limitAt(s).v; if (l) c.v = Math.min(c.v, l / 3.6); } c.d = centre(dir, lane, s); cars.push(c); }
// P: the player, {s, d, v, l, w}. With P.siren on, everyone ahead clears the player's lane and stays out of it; P.want is the speed to clear it for.
export function update(dt, P) {
  const ev = [], own = { s: P.s, v: P.v, l: P.l, me: true }, a0 = clamp(Math.floor((P.d - P.w * 0.42) / LW), 0, 9), a1 = clamp(Math.floor((P.d + P.w * 0.42) / LW), 0, 9), right = cars.filter(c => c.dir > 0).sort((a, b) => a.s - b.s), lanes = [];
  for (const c of right) (lanes[c.lane] = lanes[c.lane] || []).push(c), c.from !== undefined && c.lane !== c.from && c.t < 1.6 && (lanes[c.from] = lanes[c.from] || []).push(c);
  for (const l of a0 === a1 ? [a0] : [a0, a1]) (lanes[l] = lanes[l] || []).push(own);
  const ahead = (l, s, me) => { let b = null; for (const c of lanes[l] || []) if (c !== me && c.s > s && (!b || c.s < b.s)) b = c; return b; }, behind = (l, s, me) => { let b = null; for (const c of lanes[l] || []) if (c !== me && c.s <= s && (!b || c.s > b.s)) b = c; return b; };
  const mine = Math.floor(P.d / LW);
  for (const c of cars) {
    if (c.dir < 0) { let v = c.v0; for (const o of cars) if (o !== c && o.dir < 0 && o.lane === c.lane && o.s < c.s && c.s - o.s < 60 + c.v) v = Math.min(v, o.v + Math.max(0, (c.s - o.s - o.l - 25) * 0.1)); c.v += clamp(v - c.v, -3 * dt, 1.2 * dt); c.s -= c.v * dt; const n = oppLanes(c.s); if (c.lane >= n) c.lane = n - 1; const t = centre(-1, c.lane, c.s) + c.off; c.yaw = clamp((t - c.d) * 0.02, -0.03, 0.03); c.d += clamp(t - c.d, -1.2 * dt, 1.2 * dt); continue; }
    const n = lanesAt(c.s + 70), lim = limitAt(c.s).v, want = Math.min(c.v0, lim ? lim / 3.6 * c.push : 99, Math.sqrt(2.6 / Math.max(1e-5, Math.abs(bend(c.s + 30))))), f = ahead(c.lane, c.s, c), gap = f ? f.s - c.s - (f.l + c.l) / 2 : 999, dv = f ? c.v - f.v : 0, A = c.big ? 0.55 : 1.7, B = 2.4, ss = 4 + Math.max(0, c.v * (c.v0 > 45 ? 0.75 : 1.15) + c.v * dv / (2 * Math.sqrt(A * B)));
    c.a = clamp(A * (1 - (c.v / Math.max(3, want)) ** 4 - (gap < 400 ? (ss / Math.max(1, gap)) ** 2 : 0)), -8.5, A); if (c.hurt > 0) { c.hurt -= dt; c.a = -4; } const hear = P.siren && c.s > P.s - 5 && c.s - P.s < 260 + Math.max(0, P.want - c.v) * 9; let aside = 0;
    if (hear) { // move over: to the right if there is a lane, otherwise to the left
      const free = (l, m) => { const q = ahead(l, c.s, c), b = behind(l, c.s, c); return (!q || q.s - c.s - (q.l + c.l) / 2 > m) && (!b || c.s - b.s - (b.l + c.l) / 2 > m); };
      if (c.lane === mine && n > 1) { const to = c.lane + 1 < n ? c.lane + 1 : c.lane - 1; if (free(to, 2.5)) { c.from = c.lane; c.lane = to; c.t = 0; c.blink = 2.4; c.wait = 1; (lanes[to] = lanes[to] || []).push(c); } else { const q = ahead(to, c.s, c), slot = q && q.s - c.s - (q.l + c.l) / 2 <= 2.5 && q.s - c.s > -2 && q.v > c.v - 1; c.a = slot ? Math.min(c.a, -2.2) : gap > 25 ? Math.max(c.a, 1.6) : c.a; } }
      else { c.wait = Math.max(c.wait, 0.3); aside = c.lane > mine ? 0.35 : -0.35; if (c.lane >= n) c.wait = Math.min(c.wait, 0); }
    }
    c.v = Math.max(0, c.v + c.a * dt); c.s += c.v * dt; c.t = (c.t || 0) + dt; c.wait -= dt; c.blink = Math.max(0, c.blink - dt);
    if (c.wait < 0 && c.t > 2.5) { c.wait = 0.45 + R() * 0.3; const ok = l => { if (l < 0 || l >= n) return false; const q = ahead(l, c.s, c), b = behind(l, c.s, c); return (!q || q.s - c.s - (q.l + c.l) / 2 > 7 + c.v * 0.35 + Math.max(0, c.v - q.v) * 2) && (!b || c.s - b.s - (b.l + c.l) / 2 > 7 + Math.max(0, b.v - c.v) * 3.2 + b.v * 0.25); }, go = l => { c.from = c.lane; c.lane = l; c.t = 0; c.blink = 2.4; };
      if (c.lane >= n) { if (ok(n - 1)) go(n - 1); else c.v *= 0.97; } else if (f && !c.big && f.v < want - 1.6 && gap < c.v * 2.6 + 12 && ok(c.lane - 1)) go(c.lane - 1); else if (f && c.big && n > 1 && c.lane === n - 1 && f.v < c.v0 - 1.2 && gap < 40 && R() < 0.12 && ok(c.lane - 1)) go(c.lane - 1); else if (c.lane < n - 1 && ok(c.lane + 1)) { const q = ahead(c.lane + 1, c.s, c); if (!q || q.v > want - 1 || q.s - c.s > c.v * 5.5 + 25) go(c.lane + 1); } }
    const t = centre(1, Math.min(c.lane, n - 1), c.s) + (aside || c.off), dd = clamp((t - c.d) * (hear ? 1.6 : 0.9), hear ? -2.6 : -1.35, hear ? 2.6 : 1.35); c.d += dd * dt; c.yaw = lerp(c.yaw, dd / Math.max(12, c.v), Math.min(1, dt * 5));
    if (f && f.me && gap < 12 + c.v * 0.65 && want > P.v + 3 && c.lane === 0) { c.near += dt; if (c.near > 3.2) { c.flash = 1.1; c.near = -7; ev.push({ t: 'flash', c }); } } else c.near = Math.max(0, c.near); c.flash = Math.max(0, c.flash - dt);
    const rel = c.s - P.s; if (c.rel !== undefined && c.rel > 0 && rel <= 0 && c.d < P.d - 2 && !P.siren && P.v > 22 && c.v > 17) ev.push({ t: 'right', c }); c.rel = rel; }
  for (let i = cars.length - 1; i >= 0; i--) { const r = cars[i].s - P.s; if (r > 1700 || r < -900 || cars[i].s < 30 || cars[i].s > G.L - 30) cars.splice(i, 1); }
  let up = 0, op = 0; for (const c of cars) c.dir > 0 ? up++ : op++; if (up < 30 * density && R() < dt * 5) spawn(P.s, R() < 0.62 || P.v < 20 ? P.s + 1050 + R() * 600 : P.s - 520 - R() * 300, 1, 400); if (op < 30 * density && R() < dt * 7) spawn(P.s, P.s + 1000 + R() * 680, -1, 400); return ev;
}
