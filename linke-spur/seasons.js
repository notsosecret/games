// Spring, summer, autumn and winter: snow on the land and the roofs, leaves on the trees or in the wind, fog over the Chiemsee.
import { T, U } from './mats.js?v=15';
import { G, frame, latlon, lerp, clamp, smooth } from './geo.js?v=31';
export const NAMES = { today: 'Today', spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
export const real = k => { if (k !== 'today' && NAMES[k]) return k; const d = new Date(), m = (d.getMonth() + 1) * 100 + d.getDate(); return m < 301 || m >= 1200 ? 'winter' : m < 515 ? 'spring' : m < 920 ? 'summer' : 'autumn'; };
export let season = 'spring'; let cloud, base = { hz: 1e-4, c: new T.Color() }, fog = 0, seen = -1e9, want = 0; const N = 900, seed = new Float32Array(N * 3).map(() => Math.random());
export const cold = () => season === 'winter';
export function set(k) { season = real(k); U.uSnow.value = season === 'winter' ? 1 : 0; U.uLeaf.value = season === 'summer' || season === 'autumn' ? 1 : 0; U.uGold.value = season === 'autumn' ? 1 : 0; seen = -1e9; }
export function look(l) { // the sky of this look in this season
  const q = { ...l }; if (season === 'winter') { const k = l.night ? 0.16 : 0.62; q.land = l.wet ? [0.55, 0.58, 0.62] : [k, k * 1.03, k * 1.1]; if (l.wet) { q.sunI = 0.25; q.amb = 1.3; q.hor = q.haze = [0.62, 0.66, 0.71]; q.zen = [0.42, 0.46, 0.52]; q.hz = 1 / 900; } else if (!l.night) { q.el = Math.min(l.el, 17); q.sunI = l.sunI * 0.86; q.amb = l.amb * 0.85; q.hor = [l.hor[0] * 1.04, l.hor[1] * 1.02, l.hor[2]]; } else q.amb = 1; }
  if (season === 'autumn' && !l.night && !l.wet) { q.el = Math.min(l.el, 22); q.sun = [1, l.sun[1] * 0.93, l.sun[2] * 0.82]; }
  base = { hz: q.hz, c: new T.Color(...q.haze), wet: !!l.wet, night: !!l.night }; fog = -1; return q;
}
export function init(scene) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('aC', new T.BufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage));
  cloud = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 600 }, leaf: { value: 0 } }, vertexShader: 'attribute vec4 aC;varying vec4 vC;uniform float h;void main(){vC=aC;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(h*fract(aC.a)*.21/max(.4,-p.z),1.5,26.);}', fragmentShader: 'varying vec4 vC;uniform float leaf;void main(){vec2 q=gl_PointCoord*2.-1.;float t=floor(vC.a)*.7;q=mat2(cos(t),sin(t),-sin(t),cos(t))*q;float r=mix(dot(q,q),q.x*q.x*4.+q.y*q.y,leaf);if(r>1.)discard;gl_FragColor=vec4(vC.rgb,mix(.85*(1.-r),1.,leaf));}' })); cloud.frustumCulled = false; cloud.visible = false; cloud.renderOrder = 4; scene.add(cloud);
}
const LEAF = [[0.5, 0.2, 0.03], [0.55, 0.33, 0.04], [0.36, 0.1, 0.03], [0.28, 0.16, 0.05]];
export function run(dt, clock, P, cam, th, height, tunnel, trees) { // flakes with the "Rain" look, otherwise a few; leaves where there are trees
  if (P.s < seen - 400 || P.s > seen + 400) { // how far from the middle of the lake?
    seen = P.s; let m = 0; if (G.ll) { const [a, o] = latlon(P.s), x = (o - 12.45) * 74700, y = (a - 47.885) * 111200; m = smooth(9800, 6800, Math.hypot(x * 0.82, y)); if (o < 5) m = 0; } want = m * (season === 'autumn' ? 1 : season === 'winter' ? 0.55 : 0) * (base.wet ? 0 : 1); if (fog < 0) fog = want; }
  fog = Math.max(0, fog) + clamp(want - Math.max(0, fog), -dt * 0.12, dt * 0.12); const f = P.air ? fog * 0.3 : fog; U.uHaze.value = lerp(base.hz, 1 / 280, f * f * 0.9); const n = base.night ? 0.03 : 0.66; U.uHazeC.value.copy(base.c).lerp(V.setRGB(n, n * 1.03, n * 1.08), f * 0.7);
  const snow = season === 'winter', leaf = season === 'autumn'; cloud.visible = !tunnel && !P.air && (snow || (leaf && !base.wet)); if (!cloud.visible) return; const n0 = snow ? base.wet ? N : 110 : Math.round(70 * clamp(trees, 0.15, 1)), p = cloud.geometry.attributes.position, c = cloud.geometry.attributes.aC, fx = -Math.sin(th), fz = -Math.cos(th), rx = -fz, rz = fx, C = cam.position, lit = base.night ? 0.12 : 0.9;
  cloud.material.uniforms.h.value = height; cloud.material.uniforms.leaf.value = leaf ? 1 : 0; cloud.geometry.setDrawRange(0, n0);
  for (let i = 0; i < n0; i++) { const j = i * 3, fall = snow ? 1.5 : 1.1; seed[j + 1] = (seed[j + 1] - dt * fall / 9 + 1) % 1; seed[j + 2] = (seed[j + 2] - dt * (P.v + 1) / 38 + 10) % 1; const w = Math.sin(clock * (1 + i % 5 * 0.3) + i), X = (seed[j] - 0.5) * 26 + w * (snow ? 0.35 : 1.1), Y = seed[j + 1] * 9 - 2.6, Z = seed[j + 2] * 38; p.array[j] = C.x + rx * X + fx * Z; p.array[j + 1] = C.y + Y; p.array[j + 2] = C.z + rz * X + fz * Z; const q = snow ? null : LEAF[i % 4], k = i * 4; if (snow) { c.array[k] = c.array[k + 1] = lit; c.array[k + 2] = lit * 1.05; c.array[k + 3] = 0.25 + i % 7 * 0.05; } else { const l = lit * (0.8 + 0.5 * Math.abs(w)); c.array[k] = q[0] * l; c.array[k + 1] = q[1] * l; c.array[k + 2] = q[2] * l; c.array[k + 3] = Math.floor(clock * 6 + i) % 9 + 0.72; } }
  p.needsUpdate = c.needsUpdate = true;
}
const V = new T.Color();
