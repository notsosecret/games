// Time trials against your own best drive, and challenges: deliver on time, no fines, get away from the police.
// main.js calls start, hold, step, draw; a course that is over comes back as a result for the last screen.
import { T, U } from './mats.js?v=12';
import { G, frame, bend, lanesAt, clamp, lerp } from './geo.js?v=28';
import { extra, spectre, glows } from './cars.js?v=34';
import * as Tr from './traffic.js?v=38';
import * as Snd from './audio.js?v=13';
export const TRIALS = [
  { id: 't-sk', name: 'Schleching to Kössen', road: 'ks', from: 18160, to: 24620 },
  { id: 't-ks', name: 'Kössen to Schleching', road: 'rs', from: 420, to: 7300 },
  { id: 't-gk', name: 'Grabenstätt to Kössen', road: 'ks', from: 700, to: 24620 },
  { id: 't-rw', name: 'Reit im Winkl pass', road: 'kw', from: 13400, to: 23700 },
  { id: 't-be', name: 'Prien to Eggstätt', road: 'be', from: 3000, to: 14100 },
  { id: 't-ee', name: 'Ertvelde to Eeklo', road: 'ee', from: 500, to: 11600 },
  { id: 't-a8', name: 'Chiemsee sprint, A 8', road: 'a8', from: 39000, to: 60000 },
];
export const TASKS = [
  { id: 'c-pizza', kind: 'deliver', name: 'Hot pizza for Schleching', road: 'rs', from: 420, to: 7300, time: 320, say: 'The pizza has to be in Schleching while it is hot.', done: 'The pizza is still hot.', late: 'The pizza was cold.' },
  { id: 'c-doctor', kind: 'deliver', name: 'Medicine for Reit im Winkl', road: 'kw', from: 11700, to: 24000, time: 570, say: 'The pharmacy in Marquartstein sends you up the pass.', done: 'The medicine arrived in time.', late: 'The medicine came too late.' },
  { id: 'c-flight', kind: 'deliver', name: 'Catch the plane in Munich', road: 'a8', from: 61500, to: 118000, time: 1380, say: 'From Bernau towards Munich. Boarding closes soon.', done: 'You made the flight.', late: 'The gate had closed.' },
  { id: 'c-clean', kind: 'clean', name: 'Grabenstätt to Kössen without a fine', road: 'ks', from: 700, to: 24620, time: 1320, say: 'No speed cameras, no red lights, no crash.', done: 'Not a single fine.', late: 'Clean, but too slow.' },
  { id: 'c-clean8', kind: 'clean', name: 'Bergen to Rosenheim without a fine', road: 'a8', from: 39000, to: 77000, time: 1140, say: 'No fines, no crash, and no dawdling.', done: 'Not a single fine.', late: 'Clean, but too slow.' },
  { id: 'c-police', kind: 'police', name: 'Escape the police to Austria', road: 'ks', from: 11900, to: 22935, say: 'Reach the border before they stop you.', done: 'You are across the border. They had to turn back.', caught: 'They have your licence now.' },
  { id: 'c-police8', kind: 'police', name: 'Police chase on the A 8', road: 'a8', from: 45500, to: 68000, say: 'Stay ahead of them until they give up.', done: 'They gave up.', caught: 'They have your licence now.' },
];
const V = new T.Vector3(), all = [...TRIALS, ...TASKS]; export const find = id => all.find(c => c.id === id);
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, fine = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
export let now = null; let store, scene, tape = [], best = null, ghost, cop, wait = 0, told = 0, next = 0, chip, lamps;
export function init(o) { ({ store, scene } = o); chip = document.getElementById('m-chip'); }
export const record = c => store.get('trial-' + c.id, null), wins = () => store.get('won', {});
export const free = () => !!now && (!now.kind || now.kind === 'police'); // nobody writes tickets here
export const dens = d => now && !now.kind ? 0 : now && now.kind === 'police' ? Math.min(d, G.rural ? 0.5 : 0.3) : d;
export function stop() { now = null; if (ghost) ghost.visible = false; if (cop) cop.g.visible = false; if (chip) chip.hidden = true; document.body.classList.remove('course'); }
export function start(c, P) {
  now = c; wait = 3.6; told = 4; tape = []; next = 0; best = c.kind ? null : record(c); document.body.classList.add('course'); chip.hidden = false; chip.className = ''; chip.textContent = ''; P.v = 0;
  if (best && !ghost) { ghost = spectre(); scene.add(ghost); } if (ghost) ghost.visible = false; if (cop) cop.g.visible = false;
  if (c.kind === 'police') { if (!cop) cop = patrol(); Object.assign(cop, { s: c.from - 170, d: P.d, v: 0, near: 0, lost: 0, d: P.d, yaw: 0 }); cop.g.visible = true; }
}
export function hold(dt, P, say) { // three, two, one: true while the car has to stand
  if (!now || wait <= 0) return false; wait -= dt; const n = Math.ceil(wait - 0.6); P.v = 0; if (n < told && n >= 0) { told = n; if (n) { say(String(n), 'big', 900); Snd.tone(520, 0.16, 'square', 0.07); } else { say('Go', 'big', 900); Snd.tone(1040, 0.4, 'square', 0.08); } } if (n <= 0) wait = 0; return wait > 0;
}
const when = s => { // how long the best drive took to get here
  const p = best.p; let a = 0, b = p.length / 3 - 1; if (s >= p[b * 3 + 1]) return p[b * 3]; while (b - a > 1) { const m = a + b >> 1; p[m * 3 + 1] <= s ? a = m : b = m; } return lerp(p[a * 3], p[b * 3], clamp((s - p[a * 3 + 1]) / (p[b * 3 + 1] - p[a * 3 + 1] || 1), 0, 1)) ; };
