// Everything around the ship: sea, land, towns, light, gulls and smoke.
import * as T from '../drift/lib/three.min.js';
import * as G from './geo.js';
import { Build } from './build.js';
import { PORTS, NATIONS } from './econ.js';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
export let scene, sun, sky, fog, sites = [];
const U = { uMap: { value: null }, uWave: { value: null }, uT: { value: 0 }, uSun: { value: new T.Vector3(0, 1, 0) }, uGlint: { value: new T.Color() }, uSky: { value: new T.Color() }, uWind: { value: { x: 1, y: 0 } }, uDay: { value: 1 } };

function waveTexture() { // tileable waves: normal in R and G, height in B
  const n = 256, r = rng(7), w = []; for (let i = 0; i < 70; i++) { const a = (r() + r() - 1) * 1.5, k = 2 + 20 * r() ** 1.6; w.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), r() * 6.283, 1 / k ** 1.05]); }
  const h = new Float32Array(n * n); let lo = 9, up = -9; const S = new Float32Array(n); for (let i = 0; i < n; i++) S[i] = Math.sin(i / n * 6.28318);
  for (const [a, b, p, m] of w) { const ph = Math.round(p / 6.28318 * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += S[(((a * x + b * y + ph) % n) + n) % n] * m; }
  for (const v of h) { lo = Math.min(lo, v); up = Math.max(up, v); }
  for (let i = 0; i < h.length; i++) { const v = (h[i] - lo) / (up - lo); h[i] = v * v * .6 + v * .4; }
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]; d.data.set([128 - dx * 1500, 128 - dy * 1500, h[i] * 255, 255], i * 4); }
  g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; t.anisotropy = 4; return t;
}
function water() {
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; uniform sampler2D uMap,uWave; uniform float uT,uDay; uniform vec3 uSun,uGlint,uSky; uniform vec2 uWind;`)
      .replace('#include <color_fragment>', `
      vec2 mu=(vP.xz+vec2(${G.MX}.,${G.MZ}.))/vec2(${G.MX * 2}.,${G.MZ * 2}.); vec3 mp=texture2D(uMap,mu).rgb; float sd=(mp.r*255.-128.)/5.;
      mat2 rot=mat2(uWind.x,-uWind.y,uWind.y,uWind.x); vec2 wp=rot*vP.xz;
      vec3 w1=texture2D(uWave,wp*vec2(.034,.027)-vec2(uT*.032,0.)).rgb, w2=texture2D(uWave,(mat2(.83,.56,-.56,.83)*wp)*.097-vec2(uT*.075,uT*.016)).rgb, w3=texture2D(uWave,wp*.0063-vec2(uT*.005,0.)).rgb;
      vec2 sl=(w1.xy-.5)*.62+(w2.xy-.5)*.5+(w3.xy-.5)*.25; sl=sl*rot; float hh=w1.b*.55+w2.b*.45;
      float deep=smoothstep(.055,.34,mp.b), shore=smoothstep(-9.,-.5,sd);
      vec3 cd=vec3(.006,.085,.18), cm=vec3(.008,.24,.33), cs=vec3(.045,.50,.50), cb=vec3(.42,.72,.56);
      float bed=texture2D(uWave,vP.xz*.013).b;
      vec3 wc=mix(mix(cs,cm,smoothstep(.0,.45,deep+(bed-.5)*.16)),cd,smoothstep(.4,1.,deep));
      wc=mix(wc,cs,shore*.75*(1.-deep*.5)); wc=mix(wc,cb,smoothstep(-3.4,.2,sd)*.85);
      wc*=.74+hh*.55; wc=mix(wc,wc*vec3(.6,.72,.8),smoothstep(.55,.75,texture2D(uWave,vP.xz*.0021+uT*.0011).b)*.55);
      float fn=hh+.25*w2.b; float band=sin(sd*1.9-uT*1.15+w3.b*7.); float fo=smoothstep(-5.5,-.6,sd)*smoothstep(.25,.95,band)*smoothstep(.36,.62,fn)+smoothstep(-1.25,-.35,sd+(fn-.5)*1.2);
      float cap=smoothstep(.66,.8,w1.b*.52+w2.b*.42+w3.b*.1)*smoothstep(.45,.62,w2.b)*(.25+.75*deep)*.6; fo=clamp(fo+cap,0.,1.);
      diffuseColor.rgb=mix(wc,vec3(.9,.95,.95),fo*.88);`)
      .replace('#include <normal_fragment_maps>', 'vec3 wn=normalize(vec3(sl.x*.9,1.,sl.y*.9)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);')
      .replace('#include <opaque_fragment>', `vec3 ev=normalize(cameraPosition-vP), hv=normalize(ev+uSun); vec3 gn=normalize(vec3(sl.x*.55,1.,sl.y*.55));
      float nh=max(dot(gn,hv),0.); float sp=pow(nh,420.)*.8*smoothstep(.5,.75,w2.b)+pow(nh,60.)*.045; float fr=pow(1.-max(dot(gn,ev),0.),4.);
      outgoingLight=mix(outgoingLight,uSky,fr*.5*(1.-fo))+uGlint*sp*(1.-fo);
      #include <opaque_fragment>`);
  };
  const mesh = new T.Mesh(new T.PlaneGeometry(1400, 1400), m); mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true; return mesh;
}

