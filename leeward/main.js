// The voyage itself: steering, wind, other ships, guns, docking, saving.
import * as T from '../drift/lib/three.min.js';
import * as G from './geo.js';
import * as E from './econ.js';
import * as W from './world.js';
import * as UI from './ui.js?v=2';
import * as A from './audio.js';
import { makeShip, Wake, wakeLight } from './ships.js';
const { $, toast, money } = UI, body = document.body, KEY = 'leeward', PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), wrap = a => ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI, bearing = (x, z) => Math.atan2(x, -z);
const screen = v => { body.dataset.screen = v; };
let S, ren, cam, me, wake, zoom = 1, view = { x: 0, z: 0, d: 80, off: 0 }, wind = { a: -1.95, s: 1 }, time = 0, clock = 0, course = null, fast = false, want = null, speed = 0, sails = 1, turning = 0, foes = [], shots = [], drift = [], reload = 0, nextFoe = 80, nextFriend = 1, nextDrift = 12, nextNews = 1.2, saveIn = 10, busy = false, aground = 0; const keys = {};

/* ---- saving ---- */
const save = () => { if (S && body.dataset.screen !== 'title') try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage is full or blocked */ } };
function read() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch { return null; } }
const setSound = v => { A.setOn(v); try { localStorage.setItem(KEY + '-sound', v ? '1' : '0'); } catch { /* fine */ } };

/* ---- the player's ship ---- */
const FLAG = { flag: '#1f4f8f', flag2: '#f4f1e6', band: '#e0a93a' };
function newShip() { if (me) { W.scene.remove(me.g); me.free(); wake.free(); } me = makeShip(S.ship, FLAG); W.scene.add(me.g); wake = new Wake(W.scene, me.B, me.L); }
const POLAR = [[0, .94], [.8, 1.08], [1.57, 1], [2.36, .72], [PI, .46]];
export const polar = off => { off = Math.abs(wrap(off)); for (let i = 1; i < POLAR.length; i++) if (off <= POLAR[i][0]) { const [a, p] = POLAR[i - 1], [b, q] = POLAR[i]; return lerp(p, q, (off - a) / (b - a)); } return .46; };
const site = i => W.sites[i], docked = () => S.port, ways = new Map();
function wayBetween(a, b) { const k = a.i < b.i ? a.i * 99 + b.i : b.i * 99 + a.i; if (!ways.has(k)) ways.set(k, G.route(site(Math.min(a.i, b.i)).h, site(Math.max(a.i, b.i)).h)); const w = ways.get(k); return a.i < b.i ? w : { ...w, pts: [...w.pts].reverse() }; }
const straight = (a, b) => { const k = ways.get(a.i < b.i ? a.i * 99 + b.i : b.i * 99 + a.i); return k ? k.len : Math.hypot(site(a.i).h.x - site(b.i).h.x, site(a.i).h.z - site(b.i).h.z) * 1.22; };
const chased = () => foes.some(f => f.pirate && f.hp > 0 && !f.flee && Math.hypot(f.x - S.x, f.z - S.z) < 130);

const app = {
  sound: A.play, site, docked, chased, dist: straight, newShip, me: () => ({ x: S.x, z: S.z, a: S.a }),
  wayTo: i => S.port != null ? wayBetween(E.PORTS[S.port], E.PORTS[i]) : G.route({ x: S.x, z: S.z }, site(i).h),
  fare: d => Math.round(6 + d * (14 + E.ship(S).hold * .22)), changed() { rank(); save(); },
  openChart() { A.play('tap'); UI.openChart(S, { x: S.x, z: S.z }); },
  leave() { A.play('sails'); undock(); }, course(i, way) { undock(); course = { to: i, pts: way.pts.slice(1) }; sails = 1; toast(`Course set for ${E.PORTS[i].name}`); },
  async travel(i, way, days, cost) {
    if (busy) return; busy = true; S.gold -= cost; A.play('sails'); await UI.voyage(way, days, S.day); S.day += days; S.stats.miles += way.len; clearSea(); for (nextNews -= days; nextNews < 0; nextNews += 1.6) E.rumour(S); const h = site(i).h; S.x = h.x; S.z = h.z; busy = false; dock(i);
  },
};