const where = t => { const p = best.p; let a = 0, b = p.length / 3 - 1; if (t >= p[b * 3]) return null; while (b - a > 1) { const m = a + b >> 1; p[m * 3] <= t ? a = m : b = m; } const k = clamp((t - p[a * 3]) / (p[b * 3] - p[a * 3] || 1), 0, 1), ds = p[b * 3 + 1] - p[a * 3 + 1], dd = p[b * 3 + 2] - p[a * 3 + 2]; return { s: p[a * 3 + 1] + ds * k, d: p[a * 3 + 2] + dd * k, yaw: Math.atan2(dd, Math.max(ds, 0.5)) }; };
// One step of the drive. Returns undefined, or how it ended: { title, line, won }.
export function step(dt, P, run) {
  const c = now; if (!c) return; if (G.id !== c.road) { stop(); return { off: true }; }
  if (!c.kind) {
    if (run.t >= next) { next = run.t + 0.25; tape.push(+run.t.toFixed(2), +P.s.toFixed(1), +P.d.toFixed(2)); }
    if (best) { const e = run.t - when(P.s); chip.textContent = `${e < 0 ? '−' : '+'}${Math.abs(e).toFixed(1)} s`; chip.className = e < 0 ? 'good' : 'bad'; } else chip.textContent = 'First drive';
    if (P.s < c.to) return; const t = run.t, was = best && best.t; tape.push(+t.toFixed(2), +P.s.toFixed(1), +P.d.toFixed(2)); const won = !was || t < was; if (won) store.set('trial-' + c.id, { t: +t.toFixed(2), car: run.car, p: tape }); stop();
    return { won, title: won ? was ? 'New best time' : 'First time set' : 'Not this time', line: `${c.name} in ${fine(t)}. ${!was ? 'Next time you race against this drive.' : won ? `That is ${(was - t).toFixed(1)} s faster than before.` : `Your best is ${fine(was)}, ${(t - was).toFixed(1)} s faster.`}` };
  }
  const end = (won, line) => { if (won) store.set('won', { ...wins(), [c.id]: Math.min(run.t, wins()[c.id] || 1e9) }); stop(); return { won, title: won ? 'Done' : 'Not this time', line }; };
  if (c.kind === 'police') { const r = chase(dt, P); const gap = P.s - cop.s; chip.textContent = `Police ${Math.max(0, Math.round(gap / 10) * 10)} m behind`; chip.className = gap > 150 ? 'good' : 'bad'; if (r === 'caught') return end(false, c.caught); if (r === 'lost') return end(true, 'They lost sight of you.'); if (P.s >= c.to) return end(true, c.done); return; }
  const left = c.time - run.t; chip.textContent = left > 0 ? `${clock(left)} left` : 'Too late'; chip.className = left > 30 ? 'good' : 'bad';
  if (c.kind === 'clean' && (run.fines || run.crashes)) return end(false, run.crashes ? 'You crashed.' : `You were fined ${run.fines} €.`);
  if (P.s >= c.to) return end(left >= 0, left >= 0 ? `${c.done} ${clock(left)} to spare.` : c.late); if (left < -60) return end(false, c.late);
}
function patrol() { // a silver estate with a blue stripe and a light bar
  const g = extra('estate', [0.55, 0.56, 0.58]), box = (x, y, z, w, h, l, m) => { const q = new T.Mesh(new T.BoxGeometry(w, h, l), m); q.position.set(x, y, z); g.add(q); return q; }, blue = new T.MeshBasicMaterial({ color: 0x0b2f9c }), stripe = new T.MeshStandardMaterial({ color: 0x0a2c8c, roughness: 0.4 });
  for (const x of [-1, 1]) box(x * 0.925, 0.72, 0.1, 0.03, 0.2, 3.1, stripe); box(0, 1.53, 0.1, 1.15, 0.1, 0.24, blue); lamps = glows(scene, 2); g.rotation.order = 'YXZ'; scene.add(g); return { g };
}
function chase(dt, P) { // they brake for bends like a good driver in an ordinary car, and move past everyone else
  let v = (G.rural ? 150 : 225) / 3.6; for (let u = 0; u < 160; u += 12) v = Math.min(v, Math.sqrt(6.4 / Math.max(1e-5, Math.abs(bend(cop.s + u))) + 2 * 5 * u)); const gap = P.s - cop.s; if (gap < 14) v = Math.min(v, P.v + (gap - 7) * 0.8); if (gap > 260) v *= 1.08; cop.v = clamp(cop.v + clamp(v - cop.v, -9 * dt, (cop.v < 25 ? 4.6 : 3) * dt), 0, 75); cop.s += cop.v * dt;
  let to = gap < 40 ? P.d : (lanesAt(cop.s) - 0.5) * G.LW; for (const q of Tr.cars) { const x = q.s - cop.s; if (Math.abs(q.d - to) < 2 && x > -6 && x < 12 + cop.v * 1.2) to = q.dir > 0 ? q.d - 2.7 : q.d + 2.9; if (q.dir > 0 && Math.abs(q.d - cop.d) < 2 && x > 0 && x < 16 + (cop.v - q.v) * 1.4) cop.v = Math.max(q.v + 3, cop.v - 8 * dt); } const e = clamp(to - cop.d, -3 * dt, 3 * dt); cop.d += e; cop.yaw = lerp(cop.yaw, Math.atan2(e / dt, Math.max(8, cop.v)), Math.min(1, dt * 5));
  cop.near = gap < 13 ? cop.near + dt * (P.v < 8 ? 2.5 : 1) : Math.max(0, cop.near - dt * 0.7); cop.lost = gap > 650 ? cop.lost + dt : 0; if ((cop.wail = (cop.wail || 0) - dt) < 0) { cop.wail = 0.72; cop.hi = !cop.hi; const n = clamp(1 - gap / 420, 0, 1) ** 2 * 0.11; if (n > 0.002) { Snd.tone(cop.hi ? 435 : 580, 0.7, 'sawtooth', n * 0.5); Snd.tone(cop.hi ? 435 : 580, 0.7, 'square', n * 0.25); } }
  return cop.near > (G.rural ? 6 : 14) ? 'caught' : cop.lost > 3 ? 'lost' : '';
}
export const police = () => cop;
export function draw(P, run, place, t, height) {
  if (lamps) lamps.m.visible = !!now && now.kind === 'police'; if (!now) return; if (ghost) { const q = best && where(run.t); ghost.visible = !!q && Math.abs(q.s - P.s) < 1500; if (ghost.visible) { place(ghost, q.s, q.d, q.yaw); const near = clamp((Math.hypot(q.s - P.s, q.d - P.d) - 2) / 9, 0, 1); ghost.children[0].material.opacity = 0.12 + 0.3 * near; } }
  if (cop && cop.g.visible) { place(cop.g, cop.s, cop.d, cop.yaw); cop.g.updateMatrixWorld(); lamps.h.value = height * 0.9; for (const i of [0, 1]) { const on = (t * 2.6 + i * 0.5) % 1 < 0.5 && t * 13 % 1 < 0.6 ? 1 : 0; V.set(i ? 0.42 : -0.42, 1.62, 0.1).applyMatrix4(cop.g.matrixWorld); lamps.p.array.set([V.x, V.y, V.z], i * 3); lamps.c.array.set([0.12 * on, 0.3 * on, 2 * on, 2.2 + U.uNight.value], i * 4); } lamps.p.needsUpdate = lamps.c.needsUpdate = true; }
}