/* ---- land, in square pieces around the camera ---- */
const CH = 80, STEP = 2.5, chunks = new Map(); let landMat, treeMat, palmGeo, bushGeo;
const c1 = new T.Color(), PAL = { sand: '#ead9a4', grass: '#7fa34a', dry: '#a9a35a', wood: '#3f7a3c', dark: '#2c5f38', rock: '#8d8168', snow: '#e8ebe8' }; for (const k in PAL) PAL[k] = new T.Color(PAL[k]);
function paint(x, z, y, ny, out) {
  const s = G.coast(x, z), n = G.noise(x * .06, z * .06), n2 = G.noise(x * .31 + 5, z * .31), dry = ss(.45, .7, G.noise(x * .011 + 40, z * .011));
  out.copy(PAL.grass).lerp(PAL.dry, dry * .8).lerp(PAL.wood, ss(.35, .62, n + n2 * .15)); out.lerp(PAL.dark, ss(5, 13, y) * .7);
  out.lerp(PAL.rock, Math.max(ss(.80, .62, ny), ss(17, 24, y + n2 * 3))); out.lerp(PAL.snow, ss(25, 28, y + n2 * 2)); out.lerp(PAL.sand, ss(2.6 + n * 2.2, 1.2 + n * 1.4, s) * ss(2.4, 1.1, y)); out.multiplyScalar(.9 + n2 * .22);
  if (y < -.1) out.copy(PAL.sand).multiplyScalar(.8);
}
function makeChunk(ci, cj) {
  const x0 = ci * CH, z0 = cj * CH, n = CH / STEP + 1; let any = false; for (let j = 0; j <= 8 && !any; j++) for (let i = 0; i <= 8; i++) if (G.coast(x0 + i * CH / 8, z0 + j * CH / 8) > -7) { any = true; break; } if (!any) return null;
  const p = new Float32Array(n * n * 3), nn = new Float32Array(n * n * 3), co = new Float32Array(n * n * 3), idx = [], v = new T.Vector3(); let k = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) {
    const x = x0 + i * STEP, z = z0 + j * STEP, y = G.height(x, z), e = 1.2; v.set(G.height(x - e, z) - G.height(x + e, z), 2 * e, G.height(x, z - e) - G.height(x, z + e)).normalize();
    p[k] = x; p[k + 1] = y; p[k + 2] = z; nn[k] = v.x; nn[k + 1] = v.y; nn[k + 2] = v.z; paint(x, z, y, v.y, c1); co[k] = c1.r; co[k + 1] = c1.g; co[k + 2] = c1.b;
    if (i < n - 1 && j < n - 1) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nn, 3)); g.setAttribute('color', new T.BufferAttribute(co, 3)); g.setIndex(idx);
  const o = new T.Group(), m = new T.Mesh(g, landMat); m.receiveShadow = true; m.castShadow = true; o.add(m);
  const r = rng((ci + 500) * 7919 + (cj + 500) * 104729), palms = [], bush = [];
  for (let i = 0; i < 620; i++) {
    const x = x0 + r() * CH, z = z0 + r() * CH, s = G.coast(x, z), q = r(); if (s < 1) continue; if (G.flats.some(f => Math.hypot(x - f.x, z - f.z) < f.r * (.95 + q * .2))) continue;
    const y = G.height(x, z), w = G.noise(x * .06, z * .06); if (y > 21) continue; if (s < 4.2 && q < .5) palms.push([x, y, z, .8 + r() * .5, r() * 6.3]); else if (s > 2.6 && q < .12 + ss(.3, .6, w) * .95) bush.push([x, y, z, .75 + r() * .75, r() * 6.3]);
  }
  for (const [list, geo] of [[palms, palmGeo], [bush, bushGeo]]) if (list.length) {
    const im = new T.InstancedMesh(geo, treeMat, list.length), d = new T.Object3D(); list.forEach((t, i) => { d.position.set(t[0], t[1] - .08, t[2]); d.rotation.y = t[4]; d.scale.setScalar(t[3]); d.updateMatrix(); im.setMatrixAt(i, d.matrix); c1.setHSL(.27 + (t[4] % 1) * .06, .1, .78 + (t[4] * 7 % 1) * .22); im.setColorAt(i, c1); });
    im.castShadow = true; im.receiveShadow = false; im.computeBoundingSphere(); o.add(im);
  }
  return o;
}
export function stream(x, z, range, budget = 1) {
  const a = Math.floor((x - range) / CH), b = Math.floor((x + range) / CH), c = Math.floor((z - range * 1.35) / CH), d = Math.floor((z + range * .6) / CH), todo = [];
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const k = i + ',' + j; if (!chunks.has(k)) todo.push([Math.hypot((i + .5) * CH - x, (j + .5) * CH - z), i, j, k]); }
  todo.sort((p, q) => p[0] - q[0]); let left = budget;
  for (const [, i, j, k] of todo) { if (left <= 0) break; const o = makeChunk(i, j); chunks.set(k, o); if (o) { scene.add(o); left--; } }
  if (chunks.size > 70) for (const [k, o] of chunks) { const [i, j] = k.split(',').map(Number); if (Math.hypot((i + .5) * CH - x, (j + .5) * CH - z) > range * 1.8 + CH) { if (o) { scene.remove(o); o.traverse(q => { if (q.isInstancedMesh) q.dispose(); else if (q.isMesh) q.geometry.dispose(); }); } chunks.delete(k); } }
}

