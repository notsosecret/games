// Loot tables, stats and save data. No rendering here.
export const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], ri = (a, b) => Math.floor(rnd(a, b + 1));
export const RAR = [{ n: 'Common', c: '#cfc8b8' }, { n: 'Magic', c: '#7fb0ff' }, { n: 'Rare', c: '#ffe169' }, { n: 'Legendary', c: '#ff9147' }];
export const SLOTS = { weapon: 'Weapon', helm: 'Helm', chest: 'Armour', boots: 'Boots', ring: 'Ring', amulet: 'Amulet' };
export const CLASSES = {
  warden: { n: 'Warden', d: 'Heavy blade, heavy armour. Fights in the thick of it.', kinds: ['sword', 'axe', 'mace'], range: 2.3, aps: 1.55, mul: 1.05, life: 130, arm: 1.35, act: 'swing',
    sk: [{ id: 'whirl', n: 'Whirlwind', d: 'Spin through everything around you.', cost: 25, cd: 4, mul: 0.75, u: 'per hit' }, { id: 'leap', n: 'Skyfall', d: 'Leap onto your target and stun what you land on.', cost: 20, cd: 7, mul: 2.6, u: 'damage' }, { id: 'oath', n: 'Pyre Oath', d: 'Heal, hit harder and take less damage for 8 seconds.', cost: 15, cd: 16, mul: 0.3, u: 'bonus damage' }] },
  strider: { n: 'Strider', d: 'Quick bow and quicker feet. Kills before it is touched.', kinds: ['bow', 'crossbow'], range: 9, aps: 1.75, mul: 0.88, life: 105, arm: 1, act: 'shoot',
    sk: [{ id: 'fan', n: 'Fan of Arrows', d: 'Loose seven arrows in a wide arc.', cost: 20, cd: 3, mul: 0.85, u: 'per arrow' }, { id: 'rain', n: 'Arrow Rain', d: 'Pin an area down for 3 seconds and slow it.', cost: 30, cd: 8, mul: 0.6, u: 'per hit' }, { id: 'pierce', n: 'Heartseeker', d: 'A heavy shot that passes through every enemy in line.', cost: 25, cd: 5, mul: 3.4, u: 'damage' }] },
  cinder: { n: 'Cindermage', d: 'Fire, frost and lightning. Fragile up close.', kinds: ['staff', 'wand'], range: 8.5, aps: 1.5, mul: 1, life: 95, arm: 0.9, act: 'cast',
    sk: [{ id: 'fireball', n: 'Cinderburst', d: 'A ball of fire that explodes and burns.', cost: 22, cd: 2.6, mul: 2.1, u: 'damage' }, { id: 'nova', n: 'Frost Nova', d: 'Freeze everything near you for 2 seconds.', cost: 25, cd: 8, mul: 1.3, u: 'damage' }, { id: 'chain', n: 'Chain Lightning', d: 'Lightning that jumps between five enemies.', cost: 28, cd: 5, mul: 2, u: 'per enemy' }] },
};
export const PASSIVE = [{ id: 'might', n: 'Might', d: '+8% damage per rank' }, { id: 'vigour', n: 'Vigour', d: '+10% life per rank' }, { id: 'haste', n: 'Swiftness', d: '+4% attack speed, +2% movement per rank' }];
export const AFF = {
  dmg: ['Damage', 6, 16, '%'], life: ['Life', 8, 18, 'f'], armor: ['Armour', 6, 14, 'f'], crit: ['Critical chance', 3, 8, '%'], critd: ['Critical damage', 12, 35, '%'], aspd: ['Attack speed', 4, 10, '%'], move: ['Movement speed', 3, 7, '%'], loh: ['Life per hit', 1, 1.6, 'f'], regen: ['Life per second', 1, 2, 'f'], spirit: ['Spirit regeneration', 8, 22, '%'], cdr: ['Cooldown reduction', 4, 9, '%'], gold: ['Gold found', 12, 40, '%'],
};
const POOL = { weapon: ['dmg', 'crit', 'critd', 'aspd', 'loh', 'spirit', 'cdr'], helm: ['life', 'armor', 'crit', 'cdr', 'regen', 'spirit'], chest: ['life', 'armor', 'dmg', 'regen', 'loh'], boots: ['move', 'life', 'armor', 'regen', 'gold'], ring: ['dmg', 'crit', 'critd', 'aspd', 'loh', 'life', 'gold'], amulet: ['dmg', 'crit', 'critd', 'cdr', 'spirit', 'life', 'aspd'] };
const BASE = { sword: ['Longsword', 'Greatsword', 'War Blade'], axe: ['Hewer', 'Broadaxe', 'Reaver'], mace: ['Flanged Mace', 'Maul', 'Morningstar'], bow: ['Shortbow', 'Yew Bow', 'War Bow'], crossbow: ['Arbalest', 'Crossbow', 'Siege Bow'], staff: ['Ash Staff', 'Runed Staff', 'Ember Staff'], wand: ['Bone Wand', 'Carved Wand', 'Ember Wand'], helm: ['Hood', 'Sallet', 'Great Helm'], chest: ['Hauberk', 'Brigandine', 'Plate Coat'], boots: ['Boots', 'Greaves', 'Sabatons'], ring: ['Band', 'Signet', 'Seal'], amulet: ['Charm', 'Pendant', 'Reliquary'] };
const PRE = ['Grim', 'Hallowed', 'Ashen', 'Wolfish', 'Silent', 'Bitter', 'Sainted', 'Gilded', 'Savage', 'Moonlit'], SUF = ['of Embers', 'of the Crypt', 'of Thorns', 'of the Vigil', 'of Winter', 'of Ruin', 'of the Bell', 'of Mourning', 'of the Hound'], R1 = ['Grave', 'Dread', 'Raven', 'Storm', 'Bone', 'Night', 'Pyre', 'Oath'], R2 = ['mark', 'song', 'ward', 'bite', 'shroud', 'brand', 'fall', 'keeper'];
export const LEG = {
  storm: { s: 'weapon', n: 'Stormcaller', d: 'Critical hits release lightning that strikes two more enemies.' }, twin: { s: 'weapon', n: 'Twinfang', d: 'Basic attacks have a 30% chance to strike twice.' },
  bloom: { s: 'ring', n: 'Gravebloom', d: 'Slain enemies explode, damaging those around them.' }, dawn: { s: 'chest', n: 'Second Dawn', d: 'Survive a killing blow with half your life, once every 90 seconds.' },
  thorn: { s: 'helm', n: 'Crown of Thorns', d: 'Enemies that hit you take three times that damage.' }, frost: { s: 'boots', n: 'Wintertread', d: 'Dodging leaves a burst of frost behind you.' }, feast: { s: 'amulet', n: "The Hound's Tooth", d: 'Kills restore 4% of your life and 6 spirit.' },
};
export const pow = l => 1.16 ** (l - 1);
let uid = Date.now() % 1e9;
export function item(cls, lvl, bonus = 0, slot = pick(Object.keys(SLOTS)), force) {
  const x = Math.random() / (1 + bonus), r = force ?? (x < 0.022 ? 3 : x < 0.13 ? 2 : x < 0.5 ? 1 : 0), it = { id: ++uid, slot, r, l: lvl, a: [] };
  if (r === 3) { const o = Object.keys(LEG).filter(k => LEG[k].s === slot); it.leg = pick(o); }
  it.k = slot === 'weapon' ? pick(CLASSES[cls].kinds) : slot; const tier = BASE[it.k][Math.min(2, (lvl - 1) / 3 | 0)], q = pow(lvl) * (1 + r * 0.09) * rnd(0.9, 1.12);
  if (slot === 'weapon') it.dmg = Math.round(10 * q); else if (slot !== 'ring' && slot !== 'amulet') it.arm = Math.round({ helm: 8, chest: 14, boots: 6 }[slot] * q);
  const pool = [...POOL[slot]], n = [0, ri(1, 2), ri(3, 4), 4][r]; if (r === 0 && !it.dmg && !it.arm) it.a.push(roll(pick(pool), lvl, 0.7));
  while (it.a.length < n) it.a.push(roll(pool.splice(Math.random() * pool.length | 0, 1)[0], lvl, 0.8 + r * 0.12));
  it.n = r === 3 ? LEG[it.leg].n : r === 2 ? pick(R1) + pick(R2) : r === 1 ? (it.a.length > 1 ? `${pick(PRE)} ${tier} ${pick(SUF)}` : Math.random() < 0.5 ? `${pick(PRE)} ${tier}` : `${tier} ${pick(SUF)}`) : tier;
  it.g = Math.round((6 + r * r * 14) * pow(lvl) * rnd(0.9, 1.1)); return it;
}
function roll(k, l, m) { const [, a, b, t] = AFF[k]; return [k, Math.max(1, Math.round(rnd(a, b) * m * (t === 'f' ? pow(l) : 1)))]; }
export const affText = ([k, v]) => `+${v}${AFF[k][3] === '%' ? '%' : ''} ${AFF[k][0].toLowerCase()}`;
export const xpNeed = l => Math.round(90 * 1.24 ** (l - 1));
export function fresh(cls) {
  const w = item(cls, 1, 0, 'weapon', 0); w.dmg = 10; w.k = CLASSES[cls].kinds[0]; w.n = 'Worn ' + BASE[w.k][0].split(' ').pop(); w.g = 1;
  return { v: 1, cls, lv: 1, xp: 0, pts: 1, gold: 0, pot: 3, floor: 1, best: 1, kills: 0, sk: [1, 0, 0], pa: [0, 0, 0], eq: { weapon: w }, bag: [], won: 0 };
}
export function stats(h, swap) {
  const C = CLASSES[h.cls], s = Object.fromEntries(Object.keys(AFF).map(k => [k, 0])), eq = swap ? { ...h.eq, [swap.slot]: swap } : h.eq; let base = 6, arm = 0; s.legs = {};
  for (const it of Object.values(eq)) { if (!it) continue; if (it.dmg) base = it.dmg; if (it.arm) arm += it.arm; if (it.leg) s.legs[it.leg] = 1; for (const [k, v] of it.a) s[k] += v; }
  const [mi, vi, ha] = h.pa;
  s.hit = base * (1 + s.dmg / 100) * (1 + mi * 0.08) * (1 + (h.lv - 1) * 0.03) * C.mul; s.max = Math.round((C.life + (h.lv - 1) * 9 + s.life) * (1 + vi * 0.1)); s.arm = Math.round((arm + s.armor + h.lv * 2) * C.arm);
  s.cc = Math.min(0.75, 0.05 + s.crit / 100); s.cm = 1.6 + s.critd / 100; s.aps = C.aps * (1 + s.aspd / 100 + ha * 0.04); s.spd = 5.3 * (1 + Math.min(35, s.move) / 100 + Math.min(20, ha * 2) / 100); s.cdm = 1 - Math.min(0.5, s.cdr / 100); s.sp = 7 * (1 + s.spirit / 100); s.gm = 1 + s.gold / 100;
  s.dr = f => s.arm / (s.arm + 120 * pow(f)); s.dps = s.hit * s.aps * (1 + s.cc * (s.cm - 1)); s.tough = s.max / (1 - s.dr(h.floor)); return s;
}
export function compare(h, it) { const a = stats(h), b = stats(h, it); return { d: b.dps / a.dps - 1, t: b.tough / a.tough - 1 }; }
export const better = (h, it) => { const c = compare(h, it), cur = h.eq[it.slot]; return it.leg && !cur?.leg ? c.d + c.t > -0.15 : c.d * 1.1 + c.t > 0.015; };
const KEY = 'hollowpyre1';
export const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { heroes: {} }; } catch { return { heroes: {} }; } };
export const store = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* private mode */ } };
// 24-unit icon outlines, shared by the bag and the drops on the ground
export const ICON = {
  sword: 'M19 2l3 0 0 3-11 11 2 2-2 2-3-3-4 4-2-2 4-4-3-3 2-2 2 2z', axe: 'M4 22l-2-2 10-10-2-4 5-4c4 0 7 3 7 8l-5 4-3-2z', mace: 'M3 22l-2-2 9-9-1-4 3-1 0-3 4 0 1-2 3 2 3 0 0 3 0 4-2 1 0 3-4 1-3-1z', bow: 'M5 2c9 0 16 7 16 16l-2 4-1-4C18 10 13 5 6 5L2 4zM4 6l14 14-1 1L3 7zM2 22l9-10 1 1L4 22z', crossbow: 'M2 7c6-4 14-4 20 0l0 3c-3-2-6-3-8-3l0 15-4 0 0-15c-2 0-5 1-8 3z',
  staff: 'M17 1l3 3 3 0-3 4-4 0L4 22l-3-1L13 7l0-4z', wand: 'M18 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM13 9l2 2L4 22l-2-2z', helm: 'M12 2c6 0 9 4 9 10l0 9-6 1 0-7 3-3-12 0 3 3 0 7-6-1 0-9C3 6 6 2 12 2z', chest: 'M7 2l3 2 4 0 3-2 5 4-2 5-2-1 0 11-12 0 0-11-2 1-2-5z', boots: 'M7 2l8 0 0 11 6 4 0 5-14 0z', ring: 'M8 2l8 0 2 4-3 3c4 1 6 4 6 7a9 7 0 0 1-18 0c0-3 2-6 6-7L6 6zM12 11a5 5 0 1 0 .1 0z', amulet: 'M3 2l3 0c1 6 3 9 6 9s5-3 6-9l3 0c-1 7-3 10-7 12l2 4-4 5-4-5 2-4C6 12 4 9 3 2z',
};
