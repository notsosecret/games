// Roundabouts on the country roads: the ring, its island, and the mouths and splitter islands of every road that meets it.
// G.rings comes from the map data: c centre [east, north], r radius of the lane, z height, a..b the stretch of our road that
// belongs to it, arms [direction, width, 1 = ours], o the path of oncoming traffic, which goes round the other side.
import { G, frame, clamp } from './geo.js?v=22';
const LANE = 3.5, OUT = 21; // half the width of the ring, how far the mouths reach out from it
export const ringAt = (s, pad = 0) => G.rings.find(q => s > q.a - pad && s < q.b + pad);
export const inner = (x, n, pad) => G.rings.some(q => (x - q.c[0]) ** 2 + (n - q.c[1]) ** 2 < (q.r + pad) ** 2);
export function plain(s) { const q = ringAt(s, 5); if (!q) return false; const f = frame(s); return Math.hypot(f.x - q.c[0], f.n - q.c[1]) < q.r + LANE + 15; } // no lane markings here
export function oncoming(q, s, o) { // where a car coming towards us is, somewhere on the other side of the island
  const p = q.o, n = p.length / 2 - 1, u = clamp((q.b - s) / (q.b - q.a), 0, 1) * n, i = Math.min(n - 1, Math.floor(u)), t = u - i, x = p[i * 2], y = p[i * 2 + 1], X = p[i * 2 + 2], Y = p[i * 2 + 3], a = Math.max(0, i - 1), b = Math.min(n, i + 2), hx = p[b * 2] - p[a * 2], hy = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(hx, hy) || 1;
  o.x = x + (X - x) * t; o.n = y + (Y - y) * t; o.h = q.z; o.tx = hx / l; o.ty = hy / l; o.rate = (q.b - q.a) / (n * 2); return o;
}
// The part of our own lane that lies on the ring: s and angle where it comes in and where it leaves. Angles grow the way everyone drives.
export function ours(q) {
  if (q.ours) return q.ours; const A = s => { const f = frame(s), d = G.LW / 2, x = f.x + f.ty * d - q.c[0], n = f.n - f.tx * d - q.c[1]; return [Math.hypot(x, n), Math.atan2(n, x)]; }; let i = null, o = null, m = (q.a + q.b) / 2, best = 1e9;
  for (let s = q.a; s <= q.b; s += 1) { const [r] = A(s); if (r < best) { best = r; m = s; } if (r < q.r + 2.2) { if (i === null) i = s; o = s; } } if (i === null) i = o = m; return (q.ours = { in: i, out: o, ai: A(i)[1], ao: A(o)[1] });
}
export const turn = a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
export function circling(c, o) { const { q, a, r } = c.loop; o.x = q.c[0] + Math.cos(a) * r; o.n = q.c[1] + Math.sin(a) * r; o.h = q.z; o.tx = -Math.sin(a); o.ty = Math.cos(a); o.rate = 1; return o; } // a car on an extra lap
export function build(q, Buf, o, M) {
  const R = new Buf(o, ['aD', 2], ['aW', 3]), W = new Buf(o), L = new Buf(o, ['aG', 4]), Ro = q.r + LANE, Ri = q.r - LANE, [cx, cn] = q.c, white = [0.62, 0.62, 0.59], stone = [0.36, 0.355, 0.34];
  const at = (rad, a, h) => [cx + Math.cos(a) * rad, q.z + h, -(cn + Math.sin(a) * rad)], on = (u, x, y, h) => [cx + u[0] * x - u[1] * y, q.z + h, -(cn + u[1] * x + u[0] * y)];
  const rv = (p, d, s) => R.v(p[0], p[1], p[2], 0, 1, 0, null, [d, s], [-3.2, 4, 9]), up = (B, F, c) => { const [a, b, d] = F, ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]); B.face(ny < 0 ? [...F].reverse() : F, c); };
  const N = Math.round(q.r * 4.4), T = Math.PI * 2;
  for (let i = 0; i <= N; i++) { const a = i / N * T, k = rv(at(Ri - 0.2, a, 0.05), -1.9, a * q.r); rv(at(Ro, a, 0.05), 5.1, a * q.r); if (i) R.quad(k - 2, k - 1, k + 1, k); }
  // grass around it, and the mound in the middle
  const lawn = rows => rows.forEach(([rad, h], j) => { for (let i = 0; i <= N; i++) { const p = at(rad, i / N * T, h), k = L.v(p[0], p[1], p[2], 0, 1, 0, null, [0.5, 0.5, 5, 0]); if (j && i) L.quad(k - N - 2, k - 1, k, k - N - 1); } });
  lawn([[Ri - 0.3, 0.17], [Ri - 2.4, 0.42], [Ri * 0.5, 0.78], [0.01, 0.9]]); lawn([[Ro + 19.5, -0.9], [Ro + 17, -0.16], [Ro - 1, -0.07]]);
  const step = (F, h) => { for (let i = 0; i < F.length; i++) { const a = F[i], b = F[(i + 1) % F.length]; W.face([a, b, [b[0], b[1] - h, b[2]], [a[0], a[1] - h, a[2]]], stone); } };
  for (let i = 0; i < N; i++) { const a = i / N * T, b = (i + 1) / N * T; up(W, [at(Ri, a, 0.17), at(Ri, b, 0.17), at(Ri - 0.32, b, 0.17), at(Ri - 0.32, a, 0.17)], stone); W.face([at(Ri, a, 0), at(Ri, b, 0), at(Ri, b, 0.17), at(Ri, a, 0.17)], stone); up(W, [at(Ri + 0.22, a, 0.065), at(Ri + 0.22, b, 0.065), at(Ri + 0.34, b, 0.065), at(Ri + 0.34, a, 0.065)], white); }
  const arms = q.arms.map(([a, w]) => { const hw = w / 2 + 0.35, f = 11, x = Math.sqrt((Ro + f) ** 2 - (hw + f) ** 2); return { a, w, hw, f, x, open: Math.atan2(hw + f, x) }; }), gap = (a, b) => Math.abs((a - b + 3 * Math.PI) % T - Math.PI);
  for (let i = 0; i < N * 2; i++) { const a = i / N / 2 * T, b = (i + 1) / N / 2 * T, m = (a + b) / 2; if (arms.some(k => gap(((m % T) + T) % T, ((k.a % T) + T) % T) < k.open)) continue; up(W, [at(Ro - 0.34, a, 0.065), at(Ro - 0.34, b, 0.065), at(Ro - 0.22, b, 0.065), at(Ro - 0.22, a, 0.065)], white); }
  for (const m of arms) { const u = [Math.cos(m.a), Math.sin(m.a)], e = [[Ro + OUT, m.hw, -0.2], [Ro + 14, m.hw, 0.02], [m.x, m.hw, 0.035]], K = 9;
    for (let i = 1; i <= K; i++) { const t = i / K * Math.atan2(m.x, m.hw + m.f); e.push([m.x - Math.sin(t) * m.f, m.hw + m.f - Math.cos(t) * m.f, 0.035]); }
    e.forEach(([x, y, h], i) => { const k = rv(on(u, x, y, h), y, x); rv(on(u, x, -y, h), -y, x); if (i) R.quad(k - 2, k - 1, k + 1, k); if (i) for (const g of [1, -1]) { const [X, Y, H] = e[i - 1], dx = x - X, dy = y - Y, l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l, s = Math.abs(ny) > 0.01 && ny > 0 ? -1 : 1; if (i < 2) continue; const w = 0.3, p = (X0, Y0, q0, H0) => on(u, X0 + nx * s * q0, (Y0 + ny * s * q0) * g, H0 + 0.022); up(W, [p(X, Y, w - 0.12, H), p(x, y, w - 0.12, h), p(x, y, w, h), p(X, Y, w, H)], white); } });
    // the splitter island and the give-way line
    if (m.w > 5.5) { const x0 = Ro + 1.5, x1 = Ro + 11.5, F = [[x0, 1.0], [x0 + 0.5, 1.2], [x0 + 4, 0.5], [x1 - 0.6, 0.34], [x1, 0.15]], top = [...F.map(([x, y]) => on(u, x, y, 0.16)), ...F.reverse().map(([x, y]) => on(u, x, -y, 0.16))]; W.face(top, stone); W.face([...top].reverse(), stone); step(top, 0.2); }
    for (let y = m.w > 5.5 ? 1.35 : 0.35; y < m.hw + 0.9; y += 0.75) { const a0 = m.a + Math.asin(y / Ro), a1 = m.a + Math.asin((y + 0.5) / Ro); up(W, [at(Ro + 0.05, a0, 0.066), at(Ro + 0.05, a1, 0.066), at(Ro + 0.4, a1, 0.066), at(Ro + 0.4, a0, 0.066)], white); } }
  for (const m of arms) { const u = [Math.cos(m.a), Math.sin(m.a)], x = Ri - 1.3, h0 = 0.75, h1 = 1.25; // red and white arrows facing each entry
    for (const y0 of [-1.0, -0.3, 0.4]) { const F = (y, h) => on(u, x, y0 + y, h), G4 = (P, c) => { W.face(P, c); }; G4([F(0, h0), F(0.6, h0), F(0.6, h1), F(0, h1)], [0.42, 0.012, 0.016]); const V = (y, h) => on(u, x + 0.02, y0 + y, h), hm = (h0 + h1) / 2; for (const t of [0.04, 0.32]) { G4([V(t, h0), V(t + 0.12, h0), V(t + 0.24, hm), V(t + 0.12, hm)], white); G4([V(t + 0.12, hm), V(t + 0.24, hm), V(t + 0.12, h1), V(t, h1)], white); } } }
  for (let i = 0; i < R.i.length; i += 3) { const [a, b, c] = [R.i[i], R.i[i + 1], R.i[i + 2]], P = R.p, X = (v, r) => P[v * 3 + r]; if ((X(b, 2) - X(a, 2)) * (X(c, 0) - X(a, 0)) - (X(b, 0) - X(a, 0)) * (X(c, 2) - X(a, 2)) < 0) { R.i[i + 1] = c; R.i[i + 2] = b; } }
  for (let i = 0; i < L.i.length; i += 3) { const [a, b, c] = [L.i[i], L.i[i + 1], L.i[i + 2]], P = L.p, X = (v, r) => P[v * 3 + r]; if ((X(b, 2) - X(a, 2)) * (X(c, 0) - X(a, 0)) - (X(b, 0) - X(a, 0)) * (X(c, 2) - X(a, 2)) < 0) { L.i[i + 1] = c; L.i[i + 2] = b; } }
  return [L.mesh(M.land[0], false, true), R.mesh(M.road, false, true), W.mesh(M.flat, false, true)];
}
