// Hollowpyre: simulation, combat, input and rendering loop.
import * as T from '../drift/lib/three.min.js';
import { make, pose, merge } from './models.js';
import * as D from './dungeon.js';
import * as I from './items.js';
import { create } from './fx.js';
import * as A from './audio.js';
import { ui } from './ui.js';
const { TS, N, THEMES } = D, { rnd, ri, pick } = I, $ = i => document.getElementById(i), sfx = A.sfx, R2 = Math.SQRT1_2;
const touch = matchMedia('(pointer:coarse)').matches || location.hash.includes('touch'); document.body.classList.toggle('touch', touch);

// --- scene
const canvas = $('view'), gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 1, 90), hemi = new T.HemisphereLight('#7fa2a4', '#23302f', 0.5); scene.add(hemi);
const lamp = new T.SpotLight('#ffd9ae', 350, 30, 0.95, 0.75, 1.7); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.002; lamp.shadow.normalBias = 0.03; lamp.shadow.camera.near = 2; lamp.shadow.camera.far = 26; scene.add(lamp, lamp.target);
const near = new T.PointLight('#ffb978', 14, 9, 1.4); scene.add(near);
const torch = Array.from({ length: 4 }, () => { const l = new T.PointLight('#ff9a3d', 0, 11, 1.5); scene.add(l); return l; });
const flashes = Array.from({ length: 2 }, () => { const l = new T.PointLight('#fff', 0, 9, 1.4); l.userData.t = 0; scene.add(l); return l; }); let fi = 0;
const flash = (x, z, c, p = 40, y = 1.4) => { const l = flashes[fi++ % 2]; l.position.set(x, y, z); l.color.set(c); l.userData.t = 1; l.userData.p = p; };
const F = create(scene); const world = new T.Group(); scene.add(world);
const over = $('over'), ox = over.getContext('2d'); let vw = 1, vh = 1, pr = 1, dist = 24;
let quality = Math.min(devicePixelRatio || 1, touch ? 1.75 : 1.6);
function size() { vw = innerWidth; vh = innerHeight; gl.setPixelRatio(quality); gl.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix(); pr = Math.min(2, devicePixelRatio || 1); over.width = vw * pr; over.height = vh * pr; dist = Math.min(35, Math.max(vh < 480 ? 21 : 24, 8.6 / (0.5735 * cam.aspect))); const k = vh * quality / 0.5735; F.add.m.uniforms.k.value = k; F.sol.m.uniforms.k.value = k; }
addEventListener('resize', () => { size(); if (mode === 'panel' || mode === 'dead') draw(0.0001); });

// --- state
const save = I.load(); let S = null, st = null, L = null, mode = 'menu', clock = 0, H = null, flow = new Int16Array(N * N), flowT = 0, seenT = 0, shake = 0, hitstop = 0, dirty = 0, camT = { x: 0, z: 0 };
let mobs = [], shots = [], zones = [], drops = [], texts = [], barrels = [], chests = [], shrines = [], boss = null, trader = null, stock = [];
const g = { get S() { return S; }, get st() { return st; }, get L() { return L; }, get H() { return H; }, get mode() { return mode; }, get boss() { return boss; }, get stock() { return stock; }, get mobs() { return mobs; }, get drops() { return drops; }, save, touch, A, refresh, persist, travel, toMenu, begin, setMode: m => { mode = m; if (m === 'play') ctl.clear(); }, nearTrader: () => trader && Math.hypot(trader.x - H.x, trader.z - H.z) < 3, sellValue: it => it.g, usePotion, castSkill: i => { H.want = i; }, drop: dropItem };
function persist() { if (!S) return; save.heroes[S.cls] = S; save.last = S.cls; I.store(save); dirty = 0; }
function refresh() { const f = st && H ? H.hp / st.max : 1; st = I.stats(S); if (H) { H.hp = Math.min(st.max, Math.max(1, f * st.max)); if (H.m && H.m.wk !== S.eq.weapon.k) H.m.arm(S.eq.weapon.k); } dirty = 1; }
const mhp = f => 27 * 1.33 ** (f - 1), mdm = f => 17 * 1.25 ** (f - 1), mxp = f => 9.5 * 1.21 ** (f - 1);

const MOB = {
  skel: { n: 'Bonewalker', hp: 1, dm: 1, sp: 2.7, r: 0.42, kind: 'melee', act: 'chop', reach: 1.5, cd: 0.9, wind: 0.65, c: '#d9cfae' }, archer: { n: 'Grave Archer', hp: 0.7, dm: 0.85, sp: 2.5, r: 0.4, kind: 'range', act: 'shoot', shot: 'dart', cd: 1.9, wind: 0.8, c: '#d9cfae' },
  ghoul: { n: 'Ghoul', hp: 0.65, dm: 0.7, sp: 4.4, r: 0.4, kind: 'melee', act: 'chop', reach: 1.35, cd: 0.7, wind: 0.5, c: '#5d8a3a' }, wraith: { n: 'Pale Wraith', hp: 0.9, dm: 1, sp: 2.2, r: 0.45, kind: 'range', act: 'cast', shot: 'frost', cd: 2.2, wind: 0.8, c: '#9fe4ff' },
  husk: { n: 'Rimebound', hp: 1.6, dm: 1.25, sp: 2.2, r: 0.46, kind: 'melee', act: 'chop', reach: 1.7, cd: 1.3, wind: 0.85, c: '#bfe6f2' }, spider: { n: 'Frost Spider', hp: 0.75, dm: 0.85, sp: 3.4, r: 0.5, kind: 'leap', act: 'chop', reach: 1.4, cd: 1.3, wind: 0.55, c: '#7fd0e8' },
  imp: { n: 'Cinder Imp', hp: 0.6, dm: 0.8, sp: 3.3, r: 0.36, kind: 'range', act: 'cast', shot: 'ember', cd: 2, wind: 0.6, c: '#ff8a3c' }, brute: { n: 'Forge Brute', hp: 3.4, dm: 1.9, sp: 2.1, r: 0.75, kind: 'slam', act: 'chop', reach: 2.3, cd: 1.8, wind: 1.05, xp: 3, c: '#b8452f' },
  cultist: { n: 'Pyre Cultist', hp: 1.3, dm: 0.9, sp: 2, r: 0.42, kind: 'summon', act: 'raise', shot: 'ember', cd: 2.4, wind: 0.9, xp: 2, c: '#7c3a55' },
  abbot: { boss: 1, hp: 34, dm: 1.5, sp: 2.1, r: 1, cd: 1.2, xp: 25, c: '#d9cfae' }, widow: { boss: 1, hp: 38, dm: 1.5, sp: 3, r: 1.5, cd: 1.1, xp: 25, c: '#7fd0e8' }, pyre: { boss: 1, hp: 44, dm: 1.7, sp: 2.5, r: 1.3, cd: 1.1, xp: 25, c: '#ff6a2a' },
};
const ELITE = { swift: ['Swift', '#ffe169'], burn: ['Burning', '#ff7a2a'], vamp: ['Vampiric', '#e0455e'], frost: ['Frostbound', '#6fd3ff'], stout: ['Ironhide', '#c0c8cf'] };

function spawn(k, x, z, o = {}) {
  const d = MOB[k], f = S.floor, el = o.elite, m = { k, d, x, z, vx: 0, vz: 0, r: d.r * (el ? 1.2 : 1), face: Math.random() * 6, sp: d.sp * rnd(0.92, 1.08), cd: rnd(0.2, 1), act: null, awake: o.awake || 0, stun: 0, chill: 0, burn: 0, el, sum: 0, pat: 0, mv: 0 };
  m.max = m.hp = mhp(f) * d.hp * (el ? 3.6 : 1); m.dm = mdm(f) * d.dm * (el ? 1.3 : 1); if (el === 'swift') m.sp *= 1.45; if (el === 'stout') { m.max *= 1.7; m.hp = m.max; }
  m.m = make(k); if (el) { m.m.root.scale.setScalar(1.25); m.name = `${ELITE[el][0]} ${d.n}`; m.aura = F.put('aura', x, z, m.r * 2, ELITE[el][1], { life: 1e9, follow: m }); }
  if (o.awake) F.burst(x, 0.5, z, 16, d.c, { v: 2, up: 3, s: 0.5 }); m.m.root.position.set(x, 0, z); world.add(m.m.root); mobs.push(m); return m;
}
const free = (x, z, r) => !(D.solidAt(L, x - r, z - r) || D.solidAt(L, x + r, z - r) || D.solidAt(L, x - r, z + r) || D.solidAt(L, x + r, z + r));
function step(e, dx, dz) { if (free(e.x + dx, e.z, e.r > 0.7 ? 0.7 : e.r)) e.x += dx; else e.bx = 1; if (free(e.x, e.z + dz, e.r > 0.7 ? 0.7 : e.r)) e.z += dz; else e.bx = 1; }

