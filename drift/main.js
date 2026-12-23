import * as T from './lib/three.min.js';
import { COURSES, HALF, buildCourse } from './track.js';
import { newCar, stepCar, pilot } from './car.js';
import { buildWorld } from './world.js';
import { buildCar, PAINTS } from './model.js';
import { Puffs, Marks } from './fx.js';
import * as snd from './audio.js?v=3';
const Tilt = window.Tilt;

const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('oppositelock.' + k)); return v === null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem('oppositelock.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const RUN = 90, FOV = 40, opt = { help: store.get('help', true), auto: store.get('auto', false), tilt: store.get('tilt', false), sound: store.get('sound', true) };
let picked = clamp(store.get('course', 0) | 0, 0, 1), paint = clamp(store.get('paint', 0) | 0, 0, PAINTS.length - 1);

let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch { document.body.dataset.screen = 'fail'; throw new Error('WebGL 2 is not available'); }
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const cam = new T.PerspectiveCamera(FOV, 1, 4, 260);
let W = 1, H = 1, ratio = Math.min(devicePixelRatio || 1, 2);
const smoke = new Puffs(420, false), sparks = new Puffs(90, true);
function resize() { const r = document.body.getBoundingClientRect(); W = r.width; H = r.height; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); const k = H * ratio / (2 * Math.tan(FOV * Math.PI / 360)); smoke.mat.uniforms.k.value = sparks.mat.uniforms.k.value = k; }
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));

// ---------------------------------------------------------------- stage
const stages = [], bodies = [];
let stage, course, car, body, screen = 'load', mode = 'demo', clock = 0;
const view = { a: 0, x: 0, z: 0, d: 40, jolt: 0 };
function load(i) {
  if (!stages[i]) {
    const c = buildCourse(COURSES[i]), w = buildWorld(c, renderer), marks = new Marks(7000); w.scene.add(marks.mesh);
    const ghost = newCar(c); // a few laps of practice leave rubber on the road before you arrive
    for (let k = 0; k < 60 * 110; k++) { stepCar(ghost, pilot(ghost, c, 0.9 + 0.3 * Math.sin(k / 700)), c, true, 1 / 60); rubber(marks, ghost, 0.5); }
    marks.pen = []; stages[i] = { course: c, world: w, marks };
  }
  stage = stages[i]; course = stage.course; stage.world.scene.add(smoke.mesh, sparks.mesh); renderer.toneMappingExposure = stage.world.theme.exposure; dress();
}
function dress() { if (body) body.group.removeFromParent(); body = bodies[paint] || (bodies[paint] = buildCar(paint)); stage.world.scene.add(body.group); }
function place(kind) {
  mode = kind; car = newCar(course, kind === 'demo' ? 30 : 0); smoke.clear(); sparks.clear(); stage.marks.pen = []; view.a = car.h; view.x = car.x; view.z = car.z; view.jolt = 0; Object.assign(run, { score: 0, chain: 0, time: 0, idle: 9, best: 0, long: 0, clips: 0, left: RUN, count: kind === 'run' ? 3.2 : 0, shown: 9, last: car.at.i, over: 0 });
  $('chain').className = ''; $('count').textContent = ''; note('');
}

