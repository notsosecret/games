// Photo mode and replay. The last 45 seconds are kept as places on the road, ten a second, and are driven again by the same
// drawing code as the game itself. main.js calls keep() while driving, step() and view() while one of the two is open.
import { T } from './mats.js?v=15';
import { G, frame, lerp, clamp } from './geo.js?v=31';
import * as Tr from './traffic.js?v=41';
import * as World from './world.js?v=39';
const LEN = 45, RATE = 0.1, $ = id => document.getElementById(id), KEYS = ['s', 'd', 'psi', 'drift', 'v', 'gas', 'brk', 'rev', 'st', 'yaw', 'roll', 'pitch']; let tape = [], wait = 0, road = '', act, saved = null, t0 = 0, dur = 0, now = 0, shot = 'auto', rec = null, chunks = [], still = null;
export const orbit = { yaw: 2.6, up: 0.18, far: 6.5, fov: 45 }; const eye = new T.Vector3(), aim = new T.Vector3(), up = new T.Vector3(0, 1, 0);
export const seconds = () => tape.length > 20 ? Math.round((tape.length - 1) * RATE) : 0;
export function keep(dt, P, whirl) {
  if (road !== G.id || P.air) { tape = []; road = G.id; if (P.air) return; } if ((wait -= dt) > 0) return; wait += RATE; if (wait < 0) wait = 0; const f = { whirl, p: KEYS.map(k => P[k] || 0), siren: P.siren, c: [] }; for (const c of Tr.cars) if (!c.loop && Math.abs(c.s - P.s) < 420) f.c.push([c, c.s, c.d, c.yaw, c.v, c.a]); const l = tape[tape.length - 1]; if (l && Math.abs(l.p[0] - f.p[0]) > 40) tape = []; tape.push(f); if (tape.length > LEN / RATE) tape.shift();
}
export const drop = () => { tape = []; };
export function open(P) { if (!seconds()) return false; saved = { cars: Tr.cars.slice(), p: KEYS.map(k => P[k]), siren: P.siren, at: Tr.cars.map(c => [c, c.s, c.d, c.yaw, c.v, c.a]) }; now = 0; dur = (tape.length - 1) * RATE; shot = 'auto'; still = null; t0 = 0; return true; }
export function step(dt, P, state) { // one moment of the replay; the whirl of a spin comes back
  now += dt; if (now >= dur) { if (rec) finish(); now = 0; still = null; } const u = now / RATE, i = Math.min(tape.length - 2, Math.floor(u)), k = u - i, a = tape[i], b = tape[i + 1]; KEYS.forEach((n, j) => { P[n] = lerp(a.p[j], b.p[j], k); }); P.siren = a.siren; state.whirl = lerp(a.whirl, b.whirl, k);
  const next = new Map(b.c.map(q => [q[0], q])); Tr.cars.length = 0; for (const q of a.c) { const w = next.get(q[0]) || q, c = q[0]; c.s = lerp(q[1], w[1], k); c.d = lerp(q[2], w[2], k); c.yaw = lerp(q[3], w[3], k); c.v = q[4]; c.a = q[5]; Tr.cars.push(c); } $('st-bar').style.transform = `scaleX(${now / dur})`;
}
export function close(P, state) { if (rec) { rec.onstop = null; rec.stop(); rec = null; } if (!saved) return; KEYS.forEach((k, i) => { P[k] = saved.p[i]; }); P.siren = saved.siren; state.whirl = 0; Tr.cars.length = 0; for (const [c, s, d, y, v, a] of saved.at) { Object.assign(c, { s, d, yaw: y, v, a }); Tr.cars.push(c); } saved = null; }
const SHOTS = ['side', 'road', 'low', 'front', 'drone', 'wheel']; export const NAMES = { auto: 'Changing', side: 'Beside', road: 'Roadside', low: 'Behind', front: 'In front', drone: 'From above', wheel: 'At the wheel' };
export function turn() { const L = Object.keys(NAMES); shot = L[(L.indexOf(shot) + 1) % L.length]; still = null; return NAMES[shot]; }
const spot = (s, d, h, v) => { s = clamp(s, 2, G.L - 2); const f = frame(s); return v.set(f.x + f.ty * d - World.origin.x, f.h + h, -(f.n - f.tx * d) - World.origin.z); };
export function view(cam, me, P, mode, under) {
  const g = me.g.position; if (mode === 'photo') { const { yaw, up: e, far, fov } = orbit, th = me.g.rotation.y + yaw; aim.set(g.x, g.y + me.c.h * 0.42, g.z); eye.set(aim.x + Math.sin(th) * Math.cos(e) * far, aim.y + Math.sin(e) * far, aim.z + Math.cos(th) * Math.cos(e) * far); cam.fov = fov; }
  else { const s = shot === 'auto' ? SHOTS[Math.floor(now / 6) % SHOTS.length] : shot, u = now % 6; cam.fov = 48; aim.set(g.x, g.y + 0.7, g.z);
    if (s === 'road') { const c = Math.floor(now / 6); if (!still || still.c !== c) { still = { c, s: P.s + 25 + P.v * 2.2, d: (c & 1 ? 1 : -1) }; } const f = still; spot(f.s, f.d > 0 ? edge(f.s, 1) + 1.6 : -edge(f.s, -1) - 1.6, 1.25, eye); const e = eye.distanceTo(aim); cam.fov = clamp(2 * Math.atan(5.5 / Math.max(6, e)) * 57.3, 9, 60); }
    else if (s === 'side') spot(P.s + 1 - u * 0.5, P.d - 5.2, 0.9, eye); else if (s === 'low') { spot(P.s - 6.4, P.d + 1.5 - u * 0.4, 0.75, eye); } else if (s === 'front') { spot(P.s + 8.5 - u * 0.4, P.d + 1.8, 0.8, eye); cam.fov = 40; } else if (s === 'drone') { spot(P.s - 16 + u * 2, P.d - 6, 11 + u, eye); cam.fov = 42; } else { spot(P.s + 3.1, P.d - me.c.w / 2 - 1.25, 0.55, eye); spot(P.s - 1, P.d - me.c.w / 2 + 0.2, 0.5, aim); cam.fov = 62; } }
  if (under) eye.y = Math.max(eye.y, under(eye.x, eye.z) + 0.75); cam.position.copy(eye); cam.up.copy(up); cam.lookAt(aim); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
const edge = (s, sd) => { const i = Math.min(G.m - 1, Math.round(s / G.DM)); return (sd > 0 ? G.wR : G.wL)[i]; };
// ---- saving
async function give(blob, name) { const file = new File([blob], name, { type: blob.type }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
export const photo = canvas => new Promise((ok, no) => canvas.toBlob(b => b ? give(b, `linke-spur-${Date.now() % 1e8}.jpg`).then(ok, no) : no(new Error('empty')), 'image/jpeg', 0.93));
export const canFilm = c => !!(window.MediaRecorder && c.captureStream);
let clip = null; export const ready = () => clip, share = () => clip && give(clip, clip.type.includes('mp4') ? 'linke-spur.mp4' : 'linke-spur.webm'), filming = () => !!rec;
export function film(canvas, sound, done) { // from the first moment to the last
  const s = canvas.captureStream(30); if (sound) for (const t of sound.getAudioTracks()) s.addTrack(t); const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); chunks = []; clip = null; act = done; rec = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 9e6 }); rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.onstop = () => { clip = new Blob(chunks, { type: (type || 'video/mp4').split(';')[0] }); chunks = []; act(); }; now = 0; still = null; rec.start(1000);
}
function finish() { const r = rec; rec = null; r.stop(); }
