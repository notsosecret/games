// Crossings with stop lines on the country roads. The directions of the arms come from OpenStreetMap; how it is painted and
// signed follows a photo of the place.
//   c      centre [east, north]      on: the roads of the game that pass here
//   arms   [direction in degrees (0 = east, 90 = north), length, half width at the crossing, half width at its end, kind]
//          kind: 1 = right of way, 0 = has to stop
//   boards on an arm that has to stop: the yellow signs a driver sees there, top one first, rows as in signs.js
import { G, frame, clamp, lerp, smooth, at } from './geo.js?v=28';
export const CROSSINGS = [
  { on: ['bk', 'kb'], c: [21716.7, -16692.1], arms: [
    [196.2, 25, 3.5, 3.65, 1], [20.2, 30, 3.4, 2.9, 1],
    [84, 26, 3.5, 3.65, 0, [[['Siegsdorf', -1], ['Bad Adelholzen', -1]], [['Grassau', 1], ['Staudach-Egernd.', 1]]]],
    [266.7, 36, 3.1, 2.4, 0, [[['Grassau', -1], ['Staudach-Egernd.', -1]], [['Siegsdorf', 1], ['Bad Adelholzen', 1]]]]] },
];
const RAD = Math.PI / 180, white = [0.72, 0.72, 0.69], stone = [0.33, 0.325, 0.31];
// Letters on a grid 1 wide and 1 high, as strokes
const arc = (x, y, rx, ry, a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * RAD; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry]; });
const LETTERS = {
  S: [[...arc(0.5, 0.74, 0.4, 0.2, 20, 270), ...arc(0.5, 0.28, 0.4, 0.22, 90, -160)]], T: [[[0.02, 0.94], [0.98, 0.94]], [[0.5, 0.94], [0.5, 0]]],
  O: [arc(0.5, 0.5, 0.4, 0.46, 0, 360, 18)], P: [[[0.12, 0], [0.12, 0.95]], [[0.12, 0.94], [0.45, 0.94], ...arc(0.5, 0.71, 0.4, 0.23, 80, -80), [0.45, 0.48], [0.12, 0.48]]],
};
function here() { // the crossings on this road, with the stretch of it they cover
  if (G.cross) return G.cross; G.cross = []; for (const q of CROSSINGS) if (q.on.includes(G.id)) { let b = 1e18, s0 = 0; for (let s = 0; s < G.L; s += 4) { const f = frame(s), e = (f.x - q.c[0]) ** 2 + (f.n - q.c[1]) ** 2; if (e < b) { b = e; s0 = s; } } G.cross.push({ ...q, s: s0 }); } return G.cross;
}
export const plain = s => here().some(q => { if (Math.abs(s - q.s) > 60) return false; const f = frame(s); return Math.hypot(f.x - q.c[0], f.n - q.c[1]) < 24; });
// the crossing brings its own asphalt this far out along every arm
export const covers = v => G.rural && here().some(q => Math.hypot(v[0] - q.c[0], -v[2] - q.c[1]) < 27);
// the land there lies just below it
export const level = t => { for (const q of here()) { const e = Math.hypot(t[0] - q.c[0], -t[2] - q.c[1]); if (e < 60) return Math.min(t[1], frame(q.s).h - 0.32 + Math.max(0, e - 30) * 0.12); } return t[1]; };
export function build(ch, Buf, M, S, gw) {
  const out = []; for (const q of here()) if (q.s >= ch.s0 && q.s < ch.s1) out.push(...one(q, ch, Buf, M, S, gw)); return out;
}
function one(q, ch, Buf, M, S, gw) {
  const o = ch.o, R = new Buf(o, ['aD', 2], ['aW', 3]), W = new Buf(o), St = new Buf(o), [cx, cn] = q.c, line = []; for (let s = q.s - 70; s <= q.s + 70; s += 1) { const f = frame(s); line.push([f.x, f.n, f.h, s, f.tx, f.ty]); }
  const high = (x, n) => { let b = 1e18, k = 0; line.forEach((p, i) => { const e = (p[0] - x) ** 2 + (p[1] - n) ** 2; if (e < b) { b = e; k = i; } }); const p = line[k], e = Math.sqrt(b), s = p[3], d = ((x - p[0]) * p[5] - (n - p[1]) * p[4]), edge = d > 0 ? at(G.wR, s) : at(G.wL, s); return p[2] + 0.03 + (e < edge + 0.3 ? 0 : clamp(gw(clamp(s, 1, G.L - 1), Math.sign(d) * e, 0.16)[1] - p[2] - 0.03, -1.5, 1.5) * smooth(22, 40, Math.hypot(x - q.c[0], n - q.c[1]))); };
  const V = (x, n, up = 0) => [x, high(x, n) + up, -n], A = q.arms.map(([a, len, w0, w1, main, boards]) => ({ a, len, w0, w1, main, boards, u: [Math.cos(a * RAD), Math.sin(a * RAD)] })).sort((a, b) => a.a - b.a), on = (m, x, y) => [cx + m.u[0] * x - m.u[1] * y, cn + m.u[1] * x + m.u[0] * y];
  const up = (B, F, c) => { const [a, b, d] = F, ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]); B.face(ny < 0 ? [...F].reverse() : F, c); };
  const main = A.filter(m => m.main), [e, f] = main, dir = e ? [e.u[0] - f.u[0], e.u[1] - f.u[1]] : [1, 0], dl = Math.hypot(...dir); dir[0] /= dl; dir[1] /= dl;
  // the outline: along one side of an arm, round the corner, and out along the next one
  const rim = [], kerb = [], wide = (m, x) => lerp(m.w0, m.w1, smooth(8, m.len, x));
  A.forEach((m, i) => { const k = A[(i + 1) % A.length], g = ((k.a - m.a + 360) % 360) * RAD, meet = (h0, h1) => (h1 + h0 * Math.cos(g)) / Math.sin(g), x0 = Math.max(1, meet(m.w0, k.w0)), x1 = Math.max(1, meet(k.w0, m.w0)), t = 6.5 / Math.tan(g / 2) + 0.5, N = 9;
    rim.push(on(m, m.len, 0)); const run = []; for (let x = m.len; x > x0 + t + 1; x -= 4) run.push(on(m, x, wide(m, x))); const p = on(m, x0 + t, m.w0), c = on(m, x0, m.w0), z = on(k, x1 + t, -k.w0); for (let j = 0; j <= N; j++) { const v = j / N; run.push([0, 1].map(e => (1 - v) ** 2 * p[e] + 2 * v * (1 - v) * c[e] + v * v * z[e])); } const back = []; for (let x = k.len; x > x1 + t + 1; x -= 4) back.push(on(k, x, -wide(k, x))); run.push(...back.reverse()); rim.push(...run); kerb.push(run); });
  const K = 14, rows = rim.map(p => Array.from({ length: K + 1 }, (_, j) => { const t = j / K, x = cx + (p[0] - cx) * t, n = cn + (p[1] - cn) * t, v = V(x, n); return R.v(v[0], v[1], v[2], 0, 1, 0, null, [1.6 + (x - cx) * dir[1] - (n - cn) * dir[0], (x - cx) * dir[0] + (n - cn) * dir[1]], [-3.2, 4, 9]); }));
  rows.forEach((a, i) => { const b = rows[(i + 1) % rows.length]; for (let j = 0; j < K; j++) R.quad(a[j], a[j + 1], b[j + 1], b[j]); });
  for (let i = 0; i < R.i.length; i += 3) { const [a, b, c] = [R.i[i], R.i[i + 1], R.i[i + 2]], P = R.p, X = (v, r) => P[v * 3 + r]; if ((X(b, 2) - X(a, 2)) * (X(c, 0) - X(a, 0)) - (X(b, 0) - X(a, 0)) * (X(c, 2) - X(a, 2)) < 0) { R.i[i + 1] = c; R.i[i + 2] = b; } }
  for (const run of kerb) for (let i = 1; i < run.length; i++) { const [a, b] = [run[i - 1], run[i]], far = Math.max(...[a, b].map(p => Math.hypot(p[0] - cx, p[1] - cn))); if (far > 23) continue; const wd = p => { const l = Math.hypot(p[0] - cx, p[1] - cn), t = (l + 0.18) / l; return [cx + (p[0] - cx) * t, cn + (p[1] - cn) * t]; }, h = 0.1; up(W, [V(...a, h), V(...b, h), V(...wd(b), h), V(...wd(a), h)], stone); const F = [V(...a), V(...b), V(...b, h), V(...a, h)]; W.face(F, stone); W.face([...F].reverse(), stone); }
  const stroke = (p, r, w) => { const l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, x = -(r[1] - p[1]) / l * w / 2, y = (r[0] - p[0]) / l * w / 2, n = Math.max(1, Math.ceil(l / 3)); for (let i = 0; i < n; i++) { const a = [lerp(p[0], r[0], i / n), lerp(p[1], r[1], i / n)], b = [lerp(p[0], r[0], (i + 1) / n), lerp(p[1], r[1], (i + 1) / n)]; up(W, [V(a[0] + x, a[1] + y, 0.02), V(b[0] + x, b[1] + y, 0.02), V(b[0] - x, b[1] - y, 0.02), V(a[0] - x, a[1] - y, 0.02)], white); } };
  // the road with right of way: its centre line runs through
  for (const m of main) for (let x = 1.5; x < m.len - 3; x += 6) stroke(on(m, x, 0), on(m, x + 3, 0), 0.13);
  const sign = (m, sg, x, y, h, lean = 0) => { const p = on(m, x, y), b = V(...p), g = S.mesh(sg); g.position.set(b[0] - o.x, b[1] + h + sg.h / 2, b[2] - o.z); g.rotation.y = Math.atan2(m.u[0], -m.u[1]) + lean; g.castShadow = true; ch.g.add(g); ch.free.push(g); return b; }, pole = (m, x, y, h) => { const b = V(...on(m, x, y)); St.box(b[0], b[1] - 0.6, b[2], 0.07, h + 0.6, 0.07, 0, [0.42, 0.43, 0.44]); };
  for (const m of A) {
    if (m.main) { sign(m, S.priority(), 17, m.w0 + 1.1, 1.9); pole(m, 17.06, m.w0 + 1.1, 2.7); continue; }
    const reach = y => { const s = Math.abs(dir[0] * m.u[1] - dir[1] * m.u[0]), c = dir[0] * m.u[0] + dir[1] * m.u[1], sg = Math.sign(dir[0] * m.u[1] - dir[1] * m.u[0]); return (main[0].w0 + 0.35 - y * c * sg) / s; }; // how far out the edge of the main road is, y to the side
    const y0 = 0.05, y1 = m.w0 - 0.25, a = on(m, reach(y0) + 0.25, y0), b = on(m, reach(y1) + 0.25, y1); stroke(a, b, 0.5); stroke(on(m, reach(y0), 0), on(m, reach(y0) + 11, 0), 0.13); for (let x = reach(y0) + 17; x < m.len - 4; x += 12) stroke(on(m, x, 0), on(m, x + 3, 0), 0.13);
    const H = 3.6, w = (m.w0 - 0.9) / 4, x0 = Math.max(reach(y0), reach(y1)) + 1.3; [...'STOP'].forEach((t, i) => { for (const l of LETTERS[t]) for (let j = 1; j < l.length; j++) { const at2 = ([lx, ly]) => on(m, x0 + (1 - ly) * H, 0.35 + (i + 0.08 + lx * 0.8) * w); stroke(at2(l[j - 1]), at2(l[j]), 0.15); } });
    const xs = x0 + 0.6, ys = m.w0 + 3.6; sign(m, S.stop(), xs, ys - 1.5, 2.1); pole(m, xs - 0.06, ys - 1.5, 2.9); if (m.boards) { let h = 0.7; for (const rows of [...m.boards].reverse()) { const sg = S.way(rows); sign(m, sg, xs - 1.4, ys + 0.9, h); h += sg.h + 0.05; } for (const d of [-1.1, 1.1]) pole(m, xs - 1.48, ys + 0.9 + d, h); }
  }
  return [R.mesh(M.road, false, true), W.mesh(M.flat, false, true), St.mesh(M.flat, true)];
}
