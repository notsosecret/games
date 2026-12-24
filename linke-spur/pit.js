// Driving through a petrol station: the way from the slip road past the pumps and back, as an offset e.d (every 5 m from e.s)
// beside the autobahn. geo.js makes these from exits.json; here are the pace and the height along them.
import { G, frame, clamp, lerp } from './geo.js?v=25';
import { heights } from './rest.js?v=14';
const val = (a, u) => { u = clamp(u, 0, a.length - 1.001); const i = Math.floor(u), t = u - i, p = a[Math.max(0, i - 1)], q = a[i], r = a[i + 1], w = a[Math.min(a.length - 1, i + 2)]; return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - w + t * (3 * (q - r) + w - p))); };
export const line = (e, s) => val(e.d, (s - e.s) / 5);
export const near = (s, ahead) => G.areas && G.areas.find(e => e.d && s > e.s - ahead && s < e.s + 45); // the next way in
export function pace(e, s, grip) { // from the bends of the way, 60 km/h at the pumps, and time to brake for both
  if (e.grip !== grip) { e.grip = grip; const n = e.d.length, X = [], N = []; for (let i = 0; i < n; i++) { const f = frame(e.s + i * 5); X.push(f.x + f.ty * e.d[i]); N.push(f.n - f.tx * e.d[i]); } const v = e.v = new Float32Array(n), gas = G.fuel.filter(t => t.d * (e.left ? -1 : 1) > 0 && t.s > e.s && t.s < e.end);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), m = (a + b) >> 1, ax = X[m] - X[a], ay = N[m] - N[a], bx = X[b] - X[m], by = N[b] - N[m], k = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) / ((Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2 || 1), s = e.s + i * 5; v[i] = clamp(Math.sqrt(grip * 0.55 / Math.max(k, 1e-4)), 7, 80); if (gas.some(t => Math.abs(t.s - s) < 45)) v[i] = Math.min(v[i], 60 / 3.6); else if (Math.abs(e.d[i] - e.d[0]) > 6) v[i] = Math.min(v[i], (e.own && Math.abs(e.d[i]) > 24 ? 70 : 100) / 3.6); }
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 4 * 5)); }
  const u = clamp((s - e.s) / 5, 0, e.v.length - 1.001), i = Math.floor(u); return s > e.end ? 99 : lerp(e.v[i], e.v[i + 1], u - i);
}
export function rise(e, s, gw) { // height above the autobahn beside it
  const r = e.rib, q = heights(r, gw), S = r.s, n = S.length; let i = e.at || 0; while (i < n - 2 && S[i + 1] < s) i++; while (i > 0 && S[i] > s) i--; e.at = i; const t = clamp((s - S[i]) / (S[i + 1] - S[i] || 1), 0, 1); return lerp(q[i][1], q[i + 1][1], t) - frame(s).h;
}