function openFloor() {
  world.clear(); F.clear(); mobs = []; shots = []; zones = []; drops = []; texts = []; barrels = []; chests = []; shrines = []; boss = trader = null;
  if (L) L.group.traverse(o => o.geometry && !o.isInstancedMesh && o.geometry.dispose());
  L = D.build(D.generate(S.floor)); world.add(L.group); theme(L.th); const c = t => [(t[0] + 0.5) * TS, (t[1] + 0.5) * TS];
  const wm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), put = (geo, x, z, r = 0, m = wm) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = m === wm; o.position.set(x, 0, z); o.rotation.y = r; world.add(o); return o; };
  for (const t of L.barrels) { const [x, z] = c(t); barrels.push({ x, z, r: 0.4, barrel: 1, t, o: put(D.barrelGeo(), x, z, Math.random() * 6) }); }
  for (const t of L.chests) { const [x, z] = c(t), r = pick([0, Math.PI / 2]), [a, b] = D.chestGeo(), o = put(a, x, z, r), lid = new T.Mesh(b, wm); lid.position.set(0, 0.54, -0.35); lid.castShadow = true; o.add(lid); chests.push({ x, z, lid, open: 0 }); }
  for (const t of L.shrines) { const [x, z] = c(t), k = pick(['fury', 'haste', 'ward']), [a, b] = D.shrineGeo(), col = { fury: '#ff5a3c', haste: '#ffe169', ward: '#6fb8ff' }[k]; put(a, x, z); shrines.push({ x, z, k, col, gem: put(b, x, z, 0, new T.MeshBasicMaterial({ color: col })), glow: F.put('glow', x, z, 1.8, col, { life: 1e9 }) }); }
  if (L.trader) { const [x, z] = c(L.trader); trader = { x, z, m: make('trader') }; trader.m.root.position.set(x, 0, z); world.add(trader.m.root); }
  stock = Array.from({ length: 5 }, () => { const it = I.item(S.cls, S.floor + 1, 1.2); it.price = Math.round(it.g * 11); return it; });
  const s = L.start; H.x = (s.cx + 0.5) * TS; H.z = (s.cz + 0.5) * TS; H.face = Math.PI / 4; H.act = H.dodge = H.leap = null; H.dead = 0; H.hp = st.max; H.sp = 100; H.buffs = {}; H.spin = 0; H.goal = null; world.add(H.m.root); H.m.body.rotation.set(0, 0, 0); H.m.body.position.y = 0;
  const th = THEMES[L.th], f = S.floor, extra = Math.min(4, f / 4 | 0); L.portal = F.put('glow', L.stairs.x, L.stairs.z, 3, L.boss ? '#a01818' : '#3f8fb0', { life: 1e9 }); L.open = !L.boss;
  for (const r of L.rooms) {
    if (r.start) continue; const p = () => { for (let i = 0; i < 40; i++) { const x = rnd(r.x + 0.4, r.x + r.w - 0.4) * TS, z = rnd(r.z + 0.4, r.z + r.h - 0.4) * TS; if (free(x, z, 0.5)) return [x, z]; } return [(r.cx + 0.5) * TS, (r.cz + 0.5) * TS]; };
    if (L.boss && r.exit) { boss = spawn(th.boss, (r.cx + 0.5) * TS, (r.cz + 1.5) * TS); boss.name = th.bn; boss.max = boss.hp *= 1; continue; }
    const pool = f % 3 === 1 && f < 4 ? th.mobs : [...th.mobs, ...th.hard], n = Math.min(9, 2 + Math.round(r.w * r.h / 16) + (f === 1 ? 0 : 1) + extra), pack = Math.random() < 0.16 + f * 0.012 && f > 1; let main = pick(pool);
    if (pack || (f === 1 && r.exit)) { spawn(main, ...p(), { elite: pick(Object.keys(ELITE)) }); } let cult = 0; for (let i = 0; i < n; i++) { let k = Math.random() < 0.55 ? main : pick(pool); if (k === 'cultist' && cult++) k = th.mobs[0]; if (k === 'brute' && i > 2) k = th.mobs[0]; spawn(k, ...p()); if (k === 'brute') i++; }
  }
  L.total = mobs.length; camT.x = H.x; camT.z = H.z; explore(); D.flood(L, H.x / TS | 0, H.z / TS | 0, 30, flow); persist(); ui.floor(); A.mood(L.th, 0);
}
function theme(t, camp) { const th = THEMES[t]; scene.background = new T.Color(camp ? '#070506' : th.bg); hemi.color.set(th.amb); hemi.groundColor.set(th.gnd); hemi.intensity = camp ? 0.35 : 0.62; torch.forEach(l => l.color.set(camp ? '#ff8a35' : th.flame)); lamp.color.set(['#ffdcb4', '#ffe2c8', '#ffd0a4'][t]); }
function explore() { const hx = H.x / TS | 0, hz = H.z / TS | 0; let ch = 0; for (let z = Math.max(0, hz - 8); z <= Math.min(N - 1, hz + 8); z++) for (let x = Math.max(0, hx - 8); x <= Math.min(N - 1, hx + 8); x++) { const k = z * N + x; if (L.seen[k] || !L.g[k] || (x - hx) ** 2 + (z - hz) ** 2 > 60) continue; if (D.los(L, H.x, H.z, (x + 0.5) * TS, (z + 0.5) * TS)) { L.seen[k] = 1; ch = 1; } } if (ch) L.showFlames(); }

// --- hero
function begin(cls, freshStart) { A.init(); S = (!freshStart && save.heroes[cls]) || I.fresh(cls); st = null; H = { r: 0.42, x: 0, z: 0, cds: [0, 0, 0], dcd: 0, inv: 0, buffs: {}, m: make(cls, { weapon: S.eq.weapon.k }), dawn: 0, combo: 0, mv: 0, sp: 100, hp: 1 }; st = I.stats(S); camp = null; mode = 'play'; openFloor(); ui.show('play'); if (!S.kills && S.floor === 1) ui.tip(); }
function travel(f) { S.floor = f; S.best = Math.max(S.best, f); mode = 'play'; ui.show('play'); sfx('stairs'); refresh(); openFloor(); }
const buff = k => H.buffs[k] > 0;
const power = () => (buff('fury') ? 1.4 : 1) * (buff('oath') ? 1.25 + S.sk[2] * 0.05 : 1), rank = i => 1 + (S.sk[i] - 1) * 0.2;
function text(x, y, z, s, c, big) { if (texts.length > 40) texts.shift(); texts.push({ x: x + rnd(-0.25, 0.25), y, z, s, c, big, t: 0 }); }
const fmt = n => n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k' : Math.round(n) + '';

