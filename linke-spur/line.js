// The racing line. For every road two paths are worked out once: `own` stays in the lane, `all` uses the whole width of our
// lanes (on a country road the other lane too). Each is the path with the least curvature between its edges, and from it follows
// the speed at every point: as fast as the grip allows in each bend, with one braking zone in front of it.
import { T } from './mats.js?v=13';
import { G, frame, at, lanesAt, clamp, lerp, smooth } from './geo.js?v=29';
import * as World from './world.js?v=37';
const SIDE = 1.12, ways = {}; // SIDE: how far the middle of the car stays from the edge
function bends(ds, n) { const g = new Float64Array(n); let a = frame(0), x = a.tx, y = a.ty; for (let i = 0; i < n; i++) { const f = frame(Math.min(G.L, (i + 0.5) * ds)), c = (x * f.ty - y * f.tx), d = x * f.tx + y * f.ty; g[i] = -Math.atan2(c, d) / ds; x = f.tx; y = f.ty; } g[0] = 0; return g; }
function relax(g, lo, hi, d, ds, turns) { // push the path towards the least curvature, one point at a time
  const n = g.length, q = ds * ds, r = new Float64Array(n); for (let i = 1; i < n - 1; i++) r[i] = g[i] + (d[i - 1] - 2 * d[i] + d[i + 1]) / q;
  for (let t = 0; t < turns; t++) for (let k = 2; k < n - 2; k++) { const i = t % 2 ? n - 1 - k : k, v = clamp(d[i] - 1.45 * q * (r[i - 1] - 2 * r[i] + r[i + 1]) / 6, lo[i], hi[i]), e = (v - d[i]) / q; if (e) { d[i] = v; r[i - 1] += e; r[i] -= 2 * e; r[i + 1] += e; } }
}
function path(g, lo, hi, ds) { // from coarse to fine, so long bends are straightened as well
  const n = g.length; let d = null, was = 0; for (const m of [16, 8, 4, 2, 1]) { const c = Math.ceil(n / m) + 1, G1 = new Float64Array(c), L = new Float64Array(c).fill(-99), H = new Float64Array(c).fill(99), D = new Float64Array(c);
    for (let i = 0; i < c; i++) { let s = 0; for (let k = 0; k < m; k++) { const j = Math.min(n - 1, i * m + k - (m >> 1) < 0 ? 0 : i * m + k - (m >> 1)); s += g[j]; L[i] = Math.max(L[i], lo[j]); H[i] = Math.min(H[i], hi[j]); } G1[i] = s / m; if (H[i] < L[i]) H[i] = L[i] = (H[i] + L[i]) / 2; const u = d ? i * m / was : 0, a = Math.min(d ? d.length - 1 : 0, Math.floor(u)), b = d ? Math.min(d.length - 1, a + 1) : 0; D[i] = clamp(d ? lerp(d[a], d[b], u - a) : (L[i] + H[i]) / 2, L[i], H[i]); }
    relax(G1, L, H, D, ds * m, m > 1 ? 160 : 90); d = D; was = m; } return d.subarray(0, n);
}
function plan() {
  const ds = G.rural ? 5 : 10, n = Math.floor(G.L / ds) + 1, g = bends(ds, n), Lo = new Float64Array(n), Hi = new Float64Array(n), lo = new Float64Array(n), hi = new Float64Array(n), W = { id: G.id, ds, n, g, sp: {} };
  for (let i = 0; i < n; i++) { const s = i * ds; if (G.rural) { const two = at(G.olw, s) > 2.6; Hi[i] = hi[i] = G.LW - SIDE + 0.15; lo[i] = SIDE + 0.23; Lo[i] = two ? -G.LW + SIDE - 0.1 : SIDE - 0.1; } else { const k = lanesAt(s) * G.LW; Lo[i] = SIDE; Hi[i] = Math.max(SIDE, Math.min(k, at(G.thw, s) + 0.4) - SIDE); } }
  for (const q of G.rings) for (let i = Math.max(0, Math.floor((q.a - 4) / ds)); i <= Math.min(n - 1, (q.b + 4) / ds); i++) Lo[i] = Hi[i] = lo[i] = hi[i] = G.LW / 2;
  const tidy = d => { const k = new Float64Array(n); for (let i = 1; i < n - 1; i++) k[i] = g[i] / (1 - g[i] * d[i]) + (d[i - 1] - 2 * d[i] + d[i + 1]) / (ds * ds); for (let t = 0; t < 2; t++) { let a = k[0]; for (let i = 1; i < n - 1; i++) { const v = k[i]; k[i] = (a + 2 * v + k[i + 1]) / 4; a = v; } } return { d, k }; };
  W.all = tidy(path(g, Lo, Hi, ds)); W.own = G.rural ? tidy(path(g, lo, hi, ds)) : tidy(new Float64Array(n).fill(G.LW / 2)); if (G.rural) W.mid = tidy(path(g, lo.map((v, i) => Lo[i] === Hi[i] ? Lo[i] : -0.65), lo.map((v, i) => Lo[i] === Hi[i] ? Lo[i] : 0.85), ds)); return W; // mid: between cars that have pulled over on both sides
}
export const way = () => ways[G.id] || (ways[G.id] = plan());
// hold: grip in m/s², df: extra grip per (m/s)², stop: braking in m/s², use: how much of the grip is used
export function speeds(W, hold, df, stop, use, brisk) {
  const key = [hold, df, stop, use, brisk].join(); if (W.sp[key]) return W.sp[key]; const make = k => { const n = W.n, v = new Float32Array(n), q = a => Math.abs(k[a]);
    for (let i = 0; i < n; i++) { const b = q(i), f = use * (G.rural ? 1 - 0.22 * smooth(0.014, 0.03, b) : 1); v[i] = Math.min(4e4, f * hold / Math.max(1e-6, b - f * df)); } // speeds are squared in here
    const left = (i, x) => Math.sqrt(Math.max(0.08, 1 - (x * q(i) / (hold + df * x)) ** 2)); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], v[i + 1] + 2 * W.ds * stop * 0.86 * left(i + 1, v[i + 1])); for (let i = 1; i < n; i++) v[i] = Math.min(v[i], v[i - 1] + 2 * W.ds * brisk * left(i - 1, v[i - 1])); for (let i = 0; i < n; i++) v[i] = Math.sqrt(v[i]); return v; };
  const ks = Object.keys(W.sp); if (ks.length > 5) delete W.sp[ks[0]]; return (W.sp[key] = { all: make(W.all.k), own: make(W.own.k), mid: G.rural ? make(W.mid.k) : null });
}
export const look = (a, W, s) => { const u = clamp(s / W.ds, 0, W.n - 1.001), i = Math.floor(u); return a[i] + (a[i + 1] - a[i]) * (u - i); };
export const lean = (a, W, s) => { const u = clamp(s / W.ds - 0.5, 0, W.n - 2.001), i = Math.floor(u), t = u - i, p = a[i + 1] - a[i], q = a[Math.min(W.n - 1, i + 2)] - a[i + 1]; return (p + (q - p) * t) / W.ds; }; // slope of a at s
// ---- the line on the road: green where you can stay on the gas, red where it is time to brake
const N = 70; let mesh, pos, col;
export function init(scene) { const g = new T.BufferGeometry(), I = []; pos = new T.BufferAttribute(new Float32Array(N * 6), 3); col = new T.BufferAttribute(new Float32Array(N * 8), 4); for (const a of [pos, col]) a.setUsage(T.DynamicDrawUsage); for (let i = 0; i < N * 2 - 2; i += 2) I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); g.setAttribute('position', pos); g.setAttribute('aC', col); g.setIndex(I); mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, vertexShader: 'attribute vec4 aC;varying vec4 c;void main(){c=aC;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 c;void main(){gl_FragColor=c;}' })); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1; scene.add(mesh); }
export function draw(on, P, target, speed, up) { // target(s): where the car will be, speed(s): how fast it may go there, up(s): height above the autobahn
  mesh.visible = on; if (!on) return; const far = clamp(P.v * 4.2, 60, 420), p = pos.array, c = col.array; for (let i = 0; i < N; i++) { const u = i / (N - 1), r = P.l / 2 + 0.6 + far * u ** 1.5, s = Math.min(G.L - 1, P.s + r), f = frame(s), d = lerp(P.d, target(s), smooth(0, 14 + P.v * 0.5, r)), v = speed(s), need = Math.max(0, (P.v * P.v - v * v) / (2 * Math.max(4, r))), w = 0.17 + r * 0.0012, k = smooth(1.2, 4.5, need), m = smooth(4, 8.5, need), a = 0.62 * (1 - u ** 3) * smooth(0, 0.05, u); for (const [j, x] of [[0, d - w], [1, d + w]]) { const o = (i * 2 + j) * 3; p[o] = f.x + f.ty * x - World.origin.x; p[o + 1] = f.h + 0.03 + (up ? up(s) : 0); p[o + 2] = -(f.n - f.tx * x) - World.origin.z; c.set([lerp(0.05, 0.95, k), lerp(0.75, lerp(0.6, 0.05, m), k), lerp(0.25, 0.04, k), a], (i * 2 + j) * 4); } } pos.needsUpdate = col.needsUpdate = true;
}
