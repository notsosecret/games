// The small live map and the next turn. The map turns with the car; the turn shows once a place is picked on the big map.
import { G, clamp } from './geo.js?v=31';
import { ref } from './roads.js?v=16';
import { street as onStreet } from './streets.js?v=2';
import * as Nav from './nav.js?v=9';
const $ = id => document.getElementById(id), RAD = Math.PI / 180;
const ARROW = { left: 'M19 21V11a3 3 0 0 0-3-3H5M10 3L5 8l5 5', right: 'M5 21V11a3 3 0 0 1 3-3h11M14 3l5 5-5 5', on: 'M12 21V4M6 10l6-6 6 6', exit: 'M7 21v-7l9-9M8.5 4.500H17V13', back: 'M6 21V9a5 5 0 0 1 10 0v7M11.500 12l4.500 4.500 4.500-4.500', ring: 'M12 21v-5M12 16a4.500 4.500 0 1 1 4.200-3M20.500 9l-4 4.300L12.500 10', flag: 'M6 21V4h11l-2 4 2 4H6' };
let cv = null, c = null, wait = 0, plan = null, off = false, W = 0, H = 0, k = 1, drawn = '';
export const extra = { marks: () => [] }; // friends on the map, set by friend.js
export const text = m => m < 950 ? Math.max(10, Math.round(m / (m < 300 ? 10 : 50)) * (m < 300 ? 10 : 50)) + ' m' : (m / 1000).toFixed(1) + ' km';
export function init(open) { cv = $('g-map'); c = cv.getContext('2d'); $('guide').onclick = open; Nav.load().catch(() => { off = true; }); }
const size = () => { const r = cv.parentElement.getBoundingClientRect(); if (!r.width) return false; k = Math.min(2.5, devicePixelRatio || 1); if (Math.round(r.width) !== W || Math.round(r.height) !== H) { W = Math.round(r.width); H = Math.round(r.height); cv.width = W * k; cv.height = H * k; } return true; };
const put = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function turn(s) { // the strip above the map
  const n = plan && plan.next, box = $('g-turn'); box.hidden = !n; if (!n) return; const d = n.m - (s - plan.s); if (drawn !== n.icon) { drawn = n.icon; $('g-arrow').setAttribute('d', ARROW[n.icon]); }
  put('g-dist', text(Math.max(0, d))); const [no, st] = n.end ? ['', n.name] : onStreet(n.id, n.s, Nav.long(n.id)); put('g-street', st || ref(n.id, n.s) || no); box.classList.toggle('soon', d < 250);
}
export function update(s, show, v) { // ten times a second at most
  const el = $('guide'); if (el.hidden === show) el.hidden = !show; if (!show || performance.now() < wait || off || !Nav.loaded() || !size()) return; wait = performance.now() + 90;
  const goal = Nav.target(); if (!goal) plan = null; else if (!plan || plan.id !== G.id || plan.name !== goal.name || s < plan.s || s - plan.s > 60 + v * 1.5 || (plan.next && plan.next.m - (s - plan.s) < 2)) plan = Nav.plan(s); turn(s); paint(s, v);
}
function paint(s, v) {
  const me = Nav.here(s), to = Nav.here(Math.min(G.L - 1, s + 14)), M = Nav.metre(me[1]), a = Math.atan2(to[0] - me[0], -(to[1] - me[1])), top = $('g-turn').hidden ? 0 : 30, span = G.rural ? 330 + v * 9 : 900 + v * 22, z = (H - top) * 0.74 / span, R = (span * 1.3 + W / z / 2) / M, X = W / 2, Y = H - (H - top) * 0.2;
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); const cs = Math.cos(a) * M * z, sn = Math.sin(a) * M * z, at = (x, y) => { x -= me[0]; y -= me[1]; return [X + x * cs + y * sn, Y - x * sn + y * cs]; };
  c.lineJoin = c.lineCap = 'round'; const trace = (p, w, col) => { c.beginPath(); let up = true, last = null; for (let i = 0; i < p.length; i += 2) { const near = Math.abs(p[i] - me[0]) < R && Math.abs(p[i + 1] - me[1]) < R; if (near) { if (up && last) c.moveTo(...last); const q = at(p[i], p[i + 1]); up && !last ? c.moveTo(...q) : c.lineTo(...q); up = false; } else if (!up) { c.lineTo(...at(p[i], p[i + 1])); up = true; } last = at(p[i], p[i + 1]); } c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  const roads = Nav.lines().filter(e => me[0] > e.box[0] - R && me[0] < e.box[2] + R && me[1] > e.box[1] - R && me[1] < e.box[3] + R), w = clamp(8 * z * 2.2, 2.5, 5); for (const e of roads) trace(e.p, w, '#8ea2bd'); // every road of the game nearby
  const own = []; for (let u = Math.max(0, s - 200); u < Math.min(G.L - 1, s + span * 1.4); u += 15) own.push(...Nav.here(u)); trace(own, w + 0.5, '#d7e2f0');
  if (plan) { const t = []; for (let u = s; u < Math.min(plan.end, s + span * 1.4); u += 15) t.push(...Nav.here(u)); trace(t, w + 1.5, '#38a0ff'); for (const p of plan.rest) trace(p, w + 1.5, '#38a0ff'); }
  c.font = '700 11px Schild'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#0a1524'; c.fillStyle = '#fff'; const set = []; for (const t of Nav.towns()) { if (Math.abs(t.x - me[0]) > R || Math.abs(t.y - me[1]) > R) continue; const [x, y] = at(t.x, t.y), h = c.measureText(t.n).width / 2; if (x < h + 3 || x > W - h - 3 || y < top + 12 || y > Y - 14 || set.some(q => Math.abs(q[0] - x) < q[2] + h && Math.abs(q[1] - y) < 13)) continue; set.push([x, y, h]); c.strokeText(t.n, x, y - 5); c.fillText(t.n, x, y - 5); }
  for (const f of extra.marks()) { let [x, y] = at(f.x, f.y); x = clamp(x, 8, W - 8); y = clamp(y, top + 8, H - 8); c.beginPath(); c.arc(x, y, 5.5, 0, 6.3); c.fillStyle = '#ff7a2a'; c.strokeStyle = '#0a1524'; c.lineWidth = 2; c.stroke(); c.fill(); } // friends
  c.beginPath(); c.moveTo(X, Y - 9); c.lineTo(X + 7, Y + 7); c.lineTo(X, Y + 3); c.lineTo(X - 7, Y + 7); c.closePath(); c.fillStyle = '#ffd23c'; c.strokeStyle = '#0a1524'; c.lineWidth = 2; c.stroke(); c.fill();
}