function hit(m, mul, { kx = 0, kz = 0, k = 0, chill = 0, stun = 0, burn = 0, proc = 0, quiet } = {}) {
  if (m.barrel) return smash(m); if (m.dead) return; wakeUp(m);
  const cr = Math.random() < st.cc, dm = st.hit * mul * rnd(0.9, 1.1) * power() * (cr ? st.cm : 1); m.hp -= dm; m.flash = 1; const y = m.m.h * (m.el ? 1.2 : 1);
  text(m.x, y + 0.2, m.z, fmt(dm), cr ? '#ffd65c' : '#f4ede0', cr); if (!quiet) sfx(cr ? 'crit' : 'hit'); F.burst(m.x, y * 0.55, m.z, cr ? 9 : 5, m.d.c, { solid: 1, v: 3.4, up: 3, s: 0.11, g: 11, life: 0.7, d: 0.5 }); F.burst(m.x, y * 0.55, m.z, 2, '#ffdca0', { v: 1, s: 0.7, life: 0.12 });
  if (cr && !m.d.boss) hitstop = Math.max(hitstop, 0.035); const im = m.d.boss ? 0 : m.d.kind === 'slam' ? 0.3 : 1; m.vx += kx * k * im; m.vz += kz * k * im; if (stun && !m.d.boss) { m.stun = Math.max(m.stun, stun * (m.el ? 0.5 : 1)); m.act = null; } if (chill) m.chill = Math.max(m.chill, m.d.boss ? chill * 0.4 : chill); if (burn) { m.burn = 3; m.bd = st.hit * burn * power(); }
  if (st.loh && !proc) H.hp = Math.min(st.max, H.hp + st.loh);
  if (cr && st.legs.storm && !proc) { let n = 0; for (const o of mobs) if (o !== m && !o.dead && n < 2 && Math.hypot(o.x - m.x, o.z - m.z) < 5) { n++; F.bolt(m.x, 1, m.z, o.x, 1, o.z); hit(o, 0.7, { proc: 1, quiet: 1 }); } if (n) sfx('zap'); }
  if (m.hp <= 0) kill(m);
}
function kill(m) {
  if (m.dead) return; m.dead = 0.001; m.act = null; S.kills++; if (m.aura) F.drop(m.aura); sfx(m.d.boss ? 'boom' : 'bone'); F.burst(m.x, 0.8, m.z, 14, m.d.c, { solid: 1, v: 4, up: 4, s: 0.14, g: 11, life: 1, d: 0.4 }); F.burst(m.x, 0.8, m.z, 8, '#8affdc', { v: 0.6, up: 2.6, s: 0.4, life: 0.9 });
  xp(mxp(S.floor) * (m.d.xp || 1) * (m.el ? 4 : 1)); if (st.legs.feast) { H.hp = Math.min(st.max, H.hp + st.max * 0.04); H.sp = Math.min(100, H.sp + 6); }
  if (st.legs.bloom && !m.bloomed) { F.put('ring', m.x, m.z, 3, '#ff6a4a'); F.burst(m.x, 0.6, m.z, 14, '#ff6a3a', { v: 5, s: 0.7 }); area(m.x, m.z, 2.6, 0.8, { proc: 1, quiet: 1 }); }
  const w = m.d.boss, e = m.el; if (w || e || Math.random() < 0.3) dropGold(m.x, m.z, w ? 14 : e ? 4 : 1); if (Math.random() < (w ? 1 : e ? 0.6 : 0.055)) drops.push(mk({ pot: 1 }, m.x, m.z));
  if (w) { for (let i = 0; i < 5; i++) dropItem(I.item(S.cls, S.floor, 3, undefined, i === 0 ? 3 : i < 3 ? 2 : undefined), m.x, m.z); boss = null; mobs.forEach(o => { if (!o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 20) kill(o); }); L.open = true; F.drop(L.portal); L.portal = F.put('glow', L.stairs.x, L.stairs.z, 3.4, '#3f8fb0', { life: 1e9 }); shake = 0.8; zones.forEach(z => F.drop(z.o)); zones = []; shots.filter(s => s.foe).forEach(s => s.life = 0); A.mood(L.th, 0); sfx('win'); if (S.floor === 9 && !S.won) { S.won = 1; ui.won(); } else ui.banner(`${m.name} is slain`, 'The way down is open.'); }
  else if (e) { dropItem(I.item(S.cls, S.floor, 1.5, undefined, Math.random() < 0.45 ? 2 : 1), m.x, m.z); if (Math.random() < 0.5) dropItem(I.item(S.cls, S.floor, 1.5), m.x, m.z); } else if (Math.random() < 0.13) dropItem(I.item(S.cls, S.floor, 0), m.x, m.z); dirty = 1;
}
function xp(v) { S.xp += Math.round(v); while (S.xp >= I.xpNeed(S.lv)) { S.xp -= I.xpNeed(S.lv); S.lv++; S.pts++; refresh(); H.hp = st.max; H.sp = 100; sfx('level'); F.put('ring', H.x, H.z, 4, '#ffd27a', { life: 0.8 }); F.burst(H.x, 0.4, H.z, 40, '#ffcf70', { v: 2, up: 6, s: 0.5, life: 1.1 }); flash(H.x, H.z, '#ffcf70', 60); ui.banner(`Level ${S.lv}`, 'You have a skill point to spend.', 1); } }
function area(x, z, r, mul, o = {}) { let n = 0; for (const m of [...mobs]) { const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz) || 1; if (!m.dead && d < r + m.r) { hit(m, mul, { kx: dx / d, kz: dz / d, k: o.k || 0, ...o }); n++; } } for (const b of [...barrels]) if (Math.hypot(b.x - x, b.z - z) < r + 0.3) smash(b); return n; }
function smash(b) { const i = barrels.indexOf(b); if (i < 0) return; barrels.splice(i, 1); world.remove(b.o); L.blk[b.t[1] * N + b.t[0]] = 0; sfx('smash'); F.burst(b.x, 0.5, b.z, 18, '#9a6a40', { solid: 1, v: 4, up: 4, s: 0.17, g: 11, life: 0.9, d: 0.4 }); const q = Math.random(); if (q < 0.45) dropGold(b.x, b.z, 1); else if (q < 0.6) drops.push(mk({ pot: 1 }, b.x, b.z)); else if (q < 0.66) dropItem(I.item(S.cls, S.floor), b.x, b.z); }
function hurt(dm, m) {
  if (H.dead || H.inv > 0 || H.dodge || mode !== 'play') return; dm *= rnd(0.88, 1.12) * (1 - st.dr(S.floor)) * (buff('ward') ? 0.65 : 1) * (buff('oath') ? 0.7 : 1); H.hp -= dm; H.flash = 1; shake = Math.max(shake, Math.min(0.5, 0.12 + dm / st.max)); sfx('hurt'); text(H.x, 2.2, H.z, fmt(dm), '#ff6a5c'); ui.hurt(); F.burst(H.x, 1.1, H.z, 6, '#a3231c', { solid: 1, v: 3, up: 2.5, s: 0.12, g: 11, life: 0.6 });
  if (m) { if (m.el === 'vamp') m.hp = Math.min(m.max, m.hp + dm * 2); if (m.el === 'frost') H.slow = 1.5; if (st.legs.thorn && !m.dead) { m.hp -= dm * 3; text(m.x, 2, m.z, fmt(dm * 3), '#ffb38a'); if (m.hp <= 0) kill(m); } }
  if (H.hp <= 0) { if (st.legs.dawn && H.dawn <= 0) { H.dawn = 90; H.hp = st.max / 2; H.inv = 1.5; F.put('ring', H.x, H.z, 5, '#ffd27a', { life: 0.8 }); F.burst(H.x, 1, H.z, 40, '#ffd27a', { v: 6, s: 0.6 }); sfx('level'); return; } H.hp = 0; H.dead = 0.001; H.act = null; sfx('die'); const lost = Math.round(S.gold * 0.2); S.gold -= lost; persist(); setTimeout(() => { if (H.dead) { mode = 'dead'; ui.fell(lost); } }, 1500); }
}
g.rise = () => { mode = 'play'; ui.show('play'); openFloor(); };
function usePotion() { if (H.dead || S.pot < 1 || H.hp >= st.max || H.pcd > 0) return sfx('no'); S.pot--; H.pcd = 0.6; H.hp = Math.min(st.max, H.hp + st.max * 0.5); sfx('potion'); F.burst(H.x, 0.6, H.z, 22, '#ff5a52', { v: 1.4, up: 3.4, s: 0.45, life: 0.9 }); dirty = 1; }