function undock() { const p = S.port; S.port = null; screen('sea'); speed = 0; sails = 1; fast = false; if (p != null) { const s = site(p); S.x = s.h.x; S.z = s.h.z; S.a = bearing(-s.n.x, -s.n.z); wake.clear(); if (!S.hints.steer) { S.hints.steer = 1; toast('Drag anywhere to steer', 5000); } } want = null; course = null; save(); }
async function dock(i) {
  const s = site(i), p = E.PORTS[i], first = !S.known.includes(i); S.port = S.last = i; course = null; want = null; speed = 0; fast = false; clearFoes(); S.x = s.h.x; S.z = s.h.z; S.a = bearing(s.n.z, -s.n.x); wake.clear(); if (first) S.known.push(i); E.settle(S, p); const r = E.deliver(S, p); E.look(S, p); A.play(r.done.length ? 'coin' : 'bell'); UI.openPort(S, p); screen('port'); save();
  if (r.done.length) toast(`Contract delivered: ${money(r.done.reduce((a, j) => a + j.pay, 0))} gold`, 4500); else if (r.late.length) toast(`Too late for the ${E.PORTS[r.late[0].to].name} contract`, 4000); else if (first) toast(`${p.name} is now open for fast travel`, 4000); rank();
}
async function rank() { const r = E.rankOf(E.worth(S)); if (r <= S.rank) return; S.rank = r; save(); A.play('rank'); const n = E.RANKS[r + 1]; await UI.note(E.RANKS[r][1], n ? `Your ship, cargo and gold are worth ${money(E.worth(S))}. Next rank: ${n[1].toLowerCase()}, at ${money(n[0])}.` : `With ${money(E.worth(S))} to your name, nobody in the Caribbean trades on a bigger scale. The sea is yours for as long as you like.`); if (S.port != null) UI.port(); }

/* ---- other ships ---- */
const SKIN = { pirate: { flag: '#1a1a1a', flag2: '#e9e4d6', sail: '#6b2a2a', band: '#2b2b2b', hull: '#3b2a22' } };
function spawn(pirate) {
  let x, z; for (let i = 0; i < 24; i++) { const a = pirate && i < 14 ? S.a + rnd(-1.1, 1.1) : rnd(0, 6.28), d = pirate ? rnd(110, 150) : rnd(130, 190); x = S.x + Math.sin(a) * d; z = S.z - Math.cos(a) * d; if (G.open(x, z) && G.coast(x, z) < -9 && !(pirate && W.sites.some(s => Math.hypot(s.h.x - x, s.h.z - z) < 70))) break; if (i === 23) return; }
  const w = E.worth(S), kind = pirate ? (w < 9000 || Math.random() < .25 ? 'sloop' : w < 40000 || Math.random() < .4 ? 'brig' : 'frigate') : ['sloop', 'brig', 'fluyt', 'brig', 'galleon'][Math.random() * 5 | 0], nat = Object.values(E.NATIONS)[Math.random() * 5 | 0], m = makeShip(kind, pirate ? SKIN.pirate : { flag: nat[1], flag2: nat[2], band: ['#d8a63c', '#4f7f9a', '#b5502f', '#e9dfc6'][Math.random() * 4 | 0] }), k = { sloop: [34, 2, 10], brig: [85, 4, 10.3], frigate: [170, 7, 11.2] }[kind] || [100, 0, 8]; W.scene.add(m.g);
  const t = E.PORTS[Math.random() * E.PORTS.length | 0]; foes.push({ m, wake: new Wake(W.scene, m.B, m.L), kind, pirate, x, z, a: bearing(S.x - x, S.z - z) + (pirate ? 0 : rnd(-1.2, 1.2)), v: 5, hp: k[0], max: k[0], balls: k[1], top: k[2], goal: site(t.i).h, load: rnd(2, 5), age: 0, sink: 0 });
  if (pirate) { fast = false; A.play('alarm'); toast(S.hints.pirate ? 'Pirates in sight!' : 'Pirates! Run for a port, or turn side-on and fire', 5000); S.hints.pirate = 1; }
}
const drop = f => { W.scene.remove(f.m.g); f.m.free(); f.wake.free(); }, clearFoes = () => { foes.forEach(drop); foes = []; shots.forEach(b => W.scene.remove(b.o)); shots = []; }, clearSea = () => { clearFoes(); drift.forEach(d => W.scene.remove(d.o)); drift = []; nextFoe = rnd(70, 150); };
function steer(a, x, z, L) { const free = b => G.coast(x + Math.sin(b) * L, z - Math.cos(b) * L) < -3.4 && G.coast(x + Math.sin(b) * L * 2, z - Math.cos(b) * L * 2) < -3; for (const o of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) if (free(a + o)) return a + o; return a; }
function sail(f, dt) {
  f.age += dt; const dx = S.x - f.x, dz = S.z - f.z, d = Math.hypot(dx, dz); let to, top = f.top;
  if (f.hp <= 0) { f.sink += dt; f.v *= 1 - dt; f.m.g.position.y = -f.sink * .8; f.m.g.rotation.z = f.sink * .16; if (Math.random() < dt * 5) W.puff(f.x + rnd(-2, 2), .5, f.z + rnd(-2, 2), { r: .5, vy: 1.5, c: 0x6b6b6b, life: 1.4 }); return f.sink > 6; }
  if (f.pirate) {
    const safe = W.sites.some(s => Math.hypot(s.h.x - S.x, s.h.z - S.z) < 38); if (!f.flee && (safe || f.age > 100)) { f.flee = 1; toast(safe ? 'The fort keeps the pirates away' : 'The pirates give up the chase'); } if (S.port != null) f.flee = 1;
    if (f.flee) to = bearing(-dx, -dz); else { const b = bearing(dx, dz); to = d < 22 ? b + (wrap(f.a - b) > 0 ? 1.45 : -1.45) : bearing(dx + Math.sin(S.a) * speed * 1.2, dz - Math.cos(S.a) * speed * 1.2); f.load -= dt; const beam = Math.abs(Math.sin(wrap(b - f.a))); if (d < 32 && f.load < 0 && beam > .6) { f.load = rnd(3.6, 5.2); volley(f, { x: S.x, z: S.z, me: 1 }, f.balls, d); } } if (d < 15 && !f.flee) top = Math.min(top, speed + .5);
  } else to = bearing(f.goal.x - f.x, f.goal.z - f.z);
  to = steer(to, f.x, f.z, 11); const tr = wrap(to - f.a); f.a += Math.max(-1, Math.min(1, tr * 2)) * .7 * dt; f.v = lerp(f.v, top * (.35 + .65 * polar(wind.a - f.a)) * wind.s, dt * .5); f.x += Math.sin(f.a) * f.v * dt; f.z -= Math.cos(f.a) * f.v * dt; push(f); float(f.m, f.x, f.z, f.a, tr, f.v / 11, dt, f.age); f.wake.update(f.x, f.z, f.a, f.v, dt); f.m.rig(wrap(wind.a - f.a), 1, time + f.top, dt); f.m.lamp.visible = W.night > .3;
  return d > (f.flee ? 170 : 270) || (!f.pirate && Math.hypot(f.goal.x - f.x, f.goal.z - f.z) < 9);
}
function push(o) { const c = G.coast(o.x, o.z); if (c > -3.2) { const s = G.slope(o.x, o.z), k = c + 3.2; o.x -= s.x * k; o.z -= s.z * k; return k; } return 0; }
function float(m, x, z, a, turn, v, dt, ph) { const g = m.g; g.position.set(x, Math.sin(time * 1.5 + ph) * .12 - .05, z); g.rotation.order = 'YXZ'; g.rotation.y = -a; g.rotation.x = Math.sin(time * 1.25 + ph) * .028 * (1 + v); const lee = Math.sin(wrap(wind.a - a)); g.rotation.z = lerp(g.rotation.z, -lee * .13 * v - Math.max(-1, Math.min(1, turn)) * .08 * v + Math.sin(time * .95 + ph) * .03, Math.min(1, dt * 2)); }

