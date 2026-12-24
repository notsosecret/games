// The other country roads where they leave or cross ours: the road you did not take goes on with its own surface, lines and
// pavements, at its real width. The lines come from data/ways.json (written by arms.py). Heights follow the land of the road
// being driven, and the asphalt between two roads that part is filled with round corners.
import { G, frame, at, ground, cover, limitAt, clamp, lerp, smooth } from './geo.js?v=25';
import * as Rings from './rings.js?v=23';
import * as Cross from './cross.js?v=8';
import { LIGHTS } from './tlights.js?v=1';
const REACH = 520, SIDE = 430, PAVE = 2.1, ROUND = 6; // metres of another road that are drawn, how far to the side, the width of a pavement, the radius of a corner
let ways = null, asked = null; const made = new Map(), CELL = 24, key = (x, n) => Math.floor(x / CELL) * 100003 + Math.floor(n / CELL);
export const load = () => asked || (asked = fetch('data/ways.json?v=1').then(r => r.json()).then(J => { ways = Object.entries(J).map(([id, q]) => unpack(id, q)); }).catch(() => { asked = null; }));
function unpack(id, q) { // every 10 m in the file, every 5 m here
  const sum = a => { const o = new Float64Array(a.length); let v = a[0], g = 0; o[0] = v / 100; for (let i = 1; i < a.length; i++) { g += a[i]; v += g; o[i] = v / 100; } return o; }, fine = a => { const n = a.length, o = new Float64Array(n * 2 - 1); for (let i = 0; i < n; i++) { o[i * 2] = a[i]; if (i < n - 1) { const p = a[Math.max(0, i - 1)], r = a[Math.min(n - 1, i + 2)]; o[i * 2 + 1] = (9 * (a[i] + a[i + 1]) - p - r) / 16; } } return o; };
  const x = fine(sum(q.x)), n = fine(sum(q.y)), z = fine(sum(q.z)), w = new Float32Array(x.length); q.w.forEach(([i, v], k) => w.fill(v, i * 2, k + 1 < q.w.length ? q.w[k + 1][0] * 2 : w.length)); return { id, x, n, z, w, bridges: q.bridges, tunnels: q.tunnels };
}
class Lines { // pieces of road, to ask which one is nearest
  constructor() { this.m = new Map(); }
  add(a, b) { for (let i = Math.floor((Math.min(a.x, b.x)) / CELL); i <= Math.floor(Math.max(a.x, b.x) / CELL); i++) for (let j = Math.floor(Math.min(a.n, b.n) / CELL); j <= Math.floor(Math.max(a.n, b.n) / CELL); j++) { const k = i * 100003 + j; if (!this.m.has(k)) this.m.set(k, []); this.m.get(k).push([a, b]); } }
  near(x, n, not) { // the piece whose edge is nearest, among those within some 24 m
    let best = null; const i0 = Math.floor(x / CELL), j0 = Math.floor(n / CELL); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const q of this.m.get(i * 100003 + j) || []) { const [a, b] = q; if (not && not(a)) continue; const ux = b.x - a.x, un = b.n - a.n, l = ux * ux + un * un || 1, t = clamp(((x - a.x) * ux + (n - a.n) * un) / l, 0, 1), e = Math.hypot(x - a.x - ux * t, n - a.n - un * t), g = e - lerp(a.h, b.h, t); if (!best || g < best.g) best = { g, e, t, a, b, l: Math.sqrt(l) }; } return best;
  }
}
const own = G => { const L = new Lines(); let p = null; for (let s = 0; s < G.L; s += 5) { const f = frame(s), q = { x: f.x, n: f.n, s, h: (at(G.wR, s) + at(G.wL, s)) / 2 }; if (p) L.add(p, q); p = q; } return L; };
function place(p, q) { // s and d of a point, q the last one found
  let b = 1e18, s = q; const e = u => { const f = frame(u); return (f.x - p.x) ** 2 + (f.n - p.n) ** 2; }; for (let u = Math.max(0, q - 700); u <= Math.min(G.L, q + 700); u += 20) { const v = e(u); if (v < b) { b = v; s = u; } } for (const st of [8, 3, 1, 0.4]) for (const u of [s - st, s + st]) { const v = e(clamp(u, 0, G.L - 1)); if (v < b) { b = v; s = clamp(u, 0, G.L - 1); } }
  const f = frame(s); return [s, Math.sign((p.x - f.x) * f.ty - (p.n - f.n) * f.tx) * Math.sqrt(b)];
}
// Works out all pieces of other roads round this one. gw: a point on the land, no(x, n): nothing is drawn there
export function prepare(gw, no) {
  if (!G.rural || !ways || G.id === 'ee' || G.id === 'er') return (G.arms = null); let A = made.get(G.id); if (!A) made.set(G.id, A = plan(gw, no)); G.arms = A; G.open = G.open || new Set(); for (const k of A.open) G.open.add(k); return A;
}
const along = (w, i, m) => { const a = Math.max(0, i - 1), b = Math.min(w.x.length - 1, i + 1), x = w.x[b] - w.x[a], n = w.n[b] - w.n[a]; return Math.abs(x * (m.b.x - m.a.x) + n * (m.b.n - m.a.n)) > 0.94 * Math.hypot(x, n) * m.l; };
function plan(gw, no) {
  const mine = own(G); const wide = new Set(); for (const k of mine.m.keys()) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) wide.add(k + i * 100003 + j); const all = new Lines(), list = [], open = new Set(), soft = new Set(), town = s => { const v = limitAt(s).v; return v > 0 && v <= 50; };
  for (const w of ways) { if (!w.x.some((x, i) => i % 4 === 0 && wide.has(key(x, w.n[i])))) continue;
    const n = w.x.length, hit = new Float64Array(n).fill(-1); let any = false;
    for (let i = 0; i < n; i++) { if (!wide.has(key(w.x[i], w.n[i]))) continue; const q = mine.near(w.x[i], w.n[i]); if (!q || q.e > 3) continue; const s = q.a.s + q.t * 5; if (s < 3 || s > G.L - 3 || Math.abs(frame(s).h - w.z[i]) > 1.7) continue; hit[i] = s; any = true; } if (!any) continue;
    const use = new Int32Array(n).fill(1e6), from = new Int32Array(n).fill(-1); for (const dir of [1, -1]) { let c = -1; for (let i = dir > 0 ? 0 : n - 1; i >= 0 && i < n; i += dir) { if (hit[i] >= 0) c = i; if (c >= 0 && Math.abs(i - c) * 5 < use[i]) { use[i] = Math.abs(i - c) * 5; from[i] = c; } } }
    let run = null; const end = () => { if (run && run.length > 2 && run.some(p => p.e > 0.5)) { run.w = w.id; list.push(run); } run = null; }, under = i => w.tunnels.some(t => i * 5 > t[0] && i * 5 < t[1]);
    for (let i = 0; i < n; i++) {
      if (use[i] > REACH || under(i)) { end(); continue; } const p = { x: w.x[i], n: w.n[i], z: w.z[i], h: w.w[i], c: from[i], far: use[i], u: i * 5, bridge: w.bridges.some(b => i * 5 > b[0] - 3 && i * 5 < b[1] + 3) }, m = mine.near(p.x, p.n); p.e = m ? m.g - p.h : 99;
      const v = run && run.length ? run[run.length - 1] : null, before = v ? v.s : hit[p.c]; [p.s, p.d] = hit[i] >= 0 ? [hit[i], 0] : place(p, before); if (hit[i] >= 0) { const f = frame(p.s); p.d = (p.x - f.x) * f.ty - (p.n - f.n) * f.tx; }
      if (Math.abs(p.d) > SIDE || p.s < 1 || p.s > G.L - 2 || no(p.x, p.n) || G.rings.some(q => Math.hypot(p.x - q.c[0], p.n - q.c[1]) < q.r + 3.5 + 18.5) || Cross.covers([p.x, 0, -p.n]) || m && m.e < 2.2 && along(w, i, m)) { end(); continue; } // the last one: it lies on our own road
      p.rise = frame(hit[p.c]).h - w.z[p.c]; (run = run || []).push(p); }
    end();
  }
 
  // the land at a point beside our road or another one, which lie nearest at a and b. Far below on our own road
  const soil = (x, n, a, b) => { if (a) { if (a.g < 0.25) return -1e9; const s = a.a.s + a.t * 5, f = frame(s); return gw(clamp(s, 1, G.L - 1), Math.sign((x - f.x) * f.ty - (n - f.n) * f.tx) * a.e)[1]; } if (!b) return -1e9; const p = b.a, f = frame(p.s), dx = x - p.x, dn = n - p.n; return gw(clamp(p.s + dx * f.tx + dn * f.ty, 1, G.L - 1), p.d + dx * f.ty - dn * f.tx)[1]; };
  // the same stretch of road is in several drives: keep it once
  const arms = []; list.sort((a, b) => b.length - a.length); for (const r of list) { let run = []; const close = () => { if (run.length > 2) { const id = arms.length; run.forEach((p, i) => { p.id = id; if (i) all.add(run[i - 1], p); }); run.w = r.w; arms.push(run); } run = []; }; const twice = p => { const q = all.near(p.x, p.n); return q && q.e < 0.7; };
    r.forEach((p, i) => { if (!twice(p)) { if (!run.length && i) run.push({ ...r[i - 1] }); run.push(p); } else if (run.length) { run.push({ ...p }); close(); } }); close(); }
 
  for (const r of arms) { const n = r.length; // direction, height, and where it has lines of its own
    r.forEach((p, i) => { const a = r[Math.max(0, i - 1)], b = r[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.n - a.n) || 1; p.tx = (b.x - a.x) / l; p.tn = (b.n - a.n) / l; });
    for (const end of [0, n - 1]) { const c = r[end], o = all.near(c.x, c.n, a => a.id === c.id), g = Math.min(c.e + c.h, o ? o.g : 99); if (g > 0) continue; // it begins on another road: grow out of its edge instead of starting with a corner
      for (let i = 0; i < Math.min(8, n); i++) { const p = r[Math.abs(end - i)], k = Math.min(p.h, Math.max(0.3, 0.1 - g) + i); p.e += p.h - k; p.h = k; } }
    const land = r.map(p => { const f = frame(p.s), dd = p.tn * f.ty + p.tx * f.tx, ds = p.tn * f.tx - p.tx * f.ty; let y = -1e9; for (const k of [-1, 0, 1]) y = Math.max(y, gw(clamp(p.s + ds * p.h * k, 1, G.L - 1), p.d + dd * p.h * k)[1]); p.g = y; return y + 0.12; }), road = r.map(p => frame(p.s).h - 0.03 - (p.id % 5) * 0.006);
    let y = r.map((p, i) => lerp(road[i], Math.max(land[i], Math.min(p.z + p.rise * (1 - smooth(40, 220, p.far)) + 0.02, land[i] + (r.slice(Math.max(0, i - 6), i + 7).some(q => q.bridge) ? 30 : 2))), smooth(0.5, 20, p.e))); for (let k = 0; k < 4; k++) y = y.map((v, i) => i && i < n - 1 ? (y[i - 1] + 2 * v + y[i + 1]) / 4 : v);
    r.forEach((p, i) => { p.y = p.e < 0.5 ? road[i] : Math.max(y[i], land[i] - 0.04); const o = all.near(p.x, p.n, a => a.id === p.id); p.gap = Math.min(p.e, o ? o.g - p.h : 99); p.plain = p.gap < 0.8; p.town = town(p.s);
      p.ye = [-1, 1].map(k => { const x = p.x + p.tn * p.h * k, n = p.n - p.tx * p.h * k, a = mine.near(x, n), b = all.near(x, n, q => q.id >= p.id); let v = p.y; if (b && b.g < 7 && b.a.y !== undefined) v = lerp(lerp(b.a.y, b.b.y, b.t) - 0.008, v, smooth(0, 7, b.g)); if (a && a.g < 7) v = lerp(frame(a.a.s + a.t * 5).h - 0.03 - (p.id % 5) * 0.006, v, smooth(0, 7, a.g)); return v; });
      if (p.e < 3.5) { for (const q of [-1, 0, 1]) open.add(Math.sign(p.d) * (Math.round(p.s / 10) + q)); if (p.e < 2) for (const q of [-1, 0, 1]) soft.add(Math.round(p.s / 5) + q); } });
    const T = (LIGHTS[G.id] || []).filter(q => q[5]); r.forEach((p, i) => { const q = r[i + 1]; if (!q || p.plain === q.plain || Math.min(p.e, q.e) < 2.5 || r.slice(q.plain ? Math.max(0, i - 4) : i + 1, q.plain ? i + 1 : i + 6).some(v => v.plain)) return; const c = frame(p.s); if (T.some(t => { const a = frame((t[0] + t[1]) / 2); return Math.hypot(a.x - p.x, a.n - p.n) < 45; })) (q.plain ? p : q).stop = q.plain ? 1 : -1; }); }
 
  // our own small roads: not where one of these is drawn already
  const cut = (x, n, tx, tn, big) => { const q = all.near(x, n); if (!q) return false; const par = Math.abs((q.b.x - q.a.x) * tx + (q.b.n - q.a.n) * tn) / q.l; return q.g < (par > 0.88 ? big ? 7 : 3 : -0.6); }, keep = [];
  for (const r of G.rib) { if (r.k > 5 || r.mid || r.w < 3 && r.k !== 5) { keep.push(r); continue; } const P = []; for (let i = 0; i < r.s.length; i++) { const f = frame(clamp(r.s[i], 0, G.L - 1)), v = { s: r.s[i], d: r.d[i], x: f.x + f.ty * r.d[i], n: f.n - f.tx * r.d[i] }, a = P[P.length - 1]; if (a) { const l = Math.hypot(v.x - a.x, v.n - a.n), m = all.near((a.x + v.x) / 2, (a.n + v.n) / 2) && l < 90 ? Math.ceil(l / 2) : 1; for (let k = 1; k < m; k++) { const t = k / m; P.push({ s: lerp(a.s, v.s, t), d: lerp(a.d, v.d, t), x: lerp(a.x, v.x, t), n: lerp(a.n, v.n, t), mid: true }); } } P.push(v); }
    let any = false, run = []; const runs = [], stop = () => { if (run.length > 1) runs.push(run); run = []; }; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.n - a.n) || 1; if (cut(p.x, p.n, (b.x - a.x) / l, (b.n - a.n) / l, r.k === 5)) { any = true; stop(); } else run.push(p); }); stop(); if (!any) { keep.push(r); continue; }
    for (const q of runs) { const u = q.filter((p, i) => !p.mid || i === 0 || i === q.length - 1), len = u.reduce((m, p, i) => m + (i ? Math.hypot(p.x - u[i - 1].x, p.n - u[i - 1].n) : 0), 0); const tip = p => { const a = mine.near(p.x, p.n), b = all.near(p.x, p.n); return a && a.g < 2.5 || b && b.g < 2.5; }; if (len > 9 && !(r.k === 5 && len < 60 && tip(u[0]) && tip(u[u.length - 1]))) keep.push({ w: r.w, k: r.k, s: Float32Array.from(u, p => p.s), d: Float32Array.from(u, p => p.d) }); } }
  for (const r of keep) if (r.k < 6 && !r.mid && r.w >= 3 && r.s.length > 1) for (const e of [0, r.s.length - 1]) { // a small road that stops just short of a big one is led up to it
    const P = [e, e ? e - 1 : 1].map(i => { const f = frame(clamp(r.s[i], 0, G.L - 1)); return { x: f.x + f.ty * r.d[i], n: f.n - f.tx * r.d[i] }; }), [p, q] = P, a = mine.near(p.x, p.n), b = all.near(p.x, p.n), m = !b || a && a.g < b.g ? a : b; if (!m || m.g < 0.2 || m.g > 11 || m.g < 0.2) continue; const x = lerp(m.a.x, m.b.x, m.t), n = lerp(m.a.n, m.b.n, m.t), l = Math.hypot(p.x - q.x, p.n - q.n) || 1; if (((p.x - q.x) * (x - p.x) + (p.n - q.n) * (n - p.n)) / l / m.e < 0.5) continue;
    const t = (m.g + 0.5) / m.e, to = place({ x: lerp(p.x, x, t), n: lerp(p.n, n, t) }, r.s[e]), S = Array.from(r.s), D = Array.from(r.d); e ? (S.push(to[0]), D.push(to[1])) : (S.unshift(to[0]), D.unshift(to[1])); r.s = Float32Array.from(S); r.d = Float32Array.from(D); if (!e) break; }
  G.rib.splice(0, G.rib.length, ...keep);
  const small = new Lines(); for (const r of G.rib) if (r.k < 6 && r.w >= 3) { let p = null; for (let i = 0; i < r.s.length; i++) { const f = frame(clamp(r.s[i], 0, G.L - 1)), q = { x: f.x + f.ty * r.d[i], n: f.n - f.tx * r.d[i], h: r.w / 2 }; if (p && Math.hypot(p.x - q.x, p.n - q.n) < 400) small.add(p, q); p = q; } }
  const cs = corners(arms, mine, all, small, town, soil);
  return { arms, all, mine, small, open, soft, corners: cs };
}
// Where two roads part, the narrow strip between them is asphalt too, up to where a circle of 6 m fits in.
function corners(arms, mine, all, small, town, soil) {
  const at0 = []; for (const r of arms) for (const p of r) if (p.gap > -3 && p.gap < 9 && !p.bridge) { const c = at0.find(q => Math.hypot(q.x - p.x, q.n - p.n) < 34); if (c) c.P.push(p); else at0.push({ x: p.x, n: p.n, s: p.s, P: [p] }); }
  const houses = (x, n) => { const a = mine.near(x, n), b = all.near(x, n); if (!a || b && b.g < a.g) { if (!b) return false; const p = b.a, f = frame(p.s), k = Math.sign((x - p.x) * p.tn - (n - p.n) * p.tx) * (p.h + 6); return p.town && cover(p.s + (p.tn * f.tx - p.tx * f.ty) * k, p.d + (p.tn * f.ty + p.tx * f.tx) * k) === 8; } const s = a.a.s + a.t * 5, f = frame(s), k = Math.sign((x - f.x) * f.ty - (n - f.n) * f.tx) * (a.a.h + 6); return town(s) && cover(s, k) === 8; };
  // worked out in small steps, so that the picture never waits for it
  return at0.map(c => ({ s: c.s, make: function* () { const xs = c.P.map(p => p.x), ns = c.P.map(p => p.n), M = 19, x0 = Math.floor(Math.min(...xs)) - M, n0 = Math.floor(Math.min(...ns)) - M, X = Math.ceil(Math.max(...xs)) + M - x0, N = Math.ceil(Math.max(...ns)) + M - n0, W = X + 1, f = new Float32Array(W * (N + 1)), y = new Float32Array(W * (N + 1));
    for (let j = 0; j <= N; j++) { if (j % 10 === 9) yield; for (let i = 0; i <= X; i++) { const x = x0 + i, n = n0 + j, a = mine.near(x, n), b = all.near(x, n), ga = a ? a.g : 50, gb = b ? b.g : 50, k = j * W + i; f[k] = Math.min(ga, gb); if (f[k] > ROUND + 2) continue; const wa = a ? 1 / (Math.max(0, ga) + 0.3) ** 2 : 0, wb = b ? 1 / (Math.max(0, gb) + 0.3) ** 2 : 0, ha = a ? frame(a.a.s + a.t * 5).h : 0, hb = b ? lerp(b.a.y, b.b.y, b.t) : 0; y[k] = (ha * wa + hb * wb) / (wa + wb || 1) - 0.09; } }
    const line = (v, lim) => { const L = []; for (let j = 0; j < N; j++) for (let i = 0; i < X; i++) { const K = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], a = K.map(([x, y]) => v[y * W + x] - lim), o = []; for (let m = 0; m < 4; m++) { const q = (m + 1) % 4; if (a[m] > 0 !== a[q] > 0) { const t = a[m] / (a[m] - a[q]); o.push(lerp(K[m][0], K[q][0], t), lerp(K[m][1], K[q][1], t)); } } for (let m = 0; m + 3 < o.length; m += 4) L.push(o.slice(m, m + 4)); } return L; };
    const far = (L, i, j) => { let b = 1e9; for (const [x, y, u, v] of L) { const p = u - x, q = v - y, l = p * p + q * q || 1, t = clamp(((i - x) * p + (j - y) * q) / l, 0, 1), e = (x + p * t - i) ** 2 + (y + q * t - j) ** 2; if (e < b) b = e; } return Math.sqrt(b); }, rim = line(f, ROUND);
    yield; const g = new Float32Array(f.length); for (let j = 0; j <= N; j++) for (let i = 0; i <= X; i++) { const k = j * W + i; if (f[k] <= 0) { g[k] = 1; continue; } if (f[k] >= ROUND) { g[k] = -1; continue; } g[k] = far(rim, i, j) - ROUND - 0.05; }
    // the rim of the picture knows only half of what is around it, so nothing is drawn there
    const F = []; for (let j = 7; j < N - 7; j++) for (let i = 7; i < X - 7; i++) { const K = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = K.map(([a, b]) => g[b * W + a]), d = K.map(([a, b]) => f[b * W + a]); if (Math.max(...v) <= 0 || Math.max(...d) < -0.7) continue; const o = []; K.forEach((p, m) => { const q = K[(m + 1) % 4], a = v[m], b = v[(m + 1) % 4], P = (r, t, s) => [x0 + lerp(r[0], s[0], t), lerp(y[r[1] * W + r[0]], y[s[1] * W + s[0]], t), n0 + lerp(r[1], s[1], t)]; if (a > 0) o.push(P(p, 0, q)); if (a > 0 !== b > 0) o.push(P(p, a / (a - b), q)); }); if (o.length > 2 && o.every(p => p[1] > -500)) F.push(o); }
    yield; // the pavement round the corner, as wide as along the street
    const P = [], K = [], S = [], v = f.map((q, k) => q >= ROUND ? -1 : Math.max(-q, g[k])), edge = line(v, 0);
    yield; const D = v.map((q, k) => { const i = k % W, j = Math.floor(k / W); if (q > 1.5 || q < -5) return q > 0 ? -9 : 9; const b = far(edge, i, j); return q > 0 ? -b : b; });
    const clip = (Q, lim, sg, line) => { const o = []; Q.forEach((p, m) => { const q = Q[(m + 1) % Q.length], a = (p[3] - lim) * sg, b = (q[3] - lim) * sg; if (a > 0) o.push(p); if (a > 0 !== b > 0) { const t = a / (a - b), r = p.map((x, z) => lerp(x, q[z], t)); o.push(r); line.push(r); } }); return o; };
    for (let j = 7; j < N - 7; j++) for (let i = 7; i < X - 7; i++) { const Q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [x0 + a, y[b * W + a], n0 + b, D[b * W + a]]), d = Q.map(q => q[3]); if (Math.max(...d) <= 0 || Math.min(...d) >= PAVE || Q.some(q => q[1] < -500 || !q[1])) continue; const x = x0 + i + 0.5, n = n0 + j + 0.5, sm = small.near(x, n), side = []; clip(Q, 0.02, 1, side); if (side.length === 2) { const gx = d[1] + d[2] - d[0] - d[3], gn = d[2] + d[3] - d[0] - d[1], l = Math.hypot(gx, gn) || 1; const down = p => { const e = 0.9, X1 = p[0] + gx / l * e, N1 = p[2] + gn / l * e, y1 = soil(X1, N1, mine.near(X1, N1), all.near(X1, N1)), b = y1 < -500 ? 0.3 : clamp(p[1] - y1, 0.2, 5); return [p[0] + gx / l * (0.4 + 1.5 * b), p[1] - b - 0.25, p[2] + gn / l * (0.4 + 1.5 * b)]; }; if (Math.min(...Q.map(([a, , b]) => { const q = mine.near(a, b); return q ? q.g : 9; })) > 0.2) S.push([side[0], side[1], down(side[1]), down(side[0])]); }
      if (sm && sm.g < 0.4 || !houses(x, n)) continue;
      const l0 = [], l1 = [], o = clip(clip(Q, 0.02, 1, l0), PAVE, -1, l1); if (o.length > 2) P.push(o); if (l0.length === 2) K.push([...l0, 0]); if (l1.length === 2) K.push([...l1, 1]); }
    return { F, P, K, S }; } }));
}
// The land is laid in squares of up to 20 m. Those that touch another road or a corner are made of small ones here, so that
// it stays below the asphalt and rises again beside it.
export const within = (s0, s1) => !!G.arms && G.arms.arms.some(r => r.some(p => p.s > s0 - 60 && p.s < s1 + 60));
export function touched(x, n, r) { if (!G.arms) return false; for (const a of G.arms.arms) for (let i = 0; i < a.length; i += 2) { const p = a[i], u = p.x - x, v = p.n - n, l = r + p.h + 17; if (u < l && u > -l && v < l && v > -l && u * u + v * v < l * l) return true; } return false; }
export function level(x, y, n) {
  const a = G.arms.mine.near(x, n), b = G.arms.all.near(x, n), ga = a ? a.g : 99, gb = b ? b.g : 99; if (gb > 12) return y; const ha = a ? frame(a.a.s + a.t * 5).h : 0, k = (x - b.a.x) * b.a.tn - (n - b.a.n) * b.a.tx > 0 ? 1 : 0, hb = lerp(b.a.ye[k], b.b.ye[k], b.t);
  const wa = a && ga < 9 ? 1 / (Math.max(0, ga) + 0.3) ** 2 : 0, wb = 1 / (Math.max(0, gb) + 0.3) ** 2, h = (ha * wa + hb * wb) / (wa + wb), g = ga < ROUND + 1 && gb < ROUND + 1 && ga > 0 ? 0 : Math.max(0, gb - 1); return Math.min(y, h - 0.35 + g * 0.45);
}
export const quiet = s => G.arms && G.arms.soft.has(Math.round(s / 5)); // no edge line across the mouth of another road
export const crosses = (s, d, r) => { if (!G.arms) return false; const f = frame(s), q = G.arms.all.near(f.x + f.ty * d, f.n - f.tx * d); return q && q.g < r; };
export const marks = (s0, s1, f) => { if (G.arms) for (const r of G.arms.arms) for (const p of r) if (p.s > s0 && p.s < s1) f(p.s, p.d, p.h + 3); };
const up = (V, F, c) => { const [a, b, d] = F, ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]); V.face(ny < 0 ? [...F].reverse() : F, c); }, both = (V, F, c) => { V.face(F, c); V.face([...F].reverse(), c); };
const tri = (X, a, b, c) => { const P = X.p, v = (i, k) => P[i * 3 + k]; (v(b, 2) - v(a, 2)) * (v(c, 0) - v(a, 0)) - (v(b, 0) - v(a, 0)) * (v(c, 2) - v(a, 2)) < 0 ? X.i.push(a, c, b) : X.i.push(a, b, c); };
export function build(ch, Buf, M, gw) {
  if (!G.arms || ch.am) return []; const { s0, s1, o } = ch, X = new Buf(o, ['aD', 2], ['aW', 3]), V = new Buf(o), { arms, mine, all, small } = G.arms, here = s => s >= s0 && s < s1, top = [0.24, 0.235, 0.225], kerb = [0.36, 0.355, 0.34], dirt = [0.15, 0.142, 0.12], grass = [0.08, 0.1, 0.036], white = [0.72, 0.72, 0.69], con = [0.42, 0.41, 0.385];
  const off = (p, q, y = 0) => [p.x + p.tn * q, lerp(p.y, p.ye[q < 0 ? 0 : 1], Math.min(1, Math.abs(q) / p.h)) + y, -(p.n - p.tx * q)]; // q metres to the right
  const free = (x, n, id, r) => { const a = mine.near(x, n), b = all.near(x, n, q => q.id === id); return !(a && a.g < r) && !(b && b.g < r); };
  for (const r of arms) for (let i = 1; i < r.length; i++) { const p = r[i - 1], q = r[i]; if (!here(q.s) || Math.hypot(p.x - q.x, p.n - q.n) > 12) continue; const h = [p.h, q.h], W = [-(q.h - 0.35), p.plain || q.plain ? 5 : q.town ? 2 : 0, 0], c = [p, q].map((v, j) => [-1, 0, 1].map(k => { const a = off(v, h[j] * k); return X.v(a[0], a[1], a[2], 0, 1, 0, null, [h[j] * k, v.u], W); })); for (const k of [0, 1]) { tri(X, c[0][k], c[1][k], c[1][k + 1]); tri(X, c[0][k], c[1][k + 1], c[0][k + 1]); }
    for (const k of [-1, 1]) { const m = off(q, k * (q.h + 0.6)), m0 = off(p, k * (p.h + 0.6)); if (!free(m[0], -m[2], q.id, 0.3) || !free(m0[0], -m0[2], p.id, 0.3)) continue;
      if (q.bridge || p.bridge) { both(V, [off(p, k * p.h, 0.16), off(q, k * q.h, 0.16), off(q, k * q.h, -1.1), off(p, k * p.h, -1.1)], con); up(V, [off(p, k * p.h, 0.16), off(q, k * q.h, 0.16), off(q, k * (q.h + 0.5), 0.16), off(p, k * (p.h + 0.5), 0.16)], con); both(V, [off(p, k * (p.h + 0.4), 1), off(q, k * (q.h + 0.4), 1), off(q, k * (q.h + 0.4), 1.1), off(p, k * (p.h + 0.4), 1.1)], con); continue; }
      const foot = v => { const f = frame(v.s), a = v.h + 1.5, S = clamp(v.s + (v.tn * f.tx - v.tx * f.ty) * a * k, 1, G.L - 1), D = v.d + (v.tn * f.ty + v.tx * f.tx) * a * k, y = gw(S, D)[1], b = Math.max(0.2, v.y - y); return off(v, k * (v.h + 0.7 + Math.min(9, 1.5 * b)), -b - 0.3); }, P0 = [off(p, k * (p.h - 0.05), -0.015), off(p, k * (p.h + 0.7), -0.05), foot(p)], Q0 = [off(q, k * (q.h - 0.05), -0.015), off(q, k * (q.h + 0.7), -0.05), foot(q)]; if (free(m[0], -m[2], q.id, 5) && free(m0[0], -m0[2], p.id, 5)) { up(V, [P0[0], Q0[0], Q0[1], P0[1]], dirt); up(V, [P0[1], Q0[1], Q0[2], P0[2]], grass); }
      const walk = v => { const f = frame(v.s), a = v.h + PAVE / 2, S = v.s + (v.tn * f.tx - v.tx * f.ty) * a * k, D = v.d + (v.tn * f.ty + v.tx * f.tx) * a * k, e = off(v, k * a), sm = small.near(e[0], -e[2]); return v.town && cover(v.s + (v.tn * f.tx - v.tx * f.ty) * (v.h + 6) * k, v.d + (v.tn * f.ty + v.tx * f.tx) * (v.h + 6) * k) === 8 && free(e[0], -e[2], v.id, 1.5) && !(sm && sm.g < PAVE / 2 + 0.2); };
      if (walk(p) && walk(q)) { const S = v => [off(v, k * v.h, -0.02), off(v, k * v.h, 0.11), off(v, k * (v.h + 0.14), 0.11), off(v, k * (v.h + PAVE), 0.11), off(v, k * (v.h + PAVE), -0.4)], a = S(p), b = S(q); both(V, [a[0], b[0], b[1], a[1]], kerb); up(V, [a[1], b[1], b[2], a[2]], kerb); up(V, [a[2], b[2], b[3], a[3]], top); both(V, [a[3], b[3], b[4], a[4]], top); } } }
  for (const r of arms) for (const p of r) if (p.stop && here(p.s)) { const k = p.stop, t = (a, b) => { const q = off(p, a, 0.02); return [q[0] + p.tx * b, q[1], q[2] - p.tn * b]; }; up(V, [t(k * 0.12, -0.25), t(k * (p.h - 0.3), -0.25), t(k * (p.h - 0.3), 0.25), t(k * 0.12, 0.25)], white); } // where cars wait at the lights
  return [X.mesh(M.road, false, true), V.mesh(M.flat, false, true)];
}
// One corner at a time, so that no picture has to wait for all of them. 'again': there are more
export function corner(ch, Buf, M) {
  if (!G.arms || ch.am) return null; const { s0, s1, o } = ch, L = G.arms.corners.filter(c => c.s >= s0 && c.s < s1), k0 = ch.corner = (ch.corner || 0) + 1, c = L[k0 - 1]; if (!c) return null;
  if (!c.F) { c.run = c.run || c.make(); const q = c.run.next(); if (!q.done) { ch.corner--; ch.step--; return null; } Object.assign(c, q.value); c.run = null; } const X = new Buf(o, ['aD', 2], ['aW', 3]), V = new Buf(o), top = [0.24, 0.235, 0.225], kerb = [0.36, 0.355, 0.34], f = { ...frame(c.s) };
  for (const F of c.F) { const k = F.map(([x, y, n]) => X.v(x, y, -n, 0, 1, 0, null, [(x - f.x) * f.ty - (n - f.n) * f.tx + 1.6, (x - f.x) * f.tx + (n - f.n) * f.ty], [-3.2, 5, 9])); for (let i = 2; i < k.length; i++) tri(X, k[0], k[i - 1], k[i]); }
  const v = (q, h) => [q[0], q[1] + 0.09 + h, -q[2]]; for (const F of c.S) up(V, F.map(q => [q[0], q[1], -q[2]]), [0.08, 0.1, 0.036]); for (const P of c.P) up(V, P.map(q => v(q, 0.11)), top); for (const [a, b, out] of c.K) both(V, [v(a, out ? -0.4 : -0.06), v(b, out ? -0.4 : -0.06), v(b, 0.112), v(a, 0.112)], out ? top : kerb);
  const m = [X.mesh(M.road, false, true), V.mesh(M.flat, false, true)]; if (k0 < L.length) ch.step--; return m;
}