// --- hero attacks
const dirOf = a => [Math.sin(a), Math.cos(a)];
function target(range, wide = 1) { let b = null, bs = 1e9; const [fx, fz] = dirOf(H.face); for (const m of mobs) { if (m.dead || (m.hidden && !m.awake)) continue; const dx = m.x - H.x, dz = m.z - H.z, d = Math.hypot(dx, dz) - m.r; if (d > range) continue; const c = (dx * fx + dz * fz) / (d + m.r + 0.01), s = d + (1 - c) * 1.6 * wide - (m === H.tgt ? 0.7 : 0); if (s < bs && D.los(L, H.x, H.z, m.x, m.z)) { bs = s; b = m; } } if (!b) for (const o of barrels) { const d = Math.hypot(o.x - H.x, o.z - H.z); if (d < Math.min(range, 4) && d < bs) { bs = d; b = o; } } return b; }
function aim(range) { if (ctl.mouse && ctl.cursor && !touch) { const c = ctl.cursor, m = [...mobs, ...barrels].filter(o => !o.dead && Math.hypot(o.x - c.x, o.z - c.z) < o.r + 0.9).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0], p = m || c; H.face = Math.atan2(p.x - H.x, p.z - H.z); H.tgt = m; return m || { x: c.x, z: c.z, ground: 1 }; } const m = target(range); if (m) { H.face = Math.atan2(m.x - H.x, m.z - H.z); H.tgt = m; } return m; }
function start(k, dur, fn) { H.act = { k, t: 0, dur, fn, f: H.combo++ % 2 }; }
function shoot(o) { const s = { r: 0.3, life: 1.4, y: 1.15, hit: new Set(), ...o }; s.o = new T.Mesh(SG[s.g], SM[s.g] || glowM); s.o.position.set(s.x, s.y, s.z); s.o.rotation.y = Math.atan2(s.vx, s.vz); if (s.big) s.o.scale.setScalar(s.big); world.add(s.o); shots.push(s); return s; }
const cy = (a, b, h, n = 5) => new T.CylinderGeometry(a, b, h, n), ico = new T.IcosahedronGeometry(1, 1), HP = Math.PI / 2;
const glowM = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), litM = new T.MeshStandardMaterial({ vertexColors: true, emissive: '#554430' });
const SG = { arrow: merge([[cy(0.022, 0.022, 0.8), '#c9a06a', [0, 0, 0], [HP, 0, 0]], [cy(0, 0.06, 0.18, 4), '#f4f7f8', [0, 0, 0.48], [HP, 0, 0]], [new T.BoxGeometry(1, 1, 1), '#e7dfc8', [0, 0, -0.36], , [0.13, 0.012, 0.16]]]), dart: merge([[cy(0.03, 0.03, 0.75), '#ff8d6a', [0, 0, 0], [HP, 0, 0]], [cy(0, 0.075, 0.2, 4), '#ffd0b0', [0, 0, 0.45], [HP, 0, 0]]]), ember: merge([[ico, '#ffb347', , , [0.17, 0.17, 0.22]]]), bolt: merge([[ico, '#ffcf7a', , , [0.13, 0.13, 0.3]]]), frost: merge([[ico, '#a8ecff', , , [0.13, 0.13, 0.34]]]), soul: merge([[ico, '#7dffd6', , , [0.18, 0.18, 0.24]]]), fire: merge([[ico, '#ffb347', , , 0.34]]), heart: merge([[cy(0, 0.13, 1.8, 5), '#fff2c0', [0, 0, 0], [HP, 0, 0]]]) }, SM = { arrow: litM };
const TRAIL = { ember: '#ff6a1f', bolt: '#ff8a2f', frost: '#5cc8ff', soul: '#38d9a5', fire: '#ff6a1f', heart: '#ffd27a', dart: '#c0401f' };
function basic() {
  const C = I.CLASSES[S.cls]; aim(C.range + (S.cls === 'warden' ? 0.6 : 2)); const dur = 1 / (st.aps * (buff('haste') ? 1.25 : 1)), two = () => st.legs.twin && Math.random() < 0.3;
  if (S.cls === 'warden') start('swing', dur, a => { const go = () => { sfx('swing'); const [fx, fz] = dirOf(H.face); F.put('slash', H.x, H.z, 2.75, '#ffd9a8', { life: 0.24, rot: H.face, y: 1 }).scale.x *= a.f ? -1 : 1; let n = 0; for (const m of [...mobs, ...barrels]) { if (m.dead) continue; const dx = m.x - H.x, dz = m.z - H.z, d = Math.hypot(dx, dz) || 1; if (d < C.range + m.r && (dx * fx + dz * fz) / d > 0.25) { hit(m, 1, { kx: dx / d, kz: dz / d, k: 3 }); n++; } } if (n) gain(); }; go(); if (two()) setTimeout(() => mode === 'play' && !H.dead && go(), 110); });
  else { const bow = S.cls === 'strider'; start(bow ? 'shoot' : 'cast', dur, () => { const n = two() ? 2 : 1; sfx(bow ? 'arrow' : 'bolt'); for (let i = 0; i < n; i++) { const [fx, fz] = dirOf(H.face + (n > 1 ? (i - 0.5) * 0.14 : 0)); shoot({ g: bow ? 'arrow' : 'bolt', x: H.x + fx * 0.6, z: H.z + fz * 0.6, vx: fx * (bow ? 21 : 16), vz: fz * (bow ? 21 : 16), mul: 1, basic: 1, splash: bow ? 0 : 1.1, k: 2, life: bow ? 0.55 : 0.7 }); } }); }
}
const gain = () => { H.sp = Math.min(100, H.sp + 4); };
function skill(i) {
  const C = I.CLASSES[S.cls].sk[i], r = S.sk[i]; if (!r || H.dead || H.act && H.act.t < 0.4 || H.leap) return 0; if (H.cds[i] > 0) return 0; if (H.sp < C.cost) { sfx('no'); ui.need(i); return 0; }
  const mul = C.mul * rank(i), t = aim({ leap: 8, rain: 10, chain: 9 }[C.id] || 10); if ((C.id === 'chain') && !(t && !t.barrel && !t.ground)) { if (!target(9) || target(9).barrel) { sfx('no'); return 0; } }
  H.sp -= C.cost; H.cds[i] = C.cd * st.cdm; const [fx, fz] = dirOf(H.face), dur = 0.42;
  ({
    whirl() { H.spin = 1.5; H.spt = 0; H.spm = mul; H.act = null; },
    leap() { let dx = t ? t.x - H.x : fx * 5, dz = t ? t.z - H.z : fz * 5, d = Math.hypot(dx, dz) || 1, k = Math.min(1, 7.5 / d); if (t && !t.ground) k = Math.max(0, Math.min(k, (d - 0.7) / d)); let tx = H.x + dx * k, tz = H.z + dz * k; for (let q = 0; q < 12 && (!free(tx, tz, 0.45) || !D.los(L, H.x, H.z, tx, tz)); q++) { tx += (H.x - tx) * 0.2; tz += (H.z - tz) * 0.2; } H.leap = { t: 0, x0: H.x, z0: H.z, tx, tz, mul }; H.act = null; sfx('dash'); },
    oath() { H.buffs.oath = 8; H.hp = Math.min(st.max, H.hp + st.max * 0.18); sfx('roar'); start('raise', 0.5, () => { }); F.put('ring', H.x, H.z, 6, '#ff8a3c', { life: 0.6 }); F.burst(H.x, 0.5, H.z, 34, '#ff8a3c', { v: 3, up: 5, s: 0.6, life: 0.9 }); flash(H.x, H.z, '#ff8a3c', 70); },
    fan() { start('shoot', dur, () => { sfx('arrow'); for (let j = -3; j <= 3; j++) { const [a, b] = dirOf(H.face + j * 0.17); shoot({ g: 'arrow', x: H.x + a * 0.6, z: H.z + b * 0.6, vx: a * 20, vz: b * 20, mul, k: 3, life: 0.5 }); } }); },
    rain() { const x = t ? t.x : H.x + fx * 5, z = t ? t.z : H.z + fz * 5; start('shoot', dur, () => { sfx('arrow'); zones.push({ x, z, r: 3, t: 0, dur: 3, tick: 0, mul, o: F.put('rain', x, z, 3, '#d9e27a', { life: 1e9 }) }); }); },
    pierce() { start('shoot', dur, () => { sfx('arrow'); sfx('zap'); shake = 0.2; flash(H.x, H.z, '#ffe2a0', 40); shoot({ g: 'heart', x: H.x + fx, z: H.z + fz, vx: fx * 30, vz: fz * 30, mul, pierce: 1, k: 5, life: 0.55, r: 0.6 }); }); },
    fireball() { start('cast', dur, () => { sfx('bolt'); shoot({ g: 'fire', x: H.x + fx * 0.7, z: H.z + fz * 0.7, vx: fx * 14, vz: fz * 14, mul, boom: 2.7, life: 0.85 }); }); },
    nova() { start('raise', dur, () => { sfx('ice'); frost(H.x, H.z, 4.8, mul, 2); }); },
    chain() { start('cast', dur, () => { let p = { x: H.x + fx * 0.5, z: H.z + fz * 0.5 }, c = t && !t.dead && !t.barrel && !t.ground ? t : target(9); const used = new Set(); sfx('zap'); for (let n = 0; n < 5 && c && !c.barrel; n++) { F.bolt(p.x, 1.3, p.z, c.x, 1.1, c.z); F.bolt(p.x, 1.3, p.z, c.x, 1.1, c.z, '#ffffff'); flash(c.x, c.z, '#8fd0ff', 45); used.add(c); hit(c, mul, { stun: 0.35 }); p = c; c = mobs.filter(m => !m.dead && !used.has(m) && Math.hypot(m.x - p.x, m.z - p.z) < 6 && D.los(L, p.x, p.z, m.x, m.z)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; } }); },
  })[C.id](); return 1;
}
function frost(x, z, r, mul, stun) { F.put('ring', x, z, r * 1.1, '#8fe4ff', { life: 0.5 }); F.burst(x, 0.4, z, 46, '#9fe8ff', { v: r * 2.6, up: 1.6, s: 0.5, life: 0.6 }); flash(x, z, '#8fe4ff', 60); area(x, z, r, mul, { stun, chill: 3.5, quiet: 1 }); }
function boom(s) { F.put('ring', s.x, s.z, s.boom * 1.25, '#ff9a3c', { life: 0.4 }); F.burst(s.x, 0.7, s.z, 40, '#ff7a24', { v: 6.5, up: 3, s: 1, life: 0.6, grow: 0.6 }); F.burst(s.x, 0.7, s.z, 10, '#3a302c', { solid: 1, v: 4, up: 4, s: 0.14, g: 9 }); flash(s.x, s.z, '#ff8a3c', 90); shake = Math.max(shake, 0.25); sfx('boom'); area(s.x, s.z, s.boom, s.mul, { burn: 0.25, k: 4, quiet: 1 }); }
function dodge() { if (H.dead || H.dcd > 0 || H.leap) return; let [x, z] = ctl.dir(); if (!x && !z) { if (ctl.cursor && !touch) { x = ctl.cursor.x - H.x; z = ctl.cursor.z - H.z; } else [x, z] = dirOf(H.face); } const d = Math.hypot(x, z) || 1; H.dodge = { t: 0, x: x / d, z: z / d }; H.dcd = 1.8 * st.cdm; H.act = null; H.spin = 0; H.face = Math.atan2(x, z); sfx('dash'); if (st.legs.frost) { sfx('ice'); frost(H.x, H.z, 3, 0.8, 0.8); } }

// --- loot
const drawIcon = (c, k, color) => { c.fillStyle = color; c.strokeStyle = '#0b0807'; c.lineWidth = 1.6; const p = new Path2D(I.ICON[k]); c.stroke(p); c.fill(p, 'evenodd'); }; g.drawIcon = drawIcon;
const itex = {}, sprite = (key, draw) => itex[key] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.scale(4, 4); draw(x); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.3, side: T.DoubleSide }); })();
const plane = new T.PlaneGeometry(1, 1), beamM = I.RAR.map(r => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { c: { value: new T.Color(r.c) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying vec2 u;void main(){float a=pow(1.-abs(u.x-.5)*2.,2.5)*(1.-u.y)*smoothstep(0.,.05,u.y);gl_FragColor=vec4(c*a*1.4,a);}' }));
const goldG = merge([0, 1, 2, 3, 4].map(i => [cy(0.13, 0.13, 0.05, 8), i % 2 ? '#ffd25a' : '#e8ac3a', [Math.cos(i * 2.4) * 0.16 * (i > 0), 0.04 + (i === 0 ? 0.05 : 0), Math.sin(i * 2.4) * 0.16], [0.15 * i, 0, 0.1 * i]])), goldM = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.35, emissive: '#6a4510' });
function mk(d, x, z) {
  const o = new T.Group(); let tx = x, tz = z; for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, r = rnd(0.5, 1.6), px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (free(px, pz, 0.2)) { tx = px; tz = pz; break; } } if (!free(tx, tz, 0.1)) { tx = H.x; tz = H.z; }
  if (d.gold) o.add(new T.Mesh(goldG, goldM)); else { const m = new T.Mesh(plane, d.pot ? sprite('pot', c => { c.fillStyle = '#0b0807'; c.fill(new Path2D('M8 1h8v7l5 7a8 8 0 0 1-18 0l5-7z')); c.fillStyle = '#d8332d'; c.fill(new Path2D('M10 9h4l5 7a7 6 0 0 1-14 0z')); c.fillStyle = '#e9dfc6'; c.fillRect(9.5, 2, 5, 4); }) : sprite(d.it.k + d.it.r, c => drawIcon(c, d.it.k, I.RAR[d.it.r].c))); m.scale.setScalar(d.pot ? 0.6 : 0.85); m.rotation.set(-0.5, Math.PI / 4, 0, 'YXZ'); m.position.y = 0.5; o.add(m); if (d.it && d.it.r) { const b = new T.Mesh(plane, beamM[d.it.r]); b.scale.set(0.3 + d.it.r * 0.12, d.it.r * 1.7, 1); b.position.y = d.it.r * 0.85; b.rotation.y = Math.PI / 4; b.renderOrder = 4; o.add(b); } }
  world.add(o); o.position.set(x, 0.5, z); return Object.assign(d, { x: tx, z: tz, x0: x, z0: z, t: 0, o });
}
function dropItem(it, x = H.x, z = H.z) { drops.push(mk({ it }, x, z)); sfx(it.r === 3 ? 'legend' : it.r === 2 ? 'rare' : 'drop'); if (it.r === 3) flash(x, z, '#ff9147', 60); }
function dropGold(x, z, n) { const v = Math.round((4 + Math.random() * 6) * I.pow(S.floor) * n * st.gm); for (let i = 0; i < Math.min(6, 1 + n / 2); i++) drops.push(mk({ gold: Math.ceil(v / Math.min(6, 1 + n / 2)) }, x, z)); }

