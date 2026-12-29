// Goods, towns, prices, ships and contracts. No graphics in here, so it can be tested on its own.
export const DAY = 90; // seconds of sailing in a day
export const GOODS = [['Grain', 14], ['Timber', 16], ['Fruit', 18], ['Salt', 20], ['Rope', 30], ['Cotton', 36], ['Sugar', 42], ['Tobacco', 55], ['Cocoa', 62], ['Rum', 70], ['Tools', 78], ['Cloth', 85], ['Indigo', 95], ['Wine', 100]].map(([name, base], i) => ({ i, name, base }));
const [GR, TI, FR, SA, RO, CO, SU, TO, CA, RU, TL, CL, IN, WI] = GOODS.map(g => g.i);
export const NATIONS = { sp: ['Spain', '#d9a21b', '#b3261e'], en: ['England', '#ffffff', '#c22a2a'], fr: ['France', '#f4f4f2', '#2d4fa3'], nl: ['Netherlands', '#e2731d', '#24509a'], dk: ['Denmark', '#c4202f', '#ffffff'] };
export const PORTS = [
  ['Port Royal', 17.94, -76.84, 'en', 3, [SU, RU, IN], [GR, TL, CL, TI]],
  ['Santiago', 19.97, -75.87, 'sp', 2, [FR, TI, CA], [RU, CL, SA, RO]],
  ['Tortuga', 20.02, -72.75, 'fr', 1, [TO, SA, FR], [RU, WI, RO, TL]],
  ['Havana', 23.15, -82.35, 'sp', 3, [TO, SU, RO], [GR, WI, TL, CO]],
  ['Nassau', 25.08, -77.35, 'en', 1, [SA, FR, CO], [RU, GR, CL, TO]],
  ['St. Augustine', 29.9, -81.3, 'sp', 1, [GR, TI, CO], [WI, SU, TL, SA]],
  ['Santo Domingo', 18.46, -69.88, 'sp', 2, [SU, CA, TI], [CL, RO, WI, GR]],
  ['San Juan', 18.47, -66.1, 'sp', 2, [FR, GR, RO], [TL, TO, CL, IN]],
  ['Charlotte Amalie', 18.33, -64.93, 'dk', 1, [CL, SA, TL], [SU, CO, TI, RU]],
  ['Oranjestad', 17.48, -62.98, 'nl', 2, [CL, WI, TL], [SU, TO, IN, CA]],
  ['Fort Royal', 14.6, -61.08, 'fr', 2, [WI, IN, SU], [GR, TI, SA, RO]],
  ['Bridgetown', 13.1, -59.62, 'en', 3, [RU, SU, CO], [TI, GR, TL, FR]],
  ['Port of Spain', 10.65, -61.55, 'sp', 1, [CA, FR, TI], [CL, SA, WI, TL]],
  ['La Guaira', 10.61, -66.93, 'sp', 2, [CA, TO, IN], [CL, TL, GR, RU]],
  ['Willemstad', 12.1, -68.93, 'nl', 3, [SA, TL, CL], [CA, IN, FR, TO]],
  ['Cartagena', 10.41, -75.56, 'sp', 3, [GR, IN, RO], [WI, RU, SU, CL]],
  ['Portobelo', 9.56, -79.66, 'sp', 2, [TL, WI, CL], [FR, GR, TO, CO]],
  ['Trujillo', 15.93, -85.95, 'sp', 1, [TI, IN, GR], [SA, CL, RU, SU]],
  ['Belize', 17.5, -88.18, 'en', 1, [TI, IN, RO], [GR, RU, TL, FR]],
  ['Campeche', 19.86, -90.55, 'sp', 2, [SA, CO, TI], [CA, WI, SU, TO]],
  ['Veracruz', 19.21, -96.12, 'sp', 3, [CO, CA, GR], [WI, IN, TL, RO]],
].map(([name, lat, lon, nation, size, makes, wants], i) => ({ i, name, lat, lon, nation, size, makes, wants }));
export const SHIPS = [
  { id: 'sloop', name: 'Sloop', hold: 40, speed: 11.5, turn: 1.25, hull: 60, guns: 4, max: 8, cost: 1200, size: 1, note: 'Quick and nimble, with little room.' },
  { id: 'brig', name: 'Brigantine', hold: 90, speed: 11, turn: 1.05, hull: 100, guns: 8, max: 14, cost: 5500, size: 1, note: 'A good all-round trader.' },
  { id: 'fluyt', name: 'Fluyt', hold: 200, speed: 9.4, turn: 0.8, hull: 130, guns: 6, max: 12, cost: 15000, size: 2, note: 'Huge hold and a small crew, but slow.' },
  { id: 'frigate', name: 'Frigate', hold: 150, speed: 12.6, turn: 1, hull: 200, guns: 20, max: 32, cost: 28000, size: 2, note: 'The fastest of the big ships. Pirates think twice.' },
  { id: 'galleon', name: 'Galleon', hold: 360, speed: 9.8, turn: 0.7, hull: 280, guns: 24, max: 40, cost: 52000, size: 3, note: 'A floating warehouse with teeth.' },
];
export const RANKS = [[0, 'Deckhand'], [2500, 'Skipper'], [8000, 'Merchant'], [25000, 'Master merchant'], [60000, 'Shipowner'], [120000, 'Trade prince']];

