// The battle rules, with no drawing or sound, so tests can run them without a browser.
// x is left/right, z is the distance ahead of the squad. The squad stands at z = 0.
export const WALL = 22, NECK = 2.4, LANE = 3.75, EDGE = 5.1, GAP = 0.46, MAX = 3200, SHOTS = 240, HIT = 0.36;
const REACH = 24.5, SHOT_V = 27, TILE_V = 3.3, TILE_GAP = 1.75, TILE_FAR = 58;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** Half-width of the valley the horde stands in. */
export const valley = z => z <= 26 ? NECK : Math.min(17, NECK + 0.024 * (z - 26) ** 1.75);
/** Centre of a side lane: straight on the bridge, then curving out along the valley. side is -1 or 1. */
export const laneX = (z, side) => side * (valley(z) + LANE - NECK);

export const UPGRADES = {
  recruits: { name: 'Recruits', cost: l => Math.round(12 * 1.42 ** l) * 10, text: l => `Start with ${10 + l * 4} soldiers` },
  bows: { name: 'Crossbows', cost: l => Math.round(15 * 1.45 ** l) * 10, text: l => `Shoot ${l * 10}% faster` },
  barrels: { name: 'Barrels', cost: l => Math.round(14 * 1.42 ** l) * 10, text: l => `${l * 2} more soldiers in each` },
};

export function levelSpec(n) {
  const i = n - 1, rate = 11 + 4.5 * Math.min(i, 4) + 1.5 * Math.max(0, i - 4), armoured = n < 2 ? 0 : Math.min(0.75, 0.24 + 0.07 * i);
  // How much shooting a level asks for grows in a straight line; the armour makes up whatever the crowd itself doesn't.
  const work = n < 5 ? 16 + 32 * i : 144 + 25 * (n - 5);
  return {
    n,
    horde: Math.min(MAX - 40, Math.round(640 + 250 * i)),
    rate, armoured, // soldiers per second through the gate, and the share of them that takes extra hits
    armour: n < 2 ? 1 : Math.max(2, Math.round((work / rate - 1 + armoured) / armoured)),
    giants: n === 1 ? 1 : Math.min(7, 1 + Math.floor(n / 2)),
    giantHp: Math.round(70 * 1.3 ** Math.min(i, 9) * (1 + 0.12 * Math.max(0, i - 9))),
    speed: Math.min(3.4, 2.3 + 0.07 * i),
    wood: Math.round(75 * 1.16 ** i),
    barrel: 10 + Math.min(23, i),
    traps: n < 3 ? 0 : Math.min(0.24, 0.1 + 0.02 * n), // share of the left lane that is red
  };
}