// --- monsters
function wakeUp(m) { if (m.awake) return; m.awake = 1; for (const o of mobs) if (!o.awake && !o.d.boss && Math.hypot(o.x - m.x, o.z - m.z) < 5.5) o.awake = 1; if (m.d.boss) { sfx('roar'); shake = 0.5; A.mood(L.th, 1); ui.banner(THEMES[L.th].bn, THEMES[L.th].bt); } }
function danger(x, z, r, dur, dm, m, o = {}) { zones.push({ x, z, r, t: 0, dur, foe: 1, dm, m, ...o, o: F.put('zone', x, z, r, o.c || '#ff3a20', { life: dur }) }); }
function foeShot(m, k, a, sp, dm, o = {}) { const [x, z] = dirOf(a); shoot({ g: k, foe: 1, m, dm, x: m.x + x * (m.r + 0.2), z: m.z + z * (m.r + 0.2), vx: x * sp, vz: z * sp, life: 2.4, r: 0.28, ...o }); }
function mobTick(m, dt) {
  const d = m.d, dx = H.x - m.x, dz = H.z - m.z, ds = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz); m.mv = 0; m.hidden = !L.seen[(m.z / TS | 0) * N + (m.x / TS | 0)] && !(ds < 14 && D.los(L, m.x, m.z, H.x, H.z));
  if (m.dead) { m.dead += dt; return; } m.vx *= Math.exp(-7 * dt); m.vz *= Math.exp(-7 * dt); if (Math.abs(m.vx) + Math.abs(m.vz) > 0.05) step(m, m.vx * dt, m.vz * dt); if (m.chill > 0) m.chill -= dt;
  if (m.burn > 0) { const o = m.burn; m.burn -= dt; if ((o * 2 | 0) !== (m.burn * 2 | 0)) { m.hp -= m.bd; F.burst(m.x, 0.8, m.z, 4, '#ff7a24', { v: 0.6, up: 2, s: 0.5 }); text(m.x, 1.8, m.z, fmt(m.bd), '#ff9a4a'); if (m.hp <= 0) return kill(m); } }
  if (m.stun > 0) { m.stun -= dt; return; } if (!m.awake) { if (ds < (d.boss ? 11 : 9.5) && !H.dead && D.los(L, m.x, m.z, H.x, H.z)) wakeUp(m); return; } if (H.dead) return;
  if (m.el === 'burn' && (m.et = (m.et || 1.5) - dt) < 0) { m.et = 2.4; danger(m.x, m.z, 1.8, 1.1, m.dm * 0.9, m); }
  const slow = m.chill > 0 ? 0.5 : 1; m.cd -= dt * slow; m.see = ds < 14 && D.los(L, m.x, m.z, H.x, H.z);
  if (m.leap) { const q = m.leap; q.t += dt / q.dur; const u = Math.min(1, q.t); m.x = q.x + (q.tx - q.x) * u; m.z = q.z + (q.tz - q.z) * u; m.y = Math.sin(u * Math.PI) * q.h; if (u >= 1) { m.leap = null; m.y = 0; q.fn?.(); } return; }
  if (m.act) { const a = m.act; a.t += dt * slow / a.dur; if (a.t < 0.45 && !a.fix) m.face = to; if (a.t >= 0.5 && !a.done) { a.done = 1; a.fn(); } if (a.t >= 1) m.act = null; return; }
  if (d.boss) return bossTick(m, dt, ds, to, slow);
  if (d.kind === 'melee' || d.kind === 'slam' || d.kind === 'leap') {
    if (ds < d.reach + H.r && m.see) { m.face = to; if (m.cd <= 0) { m.cd = d.cd * rnd(0.9, 1.3); if (d.kind === 'slam') { const [a, b] = dirOf(to); danger(m.x + a * 1.5, m.z + b * 1.5, 2.1, d.wind * 0.5, m.dm, m, { slam: 1 }); m.act = { k: 'chop', t: 0, dur: d.wind, fix: 1, fn() { } }; } else m.act = { k: d.act, t: 0, dur: d.wind, fn() { if (Math.hypot(H.x - m.x, H.z - m.z) < d.reach + H.r + 0.45) hurt(m.dm, m); } }; } return; }
    if (d.kind === 'leap' && m.see && ds > 3 && ds < 6.5 && m.cd <= 0) { m.cd = d.cd * 2; const [a, b] = dirOf(to), tx = H.x - a * 0.7, tz = H.z - b * 0.7; if (free(tx, tz, 0.4)) { m.act = { k: 'chop', t: 0, dur: 0.6, fn() { m.leap = { t: 0, dur: 0.32, x: m.x, z: m.z, tx, tz, h: 1, fn() { if (Math.hypot(H.x - m.x, H.z - m.z) < 1.5) hurt(m.dm, m); } }; m.act = null; } }; return; } }
    return walk(m, dt, slow);
  }
  if (m.see && ds < 9.5) {
    m.face = to; if (m.cd <= 0) { m.cd = d.cd * rnd(0.85, 1.3); if (d.kind === 'summon' && m.sum < 4 && Math.random() < 0.6) { m.act = { k: 'raise', t: 0, dur: d.wind, fn() { for (let i = 0; i < 2; i++) { const x = m.x + rnd(-1.8, 1.8), z = m.z + rnd(-1.8, 1.8); if (free(x, z, 0.45)) { m.sum++; spawn('skel', x, z, { awake: 1 }).hp *= 0.6; } } } }; } else m.act = { k: d.kind === 'summon' ? 'cast' : d.act, t: 0, dur: d.wind, fn() { sfx(d.act === 'shoot' ? 'arrow' : 'bolt'); foeShot(m, d.shot, Math.atan2(H.x - m.x, H.z - m.z), d.shot === 'dart' ? 11 : 7.5, m.dm); } }; return; }
    if (ds < 4) { const [a, b] = dirOf(to); m.mv = 1; step(m, -a * m.sp * slow * dt * 0.8, -b * m.sp * slow * dt * 0.8); } return;
  }
  walk(m, dt, slow);
}
function walk(m, dt, slow) {
  let dx = H.x - m.x, dz = H.z - m.z; const cx = m.x / TS | 0, cz = m.z / TS | 0, k = cz * N + cx;
  if (!m.see || m.bx > 0) { let best = flow[k] < 0 ? 999 : flow[k], bx = 0, bz = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = flow[k + a + b * N]; if (v >= 0 && v < best) { best = v; bx = a; bz = b; } } if (bx || bz) { dx = (cx + bx + 0.5) * TS - m.x; dz = (cz + bz + 0.5) * TS - m.z; } else if (!m.see) return; }
  const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; for (const o of mobs) { if (o === m || o.dead) continue; const ax = m.x - o.x, az = m.z - o.z, q = Math.hypot(ax, az), w = m.r + o.r + 0.25; if (q < w && q > 0.001) { dx += ax / q * (1 - q / w) * 1.9; dz += az / q * (1 - q / w) * 1.9; } }
  const v = m.sp * slow * dt; m.bx = Math.max(0, (m.bx || 0) - dt * 2); step(m, dx * v, dz * v); const f = Math.atan2(dx, dz); m.face += Math.atan2(Math.sin(f - m.face), Math.cos(f - m.face)) * Math.min(1, dt * 9); m.mv = slow;
}
function bossTick(m, dt, ds, to, slow) {
  const rage = m.hp < m.max * 0.5; if (rage && !m.raged) { m.raged = 1; sfx('roar'); shake = 0.4; text(m.x, 4, m.z, 'Enraged', '#ff6a5c', 1); }
  if (m.cd > 0) { m.face = to; if (ds > m.r + 1.8) walk(m, dt, slow); return; }
  const next = (k, dur, fn, cd = 1.2) => { m.act = { k, t: 0, dur, fn }; m.cd = cd * (rage ? 0.6 : 1) + dur * 0.5; }, dm = m.dm, p = m.pat++, room = L.exit, inR = () => [rnd(room.x + 1, room.x + room.w - 1) * TS, rnd(room.z + 1, room.z + room.h - 1) * TS], ring = (n, k, sp, off = 0) => { for (let i = 0; i < n; i++) foeShot(m, k, i / n * 6.283 + off, sp, dm * 0.8); };
  const adds = (k, n) => { const live = mobs.filter(o => !o.dead && !o.d.boss && o.awake).length; for (let i = 0; i < n && live + i < 9; i++) { const a = Math.random() * 6.28, x = m.x + Math.sin(a) * 3, z = m.z + Math.cos(a) * 3; if (free(x, z, 0.45)) spawn(k, x, z, { awake: 1 }).hp *= 0.6; } };
  const slam = (r, w) => { const [a, b] = dirOf(to), q = Math.min(ds, m.r + 1.7); danger(m.x + a * q, m.z + b * q, r, w * 0.5, dm * 1.25, m, { slam: 1 }); next('chop', w, () => { }); m.act.fix = 1; };
  if (m.k === 'abbot') [() => slam(2.6, 1.5), () => next('raise', 1.2, () => { sfx('ice'); ring(rage ? 22 : 16, 'soul', 6); if (rage) setTimeout(() => !m.dead && mode === 'play' && ring(16, 'soul', 5, 0.2), 450); }), () => slam(2.6, 1.3), () => next('raise', 1.1, () => adds('skel', rage ? 5 : 3), 2), () => next('raise', 0.9, () => { sfx('warn'); for (let i = 0; i < (rage ? 8 : 5); i++) { const x = i ? H.x + rnd(-4, 4) : H.x, z = i ? H.z + rnd(-4, 4) : H.z; danger(x, z, 1.7, 0.9 + i * 0.14, dm, m, { c: '#2fe0a8', pil: '#5affc8' }); } }, 1.6)][p % 5]();
  else if (m.k === 'widow') [() => { const tx = H.x, tz = H.z; danger(tx, tz, 2.7, 1.05, dm * 1.3, m, { slam: 1, c: '#4fc8ff' }); m.act = { k: 'chop', t: 0, dur: 0.7, fix: 1, fn() { m.act = null; m.leap = { t: 0, dur: 0.7, x: m.x, z: m.z, tx, tz, h: 4 }; } }; m.cd = rage ? 1 : 1.8; }, () => next('chop', 0.9, () => { sfx('ice'); for (let i = -4; i <= 4; i++) foeShot(m, 'frost', to + i * 0.17, 8.5, dm * 0.8); }), () => slam(2.6, 1.2), () => next('chop', 1, () => adds('spider', rage ? 4 : 3), 1.8), () => next('chop', 0.9, () => { sfx('warn'); for (let r = 1; r < 4; r++) for (let i = 0; i < r * 5; i++) { const a = i / (r * 5) * 6.283 + r * 0.4; danger(m.x + Math.sin(a) * r * 2.7, m.z + Math.cos(a) * r * 2.7, 1.25, 0.6 + r * 0.32, dm, m, { c: '#4fc8ff', pil: '#a8ecff' }); } }, 1.8)][p % 5]();
  else [() => slam(3, 1.4), () => { const [a, b] = dirOf(to); let q = 9; while (q > 1 && !free(m.x + a * q, m.z + b * q, 0.75)) q -= 0.5; for (let i = 1; i <= q / 1.6; i++) danger(m.x + a * i * 1.6, m.z + b * i * 1.6, 1.5, 0.75 + i * 0.05, dm * 1.2, m, { slam: i % 3 === 0 }); const tx = m.x + a * q, tz = m.z + b * q; m.act = { k: 'chop', t: 0, dur: 1.4, fix: 1, fn() { m.act = null; sfx('dash'); m.leap = { t: 0, dur: 0.38, x: m.x, z: m.z, tx, tz, h: 0.2 }; } }; m.cd = rage ? 1.1 : 1.9; }, () => next('raise', 1.1, () => { sfx('warn'); for (let i = 0; i < (rage ? 14 : 9); i++) { const [x, z] = i < 3 ? [H.x + rnd(-2, 2), H.z + rnd(-2, 2)] : inR(); danger(x, z, 2, 1 + i * 0.13, dm, m, { met: 1 }); } }, 2), () => slam(3, 1.2), () => next('raise', 1, () => { sfx('boom'); ring(20, 'ember', 7); setTimeout(() => !m.dead && mode === 'play' && ring(20, 'ember', 6, 0.16), 380); }), () => next('raise', 0.9, () => adds('imp', 3), 1.4)][p % 6]();
}

