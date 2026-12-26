// Where to? The map that opens during a drive, and the way to the place picked on it.
// The way is worked out over FORKS: from every place where the roads let you choose, to the next one. Lines and lengths of the
// roads come from data/roads.json, so no road has to be downloaded for it. Places are kept in map coordinates (see roadmap.js).
import { G, latlon, clamp } from './geo.js?v=31';
import { ROADS, FORKS, OTHER, ref } from './roads.js?v=16';
import { street as onStreet } from './streets.js?v=2';
import { SECTIONS } from './autobahn.js?v=5';
import { read, roadMap } from './roadmap.js?v=1';
const $ = id => document.getElementById(id), D = Math.PI / 180, X = lon => lon / 360, Y = lat => -Math.log(Math.tan((45 + lat / 2) * D)) / (2 * Math.PI);
export const metre = y => 40075017 * Math.cos(2 * Math.atan(Math.exp(-y * 2 * Math.PI)) - Math.PI / 2); // metres in one unit of the map at this height
let data = null, map = null, L = {}, base = {}; // base: for every road the line it runs on, and whether it runs along it backwards
async function ready() {
  if (data) return; const d = await read({ ROADS, OTHER, SECTIONS }); L = d.J.len; for (const R of [...d.autobahn, ...d.country]) { const l = R.lines[0], p = l.p, c = [0]; for (let i = 2; i < p.length; i += 2) c.push(c[c.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) * metre(p[i + 1])); const e = { p, c, box: l.box, all: c[c.length - 1], R }; base[R.id] = { e, back: false }; const o = OTHER[R.id]; if (o && !base[o]) base[o] = { e, back: true }; } data = d;
}
const len = id => id === G.id ? G.L : L[id];
// ---- the way
const exits = id => (FORKS[id] || []).map(f => ({ f, at: f.at < 0 ? len(id) + f.at : f.at }));
export function way(id, s, goal) { // { m, hops: [{ id, at, f, i, to, s }], legs: [[id, from, to]] } or null
  const best = new Map(), Q = [{ id, s, m: 0, up: null }]; let end = null; const seen = new Set();
  while (Q.length) { let k = 0; for (let i = 1; i < Q.length; i++) if (Q[i].m < Q[k].m) k = i; const n = Q.splice(k, 1)[0]; if (end && n.m >= end.m) break; const key = n.id + '|' + Math.round(n.s); if (seen.has(key)) continue; seen.add(key);
    const g = goal.on[n.id]; if (g !== undefined && g >= n.s) { const m = n.m + g - n.s; if (!end || m < end.m) end = { m, n, g }; }
    if (!len(n.id)) continue; const add = (at, to, s1, f, i) => { const m = n.m + at - n.s + 40, q = to + '|' + Math.round(s1); if (at < n.s || seen.has(q) || best.get(q) <= m) return; best.set(q, m); Q.push({ id: to, s: s1, m, up: n, hop: { id: n.id, at, f, i, to, s: s1 } }); };
    for (const { f, at } of exits(n.id)) f.opts.forEach((o, i) => { if (o.go) add(at, o.go[0], o.go[1] === undefined ? at : o.go[1], f, i); }); const R = ROADS[n.id]; if (R && R.next && R.cut) add(R.cut[1], R.next[0], R.next[1], null, 0); }
  if (!end) return null; const hops = [], legs = []; let to = end.g; for (let n = end.n; n; n = n.up) { legs.unshift([n.id, n.s, to]); if (n.hop) { hops.unshift(n.hop); to = n.hop.at; } } return { m: end.m, hops, legs };
}
// ---- the place
const along = (e, i, t) => e.c[i] + (e.c[i + 1] - e.c[i]) * t;
function nearest(e, x, y) { let b = [1e9, 0, x, y]; const p = e.p; for (let i = 0; i < p.length - 2; i += 2) { const ax = p[i], ay = p[i + 1], dx = p[i + 2] - ax, dy = p[i + 3] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), u = ax + dx * t, v = ay + dy * t, d = Math.hypot(u - x, v - y); if (d < b[0]) b = [d, along(e, i / 2, t), u, v]; } b[0] *= metre(y); return b; }
function place(name, x, y, town) { // on: how far along every road that passes there, about to the nearest 100 m; exact() is right once the road is loaded
  const E = [...new Set(Object.values(base).map(b => b.e))]; let b = null; for (const e of E) { const n = nearest(e, x, y); if (!b || n[0] < b[0]) b = n; } [, , x, y] = b; const on = {}; for (const id in base) { const { e, back } = base[id], n = nearest(e, x, y); if (n[0] > (e.R.kind === 'ab' ? 70 : 25)) continue; const t = n[1] / e.all; on[id] = clamp((back ? 1 - t : t) * len(id), 90, len(id) - 220); }
  const ends = {}; if (town) for (const id in base) { const { e, back } = base[id], first = back ? e.R.goal : e.R.from, last = back ? e.R.from : e.R.goal; if (on[id] !== undefined) continue; if (last === name) on[id] = len(id) - 220; else if (first === name) on[id] = 90; else continue; ends[id] = true; } // every road that begins or ends in that town will do
  return { name, x, y, on, exact: ends };
}
export const here = s => { const [a, b] = latlon(s); return [X(b), Y(a)]; };
function exact(g) { // the same place on the road we are on
  const id = G.id; if (g.on[id] === undefined || g.exact[id]) return; g.exact[id] = true; const s0 = g.on[id], r = Math.max(700, G.L * 0.015); let b = 1e9, q = s0; for (const st of [40, 4]) { const c = q, w = st === 40 ? r : 60; for (let s = Math.max(60, c - w); s <= Math.min(G.L - 60, c + w); s += st) { const [x, y] = here(s), d = Math.hypot(x - g.x, y - g.y); if (d < b) { b = d; q = s; } } } g.on[id] = clamp(q, 90, G.L - 220);
}
// ---- guidance
let goal = null, left = 0, wait = 0, lost = false; export const target = () => goal && { name: goal.name, left, lost };
export const clear = () => { goal = null; };
export function pick(f, s) { // which way to go at this fork; -1 without a goal
  if (!goal) return -1; exact(goal); const w = way(G.id, s, goal), h = w && w.hops[0]; return h && h.f && h.f.at === f.at ? h.i : 0;
}
export function update(dt, s) { // the name of the place once we are there
  if (!goal) return null; exact(goal); const g = goal.on[G.id]; if (g !== undefined && s >= g && s < g + 300) { const n = goal.name; goal = null; return n; } left -= 0; wait -= dt; if (wait <= 0 || goal.road !== G.id) { wait = 2; goal.road = G.id; const w = way(G.id, s, goal); lost = !w; if (w) left = w.m; } return null;
}
// ---- for the small map and the next turn (guide.js)
export const load = ready, loaded = () => !!data, long = id => len(id), lines = () => own || (own = [...new Set(Object.values(base).map(b => b.e))]), towns = () => data.towns; let own = null;
const bear = p => Math.atan2(p[p.length - 2] - p[0], -(p[p.length - 1] - p[1])) * 180 / Math.PI;
export function plan(s) { // { id, s, end, rest: the lines after this road, next: { m, icon, id, s, name } }
  if (!goal || !data) return null; exact(goal); const w = way(G.id, s, goal); if (!w) return null; const out = { id: G.id, name: goal.name, s, end: w.legs[0][2], rest: w.legs.slice(1).map(l => cut(l[0], l[1], Math.min(l[2], l[1] + 6000))).filter(Boolean), next: null }; let m = 0;
  for (let i = 0; i < w.hops.length && !out.next; i++) { const h = w.hops[i], [id, a, b] = w.legs[i]; m += b - a; let j = i + 1; while (j < w.legs.length - 1 && (!base[w.legs[j][0]] || w.legs[j][2] - w.legs[j][1] < 200)) j++; const T = w.legs[j], from = cut(id, Math.max(0, b - 90), b), to = cut(T[0], Math.min(T[1] + 40, len(T[0]) - 130), Math.min(T[1] + 160, len(T[0]))); if (!h.f) continue;
    let icon = 'on'; const x = from && to ? ((bear(to) - bear(from) + 540) % 360) - 180 : 0; if (h.f.exit) icon = 'exit'; else if (Math.abs(x) > 150) icon = 'back'; else if (id === G.id && G.rings.some(q => q.a < b + 60 && q.b > b - 60)) icon = 'ring'; else if (x > 28) icon = 'right'; else if (x < -28) icon = 'left'; else if (onStreet(id, b - 5, len(id)).join() === onStreet(T[0], T[1] + 60, len(T[0])).join()) continue;
    out.next = { m, icon, id: T[0], s: T[1] + 60 }; }
  if (!out.next) out.next = { m: w.m, icon: 'flag', end: true, name: goal.name }; return out;
}
// ---- the map
let chosen = null, act = null, pos = 0; const km = m => m < 950 ? Math.round(m / 50) * 50 + ' m' : m < 9950 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 1000) + ' km';
function cut(id, a, b) { // the piece of a road's line between two places on it
  const q = base[id]; if (!q || !len(id)) return null; const { e, back } = q; let u = a / len(id) * e.all, v = b / len(id) * e.all; if (back) [u, v] = [e.all - v, e.all - u]; const o = [], at = m => { let i = 0; while (i < e.c.length - 2 && e.c[i + 1] < m) i++; const t = clamp((m - e.c[i]) / (e.c[i + 1] - e.c[i] || 1), 0, 1); o.push(e.p[2 * i] + (e.p[2 * i + 2] - e.p[2 * i]) * t, e.p[2 * i + 1] + (e.p[2 * i + 3] - e.p[2 * i + 1]) * t); }; at(u); e.c.forEach((m, i) => { if (m > u && m < v) o.push(e.p[2 * i], e.p[2 * i + 1]); }); at(v); return Float64Array.from(o);
}
const box = P => { const b = [9, 9, -9, -9]; for (const p of P) for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 1]); } const m = 4e-6; return [b[0] - m, b[1] - m, b[2] + m, b[3] + m]; };
const via = w => { const o = []; for (const [id, a, b] of w.legs) for (const s of [a + 1, (a + b) / 2, b - 1]) { const n = ref(id, clamp(s, 0, len(id))); if (n && b - a > 300 && o[o.length - 1] !== n) o.push(n); } return [...new Set(o)].slice(0, 4).join(', '); };
function choose(g) {
  chosen = g; const me = here(pos), w = g && way(G.id, pos, g), o = g && !ROADS[G.id].link && OTHER[G.id], t = o && len(o) ? way(o, clamp(len(o) - pos, 60, len(o) - 60), g) : null, turn = t && (!w || t.m + 3000 < w.m) ? t : null, show = w || turn, P = show ? show.legs.map(l => cut(...l)).filter(Boolean) : [];
  $('goto-n').textContent = g ? g.name : 'Tap a road or a town'; $('goto-t').textContent = !g ? 'The game then takes the right turns and exits for you.' : w ? `${km(w.m)}${via(w) ? ' via ' + via(w) : ''}${turn ? `. If you turn around first, only ${km(turn.m)}.` : ''}` : turn ? `${km(turn.m)} if you turn around first${via(turn) ? ', via ' + via(turn) : ''}` : 'No road in the game leads there from here. You can start a new drive there.';
  $('goto-go').hidden = !w; $('goto-turn').hidden = !turn; $('goto-new').hidden = !g || !!show; $('goto-end').hidden = !goal || (g && g !== goal); if (map) { map.trace = P; const e = P[P.length - 1], back = show && (base[show.legs[show.legs.length - 1][0]] || {}).back, end = e ? back ? [e[0], e[1]] : [e[e.length - 2], e[e.length - 1]] : g && [g.x, g.y]; map.pins = [[...me, 1], ...(end ? [[...end, 0]] : [])]; }
  return P;
}
export function init(a) { // a: { go, turn, start, back }
  act = a; const set = g => { goal = g; wait = 0; lost = false; const w = way(G.id, pos, g); left = w ? w.m : 0; };
  $('goto-go').onclick = () => { if (!chosen) return; set(chosen); act.go(chosen.name); }; $('goto-turn').onclick = () => { set(chosen); act.turn(chosen.name); }; $('goto-new').onclick = () => { const id = Object.keys(chosen.on).sort((p, q) => len(q) - chosen.on[q] - len(p) + chosen.on[p])[0]; clear(); act.start(id, clamp(chosen.on[id], 60, len(id) - 1500)); };
  $('goto-end').onclick = () => { clear(); act.back(); }; $('goto-back').onclick = () => act.back(); $('goto-in').onclick = () => map && map.zoom(1.8); $('goto-out').onclick = () => map && map.zoom(1 / 1.8);
  $('goto-list').onchange = e => { const t = data.towns[+e.target.value]; if (t) see(place(t.n, t.x, t.y, true)); };
}
const see = g => { const P = choose(g); map.size(); map.fit(box(P.length ? P : [[...here(pos), g.x, g.y]])); };
export async function open(s) { // the drive stands still meanwhile
  pos = s; $('goto-n').textContent = 'Loading the map'; $('goto-t').textContent = ''; for (const i of ['go', 'turn', 'new', 'end']) $('goto-' + i).hidden = true;
  try { await ready(); } catch { $('goto-n').textContent = 'The map could not be downloaded'; $('goto-t').textContent = 'Check your connection and open it again.'; return; }
  if (!map) { map = roadMap($('goto-c'), data, (R, p, t) => { $('goto-list').value = t ? data.towns.indexOf(t) : ''; if (t) return choose(place(t.n, t.x, t.y, true)); if (!R || !R.id) return; let n = null, m = 1e9; for (const q of data.towns) { const d = Math.hypot(q.x - p[0], q.y - p[1]); if (d < m) { m = d; n = q; } } const num = R.num || ''; choose(place(m * metre(p[1]) < 900 ? n.n : `${num ? num + ' near' : 'Near'} ${n.n}`, ...p)); }); const S = $('goto-list'); data.towns.map((t, i) => [t.n, i]).sort((a, b) => a[0].localeCompare(b[0], 'de')).forEach(([n, i]) => S.add(new Option(n, i))); }
  map.size(); $('goto-list').value = ''; const me = here(pos), r = 1.1e-4 * (G.rural ? 1 : 5); if (goal) see(goal); else { choose(null); map.fit([me[0] - r, me[1] - r, me[0] + r, me[1] + r]); }
}