/* ---- guns ---- */
const ballGeo = new T.IcosahedronGeometry(.2, 1), ballMat = new T.MeshBasicMaterial({ color: 0x15181a });
function volley(f, to, n, d) {
  const g = f.me ? me : f.m, side = Math.sin(wrap(bearing(to.x - f.x, to.z - f.z) - f.a)) > 0 ? 1 : -1; A.play(f.me || d < 40 ? 'gun' : 'far');
  for (let i = 0; i < n; i++) { const along = (i / Math.max(1, n - 1) - .5) * g.L * .55, x = f.x + Math.sin(f.a) * along + Math.cos(f.a) * side * g.B * .5, z = f.z - Math.cos(f.a) * along + Math.sin(f.a) * side * g.B * .5, hit = Math.random() < (f.me ? .92 : .72) - d * .011, t = d / 42 + rnd(0, .1), miss = hit ? .8 : rnd(3, 7) * (Math.random() < .5 ? -1 : 1), o = new T.Mesh(ballGeo, ballMat); W.scene.add(o); shots.push({ o, x, z, x1: to.x + rnd(-1, 1) * miss, z1: to.z + rnd(-1, 1) + miss, t: -i * .07, T: t, hit, to: to.me ? null : to, dmg: f.me ? 7 : 4.5 });
    for (let k = 0; k < 3; k++) W.puff(x, 1.3, z, { vx: Math.cos(f.a) * side * (3 + k * 2), vz: Math.sin(f.a) * side * (3 + k * 2), vy: rnd(.3, 1.1), r: rnd(.4, .8), grow: 2.2, life: rnd(1, 1.9), c: 0xf2efe6 }); }
}
function target() { let b = null, bd = 36; for (const f of foes) if (f.pirate && f.hp > 0) { const d = Math.hypot(f.x - S.x, f.z - S.z); if (d < bd) { bd = d; b = f; } } return b && { f: b, d: bd, beam: Math.abs(Math.sin(wrap(bearing(b.x - S.x, b.z - S.z) - S.a))) > .5 }; }
function fire() { const t = target(); if (!t || !t.beam || reload > 0) return; reload = 3; volley({ me: 1, x: S.x, z: S.z, a: S.a }, t.f, Math.ceil(E.guns(S) / 2), t.d); }
function flying(dt) {
  for (let i = shots.length - 1; i >= 0; i--) { const b = shots[i]; b.t += dt; const q = b.t / b.T; b.o.visible = q > 0; if (q < 1) { const k = Math.max(0, q); b.o.position.set(lerp(b.x, b.x1, k), 1.1 + Math.sin(k * PI) * b.T * 1.8, lerp(b.z, b.z1, k)); continue; }
    W.scene.remove(b.o); shots.splice(i, 1); if (!b.hit) { A.play('splash'); for (let k = 0; k < 4; k++) W.puff(b.x1, .2, b.z1, { vx: rnd(-1, 1), vz: rnd(-1, 1), vy: rnd(3, 6), g: 9, r: .3, life: .8 }); continue; } A.play('hit'); for (let k = 0; k < 5; k++) W.puff(b.x1, 1.2, b.z1, { vx: rnd(-4, 4), vz: rnd(-4, 4), vy: rnd(1, 5), g: 9, r: .18, life: .8, c: k % 2 ? 0x8a5a32 : 0xd9b27a });
    if (b.to) { b.to.hp -= b.dmg; if (b.to.hp <= 0 && !b.to.won) { b.to.won = 1; const g = Math.round(b.to.max * rnd(5, 8) / 10) * 10; S.gold += g; S.stats.sunk++; A.play('coin'); toast(`Pirate sunk! ${money(g)} gold, and cargo in the water`, 4500); nextFoe = rnd(110, 200); for (let k = 0; k < 3; k++) flotsam(b.to.x + rnd(-6, 6), b.to.z + rnd(-6, 6)); rank(); } } else { S.hull -= b.dmg; if (S.hull <= 0) return lost(); } }
}
async function lost() {
  S.hull = 1; let took = 0; S.cargo = S.cargo.map(n => { const l = Math.ceil(n / 2); took += l; return n - l; }); const g = Math.round(S.gold * .15); S.gold -= g; busy = true; const p = E.PORTS.reduce((a, b) => Math.hypot(site(a.i).h.x - S.x, site(a.i).h.z - S.z) < Math.hypot(site(b.i).h.x - S.x, site(b.i).h.z - S.z) ? a : b); clearSea();
  await UI.note('Boarded', `The pirates took ${money(g)} gold${took ? ` and ${took} barrels` : ''}. Your crew limps into ${p.name}. The shipyard there can patch the hull.`, `Go ashore in ${p.name}`); S.hull = E.ship(S).hull * .4; S.day += .5; busy = false; dock(p.i);
}

