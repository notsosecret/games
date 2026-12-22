// Rear-wheel-drive bicycle model with combined-slip tyres and load transfer.
// Heading 0 faces +z and grows to the left; vy and steer are positive to the left.
import { HALF, VERGE, locate } from './track.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const M = 1250, IZ = 1750, A = 1.28, B = 1.3, L = A + B, CG = 0.46, G = 9.81;
const POWER = 235e3, PULL = 9200, LOCK = 0.95, SPIN = 0.0135; // SPIN: wheel radius squared over driveline inertia
const LONG = 2.15, WIDE = 0.92; // half length and width for contact with barriers

export function newCar(course, i = 0) {
  const p = course.s[i];
  return { x: p.x, z: p.z, h: Math.atan2(p.tx, p.tz), vx: 0, vy: 0, r: 0, u: 0, steer: 0, ax: 0, ay: 0, gas: 0, at: locate(course, p.x, p.z, i), off: false, slipR: 0, slipF: 0, hit: 0, beta: 0, speed: 0 };
}
const tyre = s => Math.sin(1.38 * Math.atan(8.5 * s));

// input: steer -1..1 (positive right), gas 0..1, brake 0..1, hand 0..1
export function stepCar(c, input, course, assist, dt) {
  const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; c.hit = 0;
  for (let k = 0; k < n; k++) sub(c, input, course, assist, h);
  c.speed = Math.hypot(c.vx, c.vy); c.beta = c.speed > 2 ? Math.atan2(c.vy, c.vx) : 0;
}
function sub(c, inp, course, assist, dt) {
  const sp = Math.hypot(c.vx, c.vy), v = Math.max(Math.abs(c.vx), 1.2);
  c.gas += (inp.gas - c.gas) * Math.min(1, dt * 10);
  // Steering. With help on, the front wheels trail into the slide like a real castering rack.
  const drift = sp > 3 && c.vx > 0 ? Math.atan2(c.vy + A * c.r, c.vx) : 0, want = -inp.steer;
  const reach = assist ? 0.2 + 0.42 / (1 + sp * sp * 0.012) : 0.62 / (1 + sp * 0.022);
  const aim = clamp((assist ? drift * 0.94 : drift * 0.4) + want * reach, -LOCK, LOCK);
  c.steer += clamp(aim - c.steer, -7 * dt, 7 * dt);

  const mu = course.def.grip * (c.off ? 0.62 : 1.14);
  const Nf = clamp(M * (G * B - c.ax * CG) / L, 1500, 11000), Nr = M * G - Nf;
  // front axle
  const af = Math.atan2(c.vy + A * c.r, v) - c.steer * (c.vx >= -0.5 ? 1 : -1);
  let Ff = -mu * 1.04 * Nf * tyre(Math.abs(Math.tan(clamp(af, -1.4, 1.4)))) * Math.sign(af);
  const fwd = c.vx > 0.5, stop = inp.brake && fwd ? Math.min(1, mu * 0.72) * Nf * inp.brake : 0;
  Ff *= stop ? 0.72 : 1;
  // rear axle: driven wheel speed u against road speed
  let drive = 0;
  if (c.gas > 0.02 && !inp.hand) { const room = clamp((assist ? Math.max(sp + 8, 11) : Math.max(sp + 16, 18)) - c.u, 0, 2) / 2; drive = c.gas * Math.min(PULL, POWER / Math.max(Math.abs(c.u), 5)) * room; }
  if (inp.brake && !fwd) drive = -4200 * inp.brake * clamp(c.u + 9, 0, 1);
  const sx = (c.u - c.vx) / Math.max(v, 4), sy = (c.vy - B * c.r) / Math.max(v, 1.2), s = Math.hypot(sx, sy) || 1e-6;
  const F = mu * Nr * tyre(s), Fx = F * sx / s, Fy = -F * sy / s;
  const drag = 14 + Math.abs(c.u) * 16 + (inp.gas ? 0 : 420);
  let hold = (inp.hand ? 16000 : 0) + (inp.brake && fwd ? 3600 * inp.brake : 0) + (c.gas > 0.05 ? 0 : drag);
  c.u += (drive - Fx) * SPIN * dt * 1.0;
  const cut = hold * SPIN * dt; c.u = Math.abs(c.u) < cut ? 0 : c.u - Math.sign(c.u) * cut;

  const cs = Math.cos(c.steer), sn = Math.sin(c.steer);
  const air = 0.55 * sp + (c.off ? 260 : 26);
  const X = Fx - Ff * sn - stop * cs - c.vx * air, Y = Fy + Ff * cs - stop * sn - c.vy * air;
  let T = A * (Ff * cs - stop * sn) - B * Fy;
  if (assist && sp > 4) { // calms the last part of a spin, nothing below 50 degrees
    const b = Math.atan2(c.vy, c.vx), over = Math.abs(b) - 0.85;
    if (over > 0) T += Math.sign(b) * Math.min(over, 0.8) * 9500 - c.r * 2600 * Math.min(1, over * 3);
    T -= c.r * 800;
  }
  const ax = X / M, ay = Y / M;
  c.ax += (ax - c.ax) * Math.min(1, dt * 12); c.ay += (ay - c.ay) * Math.min(1, dt * 12);
  c.vx += (ax + c.vy * c.r) * dt; c.vy += (ay - c.vx * c.r) * dt; c.r += T / IZ * dt;
  if (sp < 1.5 && !inp.gas && !inp.brake) { const q = Math.exp(-dt * 6); c.vx *= q; c.vy *= q; c.r *= q; }
  if (sp < 3) { const q = Math.exp(-dt * 5); c.vy *= q; c.r *= q; } // tyre model is not meaningful near standstill
  c.h += c.r * dt;
  const S = Math.sin(c.h), C = Math.cos(c.h);
  c.x += (c.vx * S + c.vy * C) * dt; c.z += (c.vx * C - c.vy * S) * dt;
  c.slipR = Math.hypot(c.u - c.vx, c.vy - B * c.r); c.slipF = Math.abs(Math.sin(af)) * sp;
  c.at = locate(course, c.x, c.z, c.at.i); c.off = !course.open && Math.abs(c.at.side) > HALF + 0.9;
  walls(c, course);
}
function walls(c, course) {
  if (course.open || Math.abs(c.at.side) < HALF + VERGE - LONG - 0.4) return;
  const S = Math.sin(c.h), C = Math.cos(c.h), lim = HALF + VERGE;
  for (const [f, l] of [[LONG, WIDE], [LONG, -WIDE], [-LONG, WIDE], [-LONG, -WIDE]]) {
    const ox = f * S + l * C, oz = f * C - l * S, q = locate(course, c.x + ox, c.z + oz, c.at.i, 4), over = Math.abs(q.side) - lim;
    if (over <= 0) continue;
    const g = -Math.sign(q.side), nx = q.lx * g, nz = q.lz * g; // normal pointing back to the road
    c.x += nx * over; c.z += nz * over;
    let wx = c.vx * S + c.vy * C, wz = c.vx * C - c.vy * S;
    const px = wx + c.r * oz, pz = wz - c.r * ox, vn = px * nx + pz * nz; if (vn >= 0) continue;
    const arm = oz * nx - ox * nz, J = -1.25 * vn / (1 / M + arm * arm / IZ), tx = -nz, tz = nx, vt = px * tx + pz * tz, Jt = -Math.sign(vt) * Math.min(0.22 * J, Math.abs(vt) * M * 0.3);
    wx += (J * nx + Jt * tx) / M; wz += (J * nz + Jt * tz) / M;
    c.r += (J * arm + Jt * (oz * tx - ox * tz)) / IZ * 0.6;
    c.vx = wx * S + wz * C; c.vy = wx * C - wz * S; c.hit = Math.max(c.hit, -vn);
  }
}

