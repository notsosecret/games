// The real Caribbean: coast, land height and sea depth from map.png (made by tools/bake.py), plus the way-finding for ships.
export const W = 1154, H = 720, PX = 2, MX = W * PX / 2, MZ = H * PX / 2;
export const sd = new Float32Array(W * H), hi = new Float32Array(W * H), dp = new Float32Array(W * H);
export let canvas; // R coast distance, G land height, B sea depth
export const place = (lat, lon) => ({ x: (lon + 98) * 57 - MX, z: (31.5 - lat) * 60 - MZ });

export async function load(url) {
  const im = new Image(); im.src = url; await im.decode();
  const c = document.createElement('canvas'); c.width = W; c.height = H * 3;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, W, H * 3).data, N = W * H;
  canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const o = canvas.getContext('2d'), id = o.createImageData(W, H);
  for (let i = 0; i < N; i++) {
    const a = d[i * 4], b = d[(i + N) * 4], e = d[(i + 2 * N) * 4];
    sd[i] = (a - 128) / 5; hi[i] = b / 255; dp[i] = e / 255;
    id.data[i * 4] = a; id.data[i * 4 + 1] = b; id.data[i * 4 + 2] = e; id.data[i * 4 + 3] = 255;
  }
  o.putImageData(id, 0, 0); flood();
}
export function at(f, x, z) {
  let u = (x + MX) / PX - 0.5, v = (z + MZ) / PX - 0.5;
  u = u < 0 ? 0 : u > W - 1.001 ? W - 1.001 : u; v = v < 0 ? 0 : v > H - 1.001 ? H - 1.001 : v;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i;
  return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + W] * (1 - a) + f[k + W + 1] * a) * b;
}
/** Distance to the coast: positive on land, negative at sea, capped at about 25. */
export const coast = (x, z) => at(sd, x, z);
export function slope(x, z) { const e = 2, a = coast(x + e, z) - coast(x - e, z), b = coast(x, z + e) - coast(x, z - e), l = Math.hypot(a, b) || 1; return { x: a / l, z: b / l }; }

const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
const ss = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
export const flats = []; // towns stand on level ground: {x, z, r}
export function height(x, z) {
  const s = coast(x, z); if (s <= 0) return Math.max(-3, s * 0.3);
  const n = noise(x * 0.09, z * 0.09) * 0.65 + noise(x * 0.23 + 9, z * 0.23) * 0.35, h = at(hi, x, z);
  let hill = (30 * h ** 1.55 * (0.55 + 0.9 * n) + n * 2.2) * ss(1.5, 11, s);
  for (const f of flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r * 1.9) hill *= 0.06 + 0.94 * ss(f.r * 0.75, f.r * 1.9, d); }
  return Math.min(s * 0.3, 0.75) + hill;
}

/* ---- ways for ships: a coarse grid, A*, then straight lines wherever the water is free ---- */
const C = 4, GW = Math.floor(W * PX / C), GH = Math.floor(H * PX / C), free = new Uint8Array(GW * GH), SAFE = -3.6;
const cx = i => (i + 0.5) * C - MX, cz = j => (j + 0.5) * C - MZ;
const cell = (x, z) => Math.min(GH - 1, Math.max(0, Math.floor((z + MZ) / C))) * GW + Math.min(GW - 1, Math.max(0, Math.floor((x + MX) / C)));
function flood() {
  const p = place(15, -75), q = [cell(p.x, p.z)]; free[q[0]] = 1;
  while (q.length) { const k = q.pop(), i = k % GW, j = (k / GW) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, m = v * GW + u; if (u < 3 || v < 3 || u >= GW - 3 || v >= GH - 3 || free[m]) continue; if (coast(cx(u), cz(v)) < SAFE) { free[m] = 1; q.push(m); } } }
}
export const open = (x, z) => free[cell(x, z)] === 1;
export function nearestOpen(x, z, want = -6) {
  let best, bd = 1e9; const i0 = Math.floor((x + MX) / C), j0 = Math.floor((z + MZ) / C);
  for (let r = 14, j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const u = i0 + i, v = j0 + j; if (u < 0 || v < 0 || u >= GW || v >= GH || !free[v * GW + u]) continue; const X = cx(u), Z = cz(v), d = Math.hypot(X - x, Z - z) + Math.max(0, coast(X, Z) - want) * 3; if (d < bd) { bd = d; best = { x: X, z: Z }; } }
  return best || { x, z };
}
function clear(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 2); for (let i = 1; i < n; i++) { const t = i / n; if (coast(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) > SAFE + 0.3) return false; } return true; }
const cost = new Float32Array(GW * GH), from = new Int32Array(GW * GH), seen = new Int32Array(GW * GH); let run = 0;
export function route(a, b) {
  if (!open(a.x, a.z)) a = nearestOpen(a.x, a.z, -4);
  const s = cell(a.x, a.z), t = cell(b.x, b.z), ti = t % GW, tj = (t / GW) | 0; run++;
  const hk = [], hv = []; // binary heap: keys, cells
  const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
  const pop = () => { const v = hv[0], k = hk.pop(), w = hv.pop(), n = hk.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = w; } return v; };
  const est = k => { const i = Math.abs(k % GW - ti), j = Math.abs(((k / GW) | 0) - tj); return Math.max(i, j) + 0.414 * Math.min(i, j); };
  cost[s] = 0; seen[s] = run; from[s] = -1; push(est(s), s); let ok = false; const done = new Uint8Array(GW * GH);
  while (hk.length) {
    const k = pop(); if (k === t) { ok = true; break; } if (done[k]) continue; done[k] = 1;
    const i = k % GW, j = (k / GW) | 0;
    for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) {
      if (!a2 && !b2) continue; const m = (j + b2) * GW + i + a2; if (!free[m] || (a2 && b2 && (!free[k + a2] || !free[k + b2 * GW]))) continue;
      const near = coast(cx(i + a2), cz(j + b2)), c = cost[k] + (a2 && b2 ? 1.414 : 1) * (near > -8 ? 1.35 : 1);
      if (seen[m] !== run || c < cost[m]) { seen[m] = run; cost[m] = c; from[m] = k; push(c + est(m), m); }
    }
  }
  if (!ok) return { pts: [a, b], len: Math.hypot(a.x - b.x, a.z - b.z), ok };
  const raw = []; for (let k = t; k >= 0; k = from[k]) raw.push({ x: cx(k % GW), z: cz((k / GW) | 0) }); raw.reverse(); raw[0] = { x: a.x, z: a.z }; raw[raw.length - 1] = { x: b.x, z: b.z };
  const pts = [raw[0]]; for (let i = 0; i < raw.length - 1;) { let j = Math.min(raw.length - 1, i + 160); while (j > i + 1 && !clear(raw[i], raw[j])) j -= j - i > 20 ? 6 : 1; if (j <= i) j = i + 1; pts.push(raw[j]); i = j; }
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return { pts, len, ok };
}
