// The real roads, unpacked from data/route.bin (the autobahn) and data/<id>/route.bin (country roads).
// G is the road being driven; use(id) swaps it. On the autobahn everything is measured along the westbound carriageway:
//   s  metres driven from Salzburg, d  metres to the right of its inner (left) lane edge.
// World axes are three.js style: x east, y up, z south, in metres around 47.95 N 12.3 E.
// On a country road d counts from the centre line, so oncoming traffic is at negative d.
import * as Marks from './landmarks.js?v=2';
import * as Hoch from './hochfelln.js?v=13';
import * as Arms from './arms.js?v=7';
import { ROADS } from './roads.js?v=16';
export const G = {}; const roads = {}, wait = {}, fars = {};
export const use = id => { for (const k in G) delete G[k]; return Object.assign(G, roads[id]); }, has = id => !!roads[id], copy = id => ({ ...roads[id] });
export const load = (id, tick) => wait[id] || (wait[id] = open(id, tick).catch(e => { delete wait[id]; throw e; }));
// The A 8 below the bridge of a country road, G.ab = { s, a, drop }: lowered near the bridge to pass under it. The same curve is in the land.
// Seen from the carriageway you came from or are going to (G.ab.via), so that everything beside it stays where it was.
export const below = () => {
  const q = G.ab, id = q && q.free && q.via && roads[q.via] ? q.via : 'a8', A = roads[id]; if (!q || !A) return null; let a = q.a, b = q.b;
  if (id !== 'a8') { const to = s => { const f = frame2(roads.a8, s); let m = 1e18, u = 0; for (let st = 200, from = 0, end = A.n; st >= 1; st = st === 1 ? 0 : Math.max(1, Math.floor(st / 10))) { for (let i = from; i < end; i += st) { const e = (A.px[i] - f.x) ** 2 + (A.py[i] - f.n) ** 2; if (e < m) { m = e; u = i; } } from = Math.max(0, u - st); end = Math.min(A.n, u + st + 1); } return u * 5; }; a = to(a); if (b) b = [to(b[1]), to(b[0])]; }
  let pz = A.pz; if (q.drop) { pz = A.pz.slice(); for (let i = Math.floor((a - 900) / 5); i < (a + 900) / 5; i++) pz[i] -= q.drop * (1 - smooth(50, 520, Math.abs(i * 5 - a))); }
  return { ...A, pz, m0: a, over: q.free ? A.over : A.over.filter(o => Math.abs(o.s - a) > 60), bridges: b ? [...A.bridges.filter(o => o[1] < b[0] - 40 || o[0] > b[1] + 40), b] : A.bridges };
};
const frame2 = (R, s) => { const i = Math.min(R.n - 1, Math.round(s / 5)); return { x: R.px[i], n: R.py[i] }; };
export const borrow = (road, f) => { const own = { ...G }; for (const k in G) delete G[k]; Object.assign(G, road); try { return f(); } finally { for (const k in G) delete G[k]; Object.assign(G, own); } }; // run f with G as another road
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const crd = (a, b, c, d, t) => 0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t);
const unpack = async file => new Uint8Array(await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), text = (raw, n) => JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), size = raw => raw[0] | raw[1] << 8 | raw[2] << 16 | raw[3] << 24;
const fetched = url => (window.Pre && Pre[url]) || fetch(url).then(r => { if (!r.ok) throw new Error('road not found'); return r.blob(); });
// The hills beyond the strip and their picture. Both directions of a section share them, and so do the A 8 and the country roads.
const LANDS = { ee: 'ee', er: 'ee' }; // country roads far from the A 8 that bring their own hills
const region = id => fars[id] || (fars[id] = (async () => { const raw = await unpack(await fetched(`data/${id}/far.bin?v=3`)), n = size(raw), F = text(raw, n), c = F.w * F.h, b = raw.subarray(4 + n), z = new Float32Array(c); for (let j = 0, i = 0; j < F.h; j++) { let v = 0; for (let k = 0; k < F.w; k++, i++) z[i] = (v += (b[i] | b[c + i] << 8) << 16 >> 16) / 4; } return Object.assign(F, { z, id, url: `data/${id}/far.jpg?v=2`, sky: F.tiles && `data/${id}/sky/`, pw: (F.w - 1) * F.step / F.img, ph: (F.h - 1) * F.step / F.img, po: 0 }); })().catch(e => { delete fars[id]; throw e; }));
async function open(id, tick) {
  const ab = id.includes('-'), steady = k => { // drop the odd post that belongs to a crossing road
    let up = 0; for (let i = 1; i < k.length; i++) up += Math.sign(k[i][1] - k[i - 1][1]); const g = k.map(([s, v]) => v - Math.sign(up) * s / 1000); return k.filter((q, i) => { const w = g.slice(Math.max(0, i - 5), i + 6).sort((a, b) => a - b); return Math.abs(g[i] - w[w.length >> 1]) < 1.2; }); }; const land = ab ? 'ab/' + id.replace(/r$/, '') : LANDS[id]; if (!land && id !== 'a8') await load('a8');
  if (LANDS[id] === undefined && !ab && id !== 'a8' && id !== 'ae') await Arms.load(); if (!ab && !LANDS[id]) await Marks.load(); const G = { id, dir: id === 'a8' ? 'data/' : ab ? `data/ab/${id}/` : `data/${id}/`, DM: 20, LW: 3.75 }, [file, hills, more0] = await Promise.all([fetched(id === 'a8' ? 'data/route.bin?v=3' : ab ? `data/ab/${id}/route.bin?v=3` : `data/${id}/route.bin?v=6`), land ? region(land) : null, ab || id === 'a8' || id === 'ae' ? fetched(`${id === 'a8' ? 'data/' : ab ? `data/ab/${id}/` : 'data/ae/'}exits.json?v=1`).then(b => new Response(b).json()).catch(() => null) : null]);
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
  if (more0) { const f = Hoch.file(id); if (f) await fetched(f).then(b => new Response(b).json()).then(H => Hoch.prepare(G, more0, H)).catch(() => {}); beside(G, more0); } if (ROADS[id] && ROADS[id].fuel) forecourt(G, ROADS[id].fuel);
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
  if (!G.rural) for (const [n, k] of G.nose || []) if (k === 'x') for (const b of G.bridges) if (b[0] < n - 90 && b[1] > n - 90 && b[1] < n + 30) b[1] = n - 90; // no bridge railing across an exit
  G.lim = more; if (G.rural) G.lim = G.limit.map(([s, v]) => ({ s, v })); delete G.arrays; roads[id] = G; return G;
}
function round(s, d) { // cut the corners of a coarse line, twice, wherever it turns by more than two degrees
  for (let k = 0; k < 2; k++) { const S = [s[0]], D = [d[0]], n = s.length; for (let i = 1; i < n - 1; i++) { const ax = s[i] - s[i - 1], ay = d[i] - d[i - 1], bx = s[i + 1] - s[i], by = d[i + 1] - d[i], la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; if ((ax * bx + ay * by) / la / lb > 0.9994) { S.push(s[i]); D.push(d[i]); continue; } const u = Math.min(0.25, 14 / la), v = Math.min(0.25, 14 / lb); S.push(s[i] - ax * u, s[i] + bx * v); D.push(d[i] - ay * u, d[i] + by * v); } S.push(s[n - 1]); D.push(d[n - 1]); s = Float32Array.from(S); d = Float32Array.from(D); }
  return [s, d];
}
// The extra lane beside our lanes ends exactly where the slip road leaves (out), and begins where one joins. Where the route file has none, it is added.
function merge(G, r, out) {
  const n = r.s.length, e = out ? 0 : n - 1, s = r.s[e], d = r.d[e], DM = G.DM, mid = x => G.thw[Math.min(G.m - 1, Math.round(x / DM))] + 1.9; if (d < 0 || s < 400 || s > G.L - 400 || Math.abs(d - mid(s)) > 4.9) return; const k = out ? Math.min(n - 1, 6) : Math.max(0, n - 7); if ((out ? r.s[k] - s : s - r.s[k]) < 8 || r.d[k] < d - 0.3 || (r.k === 8 && r.d[k] < d + 0.5)) return;
  for (let i = 0; i < n; i++) { const g = Math.abs(r.s[i] - s); if (g < 60 && r.d[i] > 0 && r.d[i] < d + 12) r.d[i] += (mid(r.s[i]) - d) * (1 - smooth(0, 60, g)); }
  const S = Array.from(r.s), D = Array.from(r.d); if (out) { S.unshift(s - 34); D.unshift(mid(s - 34)); } else { S.push(s + 34); D.push(mid(s + 34)); } r.s = Float32Array.from(S); r.d = Float32Array.from(D); // it starts on the extra lane and covers the end of its line
  const i0 = out ? Math.floor((s + 8) / DM) - 1 : Math.ceil((s - 8) / DM) + 1, dir = out ? -1 : 1, len = Math.round(230 / DM), tap = 60 / DM, old = G.aux; for (let i = i0 - dir, p = old[i0]; i > 0 && i < G.m && old[i] > 0 && old[i] <= p + 0.01; i -= dir) { p = old[i]; old[i] = 0; }
  for (let j = 0; j <= len; j++) { const i = i0 + dir * j; if (i < 1 || i > G.m - 2 || (j > 90 / DM && old[i] > 3)) break; const a = 3.75 * clamp((len - j) / tap, 0, 1); if (a > old[i]) { old[i] = a; G.wR[i] = Math.max(G.wR[i], G.thw[i] + a + 0.7); } }
}
// Where the mapped way passes the pumps at a distance, lead it past them.
function detour(G, e, t, a, D) {
  if (!t || t.d > 130) return; const u = Math.round((t.s - a) / 5), w = (t.z ? t.z[1] : 11) / 2, to = t.d - 2.6; if (u < 22 || u > D.length - 2 || Math.abs(D[u] - t.d) < w + 3) return; const turn = Math.abs(to - D[u]), L = clamp(Math.round(turn * 0.8) + 6, 14, 28), i0 = u - 5, i1 = u + 5; if (i0 - L < 6 || turn / L / 5 > 0.42) return;
  const own = s => { const i = Math.min(G.m - 1, Math.round(s / G.DM)); return G.thw[i] - 1.875; }, wall = G.walls.some(([, W]) => W.some(q => q[1] > 0 && q[0] > a + (i1 - 2) * 5 && q[0] < a + (i1 + L) * 5)); if (i1 + L > D.length) { if (wall) return; while (D.length < i1 + L + 2) D.push(own(a + D.length * 5)); }
  for (let i = i0 - L; i <= i1 + L; i++) D[i] = lerp(D[i], to, smooth(i0 - L, i0, i) * (1 - smooth(i1, i1 + L, i)));
}
// The way through a service area keeps to the slip roads on the ground: at every step it is on one of them, or free where there is
// only paving, and the cheapest row of choices wins. The slip roads it takes are then drawn along it, so their joints are smooth.
function follow(G, e) {
  const D = e.d, n = D.length, DM = G.DM, own = s => at2(G.thw, G, s) + 1.9; if (e.own) {
    const L = G.rib.filter(r => r.k === 6 && r !== e.rib && r.s[r.s.length - 1] > e.s && r.s[0] < e.end), on = (r, s) => { for (let j = 1; j < r.s.length; j++) if ((s >= r.s[j - 1] && s < r.s[j])) return lerp(r.d[j - 1], r.d[j], (s - r.s[j - 1]) / (r.s[j] - r.s[j - 1])); return NaN; };
    const C = [], paved = G.hoch.rim.map(P => P.map(q => q)); for (let i = 0; i < n; i++) { const s = e.s + i * 5, c = [{ d: D[i], r: null, c: Hoch.within(paved, s, D[i]) ? 0.5 : 7 }]; for (const r of L) { const d = on(r, s); if (Math.abs(d - D[i]) < 11) c.push({ d, r, c: Math.abs(d - D[i]) * 0.35 }); } for (const q of c) { q.t = q.c; q.p = null; if (i) { q.t = 1e9; for (const p of C[i - 1]) { const t = p.t + q.c + (p.r === q.r ? 0 : 1 + Math.max(0, Math.abs(p.d - q.d) - 1.5) * 14); if (t < q.t) { q.t = t; q.p = p; } } } } C.push(c); }
    let q = C[n - 1].reduce((a, b) => b.t < a.t ? b : a); const via = []; for (let i = n - 1; i >= 0; i--) { D[i] = q.d; via[i] = q.r; q = q.p; }
    for (let k = 0; k < 10; k++) { const q = D.slice(); for (let i = 1; i < n - 1; i++) D[i] = (q[i - 1] + 2 * q[i] + q[i + 1]) / 4; }
    for (let k = 0; k < 40; k++) { const q = D.slice(); for (let i = n - 32; i < n - 1; i++) D[i] = lerp(q[i], (q[i - 1] + 2 * q[i] + q[i + 1]) / 4, smooth(n - 32, n - 26, i)); } // a long, calm bend onto the extra lane
    for (const r of new Set(via)) if (r) { const a = via.indexOf(r), b = via.lastIndexOf(r), S = [], E = [], s0 = e.s + a * 5, s1 = e.s + b * 5; let done = false; for (let i = 0; i < r.s.length; i++) { if (r.s[i] < s0 - 1 || r.s[i] > s1 + 1) { S.push(r.s[i]); E.push(r.d[i]); } else if (!done) { done = true; for (let k = a; k <= b; k++) { S.push(e.s + k * 5); E.push(D[k]); } } } r.s = Float32Array.from(S); r.d = Float32Array.from(E); }
    e.rib.via = via; }
  for (let i = n - 1; i > n * 0.55; i--) { const s = e.s + i * 5, d = own(s); if (at2(G.aux, G, s) > 2.6 && D[i] < d) D[i] = d; } // it ends on the extra lane; from there the car joins like from any slip road
  if (e.rib.s.length === n) e.rib.d = D;
}
const at2 = (a, G, s) => { const u = clamp(s / G.DM, 0, G.m - 1.001), i = Math.floor(u); return lerp(a[i], a[i + 1], u - i); };
// Slip roads, service areas and petrol stations: see rest.js. They replace the rough ribbons of the route file.
function beside(G, J) {
  const run = a => { let v = 0; return Float32Array.from(a, x => (v += x) / 10); }, near = (s, d) => J.areas.some(e => s > e.x - 150 && s < e.e + 150 && d > 8 && d < 300);
  G.rib = G.rib.filter(r => { const m = r.s.length >> 1; return r.k !== 0 && !(r.k === 2 && r.w < 4 && near(r.s[m], r.d[m])); }); let id = 0; const add = (w, k, s, d) => G.rib.push({ w, k, s, d, id: id++ });
  for (const [w, k, s, d] of J.links) add(w / 10, k, ...round(run(s), run(d))); G.lots = J.lots; G.fuel = J.fuel; G.areas = J.areas;
  const B = G.bld; const solid = (t, i) => { const l = B.l[i] / 20, w = B.w[i] / 20, c = Math.hypot(B.s[i] - t.s, B.d[i] / 10 - t.d); return B.l[i] > 160 && c < (l + w) / 2 + 8; };
  for (const t of J.fuel) if (!t.z) { let a = 0, hit = []; for (let i = 0; i < B.s.length && B.s[i] < t.s + 70; i++) if (B.s[i] > t.s - 70 && Math.abs(B.d[i] / 10 - t.d) < 110) hit.push(i); while (a++ < 14 && Math.abs(t.d) > 45 && hit.some(i => solid(t, i))) t.d -= Math.sign(t.d) * 4; } // out of the big building it stands in
  for (const e of J.areas) if (e.p) { const [a, D] = e.p; if (!e.own) detour(G, e, J.fuel[e.g], a, D); e.s = a; for (let k = 0; k < 4 || (k < 90 && D.some((v, i) => i && Math.abs(v - D[i - 1]) > 2.6)); k++) { const q = D.slice(); for (let i = 1; i < q.length - 1; i++) D[i] = (q[i - 1] + 2 * q[i] + q[i + 1]) / 4; } e.d = Float32Array.from(D); e.end = a + (D.length - 1) * 5; add(5.8, 8, Float32Array.from(D, (v, i) => a + i * 5), e.d); e.rib = G.rib[G.rib.length - 1]; if (e.own) e.rib.own = Hoch.high; }
  for (const r of G.rib) if ((r.k === 6 || r.k === 8) && !r.own) for (const out of [1, 0]) merge(G, r, out);
  for (const e of J.areas) if (e.d) follow(G, e);
  for (const e of J.areas) if (e.d && !e.own) for (const t of G.fuel) { // the way through runs beside the pumps, not over them
    const u = (t.s - e.s) / 5, i = Math.floor(u); if (i < 2 || i > e.d.length - 3) continue; const q = lerp(e.d[i], e.d[i + 1], u - i), w = (t.z ? t.z[1] : 11) / 2; if (Math.abs(q - t.d) < w + 3) { t.a = Math.atan2(-(e.d[i + 2] - e.d[i - 1]), 15); t.d = q + (t.d >= q ? 1 : -1) * 2.6; t.z = [t.z ? t.z[0] : 22, Math.min(15, w * 2)]; } }
  G.open = new Set(); for (const r of G.rib) if (r.k > 5) for (let i = 0; i < r.s.length; i++) { const sd = r.d[i] > 0 ? 1 : -1, W = sd > 0 ? G.wR : G.wL, u = Math.min(G.m - 1, Math.round(r.s[i] / G.DM)), gap = sd * r.d[i] - W[u] - r.w / 2; if (gap > -r.w - 1 && gap < 2.6) for (const q of [-1, 0, 1]) G.open.add(sd * (Math.round(r.s[i] / 10) + q)); } // no crash barrier here
  G.bare = new Set(); for (const e of J.areas) if (e.d) for (let i = 0; i < B.s.length && B.s[i] < e.end; i++) { const u = (B.s[i] - e.s) / 5, k = Math.floor(u); if (k >= 0 && k < e.d.length && Math.abs(B.d[i] / 10 - e.d[k]) < Math.min(B.l[i], B.w[i]) / 20 + 3.2) G.bare.add(i); } // nothing stands on it
  if (G.hoch) for (const i of G.hoch.gone) G.bare.add(i); for (const t of G.fuel) if (!t.own) { const [l] = t.z || [22];  for (let i = 0; i < B.s.length; i++) { if (B.s[i] < t.s - 45) continue; if (B.s[i] > t.s + 45) break; const e = Math.hypot(B.s[i] - t.s, B.d[i] / 10 - t.d); if (e < (t.z ? 5 : 9) + (B.l[i] < l * 13 ? 4 : 0)) G.bare.add(i); else if (e < 42 && B.l[i] / 10 < 60) t.shop = true; } } // our canopy instead of a house, and the real shop where the map has one
}
// Petrol stations on a country road: the way in leaves our lane 30 m before the pumps and is back 30 m after them. On the left it crosses the other lane.
function forecourt(G, list) {
  G.fuel = []; G.lots = []; G.areas = []; G.bare = new Set(); G.open = new Set(); const B = G.bld;
  for (const [x, n, name] of list) {
    let i = 0, b = 1e9; for (let k = 1; k < G.n - 1; k++) { const e = Math.hypot(G.px[k] - x, G.py[k] - n); if (e < b) { b = e; i = k; } } const tx = G.px[i + 1] - G.px[i - 1], ty = G.py[i + 1] - G.py[i - 1], l = Math.hypot(tx, ty), dx = x - G.px[i], dn = n - G.py[i], s = i * 5 + (dx * tx + dn * ty) / l, d = (dx * ty - dn * tx) / l, sd = Math.sign(d), in0 = d - sd * 2.6, own = 1.6, a = s - 38, D = [];
    for (let u = 0; u <= 76; u += 5) D.push(lerp(own, in0, smooth(0, 33, Math.min(u, 76 - u)))); const e = { x: a, e: s + 38, n: name, g: G.fuel.length, s: a, end: a + (D.length - 1) * 5, d: Float32Array.from(D), left: sd < 0 }; G.areas.push(e); G.fuel.push({ s, d, a: 0, n: name, z: [14, 11], shop: true });
    const r = { w: 5.6, k: 8, s: Float32Array.from(D, (v, k) => a + k * 5), d: e.d, id: G.rib.length }; G.rib.push(r); e.rib = r; for (let q = -5; q <= 5; q++) G.open.add(sd * (Math.round(s / 10) + q));
    for (let k = 0; k < B.s.length; k++) { const ds = B.s[k] - s, dd = B.d[k] / 10; if (Math.abs(ds) > 45) continue; const u = clamp((B.s[k] - a) / 5, 0, D.length - 1), way = lerp(D[Math.floor(u)], D[Math.min(D.length - 1, Math.floor(u) + 1)], u % 1); if (Math.hypot(ds, dd - d) < 7.5 || (Math.sign(dd) === sd && Math.abs(dd - way) < Math.min(B.l[k], B.w[k]) / 20 + 3)) G.bare.add(k); }
  }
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