export function fresh() {
  const s = { v: 1, day: 0.32, gold: 800, cargo: GOODS.map(() => 0), paid: GOODS.map(() => 0), ship: 'sloop', hull: 60, up: { sails: 0, hold: 0, guns: 0 }, port: 0, last: 0, x: 0, z: 0, a: 2, known: [0, 1, 2], seen: {}, towns: [], jobs: [], offers: {}, news: [], rank: 0, stats: { trades: 0, best: 0, sunk: 0, miles: 0 }, pirates: true, hints: {} };
  for (const p of PORTS) s.towns.push({ day: s.day, stock: GOODS.map(g => rest(s, p, g) * (0.85 + Math.random() * 0.3)) });
  return s;
}
export const ship = s => SHIPS.find(k => k.id === s.ship);
export const holdMax = s => Math.round(ship(s).hold * (1 + 0.12 * s.up.hold));
export const speed = s => ship(s).speed * (1 + 0.06 * s.up.sails);
export const guns = s => ship(s).guns + 2 * s.up.guns;
export const load = s => s.cargo.reduce((a, b) => a + b, 0);

/** Barrels a town likes to have in store. */
export const target = (p, g) => (28 + 46 * p.size) * (30 / g.base) ** 0.3;
const local = (p, g) => 0.93 + 0.14 * (((p.i * 7 + g.i * 13) % 11) / 10);
/** Where the stock settles by itself. */
export function rest(s, p, g) {
  let k = p.makes.includes(g.i) ? 1.9 : p.wants.includes(g.i) ? 0.36 : 1;
  for (const n of s.news) if (n.port === p.i && n.good === g.i && n.until > s.day) k = n.up ? 0.16 : 2.6;
  return target(p, g) * k;
}
export function settle(s, p) {
  const t = s.towns[p.i], d = s.day - t.day; if (d <= 0) return; t.day = s.day; const f = 1 - Math.exp(-d / 3.5);
  for (const g of GOODS) t.stock[g.i] += (rest(s, p, g) - t.stock[g.i]) * f;
}
const at = (p, g, stock) => g.base * local(p, g) * Math.min(2.6, Math.max(0.45, (target(p, g) / Math.max(stock, 1)) ** 0.55));
export const price = (s, p, g) => at(p, g, s.towns[p.i].stock[g.i]);
/** Gold for n barrels: n > 0 buys, n < 0 sells. The price moves with every barrel. */
export function quote(s, p, g, n) {
  let k = s.towns[p.i].stock[g.i], sum = 0;
  if (n > 0) for (let i = 0; i < n; i++) { sum += at(p, g, k - i) * 1.03; } else for (let i = 0; i < -n; i++) sum += at(p, g, k + i + 1) * 0.97;
  return n > 0 ? Math.ceil(sum) : Math.floor(sum);
}
export function maxBuy(s, p, g) {
  let n = Math.min(holdMax(s) - load(s), Math.floor(s.towns[p.i].stock[g.i]) - 1), sum = 0, i = 0; const k = s.towns[p.i].stock[g.i];
  while (i < n) { sum += at(p, g, k - i) * 1.03; if (Math.ceil(sum) > s.gold) break; i++; } return i;
}
export function trade(s, p, g, n) {
  const c = quote(s, p, g, n), t = s.towns[p.i], h = s.cargo[g.i]; let gain = 0;
  if (n > 0) { s.paid[g.i] = (s.paid[g.i] * h + c) / (h + n); s.gold -= c; } else { s.gold += c; gain = c - s.paid[g.i] * -n; s.stats.best = Math.max(s.stats.best, gain); if (h + n === 0) s.paid[g.i] = 0; }
  s.cargo[g.i] += n; t.stock[g.i] -= n; s.stats.trades++; look(s, p); return { gold: c, gain };
}
/** Remember this town's prices for the chart and the market tips. */
export const look = (s, p) => { s.seen[p.i] = { day: s.day, price: GOODS.map(g => Math.round(price(s, p, g))) }; };
export function bestElsewhere(s, p, g) { let b = null; for (const k in s.seen) if (+k !== p.i) { const v = s.seen[k].price[g.i]; if (!b || v > b.price) b = { port: PORTS[k], price: v, day: s.seen[k].day }; } return b; }
export function worth(s) { let w = s.gold + (ship(s).cost + (s.up.sails + s.up.hold + s.up.guns) * upCost(s) * 0.7) * 0.6 - 720; GOODS.forEach(g => { w += s.cargo[g.i] * g.base; }); return Math.max(0, Math.round(w)); }
export const upCost = s => Math.round(ship(s).cost * 0.16 / 50 + 5) * 50;
export const repairCost = s => Math.ceil((ship(s).hull - s.hull) * 2.2);
export const tradeIn = s => Math.round(ship(s).cost * 0.55 / 50) * 50;