/* ---- things adrift ---- */
let boxMesh; const boxGeo = () => boxMesh ||= (() => { const g = makeCrates(); return g; })();
function makeCrates() { const g = new T.Group(), c = new T.Mesh(new T.BoxGeometry(1.1, .9, 1.1), new T.MeshLambertMaterial({ color: 0xc08a4a })), b = new T.Mesh(new T.CylinderGeometry(.45, .45, 1.2, 9), new T.MeshLambertMaterial({ color: 0x8a5230 })), r = new T.Mesh(new T.CylinderGeometry(.47, .47, .22, 9), new T.MeshLambertMaterial({ color: 0xe8c46a })); b.position.set(1.1, 0, .4); b.rotation.z = 1.3; r.position.copy(b.position); r.rotation.copy(b.rotation); c.rotation.y = .4; c.castShadow = b.castShadow = true; g.add(c, b, r); return g; }
function flotsam(x, z) { const o = boxGeo().clone(); W.scene.add(o); drift.push({ o, x, z, a: Math.random() * 6 }); }
function adrift(dt) {
  if (!course && (nextDrift -= dt) < 0 && drift.length < 5) { nextDrift = rnd(16, 34); const a = S.a + rnd(-.8, .8), d = rnd(60, 95), x = S.x + Math.sin(a) * d, z = S.z - Math.cos(a) * d; if (G.open(x, z) && G.coast(x, z) < -5) flotsam(x, z); }
  for (let i = drift.length - 1; i >= 0; i--) { const d = drift[i], q = Math.hypot(d.x - S.x, d.z - S.z); d.o.position.set(d.x, Math.sin(time * 1.7 + d.a) * .15 + .12, d.z); d.o.rotation.set(Math.sin(time + d.a) * .15, d.a, Math.sin(time * 1.3 + d.a) * .15); if (q > 260) { W.scene.remove(d.o); drift.splice(i, 1); }
    if (q < 5.2) { W.scene.remove(d.o); drift.splice(i, 1); A.play('pick'); const room = E.holdMax(S) - E.load(S); if (room < 1 || Math.random() < .4) { const g = Math.round(rnd(20, 45 + Math.sqrt(E.worth(S)) * .6)); S.gold += g; toast(`Found ${g} gold adrift`); } else { const g = E.GOODS[Math.random() * E.GOODS.length | 0], n = Math.min(room, 2 + Math.random() * 5 | 0), h = S.cargo[g.i]; S.paid[g.i] = S.paid[g.i] * h / (h + n); S.cargo[g.i] += n; toast(`Fished out ${n} ${g.name.toLowerCase()}`); } } }
}