// ---------------------------------------------------------------- scoring
const tilting = () => opt.tilt && !document.body.classList.contains('keys');
const run = {}, mult = () => 1 + Math.min(4, Math.floor(run.time / 2.5)), num = n => Math.round(n).toLocaleString('en-US');
function judge(dt) {
  const p = car.at.p, S = Math.sin(car.h), C = Math.cos(car.h), along = (car.vx * S + car.vy * C) * p.tx + (car.vx * C - car.vy * S) * p.tz, deg = Math.abs(car.beta) * 57.3;
  const sliding = deg > 11 && deg < 120 && car.speed > 6 && along > 3 && !car.off;
  if (sliding) { if (!run.chain) run.time = 0; run.time += dt; run.idle = 0; run.chain += Math.min(deg, 55) * along * 0.42 * dt; run.long = Math.max(run.long, run.time); } else run.idle += dt;
  for (const q of course.clips) {
    const past = (car.at.i - q.i + course.N) % course.N, was = (run.last - q.i + course.N) % course.N;
    if (past < 20 && was > course.N - 20 && sliding && car.at.side * q.side > HALF - 3.6) { run.chain += 250; run.clips++; q.hit = 1; note('Clip +250'); snd.tone(880, 0.12, 'triangle', 0.25); snd.tone(1320, 0.2, 'triangle', 0.2, 1320, 0.07); }
  }
  run.last = car.at.i;
  if (car.hit > 2.2 && run.chain > 0) { $('c-pts').textContent = 'Chain lost'; $('c-info').textContent = `${num(run.chain * mult())} points`; $('chain').className = 'on lost'; run.lostAt = clock; run.chain = 0; run.time = 0; }
  else if (run.chain && run.idle > 1.1) bank();
}
function bank() { const got = run.chain * mult(); if (got > 40) { run.score += got; run.best = Math.max(run.best, got); if (got > 1500) snd.tone(660, 0.25, 'triangle', 0.22, 990); } run.chain = 0; run.time = 0; $('chain').className = ''; }
let noteT; function note(s) { $('note').textContent = s; $('note').classList.toggle('on', !!s); clearTimeout(noteT); noteT = setTimeout(() => $('note').classList.remove('on'), 900); }

function finish() {
  bank(); const d = course.def, score = Math.round(run.score), old = store.get('best.' + d.id, 0), m = d.medals.filter(v => score >= v).length; if (score > old) store.set('best.' + d.id, score);
  $('r-title').textContent = ['Keep sliding', 'Bronze', 'Silver', 'Gold'][m]; $('r-line').textContent = m < 3 ? `${num(d.medals[m] - score)} more for ${['bronze', 'silver', 'gold'][m]}.` : score > old && old ? `A new record at ${d.name}.` : `Top marks at ${d.name}.`;
  $('r-score').textContent = num(score); $('r-chain').textContent = num(run.best); $('r-long').textContent = run.long.toFixed(1) + ' s'; $('r-clips').textContent = run.clips; $('r-best').textContent = num(Math.max(score, old)); show('result');
}