export class Battle {
  constructor(level = 1, up = {}, random = Math.random) {
    const s = this.spec = levelSpec(level); this.rnd = random; this.level = level;
    this.bonus = { recruits: up.recruits || 0, bows: up.bows || 0, barrels: up.barrels || 0 };
    this.count = 10 + this.bonus.recruits * 4; this.peak = this.count; this.x = 0; this.goal = 0;
    this.t = 0; this.state = 'play'; this.kills = 0; this.gold = 0; this.volley = 0; this.open = 0; this.burst = false;
    this.events = []; this.due = 0;
    // Horde soldiers in flat arrays. Those behind the gate hold a place across the valley (eu, -1 to 1); eu = 9 means loose on the bridge.
    this.n = 0; for (const k of ['ex', 'ez', 'eu', 'ep', 'evx']) this[k] = new Float32Array(MAX); this.ehp = new Uint8Array(MAX); this.ekind = new Uint8Array(MAX);
    this.giants = []; this.fillHorde(s); this.total = this.n + this.giants.length;
    this.sn = 0; for (const k of ['sx', 'sz', 'sd']) this[k] = new Float32Array(SHOTS);
    this.tiles = []; this.trapRun = 0; for (let z = 7; z < TILE_FAR; z += TILE_GAP) this.addTile(z);
    this.breaks = 0; this.barrels = []; this.queued = []; this.stock();
    this.head = new Int16Array(28 * 84); this.next = new Int16Array(MAX);
  }
  fillHorde(s) {
    const spots = []; for (let i = 0; i < s.giants; i++) spots.push((i + 1) / (s.giants + (s.n === 1 ? 0.6 : 0.25)));
    let row = 0;
    for (let z = WALL + 0.3; this.n < s.horde && z < 110; z += GAP * 0.87, row++) {
      const h = this.half(z), c = this.mid(z), cols = Math.max(1, Math.floor(2 * h / GAP));
      const share = this.n / s.horde; if (spots.length && share >= spots[0]) { spots.shift(); this.giants.push({ x: 0, z: z + 0.6, u: s.n % 2 ? 0.1 : -0.15, hp: s.giantHp, max: s.giantHp, loose: false, hit: 0, swing: 0, r: 0.95 }); }
      for (let c0 = 0; c0 < cols && this.n < s.horde; c0++) {
        const u = clamp(((c0 + (row % 2 ? 0.75 : 0.25)) / cols) * 2 - 1 + (this.rnd() - 0.5) * 0.35 * GAP / h, -0.98, 0.98), x = c + u * h;
        if (this.giants.some(g => Math.hypot(this.mid(g.z) + g.u * this.half(g.z) - x, g.z - z) < 1)) continue;
        const i = this.n++; this.eu[i] = u; this.ez[i] = z + (this.rnd() - 0.5) * 0.12; this.ex[i] = x; this.ep[i] = this.rnd() * 6.28;
        this.ekind[i] = this.rnd() < s.armoured * (0.1 + 1.6 * share) ? 1 : 0; this.ehp[i] = this.ekind[i] ? s.armour : 1;
      }
    }
  }
  // One door starts shut, so the horde squeezes through the other half until it breaks.
  half(z) { return valley(z) * lerp(0.5 + 0.5 * this.open, 1, smooth((z - WALL - 0.5) / 5)); }
  mid(z) { return valley(z) * lerp(0.5 * (1 - this.open), 0, smooth((z - WALL - 0.5) / 5)); }
  get left() { return this.n + this.giants.length; }
  get radius() { return Math.min(1.45, 0.2 + 0.2 * Math.sqrt(this.count)); }
  get rate() { return 0.75 * (1 + this.bonus.bows * 0.1) * (this.volley > 0 ? 2 : 1); }
  addTile(z) {
    const s = this.spec; let v = 1;
    if (this.trapRun > 0) { this.trapRun--; v = -Math.max(3, Math.round(this.count * 0.06)); }
    else if (z > 14 && this.rnd() < s.traps / 3) { this.trapRun = 2; v = -Math.max(3, Math.round(this.count * 0.06)); }
    else if (this.rnd() < 0.07) v = 5;
    this.tiles.push({ z, v });
  }
  stock() { // a new barricade with barrels behind it
    const k = this.breaks; this.wood = this.woodMax = Math.round(this.spec.wood * 1.9 ** k);
    this.queued = Array.from({ length: 6 }, (_, i) => ({ z: WALL + 2 + i * 1.95 + (k ? 9 : 0), kind: i === 2 && k % 2 === 0 ? 'volley' : 'men', v: this.spec.barrel + this.bonus.barrels * 2 }));
  }
  get prize() { return 3; }
  gain(n, x, z) { this.count = Math.max(0, this.count + n); this.peak = Math.max(this.peak, this.count); this.events.push([n > 0 ? 'gain' : 'trap', x, z, n]); }
  lose(n, x, z) { n = Math.min(n, this.count); if (n) { this.count -= n; this.events.push(['fall', x, z, n]); } }
  kill(i, hitBy) {
    this.kills++; this.gold += 1; this.events.push(['kill', this.ex[i], this.ez[i], this.ekind[i], hitBy]);
    const l = --this.n; if (i !== l) for (const k of ['ex', 'ez', 'eu', 'ep', 'evx', 'ehp', 'ekind']) this[k][i] = this[k][l];
  }
  step(dt) {
    if (this.state !== 'play') return; this.t += dt; this.volley = Math.max(0, this.volley - dt);
    const lim = 4.05; this.x += clamp(clamp(this.goal, -lim, lim) - this.x, -11 * dt, 11 * dt);
    this.moveHorde(dt); this.lanes(dt); this.shoot(dt); this.moveGiants(dt);
    if (this.count <= 0) { this.state = 'lost'; this.events.push(['lost', this.x, 0]); }
    else if (!this.left) { this.state = 'won'; this.events.push(['won', this.x, 0]); }
  }
  moveHorde(dt) {
    const s = this.spec, gone = 1 - this.left / this.total;
    if (!this.burst && gone > 0.35) { this.burst = true; this.events.push(['burst', -NECK / 2, WALL]); }
    if (this.burst) this.open = Math.min(1, this.open + dt * 1.6);
    const surge = Math.min(2.1, 0.22 + this.t / 38) * (1 + 0.25 * this.open) * (1 + 0.75 * Math.sin(this.t * 0.45 - 1.4)); // a trickle at first, then ever bigger waves
    this.flow = (5 + (s.rate - 5) * Math.min(1, 0.25 + this.t / 40)) * surge * GAP * GAP * 0.87;
    if (this.front > WALL + 3) this.flow *= 1 + Math.min(2.5, (this.front - WALL - 3) * 0.5); // the ranks run to close a hole in front of them
    let front = 99;
    const { ex, ez, eu, ep, head, next } = this, R = this.radius; head.fill(-1);
    for (let i = 0; i < this.n; i++) {
      if (eu[i] < 2) {
        if (ez[i] < front) front = ez[i]; ez[i] -= this.flow / (2 * this.half(ez[i])) * dt; ex[i] = this.mid(ez[i]) + eu[i] * this.half(ez[i]);
        if (ez[i] < WALL - 0.2) { eu[i] = 9; this.evx[i] = (this.rnd() - 0.5) * 1.6; }
      }
      if (ez[i] < 38.5) { const c = this.cell(ex[i], ez[i]); next[i] = head[c]; head[c] = i; }
    }
    this.front = front;
    for (let i = 0; i < this.n; i++) {
      if (eu[i] < 2) continue;
      const v = s.speed * (0.9 + 0.2 * Math.sin(ep[i] * 7)); let dx = this.x - ex[i], dz = -ez[i], d = Math.hypot(dx, dz) || 1, vx, vz;
      if (ez[i] < 3) { vx = dx / d * v; vz = dz / d * v; } else { vx = clamp(dx / ez[i] * 1.25, -0.75, 0.75) * v * smooth((19 - ez[i]) / 9) + this.evx[i] * smooth((ez[i] - 8) / 8); vz = -v; }
      let px = 0, pz = 0; const cx = this.col(ex[i]), cz = this.row(ez[i]);
      for (let a = Math.max(0, cx - 1); a <= Math.min(27, cx + 1); a++) for (let b = Math.max(0, cz - 1); b <= Math.min(83, cz + 1); b++) for (let j = head[b * 28 + a]; j >= 0; j = next[j]) {
        if (j === i) continue; const qx = ex[i] - ex[j], qz = ez[i] - ez[j], q = qx * qx + qz * qz; if (q < 0.176 && q > 1e-6) { const l = Math.sqrt(q), f = (0.42 - l) / l; px += qx * f; pz += qz * f; }
      }
      ex[i] = clamp(ex[i] + vx * dt + clamp(px * 7, -3, 3) * dt, -EDGE + 0.25, EDGE - 0.25); ez[i] += vz * dt + clamp(pz * 7, -2, 2) * dt;
    }
    for (let i = this.n - 1; i >= 0 && this.count > 0; i--) if (eu[i] > 2 && ez[i] < 2.2 && Math.hypot(ex[i] - this.x, ez[i]) < R + 0.22) { const h = this.rnd() < 0.65 ? 1 + this.ekind[i] : 0, x = ex[i], z = ez[i]; this.kill(i, 0); this.lose(h, x, z); }
  }
  col(x) { return clamp(Math.floor((x + 7) * 2), 0, 27); }
  row(z) { return clamp(Math.floor((z + 3) * 2), 0, 83); }
  cell(x, z) { return this.row(z) * 28 + this.col(x); }
  lanes(dt) {
    const near = side => Math.abs(this.x - side * LANE) < 1.05 + this.radius * 0.35;
    for (const t of this.tiles) { t.z -= TILE_V * dt; if (!t.done && t.z < 0.35) { t.done = true; if (near(-1)) { t.taken = true; this.gain(t.v, -LANE, 0.3); } } }
    this.tiles = this.tiles.filter(t => !t.taken && t.z > -9);
    const last = this.tiles[this.tiles.length - 1]; if (last.z < TILE_FAR - TILE_GAP) this.addTile(last.z + TILE_GAP);
    this.queued.forEach((b, i) => { b.z = Math.max(WALL + 1.6 + i * 1.95, b.z - 5 * dt); });
    for (const b of this.barrels) { b.z -= 7.5 * dt; if (!b.done && b.z < 0.6) { b.done = true; if (near(1)) { b.taken = true; if (b.kind === 'volley') { this.volley = 9; this.events.push(['volley', LANE, 0.6]); } else this.gain(b.v, LANE, 0.6); } } }
    this.barrels = this.barrels.filter(b => !b.taken && b.z > -9);
  }
  shoot(dt) {
    const want = this.count * this.rate, shown = Math.min(want, 85), each = want / shown; this.due += shown * dt; const R = this.radius;
    while (this.due >= 1) {
      this.due--; if (this.sn >= SHOTS) continue; const a = this.rnd() * 6.283, r = Math.sqrt(this.rnd()) * R, i = this.sn++;
      this.sx[i] = clamp(this.x + Math.cos(a) * r, -EDGE + 0.2, EDGE - 0.2); this.sz[i] = Math.sin(a) * r * 0.8 + 0.4; this.sd[i] = Math.floor(each) + (this.rnd() < each % 1 ? 1 : 0); if (this.rnd() < 0.5) this.events.push(['shot', this.sx[i], 0]);
    }
    const { sx, sz, sd } = this;
    for (let i = this.sn - 1; i >= 0; i--) {
      sz[i] += SHOT_V * dt; const x = sx[i], z = sz[i];
      for (const g of this.giants) if (sd[i] > 0 && Math.abs(g.z - z) < 0.7 && Math.abs(g.x - x) < g.r) { g.hp -= sd[i]; g.hit = 0.12; sd[i] = 0; this.events.push(['clang', x, z]); }
      if (sd[i] > 0 && x > NECK + 0.15 && z > WALL - 0.4 && this.wood > 0) { this.wood -= sd[i]; sd[i] = 0; this.events.push(['chip', x, WALL - 0.4]); if (this.wood <= 0) this.smash(); }
      if (sd[i] > 0 && !this.burst && x < 0 && x > -NECK && z > WALL - 0.3) sd[i] = 0;
      if (sd[i] > 0) this.pierce(i, x, z);
      if (sd[i] <= 0 || z > REACH) { const l = --this.sn; sx[i] = sx[l]; sz[i] = sz[l]; sd[i] = sd[l]; }
    }
  }
  pierce(i, x, z) { // a shot stands for several arrows in a big squad, so it can fell several soldiers
    for (let guard = 0; this.sd[i] > 0 && guard < 12; guard++) {
      let best = -1, bd = HIT * HIT * (this.sd[i] > 2 ? 2 : 1);
      for (let j of this.near(x, z)) { const d = (this.ex[j] - x) ** 2 + (this.ez[j] - z) ** 2; if (this.ehp[j] > 0 && d < bd) { bd = d; best = j; } }
      if (best < 0) return; const h = Math.min(this.ehp[best], this.sd[i]); this.ehp[best] -= h; this.sd[i] -= h; this.reap ||= []; if (!this.ehp[best]) this.reap.push(best);
    }
  }
  near(x, z) { const o = this.buf ||= []; o.length = 0; const cx = this.col(x), cz = this.row(z); for (let a = Math.max(0, cx - 1); a <= Math.min(27, cx + 1); a++) for (let b = Math.max(0, cz - 1); b <= Math.min(83, cz + 1); b++) for (let j = this.head[b * 28 + a]; j >= 0; j = this.next[j]) if (j < this.n) o.push(j); return o; }
  smash() {
    this.breaks++; this.events.push(['smash', LANE, WALL]); this.gold += 10;
    this.barrels.push(...this.queued.splice(0, this.prize)); this.stock();
  }
  moveGiants(dt) {
    if (this.reap?.length) { this.reap.sort((a, b) => b - a); for (const j of this.reap) this.kill(j, 1); this.reap.length = 0; }
    for (const g of this.giants) {
      g.hit = Math.max(0, g.hit - dt); g.swing = Math.max(0, g.swing - dt);
      if (!g.loose) { g.z -= this.flow / (2 * this.half(g.z)) * dt; g.x = this.mid(g.z) + g.u * this.half(g.z); if (g.z < WALL) { g.loose = true; this.events.push(['giant', g.x, g.z]); } }
      else {
        const dx = this.x - g.x, d = Math.hypot(dx, g.z), v = this.spec.speed * 0.52;
        if (d > this.radius + 0.7) { g.x += clamp(dx / Math.max(1, g.z) * 1.3, -0.8, 0.8) * v * dt; g.z -= (g.z > 0.4 ? v : g.z < -0.4 ? -v : 0) * dt; if (g.z < 2) g.x += Math.sign(dx) * v * 0.6 * dt; }
        else if (!g.swing) { g.swing = 0.7; const n = Math.max(4, Math.ceil(this.count * 0.13)); this.events.push(['slam', g.x, g.z]); this.lose(n, g.x, Math.max(0, g.z - 0.5)); g.hp -= n * 2; }
      }
      if (g.hp <= 0) { this.kills++; this.gold += 25 + 5 * this.level; this.events.push(['fell', g.x, g.z]); }
    }
    this.giants = this.giants.filter(g => g.hp > 0);
  }
}