/* ---- towns ---- */
const WALL = ['#f2e3c4', '#f0c9a0', '#e9a58a', '#f6efe0', '#9cc7c4', '#e8c65e', '#d98b74', '#c9d8b8'], ROOF = ['#b5502f', '#a4442a', '#c4643c', '#8f4a33'];
function site(p) {
  const w = G.place(p.lat, p.lon), h = G.nearestOpen(w.x, w.z, -6.5); let x = h.x, z = h.z, n = { x: w.x - h.x, z: w.z - h.z }; const l = Math.hypot(n.x, n.z) || 1; n.x /= l; n.z /= l;
  for (let i = 0; i < 160 && G.coast(x, z) < .6; i++) { const s = G.slope(x, z), a = n.x * .4 + s.x, b = n.z * .4 + s.z, q = Math.hypot(a, b) || 1; n = { x: a / q, z: b / q }; x += n.x * .25; z += n.z * .25; }
  const r = 7 + p.size * 2.6; return { p, h, q: { x, z }, n, r, c: { x: x + n.x * r * .55, z: z + n.z * r * .55 } };
}
function town(s) {
  const b = new Build(), r = rng(s.p.i * 977 + 13), { p, q, n, c } = s, face = Math.atan2(-n.x, -n.z), taken = [], g = new T.Group(), lamps = new Build(), [, f1, f2] = NATIONS[p.nation];
  const put = (x, z, rad) => { if (G.coast(x, z) < 1.1 || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + rad)) return false; taken.push([x, z, rad]); return true; };
  const at = (u, w) => [q.x + n.x * w - n.z * u, q.z + n.z * w + n.x * u];
  { // pier, reaching into the harbour
    const d = Math.min(7, Math.hypot(s.h.x - q.x, s.h.z - q.z) - 1.2); b.to(q.x, 0, q.z, face); b.box(0, .5, d / 2 - .8, 1.3, .16, d + 1.6, '#9a7148', '#b98d5c'); for (let i = 0; i < d; i += 1.5) for (const e of [-.6, .6]) b.box(e, -1.5, i, .2, 2.35, .2, '#5d4027');
    b.box(1.6, .5, d * .62, 2, .16, 1.1, '#9a7148', '#b98d5c'); b.box(.35, .66, d - .6, .4, .4, .4, '#c69a62'); b.box(-.3, .66, d * .55, .45, .5, .45, '#8a5a32'); b.cone(2, .66, d * .62, .22, .5, '#7b4a2a', 7, .22); lamps.to(q.x, 0, q.z, face).box(.55, 1.6, d - .1, .2, .24, .2, '#ffd27a'); b.box(.55, .6, d - .1, .08, 1, .08, '#3b2616'); taken.push([q.x, q.z, 1.2]);
  }
  { // church, or a cathedral in the big towns
    const k = .9 + p.size * .22, [x, z] = at((r() - .5) * 3, s.r * .55); if (put(x, z, 2.6 * k)) { const y = G.height(x, z) - .1; b.to(x, y, z, face + Math.PI / 2, k); b.box(0, 0, 0, 4, 2, 2, '#f7f0df').gable(0, 2, 0, 4, 1.1, 2, ROOF[0], '#f7f0df'); b.box(-2.4, 0, 0, 1.3, 3.9, 1.3, '#fbf5e6').cone(-2.4, 3.9, 0, .95, 1.3, ROOF[1], 4); b.box(-2.4, 5.1, 0, .08, .8, .08, '#3b2616').box(-2.4, 5.5, 0, .08, .08, .42, '#3b2616'); b.box(-3.07, .1, 0, .04, 1, .6, '#5b3a22'); lamps.to(x, y, z, face + Math.PI / 2, k).box(-3.06, 2.7, 0, .05, .55, .3, '#ffd27a'); } }
  { // fort with the flag
    const side = r() < .5 ? -1 : 1; for (const [u, w] of [[side * s.r * .72, 1.8], [side * -s.r * .72, 1.8], [side * s.r * .5, 3], [side * -s.r * .5, 3], [side * s.r * .4, 5]]) { const [x, z] = at(u, w), k = .75 + p.size * .13; if (G.coast(x, z) < 2 || !put(x, z, 2.7 * k)) continue; const y = G.height(x, z) - .25;
      b.to(x, y, z, face, k); b.box(0, 0, 0, 4, 1.5, 4, '#b8ab90', '#cfc3a6'); for (const e of [-2, 2]) for (const f of [-2, 2]) b.cone(e, 0, f, .95, 1.95, '#aa9d82', 6, .8); for (let i = -1.5; i <= 1.5; i += 1) b.box(i, 1.5, 1.85, .5, .35, .3, '#b8ab90'); b.box(0, 1.5, -.6, 1.7, 1.1, 1.3, '#c9bc9e', ROOF[2]); b.box(0, 1.5, .8, .09, 4.2, .09, '#5b3a22'); s.flag = { x, y: y + 5.5 * k, z }; break; } }
  for (let i = 0, made = 0; i < 260 && made < 10 + p.size * 11; i++) {
    const w = 1.6 + r() ** 1.3 * s.r * 1.25, u = (r() + r() - 1) * s.r * 1.15, [x, z] = at(u, w), wd = 1.3 + r() * .9, dp = 1.1 + r() * .4, big = w < 4 && r() < .4; if (!put(x, z, big ? 1.45 : 1.05)) continue; const y = G.height(x, z); if (y > 4) continue; made++;
    const wall = WALL[r() * WALL.length | 0], h = (big ? 1.5 : 1.05) + (r() < .3 ? .7 : 0), tn = face + (r() < .5 ? 0 : Math.PI / 2) + (r() - .5) * .18, k = big ? 1.3 : 1; b.to(x, y - .3, z, tn, k); b.box(0, 0, 0, wd, h + .3, dp, wall); b.gable(0, h + .3, 0, wd, .62, dp, ROOF[r() * 4 | 0], wall);
    b.box(-wd * .2, .3, dp / 2 + .01, .26, .55, .03, '#5b3a22'); b.box(wd * .2, .58, dp / 2 + .01, .26, .28, .03, '#3f4a50'); if (r() < .55) lamps.to(x, y - .3, z, tn, k).box(wd * .2, .56, dp / 2 + .03, .28, .32, .03, '#ffcf70');
  }
  const m = new T.Mesh(b.geo(), landMat2); m.castShadow = m.receiveShadow = true; g.add(m); s.lamps = new T.Mesh(lamps.geo(), glow); g.add(s.lamps);
  if (s.flag) { const c2 = new Build(); c2.sheet((u, v) => [u * 1.7, (v - 1) * 1, Math.sin(u * 6) * .1], 7, 3, (u, v) => v > .33 && v < .67 ? f2 : f1); s.cloth = new T.Mesh(c2.geo(), landMat2); s.cloth.position.set(s.flag.x, s.flag.y, s.flag.z); g.add(s.cloth); }
  s.g = g; return g;
}
let landMat2; const glow = new T.MeshBasicMaterial({ vertexColors: true });