// ---------------------------------------------------------------- frame
const input = { left: 0, right: 0, up: 0, brake: 0, hand: 0, pad: 0 }, drive = { steer: 0, gas: 0, brake: 0, hand: 0 };
function rubber(marks, c, k = 1) {
  const S = Math.sin(c.h), C = Math.cos(c.h);
  const lay = (pen, f, l, a) => marks.draw(pen, c.x + f * S + l * C, c.z + f * C - l * S, a);
  const r = c.off ? 0 : clamp((c.slipR - 1.8) / 9, 0, 1) * 0.62 * k, f = c.off ? 0 : clamp((c.slipF - 3) / 8, 0, 1) * 0.3 * k; lay(0, -1.3, 0.84, r); lay(1, -1.3, -0.84, r); lay(2, 1.3, 0.84, f); lay(3, 1.3, -0.84, f);
}
let puff = 0; const tint = {};
function trail(dt) {
  const S = Math.sin(car.h), C = Math.cos(car.h), id = course.def.id, c = tint[id] || (tint[id] = (q => [q.r, q.g, q.b])(new T.Color(stage.world.theme.smoke))), k = clamp((car.slipR - 3) / 9, 0, 1);
  const wx = car.vx * S + car.vy * C, wz = car.vx * C - car.vy * S, dirt = car.off && car.speed > 4;
  puff += dt * (dirt ? 45 : k * 85); while (puff > 1) { puff--; const l = Math.random() < 0.5 ? 0.86 : -0.86, back = -1.4 - Math.random() * 0.3; smoke.add({ x: car.x + back * S + l * C, z: car.z + back * C - l * S, y: 0.35, vx: wx * 0.3 - S * 1.5 * k + (Math.random() - 0.5) * 2.4, vz: wz * 0.3 - C * 1.5 * k + (Math.random() - 0.5) * 2.4, vy: 0.7, s0: 0.8, s1: dirt ? 3.2 : 3.4 + k * 3.2, a: dirt ? 0.32 : 0.1 + k * 0.34, life: dirt ? 0.8 : 0.9 + k * 1.3, c: dirt ? [0.3, 0.24, 0.15] : c }); }
  if (car.hit > 1) { view.jolt = Math.min(1, car.hit / 9); if (screen === 'run') snd.thud(view.jolt); const side = Math.sign(car.at.side); for (let i = 0; i < 6 + car.hit * 2; i++) sparks.add({ x: car.x + car.at.lx * side * 1.2 + (Math.random() - 0.5) * 2, z: car.z + car.at.lz * side * 1.2 + (Math.random() - 0.5) * 2, y: 0.5, vx: wx * 0.7 + (Math.random() - 0.5) * 11, vz: wz * 0.7 + (Math.random() - 0.5) * 11, vy: 2, s0: 0.35, s1: 0.08, a: 1, life: 0.45, drag: 2.5, c: [1, 0.62, 0.2] }); }
}
function step(dt) {
  clock += dt;
  if (mode === 'demo') Object.assign(drive, pilot(car, course, 1));
  else {
    const lean = tilting() ? Tilt.value : 0, aim = clamp(input.right - input.left + input.pad + lean, -1, 1), rate = input.pad || lean ? 14 : 6; drive.steer += clamp(aim - drive.steer, -rate * dt, rate * dt);
    const lock = run.count > 0 || run.over; drive.brake = lock ? 1 : input.brake; drive.hand = input.hand; drive.gas = lock ? 0 : input.brake ? 0 : opt.auto && !document.body.classList.contains('keys') ? 1 : input.up;
    if (run.count > 0) { const a = Math.ceil(run.count); run.count -= dt; const b = Math.ceil(run.count); if (a !== b || $('count').textContent === '') { if (b > 0 && b < 4) { $('count').textContent = b; snd.tone(440, 0.15); } else if (b <= 0) { $('count').textContent = 'Go'; snd.tone(880, 0.4); setTimeout(() => { if ($('count').textContent === 'Go') $('count').textContent = ''; }, 700); } } car.vx = car.vy = car.r = 0; return; }
  }
  stepCar(car, drive, course, mode === 'demo' || opt.help, dt); rubber(stage.marks, car); trail(dt); smoke.step(dt); sparks.step(dt);
  if (mode === 'demo' || run.over) { if (run.over && (run.over -= dt) <= 0) { run.over = 0; finish(); } return; }
  judge(dt); if (mode === 'run' && (run.left -= dt) <= 0) { run.left = 0; run.over = 1.4; bank(); note('Time'); snd.tone(520, 0.6, 'triangle', 0.3, 260); }
}
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function draw(dt) {
  // The camera turns with the direction of travel, so the car's angle to the road stays readable.
  const go = car.speed > 3 && car.vx > -1 ? car.h + clamp(car.beta, -1.2, 1.2) * 0.8 : car.h; let e = go - view.a; e = Math.atan2(Math.sin(e), Math.cos(e)); view.a += e * (1 - Math.exp(-dt * 2.6));
  const f = 1 - Math.exp(-dt * 9); view.x += (car.x - view.x) * f; view.z += (car.z - view.z) * f;
  const tan = Math.tan(FOV * Math.PI / 360), wide = 19.5, tall = 26, base = Math.max(wide / (2 * tan * cam.aspect), tall / (2 * tan)) * (1 + car.speed * 0.0055); view.d += (base - view.d) * (1 - Math.exp(-dt * 1.6));
  const S = Math.sin(view.a), C = Math.cos(view.a), menu = screen === 'menu' && W < H, land = W >= 900 && screen === 'menu', ahead = menu ? -view.d * 0.31 : view.d * (W < H ? 0.075 : 0.09), d = view.d, tilt = 0.4;
  view.jolt *= Math.exp(-dt * 7); const j = calm ? 0 : view.jolt * 0.6, jx = (Math.random() - 0.5) * j, jz = (Math.random() - 0.5) * j, sx = land ? d * 0.2 : 0;
  const tx = view.x + S * ahead + C * sx + jx, tz = view.z + C * ahead - S * sx + jz; cam.position.set(tx - S * d * Math.sin(tilt), d * Math.cos(tilt), tz - C * d * Math.sin(tilt)); cam.up.set(S, 0, C); cam.lookAt(tx, 0, tz);
  for (const q of course.clips) { q.hit = Math.max(0, (q.hit || 0) - dt); q.mesh.scale.setScalar(1 + q.hit * 0.5); q.mesh.material.opacity = 0.5 + q.hit * 0.5; q.mesh.rotation.y += dt * 0.6; }
  body.pose(car, drive, stage.world.theme.night, dt); stage.world.update(clock, car); renderer.render(stage.world.scene, cam); stage.marks.flushed();
}
let hudT = 0;
function hud(now) {
  if (now - hudT < 60) return; hudT = now; $('h-score').textContent = num(run.score); if (opt.tilt) $('t-dot').style.transform = `translateX(${(Tilt.value * 79).toFixed(1)}px)`; $('h-speed').textContent = Math.round(car.speed * 3.6); $('h-timebox').className = 'time' + (mode === 'free' ? ' off' : run.left < 10 ? ' low' : ''); const s = Math.ceil(run.left); $('h-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  if (run.chain > 30) { $('chain').className = 'on'; $('c-pts').textContent = num(run.chain); $('c-info').textContent = `×${mult()}  ${Math.round(Math.abs(car.beta) * 57.3)}°`; $('c-bar').style.transform = `scaleX(${clamp(1 - run.idle / 1.1, 0, 1)})`; } else if ($('chain').className === 'on lost' && clock - run.lostAt > 1.2) $('chain').className = '';
}

// ---------------------------------------------------------------- interface
function show(s) { screen = s; document.body.dataset.screen = s; if (s !== 'run') release(); if (s === 'menu') menu(); Tilt.awake(s === 'run' && tilting()); }
// Turns the sensor on. Browsers only allow the permission prompt straight after a tap.
async function setTilt(v) {
  $('tilt-msg').textContent = ''; const r = v ? await Tilt.enable() : (Tilt.disable(), 'off');
  opt.tilt = r === 'ok'; $('o-tilt').checked = opt.tilt; store.set('tilt', opt.tilt); document.body.classList.toggle('tilt', opt.tilt); if (Tilt.why[r]) $('tilt-msg').textContent = Tilt.why[r];
}
let asking = false;
async function start(kind) {
  if (asking) return; snd.init();
  if (tilting() && !Tilt.on) { asking = true; await setTilt(true); asking = false; if (!opt.tilt) return; } // stay on the menu and say why
  place(kind); show('run'); if (kind === 'free') note('No clock, no pressure'); }
function menu() {
  const box = $('courses'); box.textContent = '';
  COURSES.forEach((d, i) => {
    const c = buildCourse(d), xs = c.s.map(p => p.x), zs = c.s.map(p => p.z), x0 = Math.min(...xs) - 8, z0 = Math.min(...zs) - 8, b = document.createElement('button'), best = store.get('best.' + d.id, 0);
    b.className = 'course'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === picked);
    b.innerHTML = `<svg viewBox="${x0} ${z0} ${Math.max(...xs) + 8 - x0} ${Math.max(...zs) + 8 - z0}" aria-hidden="true"><path d="M${c.s.filter((_, k) => k % 3 === 0).map(p => p.x.toFixed(1) + ' ' + p.z.toFixed(1)).join('L')}Z"/></svg><b>${d.name}</b><small>${best ? 'Record ' + num(best) : d.about}</small>`;
    b.onclick = () => { if (picked === i) return; picked = i; store.set('course', i); [...box.children].forEach((e, j) => e.setAttribute('aria-checked', j === i)); setTimeout(() => { load(i); place('demo'); }, 30); }; box.append(b);
  });
  const row = $('paints'); row.textContent = ''; $('paint-name').textContent = PAINTS[paint][0];
  PAINTS.forEach(([name, hue], i) => { const b = document.createElement('button'), c = document.createElement('i'); b.className = 'paint'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name); b.setAttribute('aria-checked', i === paint); c.style.background = hue; b.append(c); b.onclick = () => { paint = i; store.set('paint', i); dress(); [...row.children].forEach((e, j) => e.setAttribute('aria-checked', j === i)); $('paint-name').textContent = name; }; row.append(b); });
}
for (const [id, k] of [['o-help', 'help'], ['o-auto', 'auto'], ['o-sound', 'sound']]) { $(id).checked = opt[k]; $(id).onchange = e => { opt[k] = e.target.checked; store.set(k, opt[k]); if (k === 'sound') { snd.init(); snd.setOn(opt.sound); } document.body.classList.toggle('auto', opt.auto); }; }
$('o-tilt').checked = opt.tilt; $('o-tilt').onchange = e => setTilt(e.target.checked); document.body.classList.toggle('tilt', opt.tilt);
document.body.classList.toggle('auto', opt.auto); snd.setOn(opt.sound);
const pause = () => { if (screen === 'run' && !run.over) show('pause'); }, home = () => { place('demo'); show('menu'); }, resume = () => { snd.init(); show('run'); };
for (const [id, f] of [['b-start', () => start('run')], ['b-free', () => start('free')], ['b-pause', pause], ['b-resume', resume], ['b-restart', () => start(mode)], ['b-quit', home], ['b-again', () => start('run')], ['b-menu', home]]) $(id).onclick = f;