// --- frame
function tick(dt) {
  if (hitstop > 0) { hitstop -= dt; dt *= 0.15; }
  if ((flowT -= dt) < 0) { flowT = 0.2; D.flood(L, H.x / TS | 0, H.z / TS | 0, 30, flow); } if ((seenT -= dt) < 0) { seenT = 0.15; explore(); if (dirty && (dirty += 0.15) > 6) persist(); }
  // hero
  if (H.dead) H.dead += dt; else {
    H.hp = Math.min(st.max, H.hp + (st.regen + st.max * 0.002) * dt); H.sp = Math.min(100, H.sp + st.sp * dt); H.cds = H.cds.map(c => Math.max(0, c - dt)); for (const k of ['dcd', 'inv', 'pcd', 'slow', 'dawn']) H[k] = Math.max(0, (H[k] || 0) - dt); for (const k in H.buffs) H.buffs[k] = Math.max(0, H.buffs[k] - dt);
    let [ix, iz] = ctl.dir(); H.mv = 0; const act = ctl.act();
    if (H.want != null) { if (skill(H.want) || (H.wt = (H.wt || 0) + dt) > 0.3) { H.want = null; H.wt = 0; } }
    if (H.dodge) { const q = H.dodge; q.t += dt; step(H, q.x * 15 * dt, q.z * 15 * dt); F.burst(H.x, 0.5, H.z, 1, '#8fa0a8', { v: 0.4, up: 0.6, s: 0.7, life: 0.35, a: 0.4 }); if (q.t > 0.3) H.dodge = null; }
    else if (H.leap) { const q = H.leap; q.t += dt / 0.48; const u = Math.min(1, q.t); H.x = q.x0 + (q.tx - q.x0) * u; H.z = q.z0 + (q.tz - q.z0) * u; H.y = Math.sin(u * Math.PI) * 2.6; H.inv = 0.15; if (u >= 1) { H.y = 0; H.leap = null; F.put('ring', H.x, H.z, 4, '#ffd9a0', { life: 0.4 }); F.burst(H.x, 0.2, H.z, 26, '#8d8578', { solid: 1, v: 6, up: 3.5, s: 0.16, g: 11, life: 0.8 }); F.burst(H.x, 0.3, H.z, 20, '#ffb060', { v: 6, s: 0.6 }); shake = 0.4; sfx('boom'); area(H.x, H.z, 3.1, q.mul, { stun: 1.1, k: 4, quiet: 1 }); } }
    else {
      if (H.spin > 0) { H.spin -= dt; if ((H.spt -= dt) <= 0) { H.spt = 0.22; sfx('swing'); F.put('slash', H.x, H.z, 2.9, '#ffb070', { life: 0.26, rot: clock * 22, y: 0.9 }); F.put('slash', H.x, H.z, 2.9, '#ffb070', { life: 0.26, rot: clock * 22 + 3.14, y: 0.9 }); if (area(H.x, H.z, 2.7, H.spm, { k: 1 })) H.sp = Math.min(100, H.sp + 1); } }
      else if (H.act) { const a = H.act; a.t += dt / a.dur; if (a.t >= 0.4 && !a.done) { a.done = 1; a.fn(a); } if (a.t >= 1) H.act = null; }
      if (act && !H.act && !(H.spin > 0)) { const far = !ix && !iz && ctl.auto(); if (far && Math.hypot(far.x - H.x, far.z - H.z) - far.r > I.CLASSES[S.cls].range * 0.92) { const d = Math.hypot(far.x - H.x, far.z - H.z); ix = (far.x - H.x) / d; iz = (far.z - H.z) / d; } else basic(); }
      const il = Math.hypot(ix, iz); if (il > 0.12) { const k = Math.min(1, il) / il, v = st.spd * (H.act ? 0.5 : 1) * (H.spin > 0 ? 0.8 : 1) * (buff('haste') ? 1.25 : 1) * (H.slow > 0 ? 0.65 : 1) * dt; step(H, ix * k * v, iz * k * v); H.mv = Math.min(1, il) * (H.act ? 0.5 : 1); if (!H.act) { const f = Math.atan2(ix, iz); H.face += Math.atan2(Math.sin(f - H.face), Math.cos(f - H.face)) * Math.min(1, dt * 16); } }
    }
    for (const c of chests) if (!c.open && Math.hypot(c.x - H.x, c.z - H.z) < 2.3) { c.open = 0.001; sfx('chest'); dropGold(c.x, c.z, 4); const n = ri(1, 2); for (let i = 0; i < n; i++) dropItem(I.item(S.cls, S.floor, 1.3, undefined, i ? undefined : Math.random() < 0.06 ? 3 : Math.random() < 0.35 ? 2 : 1), c.x, c.z); if (Math.random() < 0.5) drops.push(mk({ pot: 1 }, c.x, c.z)); }
    for (const s of shrines) if (!s.used && Math.hypot(s.x - H.x, s.z - H.z) < 2.2) { s.used = 1; H.buffs[s.k] = 30; sfx('shrine'); s.gem.visible = false; F.drop(s.glow); F.put('ring', s.x, s.z, 4, s.col, { life: 0.7 }); F.burst(s.x, 1.6, s.z, 40, s.col, { v: 3, up: 3, s: 0.5, life: 1 }); ui.banner({ fury: 'Shrine of Fury', haste: 'Shrine of Haste', ward: 'Shrine of Warding' }[s.k], { fury: '40% more damage for 30 seconds', haste: '25% faster for 30 seconds', ward: '35% less damage taken for 30 seconds' }[s.k], 1); }
  }
  for (const c of chests) if (c.open && c.open < 1) { c.open = Math.min(1, c.open + dt * 3); c.lid.rotation.x = -c.open * 1.9; }
  for (const m of [...mobs]) mobTick(m, dt); for (const m of mobs) if (m.dead > 2.2) world.remove(m.m.root); mobs = mobs.filter(m => !(m.dead > 2.2));
  // projectiles
  for (const s of shots) { s.life -= dt; const n = 2; for (let i = 0; i < n && s.life > 0; i++) { s.x += s.vx * dt / n; s.z += s.vz * dt / n; if (D.wallAt(L, s.x, s.z)) { if (s.boom) { s.x -= s.vx * dt; s.z -= s.vz * dt; boom(s); } else F.burst(s.x, s.y, s.z, 5, TRAIL[s.g] || '#d8c8a0', { v: 2, s: 0.3, life: 0.25 }); s.life = 0; break; }
      if (s.foe) { if (Math.hypot(s.x - H.x, s.z - H.z) < s.r + H.r && !H.dead) { if (H.dodge || H.inv > 0) continue; hurt(s.dm, s.m); F.burst(s.x, s.y, s.z, 10, TRAIL[s.g], { v: 3, s: 0.4 }); s.life = 0; } }
      else for (const m of [...mobs, ...barrels]) { if (m.dead || s.hit.has(m) || Math.hypot(s.x - m.x, s.z - m.z) > s.r + m.r) continue; s.hit.add(m); if (s.boom) { boom(s); s.life = 0; break; } const v = Math.hypot(s.vx, s.vz); hit(m, s.mul, { kx: s.vx / v, kz: s.vz / v, k: s.k || 0 }); if (s.basic) gain(); if (s.splash) { F.burst(s.x, s.y, s.z, 10, TRAIL[s.g], { v: 3, s: 0.5, life: 0.3 }); for (const o of [...mobs]) if (o !== m && !o.dead && Math.hypot(o.x - s.x, o.z - s.z) < s.splash + o.r) hit(o, s.mul * 0.45, { proc: 1, quiet: 1 }); } if (!s.pierce) { s.life = 0; break; } } }
    s.o.position.set(s.x, s.y, s.z); if (TRAIL[s.g] && Math.random() < dt * 50) F.burst(s.x, s.y, s.z, 1, TRAIL[s.g], { v: 0.3, up: 0.4, s: s.g === 'fire' ? 1.1 : 0.55, life: 0.35 }); }
  shots = shots.filter(s => s.life > 0 || (world.remove(s.o), false));
  // zones
  for (const z of zones) { z.t += dt; if (z.foe) { if (z.met && z.t > z.dur - 0.45) { const u = (z.dur - z.t) / 0.45; F.burst(z.x + u * 3, 0.5 + u * 9, z.z - u * 3, 2, '#ff7a24', { v: 0.4, up: 0.4, s: 1.3, life: 0.4 }); } if (z.t >= z.dur) { z.end = 1; if (Math.hypot(H.x - z.x, H.z - z.z) < z.r + 0.15) hurt(z.dm, z.m); const c = z.c || '#ff6a2a'; F.put('ring', z.x, z.z, z.r * 1.2, c, { life: 0.35 }); F.burst(z.x, 0.3, z.z, z.slam || z.met ? 22 : 10, z.pil || c, { v: z.pil ? 0.8 : 5, up: z.pil ? 8 : 2.5, s: 0.6 }); if (z.slam || z.met) { sfx('boom'); shake = Math.max(shake, 0.25); F.burst(z.x, 0.2, z.z, 12, '#5a504a', { solid: 1, v: 5, up: 4, s: 0.15, g: 11 }); } } }
    else { if ((z.tick -= dt) <= 0) { z.tick = 0.3; area(z.x, z.z, z.r, z.mul, { chill: 0.6, quiet: 1 }); sfx('hit'); } for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * z.r, x = z.x + Math.cos(a) * r, y = z.z + Math.sin(a) * r; F.beam([x + 0.25, rnd(0.6, 3), y - 0.25], [x, 0, y], 0.03, '#ffe9b0', 0.12); } if (z.t >= z.dur) { z.end = 1; F.drop(z.o); } } }
  zones = zones.filter(z => !z.end);
  // drops
  for (const d of drops) { d.t += dt; const u = Math.min(1, d.t * 2.2), dd = Math.hypot(d.x - H.x, d.z - H.z); d.o.position.set(d.x0 + (d.x - d.x0) * u, Math.sin(u * Math.PI) * 1.4 + (d.gold ? 0 : 0.08 * Math.sin(clock * 3 + d.x)), d.z0 + (d.z - d.z0) * u); if (u < 1 || H.dead) continue;
    if (d.gold && dd < 3) { d.x0 = d.x = d.x + (H.x - d.x) * Math.min(1, dt * 9); d.z0 = d.z = d.z + (H.z - d.z) * Math.min(1, dt * 9); } if (dd > (d.gold ? 0.7 : 1.25)) { d.skip = 0; continue; }
    if (d.gold) { S.gold += d.gold; d.got = 1; sfx('gold'); text(H.x, 2.3, H.z, '+' + d.gold, '#ffd25a'); } else if (d.pot) { if (S.pot < 6) { S.pot++; d.got = 1; sfx('potion'); } } else if (S.bag.length < 24) { S.bag.push(d.it); d.got = 1; sfx('equip'); ui.found(d.it); } else if (!d.skip) { d.skip = 1; ui.note('Your bag is full. Sell something first.'); } if (d.got) { world.remove(d.o); dirty = dirty || 1; } }
  drops = drops.filter(d => !d.got);
  ui.hud(dt);
}
g.nearStairs = () => L && !L.camp && Math.hypot(L.stairs.x - H.x, L.stairs.z - H.z) < 3.7; g.descend = () => { if (L.open && g.nearStairs() && !H.dead) travel(S.floor + 1); };