/* ---- gulls, smoke and splashes ---- */
const gulls = [], puffs = []; let puffMesh; const M = new T.Matrix4(), Q = new T.Quaternion(), P0 = new T.Vector3(), S0 = new T.Vector3();
function makeGulls() {
  const w = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }); const wing = s => { const b = new Build(); b.tri([0, 0, -.22], [s * .75, .1, -.05], [0, 0, .2], '#fff'); b.tri([s * .75, .1, -.05], [s * 1.5, .02, .25], [s * .45, .06, .15], '#fff'); return b.geo(); }, a = wing(1), b = wing(-1), body = new Build().cone(0, 0, 0, .12, .5, '#fff', 4).geo(); body.rotateX?.(-Math.PI / 2);
  for (let i = 0; i < 7; i++) { const g = new T.Group(), l = new T.Mesh(a, w), r = new T.Mesh(b, w), c = new T.Mesh(body, w); g.add(l, r, c); scene.add(g); gulls.push({ g, l, r, a: i * 2.3, R: 7 + i * 2.4, y: 9 + i % 4 * 1.7, o: { x: 0, z: 0 }, s: .5 + (i % 3) * .12 }); }
}
export function puff(x, y, z, o = {}) { if (puffs.length > 150) puffs.shift(); puffs.push({ x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, r: o.r || .5, grow: o.grow ?? 1, life: o.life || 1, t: 0, c: o.c || 0xffffff }); }

