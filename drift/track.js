// Closed courses built from a handful of control points (metres).
export const HALF = 7;      // half the road width
export const VERGE = 3;     // strip between the road edge and the barrier
const STEP = 2;

export const COURSES = [
  { id: 'dock', name: 'Pier 9', about: 'Wet concrete, floodlights and tight corners', grip: 0.9,
    medals: [5000, 13000, 25000],
    pts: [[-104,-52],[-40,-64],[30,-60],[92,-68],[132,-42],[122,0],[76,12],[48,38],[66,74],[34,102],[-28,92],[-50,50],[-92,36],[-136,14],[-136,-30]] },
  { id: 'maple', name: 'Maple Pass', about: 'Fast, flowing bends in autumn light', grip: 1,
    medals: [6000, 15000, 28000],
    pts: [[-150,-64],[-84,-96],[-20,-78],[36,-104],[104,-96],[146,-50],[118,-4],[62,-10],[14,-28],[-24,2],[2,46],[64,46],[112,78],[84,128],[8,130],[-46,96],[-96,92],[-140,54],[-102,14],[-150,-16]] },
];

function resample(dense) { // evenly spaced points along a closed line
  let len = 0; const at = [0];
  for (let i = 0; i < dense.length; i++) { const q = dense[(i + 1) % dense.length]; len += Math.hypot(q[0] - dense[i][0], q[1] - dense[i][1]); at.push(len); }
  const N = Math.round(len / STEP), ds = len / N, s = [];
  for (let i = 0, j = 0; i < N; i++) {
    const want = i * ds; while (at[j + 1] < want) j++;
    const t = (want - at[j]) / (at[j + 1] - at[j]), a = dense[j], b = dense[(j + 1) % dense.length];
    s.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t });
  }
  return { s, N, ds, len };
}

export function buildCourse(def) {
  const P = def.pts, n = P.length, dense = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      dense.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  const even = resample(dense);
  for (let r = 0; r < 26; r++) { const o = even.s.map(p => [p.x, p.z]), m = o.length; even.s.forEach((p, i) => { const a = o[(i + m - 1) % m], b = o[(i + 1) % m]; p.x = (o[i][0] * 2 + a[0] + b[0]) / 4; p.z = (o[i][1] * 2 + a[1] + b[1]) / 4; }); }
  const { s, N, ds, len } = resample(even.s.map(p => [p.x, p.z]));
  s.forEach((p, i) => { const a = s[(i + N - 1) % N], b = s[(i + 1) % N], l = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.lx = p.tz; p.lz = -p.tx; });
  const raw = s.map((p, i) => { const a = s[(i + N - 1) % N], b = s[(i + 1) % N]; return Math.asin(Math.max(-1, Math.min(1, a.tz * b.tx - a.tx * b.tz))) / (2 * ds); });
  s.forEach((p, i) => { let k = 0; for (let d = -3; d <= 3; d++) k += raw[(i + d + N) % N]; p.k = k / 7; }); // + turns left
  // One clipping point at the tightest spot of each real corner.
  const clips = [];
  for (let i = 0; i < N; i++) {
    const k = Math.abs(s[i].k); if (k < 0.022) continue;
    let top = true; for (let d = -14; d <= 14; d++) if (Math.abs(s[(i + d + N) % N].k) > k || (d < 0 && Math.abs(s[(i + d + N) % N].k) === k)) top = false;
    if (top) { const side = Math.sign(s[i].k); clips.push({ i, side, x: s[i].x + s[i].lx * side * (HALF + 0.6), z: s[i].z + s[i].lz * side * (HALF + 0.6) }); }
  }
  return { def, s, N, ds, len, clips };
}

// Position relative to the course, searching near the last known sample.
export function locate(c, x, z, from, span = 14) {
  let best = 1e9, bi = 0;
  for (let d = -span; d <= span; d++) { const i = (from + d + c.N * 4) % c.N, p = c.s[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; bi = i; } }
  const p = c.s[bi], dx = x - p.x, dz = z - p.z;
  const along = dx * p.tx + dz * p.tz, q = c.s[(bi + (along > 0 ? 1 : c.N - 1)) % c.N], t = Math.min(1, Math.abs(along) / c.ds);
  let lx = p.lx + (q.lx - p.lx) * t, lz = p.lz + (q.lz - p.lz) * t; const l = Math.hypot(lx, lz); lx /= l; lz /= l;
  const ox = p.x + (q.x - p.x) * t, oz = p.z + (q.z - p.z) * t;
  return { i: bi, d: bi * c.ds + along, side: (x - ox) * lx + (z - oz) * lz, lx, lz, p };
}