// Used for the menu backdrop: follows the course and slides through the corners.
export function pilot(c, course, skill = 1) {
  const look = 9 + c.speed * 0.62, i = c.at.i, N = course.N, t = course.s[(i + Math.round(look / course.ds)) % N];
  let sharp = 0; for (let d = 4; d < 8 + c.speed * 1.0; d += 3) { const k = course.s[(i + Math.round(d / course.ds)) % N].k; if (Math.abs(k) > Math.abs(sharp)) sharp = k; }
  const inner = Math.sign(sharp) * Math.min(3.2, Math.abs(sharp) * 90), tx = t.x + t.lx * inner - c.x, tz = t.z + t.lz * inner - c.z;
  const go = c.speed > 3 ? c.h + c.beta : c.h; let e = Math.atan2(tx, tz) - go; e = Math.atan2(Math.sin(e), Math.cos(e));
  const vmax = Math.min(34, Math.sqrt(8.6 * skill * course.def.grip / Math.max(Math.abs(sharp), 0.004)));
  const deep = Math.abs(c.beta);
  return { steer: clamp(-e * 3.4, -1, 1), gas: c.speed < vmax ? (deep > 0.8 ? 0.45 : 1) : 0.25, brake: c.speed > vmax + 5 ? 0.7 : 0, hand: Math.abs(sharp) > 0.025 && Math.abs(e) > 0.12 && deep < 0.2 && c.speed > 13 && Math.sign(e) === Math.sign(sharp) ? 1 : 0 };
}