export function init(renderer) {
  scene = new T.Scene(); fog = scene.fog = new T.Fog(0x9cc9d6, 220, 560); scene.background = new T.Color(0x9cc9d6);
  sky = new T.HemisphereLight(0xcfe8ff, 0x7a8a62, 1.5); sun = new T.DirectionalLight(0xffffff, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(sky, sun, sun.target);
  const map = new T.CanvasTexture(G.canvas); map.flipY = false; map.generateMipmaps = false; map.minFilter = map.magFilter = 1006; U.uMap.value = map; U.uWave.value = waveTexture();
  sea = water(); scene.add(sea);
  landMat = new T.MeshLambertMaterial({ vertexColors: true }); landMat2 = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); treeMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const pb = new Build(); pb.pole([0, 0, 0], [.18, 1.1, 0], .1, '#8b6a45', .08, 4); pb.pole([.18, 1.1, 0], [.5, 2.1, 0], .08, '#8b6a45', .06, 4);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + .2, c = Math.cos(a), s = Math.sin(a), o = [.5, 2.1, 0], k = i % 2 ? '#5f9a42' : '#4c8638'; const m = [o[0] + c * .62, 2.28, s * .62], t = [o[0] + c * 1.22, 1.75, s * 1.22], w = .2; pb.tri(o, [m[0] - s * w, m[1], m[2] + c * w], [m[0] + s * w, m[1], m[2] - c * w], k); pb.tri([m[0] - s * w, m[1], m[2] + c * w], t, [m[0] + s * w, m[1], m[2] - c * w], k); } palmGeo = pb.geo();
  const bb = new Build(); bb.ball(0, .75, 0, 1.05, '#3f7f3a', .85); bb.ball(.85, .5, .3, .72, '#569544', .85); bb.ball(-.6, .5, .6, .7, '#336b35', .85); bushGeo = bb.geo();
  sites = PORTS.map(site); for (const s of sites) G.flats.push({ x: s.c.x, z: s.c.z, r: s.r }); for (const s of sites) scene.add(town(s));
  makeGulls(); puffMesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ emissive: 0x555555, transparent: true, opacity: .62, depthWrite: false }), 160); puffMesh.frustumCulled = false; puffMesh.count = 0; puffMesh.setColorAt(0, c1.set(0xffffff)); scene.add(puffMesh);
}
let sea;
const KEYS = [ // time of day, sun colour and strength, sky light and strength, haze
  [0, '#9db9ff', 1, '#7b98dc', 1, '#1c3a5c'], [.2, '#9db9ff', 1, '#7b98dc', 1, '#24456a'], [.26, '#ffb37a', 1.7, '#c9b6d6', 1.1, '#d9a690'], [.34, '#ffe9c4', 2.7, '#cfe6ff', 1.45, '#a9d2dc'], [.5, '#fff6e6', 3, '#d6ecff', 1.55, '#9ccfdf'], [.7, '#ffe3b0', 2.8, '#cfe2f8', 1.4, '#a9cdd4'], [.79, '#ffa766', 2.5, '#e3bccb', 1.5, '#e0a07c'], [.86, '#c08bd0', 1.1, '#9a9cda', 1.15, '#5f5f8f'], [.91, '#9db9ff', 1, '#7b98dc', 1, '#1f3d60'], [1, '#9db9ff', 1, '#7b98dc', 1, '#1c3a5c']];