const pick = a => a[Math.floor(Math.random() * a.length)];
/** Work on offer in a town. `dist(a, b)` gives the way in units. */
export function offers(s, p, dist) {
  const o = s.offers[p.i]; if (o && s.day - o.day < 5) return o.list; const list = [];
  for (let i = 0; i < 2 + (p.size > 1); i++) {
    const to = pick(PORTS.filter(q => q.i !== p.i && !list.some(l => l.to === q.i) && (dist(p, q) < 700 || Math.random() < 0.15))) || PORTS[(p.i + 1) % PORTS.length];
    const g = GOODS[pick(to.wants)], room = holdMax(s), n = Math.max(6, Math.min(80, Math.round(room * (0.25 + Math.random() * 0.35) / 5) * 5)), d = dist(p, to);
    list.push({ to: to.i, good: g.i, n, pay: Math.round((n * g.base * 2.05 + 60 + d * 0.35) / 10) * 10, days: Math.ceil(d / 480 + 5 + Math.random() * 3) });
  }
  s.offers[p.i] = { day: s.day, list }; return list;
}
/** Hands over every contract that can be met here, and drops the late ones. */
export function deliver(s, p) {
  const done = [], late = [];
  s.jobs = s.jobs.filter(j => {
    if (j.until < s.day) { late.push(j); return false; }
    if (j.to !== p.i || s.cargo[j.good] < j.n) return true;
    s.cargo[j.good] -= j.n; if (!s.cargo[j.good]) s.paid[j.good] = 0; s.gold += j.pay; done.push(j); return false;
  });
  return { done, late };
}
const WHY = { up: ['A storm wrecked the stores in', 'The supply fleet never reached', 'Soldiers have emptied the warehouses of'], down: ['A bumper harvest came in at', 'A whole convoy just unloaded in'] };
export function rumour(s) {
  s.news = s.news.filter(n => n.until > s.day); if (s.news.length >= 4) return null;
  const p = pick(PORTS), g = pick(GOODS), up = Math.random() < 0.7; if (s.news.some(n => n.port === p.i)) return null;
  const n = { port: p.i, good: g.i, up, until: s.day + 6 + Math.random() * 4, text: `${pick(WHY[up ? 'up' : 'down'])} ${p.name}. ${g.name} is ${up ? 'dear' : 'cheap'} there.` };
  settle(s, p); s.news.push(n); s.towns[p.i].stock[g.i] = rest(s, p, g); return n;
}
export const rankOf = w => { let r = 0; RANKS.forEach((k, i) => { if (w >= k[0]) r = i; }); return r; };
