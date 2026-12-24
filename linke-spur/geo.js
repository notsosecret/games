// The real roads, unpacked from data/route.bin (the autobahn) and data/<id>/route.bin (country roads).
// G is the road being driven; use(id) swaps it. On the autobahn everything is measured along the westbound carriageway:
//   s  metres driven from Salzburg, d  metres to the right of its inner (left) lane edge.
// World axes are three.js style: x east, y up, z south, in metres around 47.95 N 12.3 E.
// On a country road d counts from the centre line, so oncoming traffic is at negative d.
export const G = {}; const roads = {}, wait = {}, fars = {};
export const use = id => { for (const k in G) delete G[k]; return Object.assign(G, roads[id]); }, has = id => !!roads[id], copy = id => ({ ...roads[id] });
export const load = (id, tick) => wait[id] || (wait[id] = open(id, tick).catch(e => { delete wait[id]; throw e; }));
// The A 8 below the bridge of a country road, G.ab = { s, a, drop }: lowered near the bridge to pass under it. The same curve is in the land.
export const below = () => { const q = G.ab, A = roads.a8; if (!q || !A) return null; const pz = A.pz.slice(); for (let i = Math.floor((q.a - 900) / 5); i < (q.a + 900) / 5; i++) pz[i] -= q.drop * (1 - smooth(50, 520, Math.abs(i * 5 - q.a))); return { ...A, pz, walls: [], over: [], power: [] }; };
export const borrow = (road, f) => { const own = { ...G }; for (const k in G) delete G[k]; Object.assign(G, road); try { return f(); } finally { for (const k in G) delete G[k]; Object.assign(G, own); } }; // run f with G as another road
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const crd = (a, b, c, d, t) => 0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t);
const unpack = async file => new Uint8Array(await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), text = (raw, n) => JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), size = raw => raw[0] | raw[1] << 8 | raw[2] << 16 | raw[3] << 24;
const fetched = url => (window.Pre && Pre[url]) || fetch(url).then(r => { if (!r.ok) throw new Error('road not found'); return r.blob(); });
// The hills beyond the strip and their picture. Both directions of a section share them, and so do the A 8 and the country roads.
const LANDS = { ee: 'ee', er: 'ee' }; // country roads far from the A 8 that bring their own hills
const region = id => fars[id] || (fars[id] = (async () => { const raw = await unpack(await fetched(`data/${id}/far.bin?v=2`)), n = size(raw), F = text(raw, n), c = F.w * F.h, b = raw.subarray(4 + n), z = new Float32Array(c); for (let j = 0, i = 0; j < F.h; j++) { let v = 0; for (let k = 0; k < F.w; k++, i++) z[i] = (v += (b[i] | b[c + i] << 8) << 16 >> 16) / 4; } return Object.assign(F, { z, id, url: `data/${id}/far.jpg?v=2`, sky: F.tiles && `data/${id}/sky/`, pw: (F.w - 1) * F.step / F.img, ph: (F.h - 1) * F.step / F.img, po: 0 }); })().catch(e => { delete fars[id]; throw e; }));
async function open(id, tick) {
  const ab = id.includes('-'), steady = k => { // drop the odd post that belongs to a crossing road
    let up = 0; for (let i = 1; i < k.length; i++) up += Math.sign(k[i][1] - k[i - 1][1]); const g = k.map(([s, v]) => v - Math.sign(up) * s / 1000); return k.filter((q, i) => { const w = g.slice(Math.max(0, i - 5), i + 6).sort((a, b) => a - b); return Math.abs(g[i] - w[w.length >> 1]) < 1.2; }); }; const land = ab ? 'ab/' + id.replace(/r$/, '') : LANDS[id]; if (!land && id !== 'a8') await load('a8');
  const G = { id, dir: id === 'a8' ? 'data/' : ab ? `data/ab/${id}/` : `data/${id}/`, DM: 20, LW: 3.75 }, [file, hills] = await Promise.all([fetched(id === 'a8' ? 'data/route.bin?v=2' : ab ? `data/ab/${id}/route.bin?v=2` : `data/${id}/route.bin?v=3`), land ? region(land) : null]);
  const raw = await unpack(file), n = size(raw); Object.assign(G, text(raw, n)); if (ab) G.km = steady(G.km);
  let o = 4 + n; const A = {};
  for (const [k, [t, c]] of Object.entries(G.arrays)) {
    const w = +t[1]; const b = raw.subarray(o, o + c * w); o += c * w;
    if (w === 1) { A[k] = b; continue; }
    const q = w === 2 ? new Int16Array(c) : new Int32Array(c);
    if (w === 2) for (let i = 0; i < c; i++) q[i] = b[i] | b[c + i] << 8; else for (let i = 0; i < c; i++) q[i] = b[i] | b[c + i] << 8 | b[2 * c + i] << 16 | b[3 * c + i] << 24;
    A[k] = q;
  }
  const sum = (a, f, w = 1) => { const q = new Float32Array(a.length); for (let c = 0; c < w; c++) { let v = 0; for (let i = c; i < a.length; i += w) q[i] = (v += a[i]) / f; } return q; };
  const sum2 = a => { const q = new Float64Array(a.length); let v = a[0], g = a[1]; q[0] = v / 100; v += g; q[1] = v / 100; for (let i = 2; i < a.length; i++) { g += a[i]; v += g; q[i] = v / 100; } return q; };
  G.px = sum2(A.px); G.py = sum2(A.py); G.pz = sum2(A.pz); G.n = G.px.length;
  for (const k of ['med', 'thw', 'aux', 'wR', 'wL', 'olw']) G[k] = sum(A[k], 100);
  G.K = G.EO.length; G.hR = sum(A.hR, 20, G.K); G.hL = sum(A.hL, 20, G.K); G.m = G.med.length; G.cov = A.cov;
  G.ts = sum(A.ts, 10); G.td = A.td;
  G.bld = { s: sum(A.bs, 10), d: A.bd, l: A.bl, w: A.bw, a: A.ba, h: A.bh, t: A.bt };
  G.rings = G.rings || []; G.rib = []; for (let i = 0, p = 0; i < A.rn.length; i++) { const c = A.rn[i]; G.rib.push({ w: A.rw[i] / 10, k: A.rk[i], s: Float32Array.from(A.rs.subarray(p, p + c), v => v / 10), d: Float32Array.from(A.rd.subarray(p, p + c), v => v / 10) }); p += c; }
  if (hills) G.far = hills; else if (G.farWin) { // the hills far away are shared, except for a window around this road
    const [a, b, w, q] = G.farWin, B = roads.a8.far, h = B.z.slice(); for (let j = 0, i = 0; j < q; j++) { let v = 0; for (let k = 0; k < w; k++, i++) h[(b + j) * B.w + a + k] = (v += A.far[i]) / 4; } G.far = { ...B, z: h };
  } else { const F = G.far, h = new Float32Array(F.w * F.h); for (let j = 0, i = 0; j < F.h; j++) { let v = 0; for (let k = 0; k < F.w; k++, i++) h[i] = (v += A.far[i]) / 4; } F.z = h; Object.assign(F, { id: 'a8', url: 'data/far.jpg?v=1', sky: 'data/sky/', pw: 3001, ph: 2001, po: 0.5 }); }
  // Limits: join the short leftovers between two signs, and give the electronic signs a value.
  const lim = []; G.limit.forEach(([s, v], i) => {
    const end = i + 1 < G.limit.length ? G.limit[i + 1][0] : G.L; if (end - s < 450 && lim.length) return; const led = v === -2;
    if (led) v = [0, 120, 120, 100][Math.floor(s / 1700) % 4]; const p = lim[lim.length - 1]; if (!p || p.v !== v || (led && !p.led)) lim.push({ s, v, led });
  });
  const more = []; lim.forEach((l, i) => { const end = i + 1 < lim.length ? lim[i + 1].s : G.L; more.push(l); if (l.led) for (let s = l.s + 2600; s < end - 900; s += 2600) more.push({ s, v: [0, 120, 100, 120, 0][Math.floor(s / 2600) % 5], led: true }); });
  const km = []; for (const [s, k] of G.km) { const p = km[km.length - 1]; if (!p || (s - p[0] > 300 && Math.abs(Math.abs(p[1] - k) - (s - p[0]) / 1000) < 0.4)) km.push([s, k]); } G.km = km;
  G.lim = more; if (G.rural) G.lim = G.limit.map(([s, v]) => ({ s, v })); delete G.arrays; roads[id] = G; return G;
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// Repeatable random numbers, so the same place always looks the same.
export const rng = seed => { let a = seed * 2654435761 >>> 0 || 1; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const F = {};
export function frame(s, o = F) { // position, heading and slope of the reference line
  const u = clamp(s / 5, 0, G.n - 1.001), i = Math.floor(u), t = u - i, a = Math.max(0, i - 1), c = i + 1, d = Math.min(G.n - 1, i + 2), X = G.px, Y = G.py, Z = G.pz;
  o.x = cr(X[a], X[i], X[c], X[d], t); o.n = cr(Y[a], Y[i], Y[c], Y[d], t); o.h = cr(Z[a], Z[i], Z[c], Z[d], t);
  let tx = crd(X[a], X[i], X[c], X[d], t), ty = crd(Y[a], Y[i], Y[c], Y[d], t); const l = Math.hypot(tx, ty) || 1; o.grade = crd(Z[a], Z[i], Z[c], Z[d], t) / l; tx /= l; ty /= l; o.tx = tx; o.ty = ty; return o;
}
const f1 = {}, f2 = {};
export function bend(s) { const w = G.rural ? 5 : 12; frame(s - w, f1); frame(s + w, f2); return -(f1.tx * f2.ty - f1.ty * f2.tx) / (2 * w); } // positive bends right
export function at(a, s) { const u = clamp(s / G.DM, 0, G.m - 1.001), i = Math.floor(u); return a[i] + (a[i + 1] - a[i]) * (u - i); }
export function put(s, d, h, out) { const f = frame(s); out.x = f.x + f.ty * d; out.z = -(f.n - f.tx * d); out.y = h === undefined ? f.h : h; return out; }
export function ground(s, d) { // height of the land beside the road
  const u = clamp(s / G.DM, 0, G.m - 1.001), i = Math.floor(u), f = u - i, R = d > 0, w = R ? at(G.wR, s) : at(G.wL, s), e = R ? d - w : -d - w, z = frame(s).h;
  if (e < 0) return z; const E = G.EO, H = R ? G.hR : G.hL, K = G.K; let k = 0; while (k < K - 2 && E[k + 1] < e) k++;
  const g = Math.min(1, (e - E[k]) / (E[k + 1] - E[k])), a = H[i * K + k] * (1 - g) + H[i * K + k + 1] * g, b = H[i * K + K + k] * (1 - g) + H[i * K + K + k + 1] * g; return z + a + (b - a) * f;
}
export const cover = (s, d) => { const i = Math.floor(s / 10), j = Math.floor(d / 10) + 64; return i < 0 || j < 0 || j > 127 || i * 128 >= G.cov.length ? 0 : G.cov[i * 128 + j]; };
export function step(list, s) { let v = list[0]; for (const e of list) { if (e[0] > s) break; v = e; } return v; }
export const lanesAt = s => step(G.lanes, s)[1];
export function limitAt(s) { let v = G.lim[0]; for (const l of G.lim) { if (l.s > s) break; v = l; } return v; }
export function km(s) { // the number on the blue kilometre signs, from the surveyed posts
  const k = G.km; if (k.length < 2) return 0; if (G.id === 'a8' && s < 8900) return 292.3 + s / 1000; if (G.id === 'ae' && s > G.L - 8900) return 292.3 + (G.L - s) / 1000; let i = 0; while (i < k.length - 2 && k[i + 1][0] < s) i++; if (G.id.includes('-')) { const q = Math.abs(k[i + 1][0] - s) < Math.abs(k[i][0] - s) ? k[i + 1] : k[i]; return Math.max(0, q[1] + (G.up || (G.up = Math.sign(k.reduce((u, v, j) => u + (j ? Math.sign(v[1] - k[j - 1][1]) : 0), 0)) || 1)) * (s - q[0]) / 1000); } const a = k[i], b = k[i + 1]; return a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0]);
}
export function latlon(s) { const f = frame(s), i = clamp(Math.round(s / 1000), 0, G.ll.length - 1), g = frame(i * 1000, f1), a = G.ll[i][0], x = f.x + f.ty * 5 - g.x, y = f.n - f.tx * 5 - g.n; return [a + y / 111187, G.ll[i][1] + x / (111320 * Math.cos(a * Math.PI / 180)), (Math.atan2(f.tx, f.ty) * 180 / Math.PI + 360) % 360]; }