const ca = new T.Color(), cb = new T.Color(), mixc = (o, a, b, t) => o.copy(ca.set(a)).lerp(cb.set(b), t); export let night = 0;
export function light(day, at, reach) {
  const t = day % 1; let i = 0; while (KEYS[i + 1][0] < t) i++; const a = KEYS[i], b = KEYS[i + 1], f = (t - a[0]) / (b[0] - a[0]);
  mixc(sun.color, a[1], b[1], f); sun.intensity = a[2] + (b[2] - a[2]) * f; mixc(sky.color, a[3], b[3], f); sky.intensity = a[4] + (b[4] - a[4]) * f; mixc(fog.color, a[5], b[5], f); scene.background.copy(fog.color);
  night = t < .23 || t > .85 ? 1 : t < .3 ? (.3 - t) / .07 : t > .77 ? (t - .77) / .08 : 0; const dayT = t > .23 && t < .85, h = dayT ? (t - .23) / .62 : ((t + .15) % 1) / .38, az = -1.25 + 2.5 * h, el = .5 + .55 * Math.sin(h * Math.PI);
  U.uSun.value.set(-Math.sin(az) * -1 * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize(); // the light comes from the north side, so the sea glitters toward the camera
  const s = U.uSun.value; sun.position.set(at.x + s.x * 140, s.y * 140, at.z + s.z * 140); sun.target.position.set(at.x, 0, at.z); const c = sun.shadow.camera; if (Math.abs(c.right - reach) > 4) { c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 10; c.far = 320; c.updateProjectionMatrix(); }
  U.uGlint.value.copy(sun.color).multiplyScalar(sun.intensity * .32); U.uSky.value.copy(fog.color); glow.color.setScalar(1).lerp(cb.set('#3f4a50'), 1 - night);
}
export function update(dt, t, eye, wind) {
  U.uT.value = t; U.uWind.value.x = Math.sin(wind); U.uWind.value.y = -Math.cos(wind); sea.position.set(eye.x, 0, eye.z);
  for (const s of sites) { s.g.visible = Math.hypot(s.c.x - eye.x, s.c.z - eye.z) < 420; if (s.cloth && s.g.visible) { s.cloth.rotation.y = Math.PI / 2 - wind + Math.PI + Math.PI + Math.sin(t * 2.6 + s.p.i) * .15; s.cloth.scale.y = 1 + Math.sin(t * 5) * .04; } }
  for (const [i, b] of gulls.entries()) { b.a += dt * b.s * (i % 2 ? 1 : -1); const k = Math.min(1, dt * .25); b.o.x += (eye.x + Math.sin(t * .07 + i * 2) * 22 - b.o.x) * k; b.o.z += (eye.z + Math.cos(t * .06 + i) * 24 - 6 - b.o.z) * k; if (Math.hypot(b.o.x - eye.x, b.o.z - eye.z) > 160) { b.o.x = eye.x; b.o.z = eye.z; }
    b.g.position.set(b.o.x + Math.cos(b.a) * b.R, b.y + Math.sin(t * .5 + i) * 1.2, b.o.z + Math.sin(b.a) * b.R); b.g.rotation.y = -b.a + (i % 2 ? Math.PI : 0); const f = Math.sin(t * 7 + i * 1.7) * (Math.sin(t * .6 + i) > 0 ? .55 : .1) + .12; b.l.rotation.z = f; b.r.rotation.z = -f; b.g.visible = night < .8; }
  let n = 0; for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; if (p.t > p.life) { puffs.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt; p.vz *= 1 - dt; }
  for (const p of puffs) { if (n >= 160) break; const q = p.t / p.life, r = p.r * (1 + p.grow * q) * (q > .55 ? 1 - (q - .55) / .45 : 1); puffMesh.setMatrixAt(n, M.compose(P0.set(p.x, p.y, p.z), Q, S0.set(r, r, r))); puffMesh.setColorAt(n, c1.set(p.c)); n++; }
  puffMesh.count = n; puffMesh.instanceMatrix.needsUpdate = true; puffMesh.instanceColor.needsUpdate = true;
}
