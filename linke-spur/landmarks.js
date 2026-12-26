// Churches, chapels and castles in their true shape, from the official 3D building survey of Bavaria (LoD2, Bayerische
// Vermessungsverwaltung, CC BY 4.0). data/landmarks.json: [kind (1 church, 2 castle), east, north, height above the sea, tallest
// point in dm, name, corners in dm from there, faces [0 wall or 1 roof, triangles]], in metres of the map the roads are drawn on.
import { G, frame, clamp, ground } from './geo.js?v=31';
let data = null, wait = null; const REGION = id => !id.includes('-') && id !== 'ee' && id !== 'er';
export const load = () => wait || (wait = fetch('data/landmarks.json?v=1').then(r => { if (!r.ok) throw new Error('landmarks'); return r.json(); }).then(j => { data = j; }).catch(() => { wait = null; }));
function near() { // the ones beside this road: { s, d, r, q }
  if (G.marks || !data || !REGION(G.id)) return G.marks || []; const out = []; for (const q of data) { let m = 1e18, k = 0; for (let i = 0; i < G.n; i += 16) { const e = (G.px[i] - q[1]) ** 2 + (G.py[i] - q[2]) ** 2; if (e < m) { m = e; k = i; } } if (m > 1.44e6) continue; for (let i = Math.max(0, k - 18); i < Math.min(G.n, k + 19); i++) { const e = (G.px[i] - q[1]) ** 2 + (G.py[i] - q[2]) ** 2; if (e < m) { m = e; k = i; } }
    const s = clamp(k * 5, 1, G.L - 1), f = frame(s), dx = q[1] - f.x, dn = q[2] - f.n, d = dx * f.ty - dn * f.tx; if (Math.abs(Math.hypot(dx, dn) - Math.abs(d)) > 60) continue; let r = 0; for (let i = 0; i < q[6].length; i += 3) r = Math.max(r, Math.hypot(q[6][i], q[6][i + 1]) / 10); out.push({ s, d, r, q }); }
  return G.marks = out;
}
export const names = () => near().map(m => m.q[5]);
export const taken = (s, d) => near().some(m => Math.abs(m.s - s) < m.r + 4 && Math.abs(m.d - d) < m.r + 4 && Math.hypot(m.s - s, m.d - d) < m.r * 0.8); // the plain building the map has there
export function build(ch, B, mark) {
  for (const m of near()) { if (m.s < ch.s0 || m.s >= ch.s1) continue; mark(ch, m.s, m.d, m.r + 3); shape(B, m.q, Math.abs(m.d) < 300 ? Math.min(m.q[3], ground(m.s, m.d) + 0.4) : m.q[3], Math.abs(m.d) > 300 ? 4 : 1.6); }
}
export const all = () => data || [];
export function shape(B, q, base, sink) { // one of them, standing at height base; its walls reach down into the ground
    const [kind, x, n, , top, , P, F] = q, church = kind === 1, wall = church ? [0.74, 0.72, 0.66] : [0.66, 0.62, 0.52], V = i => [x + P[i * 3] / 10, base + P[i * 3 + 2] / 10, -(n + P[i * 3 + 1] / 10)];
    let eave = 0; for (const [roof, T] of F) if (!roof) for (const i of T) eave = Math.max(eave, P[i * 3 + 2] / 10); const tower = top > 160 && church, green = Math.abs(Math.round(x)) % 3 === 0;
    for (const [roof, T] of F) { let mid = null, tall = 0, lo = 0, wide = 0; for (let i = 0; i < T.length; i += 3) { const a = V(T[i]), b = V(T[i + 1]), c = V(T[i + 2]), h = Math.max(a[1], b[1], c[1]) - base; let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      if (roof) { const high = tower && h > top / 10 * 0.62; B.face([a, b, c], high ? green ? [0.17, 0.3, 0.24] : [0.1, 0.09, 0.09] : church ? [0.22, 0.1, 0.065] : [0.24, 0.11, 0.07], [a, b, c].map(q => [q[0] * nz - q[2] * nx, q[1]]), 4); continue; }
      if (mid === null) { lo = 1e9; let hi = -1e9; for (const j of T) { const q = V(j), u = q[0] * nz - q[2] * nx; lo = Math.min(lo, u); hi = Math.max(hi, u); tall = Math.max(tall, q[1] - base); } mid = (lo + hi) / 2; wide = hi - lo; } const bell = tower && tall > eave - 0.6;
      const uv = [a, b, c].map(q => [q[0] * nz - q[2] * nx - mid, bell ? base + eave - q[1] : church ? q[1] - base : base + tall - q[1]]);
      for (const q of [a, b, c]) if (q[1] < base + 0.3) q[1] -= sink; B.face([a, b, c], wall, uv, wide < 2.4 ? 0 : church ? bell ? 6 : 5 : 1); } }
}