const pad = $('pad'), knob = $('knob'); let padId = null;
function padMove(e) { const r = pad.getBoundingClientRect(), v = clamp((e.clientX - r.left - r.width / 2) / (r.width * 0.34), -1, 1); input.pad = Math.abs(v) < 0.06 ? 0 : v; knob.style.transform = `translateX(${v * r.width * 0.34}px)`; }
function padEnd() { padId = null; input.pad = 0; knob.style.transform = ''; }
pad.addEventListener('pointerdown', e => { padId = e.pointerId; pad.setPointerCapture(e.pointerId); padMove(e); }); pad.addEventListener('pointermove', e => { if (e.pointerId === padId) padMove(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => { if (e.pointerId === padId) padEnd(); });
for (const [id, k] of [['b-gas', 'up'], ['b-brake', 'brake'], ['b-hand', 'hand']]) { const b = $(id), set = v => { input[k] = v; b.classList.toggle('on', !!v); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); set(1); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(0)); }
function release() { for (const k in input) input[k] = 0; padEnd(); for (const id of ['b-gas', 'b-brake', 'b-hand']) $(id).classList.remove('on'); }
$('touch').addEventListener('touchstart', e => e.preventDefault(), { passive: false }); for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand' }, keys = v => document.body.classList.toggle('keys', v);
addEventListener('keydown', e => { if (e.repeat) { if (screen === 'run' && KEYS[e.code]) e.preventDefault(); return; } if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'run') pause(); else if (screen === 'pause') resume(); return; } if (screen !== 'run') return; if (e.code === 'KeyR') { start(mode); return; } if (KEYS[e.code]) { input[KEYS[e.code]] = 1; keys(true); e.preventDefault(); } });
addEventListener('keyup', e => { if (KEYS[e.code]) input[KEYS[e.code]] = 0; }); keys(matchMedia('(hover: hover) and (pointer: fine)').matches); addEventListener('pointerdown', e => { if (e.pointerType === 'touch') keys(false); });
addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); snd.hush(); } }); for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, () => snd.wake(), { capture: true, passive: true });

// ---------------------------------------------------------------- loop
let last = 0, slow = 0, frozen = location.hash === '#test';
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = clamp(raw, 0, 0.05); last = now; if (frozen) return;
  if (screen !== 'pause' && screen !== 'result') step(dt); draw(dt); if (screen === 'run') hud(now); snd.run(car, screen === 'run');
  // Trade resolution for smoothness on slower phones.
  if (screen === 'run' && raw < 0.25) { slow = raw > 0.024 ? slow + 1 : Math.max(0, slow - 0.4); if (slow > 50 && ratio > 1) { ratio = Math.max(1, ratio - 0.35); slow = 0; resize(); } }
}
resize(); load(picked); place('demo'); show('menu'); view.d = 46; draw(0.016);
if (frozen) window.game = { step, draw, hud, start, place, load, show, input, run, view, pilot, get car() { return car; }, get course() { return course; }, info: renderer.info, go() { frozen = false; } };
requestAnimationFrame(t => { last = t; frame(t); });