const FL = new T.Color();
function draw(dt) {
  clock += dt; D.flameMat.uniforms.t.value = clock; if (camp) return drawCamp(dt);
  const face = (e, y = 0) => { e.m.root.position.set(e.x, (e.y || 0) + y, e.z); e.m.root.rotation.y = e.face; };
  face(H); pose(H.m, dt, { mv: H.dodge ? 1 : H.mv, act: H.spin > 0 ? { k: 'spin', t: 0 } : H.leap ? { k: 'chop', t: Math.min(0.99, H.leap.t * 0.5) } : H.act, dead: H.dead }, clock); H.m.body.rotation.x = H.dodge ? 0.5 : H.dead ? H.m.body.rotation.x : 0; H.flash = Math.max(0, (H.flash || 0) - dt * 5); H.m.mat.emissive.setRGB(H.flash * 0.7, 0, 0);
  for (const m of mobs) { m.m.root.visible = !m.hidden || !!m.awake; if (!m.m.root.visible) continue; face(m, m.dead > 1.4 ? (1.4 - m.dead) * 1.2 : 0); pose(m.m, m.stun > 0 ? 0 : dt, { mv: m.mv, act: m.act, dead: m.dead, stun: m.stun > 0 }, clock); m.flash = Math.max(0, (m.flash || 0) - dt * 7); const f = m.flash * 0.75; FL.setRGB(f, f, f); if (m.stun > 0 && m.chill > 0) FL.b += 0.35, FL.g += 0.18; else if (m.chill > 0) FL.b += 0.14; if (m.burn > 0) FL.r += 0.2; if (m.el) { col.set(ELITE[m.el][1]); FL.r += col.r * 0.1; FL.g += col.g * 0.1; FL.b += col.b * 0.1; } if (m.raged) FL.r += 0.12; m.m.mat.emissive.copy(FL); }
  if (trader) { pose(trader.m, dt, {}, clock); trader.m.root.rotation.y += Math.atan2(Math.sin(Math.atan2(H.x - trader.x, H.z - trader.z) - trader.m.root.rotation.y), Math.cos(Math.atan2(H.x - trader.x, H.z - trader.z) - trader.m.root.rotation.y)) * Math.min(1, dt * 4); } for (const s of shrines) { s.gem.rotation.y = clock; s.gem.position.y = Math.sin(clock * 2) * 0.08; }
  if (buff('oath') || buff('fury')) if (Math.random() < dt * 25) F.burst(H.x, 0.3, H.z, 1, '#ff8a3c', { v: 0.7, up: 2.2, s: 0.4, life: 0.7, jit: 0.4 });
  F.tick(dt); const e = 1 - Math.exp(-dt * 8); camT.x += (H.x - camT.x) * e; camT.z += (H.z - camT.z) * e; shake = Math.max(0, shake - dt * 1.8); const sx = Math.sin(clock * 71) * shake * 0.35, sz = Math.cos(clock * 83) * shake * 0.35, k = dist / Math.sqrt(3.69), dn = vh > vw ? 1.1 : 0.2;
  cam.position.set(camT.x + dn + k + sx, k * 1.3 + 0.6, camT.z + dn + k + sz); cam.lookAt(camT.x + dn + sx, 0.6, camT.z + dn + sz);
  lights(H, dt); gl.render(scene, cam); overlay(dt);
}
const col = new T.Color();
function lights(p, dt) {
  lamp.position.set(p.x - 2.2, 11, p.z - 4.2); lamp.target.position.set(p.x + 0.4, 0, p.z + 0.6); near.position.set(p.x + 0.8, 2.3, p.z + 0.8);
  const t = L.torches.map(t => [(t.x - p.x) ** 2 + (t.z - p.z) ** 2, t]).sort((a, b) => a[0] - b[0]);
  torch.forEach((l, i) => { const q = t[i]?.[1]; if (!q) { l.intensity = 0; return; } l.position.set(q.x + (q.a || 0) * 0.35, q.y + 0.5, q.z + (q.b || 0) * 0.35); l.intensity = (q.big ? 75 : q.dim ? 9 : 26) * (0.85 + 0.15 * Math.sin(clock * 11 + i * 9) * Math.sin(clock * 7.3 + i)) * Math.min(1, Math.max(0, 1.6 - Math.sqrt(t[i][0]) / 14)); });
  for (const f of flashes) { f.userData.t = Math.max(0, f.userData.t - dt * 4); f.intensity = f.userData.t * (f.userData.p || 0); }
}
const pv = new T.Vector3(), proj = (x, y, z) => { pv.set(x, y, z).project(cam); return [(pv.x + 1) / 2 * vw, (1 - pv.y) / 2 * vh]; };
function overlay(dt) {
  ox.setTransform(pr, 0, 0, pr, 0, 0); ox.clearRect(0, 0, vw, vh); if (mode === 'dead') return; ox.textAlign = 'center'; ox.lineJoin = 'round'; const label = (s, x, y, c, f) => { ox.font = f; ox.lineWidth = 3.5; ox.strokeStyle = 'rgba(8,5,4,.85)'; ox.strokeText(s, x, y); ox.fillStyle = c; ox.fillText(s, x, y); };
  const used = []; for (const d of drops) if (d.it && d.t > 0.5 && Math.hypot(d.x - H.x, d.z - H.z) < 11) { let [x, y] = proj(d.x, 1.15, d.z); while (used.some(u => Math.abs(u[0] - x) < 90 && Math.abs(u[1] - y) < 15)) y -= 16; used.push([x, y]); label(d.it.n, x, y, I.RAR[d.it.r].c, '600 14px Grenze,serif'); }
  if (trader && Math.hypot(trader.x - H.x, trader.z - H.z) < 10) { const [x, y] = proj(trader.x, 2.6, trader.z); label('Osk the Peddler', x, y, '#ffe0a0', '600 15px Grenze,serif'); }
  for (const m of mobs) { if (m.dead || m.d.boss || !m.m.root.visible || (m.hp >= m.max && !m.el)) continue; const [x, y] = proj(m.x, m.m.h * (m.el ? 1.25 : 1) + 0.35, m.z), w = m.el ? 62 : 36; if (m.el && m.awake) label(m.name, x, y - 7, ELITE[m.el][1], '600 14px Grenze,serif'); ox.fillStyle = 'rgba(8,5,4,.8)'; ox.fillRect(x - w / 2 - 1, y - 2, w + 2, 6); ox.fillStyle = m.el ? '#e8a13a' : '#c43a2e'; ox.fillRect(x - w / 2, y - 1, w * Math.max(0, m.hp / m.max), 4); }
  for (const t of texts) { t.t += dt; const [x, y] = proj(t.x, t.y + t.t * 1.5, t.z), k = t.big ? 1.35 + Math.max(0, 0.25 - t.t) * 2.4 : 1; ox.globalAlpha = Math.min(1, (0.85 - t.t) * 4) || 0; if (t.t < 0.85) label(t.s, x, y, t.c, `600 ${Math.round(17 * k)}px "Grenze Gotisch",serif`); } ox.globalAlpha = 1; texts = texts.filter(t => t.t < 0.85);
}