/* ---- one step at sea ---- */
function step(dt) {
  time += dt; S.day += dt / E.DAY; wind.a = -1.95 + Math.sin(time * .011) * .55 + Math.sin(time * .037 + 2) * .3; wind.s = 1 + Math.sin(time * .05) * .1;
  if (course) { const p = course.pts[0], d = Math.hypot(p.x - S.x, p.z - S.z), end = course.pts.length === 1; if (d < (end ? 12 : 7)) { course.pts.shift(); if (end) return dock(course.to); } else want = bearing(p.x - S.x, p.z - S.z); }
  let k = 0; if (keys.a || keys.arrowleft) k--; if (keys.d || keys.arrowright) k++; if (k) { want = null; free(); } const T1 = E.ship(S).turn, off = k ? k : want == null ? 0 : Math.max(-1, Math.min(1, wrap(want - S.a) * 2.4)); turning = lerp(turning, off, Math.min(1, dt * 4)); S.a = wrap(S.a + turning * T1 * (.35 + .65 * Math.min(1, speed / 7)) * dt);
  const full = E.speed(S) * polar(wind.a - S.a) * wind.s * (1 - .13 * E.load(S) / E.holdMax(S)) * sails; speed = lerp(speed, full, Math.min(1, dt * (sails ? .55 : .8))); S.x += Math.sin(S.a) * speed * dt; S.z -= Math.cos(S.a) * speed * dt; S.stats.miles += speed * dt;
  const hit = push(S); if (hit > .02) { speed *= 1 - Math.min(.9, dt * 3); if (time - aground > 6 && speed > 2) { aground = time; A.play('bump'); toast('Shallow water! Steer away from the shore'); } } const lx = G.MX - 24, lz = G.MZ - 24; if (Math.abs(S.x) > lx || Math.abs(S.z) > lz) { S.x = Math.max(-lx, Math.min(lx, S.x)); S.z = Math.max(-lz, Math.min(lz, S.z)); if (time - aground > 6) { aground = time; toast('Your chart ends here. Turn back'); } }
  float(me, S.x, S.z, S.a, turning, speed / 11, dt, 0); wake.update(S.x, S.z, S.a, speed, dt); me.rig(wrap(wind.a - S.a), sails, time, dt); me.lamp.visible = W.night > .3; reload -= dt;
  for (let i = foes.length - 1; i >= 0; i--) if (sail(foes[i], dt)) { drop(foes[i]); foes.splice(i, 1); }
  if ((nextFriend -= dt) < 0) { nextFriend = rnd(5, 12); if (foes.filter(f => !f.pirate).length < 4) spawn(false); }
  if (S.pirates && E.worth(S) > 1300 && (nextFoe -= dt) < 0) { nextFoe = rnd(120, 230); if (!foes.some(f => f.pirate) && !W.sites.some(s => Math.hypot(s.h.x - S.x, s.h.z - S.z) < 60)) spawn(true); else nextFoe = 20; }
  adrift(dt); flying(dt); if ((nextNews -= dt / E.DAY) < 0) { nextNews = 1.6; const n = E.rumour(S); if (n && !chased()) toast('News: ' + n.text, 5000); } if ((saveIn -= dt) < 0) { saveIn = 10; save(); }
}
function free() { if (course) { course = null; fast = false; toast('You have the helm'); } }

