// The rear steps out in fast corners: how far, and the smoke and rubber it leaves behind. Looks only; the car keeps its line.
import { T } from './mats.js?v=10';
import { frame, clamp, smooth } from './geo.js?v=24';
import * as World from './world.js?v=31';
import * as Rockets from './rockets.js?v=42';
const N = 300, FADE = 7, at = { x: 0, z: 0 }; let mesh, pos, born, head = 0, last = [null, null], wait = 0;
// load: how much of the grip the corner takes (0 to 1), turn: its curvature, positive to the right.
export function swing(P, dt, load, turn, wet) {
  const now = load * Math.sign(turn), was = P.side || 0, side = P.side = was + (now - was) * Math.min(1, dt * (now * was < 0 ? 6 : Math.abs(now) > Math.abs(was) ? 9 : 1.7)); // quick to build up, slow to let go
  P.arc = (P.arc || 0) + (Math.abs(turn) - (P.arc || 0)) * Math.min(1, dt * 3); const deep = 0.075 + 0.16 * smooth(1 / 700, 1 / 150, P.arc);
  const to = Math.sign(side) * (deep * smooth(0.42, 0.85, Math.abs(side)) * smooth(11, 24, P.v) * (wet ? 1.25 : 1) + Math.min(0.1, (P.slide || 0) * 0.3) * smooth(6, 14, P.v));
  P.swing = (P.swing || 0) + ((to - (P.drift || 0)) * 22 - (P.swing || 0) * 5) * dt; P.drift = clamp((P.drift || 0) + P.swing * dt, -0.3, 0.3); // a soft spring, so it swings out and settles
}
export function init(scene) {
  const g = new T.BufferGeometry(), I = []; pos = new T.BufferAttribute(new Float32Array(N * 12), 3); born = new T.BufferAttribute(new Float32Array(N * 8).fill(-99), 2); for (const a of [pos, born]) a.setUsage(T.DynamicDrawUsage); for (let i = 0; i < N * 4; i += 4) I.push(i, i + 1, i + 2, i, i + 2, i + 3);
  g.setAttribute('position', pos); g.setAttribute('aB', born); g.setIndex(I);
  mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { t: { value: 0 } }, vertexShader: `attribute vec2 aB;varying float a;uniform float t;void main(){a=aB.y*clamp(1.-(t-aB.x)/${FADE}.,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: 'varying float a;void main(){if(a<.01)discard;gl_FragColor=vec4(.012,.012,.014,a);}' })); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
}
export function trail(P, car, clock, dt, live) { // rubber on the road and smoke behind the rear wheels
  mesh.position.set(at.x - World.origin.x, 0, at.z - World.origin.z); mesh.material.uniforms.t.value = clock; const k = Math.abs(P.drift || 0), on = live && k > 0.055 && P.v > 9; wait -= dt; if (!on) { last = [null, null]; return; }
  const f = frame(P.s), th = Math.atan2(-f.tx, f.ty) - P.psi - P.drift, c = Math.cos(th), s = Math.sin(th), d0 = P.d - Math.sin(P.drift) * car.l * 0.28, X = f.x + f.ty * d0, Z = -(f.n - f.tx * d0), a = Math.min(0.55, (k - 0.05) * 5), smoke = wait <= 0; if (smoke) wait = 0.028;
  if (Math.hypot(X - at.x, Z - at.z) > 1500) { at.x = Math.round(X); at.z = Math.round(Z); born.array.fill(-99); last = [null, null]; }
  [-1, 1].forEach((sd, i) => { const u = sd * (car.w / 2 - 0.13), b = car.l * 0.29, x = X + u * c + b * s, z = Z - u * s + b * c, q = [x - at.x, f.h + 0.015 - f.grade * b, z - at.z], p = last[i];
    if (!p) { last[i] = q; return; } const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz); if (l > 14) { last[i] = q; return; } if (l > 0.9) { const nx = -dz / l * 0.12, nz = dx / l * 0.12, j = head++ % N; pos.array.set([p[0] - nx, p[1], p[2] - nz, p[0] + nx, p[1], p[2] + nz, q[0] + nx, q[1], q[2] + nz, q[0] - nx, q[1], q[2] - nz], j * 12); born.array.set([clock, a, clock, a, clock, a, clock, a], j * 8); pos.needsUpdate = born.needsUpdate = true; last[i] = q; }
    if (smoke && k > 0.085) { const v = 0.45 + Math.random() * 0.12, r = () => Math.random() - 0.5; Rockets.puff(P.s - b, d0 + u - Math.sin(P.drift) * b, 0.22, { vs: P.v * (0.82 + Math.random() * 0.1), vd: -Math.sign(P.drift) * 1.4 + r(), vh: 0.5 + Math.random() * 0.7, r0: 0.35, r1: 1.7 + Math.random(), life: 0.35 + Math.random() * 0.4, a: Math.min(0.42, (k - 0.07) * 4), c: [v, v, v * 1.02] }); } });
}