// --- the menu: three heroes around the last pyre
let camp = null;
function openCamp() { world.clear(); F.clear(); mobs = []; shots = []; zones = []; drops = []; texts = []; H = null; S = null; L = D.build(D.generate(1, true)); world.add(L.group); theme(0, true); ox.clearRect(0, 0, over.width, over.height); camp = { sel: save.last || 'warden', x: 45, z: 45, m: {} }; Object.keys(I.CLASSES).forEach((k, i) => { const m = make(k, { weapon: save.heroes[k]?.eq.weapon.k }); m.root.position.set(45 + (i - 1) * 1.3 - (i === 1 ? 2.3 : 1.2), 0, 45 - (i - 1) * 1.3 - (i === 1 ? 2.3 : 1.2)); m.root.rotation.y = Math.PI / 4; world.add(m.root); camp.m[k] = m; }); }
function toMenu() { persist(); mode = 'menu'; openCamp(); ui.show('menu'); A.mood(0, 0); }
g.choose = k => { if (camp) camp.sel = k; };
function drawCamp(dt) {
  const tall = vh > vw, d = tall ? Math.max(11, 5.6 / (0.5735 * cam.aspect)) : 12.5, off = tall ? d * 0.105 : 0, side = tall ? 0 : d * 0.17;
  for (const k in camp.m) { const m = camp.m[k], on = k === camp.sel; m.f = (m.f || 0) + ((on ? 1 : 0) - (m.f || 0)) * Math.min(1, dt * 6); pose(m, dt, {}, clock); m.root.scale.setScalar(1 + m.f * 0.13); m.mat.color.setScalar(0.42 + m.f * 0.58); }
  if (Math.random() < dt * 24) F.burst(45, 1, 45, 1, '#ff8a3c', { v: 0.6, up: 3, s: 0.16, life: 2, d: 0.2, jit: 0.4 }); F.tick(dt);
  const n = Math.sqrt(2.3), cx = 45 - side * 0.7, cz = 45 + side * 0.7; cam.position.set(cx + d / n, 1.1 - off + d * 0.55 / n, cz + d / n); cam.lookAt(cx, 1.1 - off, cz);
  lights({ x: 45, z: 45 }, dt); lamp.position.set(47, 9, 50); near.position.set(46.5, 1.6, 46.5); gl.render(scene, cam);
}

// --- input
const keys = new Set(), ctl = { mouse: false, down: 0, cursor: null, stick: null, atk: false, clear() { keys.clear(); ctl.down = 0; ctl.atk = false; ctl.stick = null; ui.stick(null); if (H) H.goal = null; },
  dir() { let x = 0, y = 0; if (bot) return bot.dir; if (ctl.stick) { x = ctl.stick.dx; y = ctl.stick.dy; } else { if (keys.has('KeyA') || keys.has('ArrowLeft')) x--; if (keys.has('KeyD') || keys.has('ArrowRight')) x++; if (keys.has('KeyW') || keys.has('ArrowUp')) y--; if (keys.has('KeyS') || keys.has('ArrowDown')) y++; const n = Math.hypot(x, y) || 1; x /= n; y /= n; } if (x || y) return [(x + y) * R2, (y - x) * R2];
    if (ctl.down && !ctl.act() && ctl.cursor && H) { const dx = ctl.cursor.x - H.x, dz = ctl.cursor.z - H.z, d = Math.hypot(dx, dz); if (d > 0.35) return [dx / d, dz / d]; } return [0, 0]; },
  act() { if (bot) return bot.atk; if (ctl.atk || keys.has('KeyJ')) return true; if (!ctl.down || !ctl.cursor) return false; if (keys.has('ShiftLeft') || ctl.hold) return true; const c = ctl.cursor; if ([...mobs, ...barrels].some(o => !o.dead && !(o.hidden && !o.awake) && Math.hypot(o.x - c.x, o.z - c.z) < o.r + 0.8)) { return true; } return false; },
  auto() { if (ctl.mouse && !touch && ctl.down) { const c = ctl.cursor; return !keys.has('ShiftLeft') && [...mobs, ...barrels].find(o => !o.dead && Math.hypot(o.x - c.x, o.z - c.z) < o.r + 0.8); } return target(6.5); } };
const KEYS = { Digit1: 0, Digit2: 1, Digit3: 2 };
addEventListener('keydown', e => { if (e.repeat) return; A.wake(); if (mode === 'play') { if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); keys.add(e.code); if (e.code in KEYS) H.want = KEYS[e.code]; if (e.code === 'Space') dodge(); if (e.code === 'KeyQ') usePotion(); if (e.code === 'KeyE') ui.use(); if (e.code === 'KeyM' || e.code === 'Tab') ui.map(); } ui.key(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => ctl.clear());
const ray = (x, y) => { pv.set(x / vw * 2 - 1, 1 - y / vh * 2, 0.5).unproject(cam).sub(cam.position); const k = (0.4 - cam.position.y) / pv.y; return { x: cam.position.x + pv.x * k, z: cam.position.z + pv.z * k }; };
let mp = null; const inp = $('over');
inp.addEventListener('pointerdown', e => { A.init(); if (mode !== 'play') return; if (e.pointerType === 'mouse' && !touch) { ctl.mouse = true; mp = [e.clientX, e.clientY]; ctl.cursor = ray(...mp); if (e.button === 2) H.want = 0; else if (e.button === 0) ctl.down = 1; return; } if (!ctl.stick) { ctl.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; try { inp.setPointerCapture(e.pointerId); } catch { /* synthetic */ } ui.stick(ctl.stick); } });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !touch) { ctl.mouse = true; mp = [e.clientX, e.clientY]; return; } const s = ctl.stick; if (s && s.id === e.pointerId) { let dx = e.clientX - s.x, dy = e.clientY - s.y; const d = Math.hypot(dx, dy), R = 52; if (d > R) { s.x += dx * (1 - R / d); s.y += dy * (1 - R / d); dx *= R / d; dy *= R / d; } s.dx = d < 7 ? 0 : dx / R; s.dy = d < 7 ? 0 : dy / R; const q = Math.hypot(s.dx, s.dy); if (q > 0) { const w = Math.min(1, q * 1.6) / q; s.dx *= w; s.dy *= w; } ui.stick(s, dx, dy); } });
const up = e => { if (ctl.stick && ctl.stick.id === e.pointerId) { ctl.stick = null; ui.stick(null); } if (e.pointerType === 'mouse' && e.button !== 2) ctl.down = 0; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('contextmenu', e => e.preventDefault()); for (const k of ['gesturestart', 'dblclick']) document.addEventListener(k, e => e.preventDefault());
document.addEventListener('touchmove', e => { if (!e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false });
for (const k of ['pointerup', 'touchend', 'click']) addEventListener(k, () => A.wake(), true);
const press = (el, dn, un) => { el.addEventListener('pointerdown', e => { e.preventDefault(); A.init(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } el.classList.add('on'); if (mode === 'play') dn(); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, () => { el.classList.remove('on'); un?.(); }); };
press($('b-atk'), () => { ctl.atk = true; }, () => { ctl.atk = false; }); press($('b-dodge'), dodge); press($('b-pot'), usePotion); for (let i = 0; i < 3; i++) press($('b-s' + i), () => { H.want = i; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') ui.pause(); if (S) persist(); A.hush(); } else A.wake(); }); addEventListener('pagehide', () => S && persist());

// --- loop
let bot = null, last = 0, slowN = 0, frames = 0;
function frame(t) { requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; if (g.hold) return; const dt = Math.min(0.05, raw || 0.016);
  if (raw < 0.2) { frames++; if (raw > 0.024) slowN++; if (frames >= 90) { if (slowN > 45 && quality > 0.8) { quality *= 0.85; size(); } frames = slowN = 0; } }
  if (ctl.mouse && mp && mode === 'play') ctl.cursor = ray(...mp); if (mode === 'play') tick(dt); if (mode !== 'panel') draw(mode === 'dead' ? dt * 0.3 : dt); }
g.redraw = () => draw(0.0001);
g.ui_equip = id => ui.equip(id); size(); ui.init(g); openCamp(); ui.show('menu'); document.fonts?.ready.then(() => document.body.classList.add('ready'));
if (location.hash.includes('test')) window.hp = { g, D, I, F, tick, draw, begin, openFloor, spawn, hurt, dropItem, skill, dodge, get H() { return H; }, get S() { return S; }, get L() { return L; }, get mobs() { return mobs; }, get drops() { return drops; }, get chests() { return chests; }, get flow() { return flow; }, get zones() { return zones; }, get shots() { return shots; }, set bot(b) { bot = b; }, get mode() { return mode; }, xp, usePotion, gl };
requestAnimationFrame(frame);