/* ---- camera, labels and head-up display ---- */
const v3 = new T.Vector3(), tags = [];
function look(dt, snap) {
  const w = innerWidth, h = innerHeight, tall = h > w, sc = body.dataset.screen, port = sc === 'port' || (sc === 'note' && S.port != null), title = sc === 'title', L = me.L / 6; let x = S.x, z = S.z, d = (tall ? 82 : 58) * zoom * (.8 + .2 * L), pitch = lerp(.72, 1.02, Math.min(1, Math.max(0, (d - 40) / 90)));
  if (port && S.port != null) { const s = site(S.port); x = s.q.x + s.n.x * 3; z = s.q.z + s.n.z * 3; d = (tall ? 74 : 58) * (.86 + s.p.size * .1); pitch = .7; } else if (title) { d = tall ? 62 : 46; pitch = .52; } else { x += Math.sin(S.a) * speed * .55; z -= Math.cos(S.a) * speed * .55; }
  const k = snap ? 1 : 1 - Math.exp(-dt * 3); view.x = lerp(view.x, x, k); view.z = lerp(view.z, z, k); view.d = lerp(view.d, d, k); view.p = snap ? pitch : lerp(view.p, pitch, k); view.sy = lerp(view.sy || 0, port && tall ? .3 : title && tall ? -.02 : 0, k); view.sx = lerp(view.sx || 0, port && !tall ? .2 : title && !tall ? -.14 : 0, k);
  cam.fov = tall ? 46 : 36; cam.aspect = w / h; cam.setViewOffset(w, h, view.sx * w, view.sy * h, w, h); cam.position.set(view.x, Math.sin(view.p) * view.d, view.z + Math.cos(view.p) * view.d); cam.lookAt(view.x, 1, view.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
function labels() {
  const w = innerWidth, h = innerHeight; W.sites.forEach((s, i) => { const t = tags[i] ||= (() => { const e = document.createElement('span'); e.textContent = s.p.name; $('#names').append(e); return e; })(), near = Math.hypot(s.c.x - view.x, s.c.z - view.z) < view.d * 2.4; v3.set(s.c.x, 9, s.c.z).project(cam); const on = near && v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.05; t.style.display = on ? '' : 'none'; if (on) t.style.transform = `translate(${(v3.x + 1) / 2 * w}px,${(1 - v3.y) / 2 * h}px) translate(-50%,-100%)`; });
  const a = $('#aim'), c = course && site(course.to); let show = false; if (c) { v3.set(c.q.x, 0, c.q.z).project(cam); if (v3.z > 1 || Math.abs(v3.x) > .96 || Math.abs(v3.y) > .9) { show = true; const b = bearing(c.q.x - S.x, c.q.z - S.z), dx = Math.sin(b), dy = -Math.cos(b), l = Math.hypot(dx, dy * 1.1), R = Math.min(w, h) * .33; a.style.transform = `translate(${w / 2 + dx / l * R}px,${h / 2 + dy / l * R}px)`; a.firstChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; a.lastChild.style.left = '0'; a.lastChild.style.top = dy > .3 ? '-24px' : '24px'; a.lastChild.textContent = E.PORTS[course.to].name; } } a.style.display = show ? 'block' : 'none';
}
let hudIn = 0; const text = (q, t) => { const e = $(q); if (e.textContent !== t) e.textContent = t; };
function nearPort() { let b = -1, bd = 21; W.sites.forEach((s, i) => { const d = Math.hypot(s.h.x - S.x, s.h.z - S.z); if (d < bd) { bd = d; b = i; } }); return b; }
function hud(dt) {
  $('#w-arrow').style.transform = `rotate(${wind.a}rad)`; $('#w-ship').style.transform = `rotate(${S.a}rad)`; if ((hudIn -= dt) > 0) return; hudIn = .12; text('#h-gold', money(S.gold) + ' gold'); text('#h-hold', `Hold ${E.load(S)}/${E.holdMax(S)}`); text('#h-day', `Day ${Math.floor(S.day) + 1}`); text('#h-speed', Math.round(speed) + (Math.round(speed) === 1 ? ' knot' : ' knots')); const q = S.hull / E.ship(S).hull; $('#hullbar i').style.transform = `scaleX(${Math.max(0, q)})`; $('#hullbar').classList.toggle('low', q < .4);
  const p = nearPort(), t = target(); $('#b-dock').hidden = p < 0 || !!t; if (p >= 0) text('#b-dock', `Dock at ${E.PORTS[p].name}`); $('#b-fire').hidden = !t; if (t) { $('#b-fire').disabled = !t.beam || reload > 0; text('#b-fire', reload > 0 ? 'Reloading' : t.beam ? 'Fire broadside' : 'Turn side-on to fire'); } text('#b-sail', sails ? 'Furl sails' : 'Set sails'); $('#b-fast').hidden = !course; if (chased()) fast = false; text('#b-fast', fast ? 'Normal speed' : '4× speed');
}

/* ---- input ---- */
function input(el) {
  const ps = new Map(), stick = $('#stick'), knob = stick.firstElementChild; let from = null, moved = false, gap = 0;
  el.onpointerdown = e => { A.wake(); if (body.dataset.screen !== 'sea') return; el.setPointerCapture(e.pointerId); ps.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ps.size === 1) { from = { x: e.clientX, y: e.clientY }; moved = false; } else { from = null; stick.classList.remove('on'); const [a, b] = [...ps.values()]; gap = Math.hypot(a.x - b.x, a.y - b.y); } };
  el.onpointermove = e => { const p = ps.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; if (ps.size > 1) { const [a, b] = [...ps.values()], d = Math.hypot(a.x - b.x, a.y - b.y); setZoom(gap / d); gap = d; return; } if (!from) return; const dx = p.x - from.x, dy = p.y - from.y, l = Math.hypot(dx, dy); if (l < 14) return; if (!moved) { moved = true; stick.style.left = from.x + 'px'; stick.style.top = from.y + 'px'; stick.classList.add('on'); free(); if (!sails) { sails = 1; A.play('sails'); } } const m = Math.min(1, 42 / l); knob.style.transform = `translate(${dx * m}px,${dy * m}px)`; want = bearing(dx, dy); };
  el.onpointerup = el.onpointercancel = e => { if (!ps.delete(e.pointerId)) return; stick.classList.remove('on'); if (from && !moved && e.type === 'pointerup') { free(); v3.set(S.x, 0, S.z).project(cam); want = bearing(e.clientX - (v3.x + 1) / 2 * innerWidth, e.clientY - (1 - v3.y) / 2 * innerHeight); if (!sails) { sails = 1; A.play('sails'); } } from = null; };
  el.onwheel = e => { e.preventDefault(); if (body.dataset.screen === 'sea') setZoom(Math.exp(e.deltaY * .001)); };
  addEventListener('keydown', e => { const k = e.key.toLowerCase(), sc = body.dataset.screen; keys[k] = true; if (e.repeat) return; if (k === 'escape') { if (sc === 'chart' && !busy) closeChart(); else if (sc === 'menu') screen('sea'); else if (sc === 'sea') menu(); } if (sc !== 'sea') return; if (k === 'w' || k === 'arrowup') { sails = 1; A.play('sails'); } if (k === 's' || k === 'arrowdown') { sails = 0; A.play('sails'); } if (k === ' ' && e.target === body) { e.preventDefault(); fire(); } if (k === 'm') app.openChart(); }); addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
}
const setZoom = f => { zoom = Math.min(1.9, Math.max(.42, zoom * f)); };
function closeChart() { if (busy) return; A.play('tap'); screen(S.port != null ? 'port' : 'sea'); }
function menu() { const w = E.worth(S), r = E.RANKS[S.rank + 1], rows = [['Rank', E.RANKS[S.rank][1]], ['Worth', money(w) + ' gold'], ...(r ? [['Next rank at', money(r[0])]] : []), ['Ship', E.ship(S).name], ['Ports found', `${S.known.length} of ${E.PORTS.length}`], ['Best sale', money(S.stats.best) + ' gold profit'], ['Pirates sunk', S.stats.sunk], ['Distance sailed', money(S.stats.miles) + ' miles']]; $('#m-stats').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); toggles(); screen('menu'); }
const muteButton = () => { const b = $('#b-mute'), on = A.isOn(); b.classList.toggle('off', !on); b.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on'); };
const toggles = () => { muteButton(); $('#m-sound').textContent = A.isOn() ? 'Turn sound off' : 'Turn sound on'; $('#m-pirates').textContent = S.pirates ? 'Turn pirates off' : 'Turn pirates on'; };

/* ---- start ---- */
function begin(s) { S = s; newShip(); zoom = 1; clearSea(); view.d = 0; if (S.port == null) { screen('sea'); if (!G.open(S.x, S.z)) Object.assign(S, G.nearestOpen(S.x, S.z)); } else { const p = S.port; dock(p); if (!S.hints.start) { S.hints.start = 1; toast('Buy what is made here, then sell it where it’s wanted', 6000); } } look(0, true); }
let slow = 0, ratio = 2; // drop the resolution a little on phones that can't keep up
function pace(ms) { if (ms > 200) return; slow = slow * .985 + (ms > 25 ? 1 : 0) * .015; if (slow > .6 && ratio > 1.1) { ratio -= .3; slow = 0; size(); } }
function frame(now) {
  requestAnimationFrame(frame); pace(now - clock); const dt = Math.min(.05, (now - clock) / 1000 || 0); clock = now; const sc = body.dataset.screen; if (sc === 'chart' || sc === 'load' || sc === 'fail') return;
  if (sc === 'sea' && !busy) for (let i = fast ? 4 : 1; i-- && S.port == null && !busy;) step(dt); else { time += sc === 'menu' || sc === 'note' ? 0 : dt; if (sc === 'title') cruise(dt); else if (S.port != null) { float(me, S.x, S.z, S.a, 0, 0, dt, 0); me.rig(wrap(wind.a - S.a), 0, time, dt); me.lamp.visible = W.night > .3; } }
  look(dt); W.stream(view.x, view.z, Math.min(330, view.d * 2.1), sc === 'title' ? 2 : 1); W.light(S.day, view, Math.min(130, view.d * .8)); W.update(dt, time, view, wind.a); wakeLight(time, .4 + .6 * (1 - W.night)); if (body.dataset.screen === 'sea') { labels(); hud(dt); } A.mood(sc === 'sea' || sc === 'title' ? speed / 12 : .1, wind.s, S.port != null && sc === 'port', dt); ren.render(W.scene, cam);
}
function cruise(dt) { speed = 8; const s = steer(S.a + Math.sin(time * .1) * .3, S.x, S.z, 12); turning = lerp(turning, Math.max(-1, Math.min(1, wrap(s - S.a))), dt); S.a = wrap(S.a + turning * dt * .4); S.x += Math.sin(S.a) * speed * dt; S.z -= Math.cos(S.a) * speed * dt; push(S); float(me, S.x, S.z, S.a, turning, .8, dt, 0); wake.update(S.x, S.z, S.a, speed, dt); me.rig(wrap(wind.a - S.a), 1, time, dt); }
function size() { ren.setPixelRatio(Math.min(ratio, devicePixelRatio || 1)); ren.setSize(innerWidth, innerHeight, false); }
async function boot() {
  try { ren = new T.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }); } catch { return screen('fail'); }
  ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; cam = new T.PerspectiveCamera(46, 1, 2, 900); const [,] = await Promise.all([G.load('map.png?v=1'), document.fonts.load('20px Fell'), document.fonts.load('800 20px Aleg')]); W.init(ren); size(); addEventListener('resize', size);
  try { A.setOn(localStorage.getItem(KEY + '-sound') !== '0'); } catch { /* keep sound on */ } muteButton(); $('#b-mute').onclick = () => { setSound(!A.isOn()); if (A.isOn()) { A.init(); A.play('tap'); } muteButton(); }; UI.setup(app); input($('#view')); const old = read();
  S = E.fresh(); const h = G.place(20.45, -73.3); Object.assign(S, { x: h.x, z: h.z, a: 1.9, day: .36, ship: old?.ship || 'sloop' }); newShip(); S.port = null; screen('title'); look(0, true); W.stream(view.x, view.z, 170, 12);
  const start = s => { A.init(); A.play('sails'); begin(s); }; $('#b-go').textContent = old ? 'Continue voyage' : 'Set sail'; $('#b-new').hidden = !old; $('#b-go').onclick = () => start(old || E.fresh()); let sure = false; $('#b-new').onclick = () => { if (!sure) { sure = true; $('#b-new').textContent = 'This erases your saved voyage. Tap again to start over'; return; } start(E.fresh()); };
  $('#b-chart').onclick = app.openChart; $('#c-close').onclick = closeChart; $('#b-menu').onclick = () => { A.play('tap'); menu(); }; $('#m-close').onclick = () => { screen('sea'); save(); }; $('#m-sound').onclick = () => { setSound(!A.isOn()); toggles(); }; $('#m-pirates').onclick = () => { S.pirates = !S.pirates; if (!S.pirates) foes.forEach(f => { if (f.pirate) f.flee = 1; }); toggles(); };
  $('#b-dock').onclick = () => { const p = nearPort(); if (p >= 0) dock(p); }; $('#b-fire').onclick = fire; $('#b-sail').onclick = () => { sails = sails ? 0 : 1; A.play('sails'); hudIn = 0; }; $('#b-fast').onclick = () => { fast = !fast && !chased(); hudIn = 0; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); A.hush(); } else A.wake(); }); addEventListener('pagehide', save); document.addEventListener('pointerup', A.wake); document.addEventListener('gesturestart', e => e.preventDefault()); requestAnimationFrame(frame);
  if (location.hash === '#test') window.game = { UI, get S() { return S; }, set zoom(v) { zoom = v; }, E, G, W, app, dock, spawn, step, begin, foes: () => foes, flotsam, cam, ren, set day(v) { S.day = v; } };
}
boot();
