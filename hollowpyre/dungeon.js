// Floor generation (rooms joined by corridors) and the static 3D geometry for it.
import * as T from '../drift/lib/three.min.js';
import { merge } from './models.js';
import { rnd, ri, pick } from './items.js';
export const N = 46, TS = 2, W = N * TS;
export const THEMES = [
  { n: 'The Drowned Crypt', stone: [96, 112, 108], wall: [104, 116, 112], amb: '#7fa2a4', gnd: '#23302f', flame: '#ff9a3d', bg: '#040808', mobs: ['skel', 'skel', 'ghoul', 'archer'], hard: ['cultist'], boss: 'abbot', bn: 'Abbot Morrow', bt: 'The Unburied' },
  { n: 'The Frozen Ossuary', stone: [112, 134, 152], wall: [122, 144, 162], amb: '#8db4dc', gnd: '#22303f', flame: '#6fd3ff', bg: '#04070d', mobs: ['husk', 'spider', 'spider', 'wraith'], hard: ['wraith', 'husk'], boss: 'widow', bn: 'The Rime Widow', bt: 'Mother of the Cold Brood' },
  { n: 'The Pyre-Eater’s Forge', stone: [92, 78, 74], wall: [104, 84, 78], amb: '#c98d78', gnd: '#33201b', flame: '#ff7a2a', bg: '#0a0403', mobs: ['imp', 'imp', 'skel', 'brute'], hard: ['cultist', 'brute'], boss: 'pyre', bn: 'Vhargul', bt: 'The Pyre-Eater' },
];
const id = (x, z) => z * N + x;

export function generate(floor, camp) {
  const g = new Uint8Array(N * N), blk = new Uint8Array(N * N), rooms = [], th = camp ? 0 : ((floor - 1) / 3 | 0) % 3, boss = !camp && floor % 3 === 0;
  const carve = (x, z, w, h) => { for (let j = z; j < z + h; j++) for (let i = x; i < x + w; i++) g[id(i, j)] = 1; };
  if (camp) { const r = { x: 18, z: 18, w: 9, h: 9, cx: 22, cz: 22 }; carve(r.x, r.z, r.w, r.h); rooms.push(r); }
  else {
    const want = Math.min(13, 9 + (floor / 3 | 0));
    for (let t = 0; t < 900 && rooms.length < want; t++) {
      const big = boss && !rooms.length, w = big ? 12 : ri(5, 9), h = big ? 12 : ri(5, 9), x = ri(2, N - w - 3), z = ri(2, N - h - 3);
      if (rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && z < r.z + r.h + 2 && z + h + 2 > r.z)) continue;
      carve(x, z, w, h); rooms.push({ x, z, w, h, cx: x + (w >> 1), cz: z + (h >> 1), big });
    }
    const D = (a, b) => Math.abs(a.cx - b.cx) + Math.abs(a.cz - b.cz), inn = [rooms[0]], out = rooms.slice(1);
    const link = (a, b) => { const flip = Math.random() < 0.5, [mx, mz] = flip ? [a.cx, b.cz] : [b.cx, a.cz]; carve(Math.min(a.cx, b.cx), mz, Math.abs(a.cx - b.cx) + 2, 2); carve(mx, Math.min(a.cz, b.cz), 2, Math.abs(a.cz - b.cz) + 2); };
    while (out.length) { let m = [1e9]; for (const a of inn) for (const b of out) if (D(a, b) < m[0]) m = [D(a, b), a, b]; link(m[1], m[2]); inn.push(m[2]); out.splice(out.indexOf(m[2]), 1); }
    for (let i = 0; i < 2; i++) { const a = pick(rooms), b = pick(rooms); if (a !== b && D(a, b) < 26) link(a, b); }
  }
  const L = { g, blk, rooms, th, boss, floor, camp, props: [], torches: [], barrels: [], chests: [], shrines: [], seen: new Uint8Array(N * N) };
  // exit is the room furthest from the start (on boss floors the arena is the exit)
  const far = r => { const d = flood(L, r.cx, r.cz); return rooms.map(o => [d[id(o.cx, o.cz)], o]).sort((a, b) => b[0] - a[0]); };
  if (camp) { L.start = rooms[0]; return L; }
  if (boss) { L.exit = rooms[0]; L.start = far(L.exit)[0][1]; } else { const a = far(rooms[0])[0][1]; L.start = a; L.exit = far(a)[0][1]; }
  const ex = L.exit.cx, ez = L.exit.cz - (boss ? 4 : 0); L.stairs = { x: (ex + 1) * TS, z: (ez + 1) * TS, tx: ex, tz: ez }; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) blk[id(ex + a, ez + b)] = 2;
  const lone = (x, z) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = id(x + i, z + j); if (!g[k] || blk[k]) return false; } return true; };
  for (const r of rooms) {
    r.start = r === L.start; r.exit = r === L.exit; const spot = () => { for (let t = 0; t < 20; t++) { const x = ri(r.x + 1, r.x + r.w - 2), z = ri(r.z + 1, r.z + r.h - 2); if (lone(x, z) && !(r.start && Math.abs(x - r.cx) < 2 && Math.abs(z - r.cz) < 2)) return [x, z]; } };
    if (r.big) { for (const [a, b] of [[2, 2], [9, 2], [2, 9], [9, 9]]) { blk[id(r.x + a, r.z + b)] = 1; L.props.push(['pillar', r.x + a, r.z + b]); } }
    else {
      if (r.w > 6 && r.h > 6 && Math.random() < 0.6) for (const [a, b] of [[1, 1], [r.w - 2, 1], [1, r.h - 2], [r.w - 2, r.h - 2]]) if (lone(r.x + a, r.z + b)) { blk[id(r.x + a, r.z + b)] = 1; L.props.push(['pillar', r.x + a, r.z + b]); }
      for (let i = ri(0, 2); i--;) { const s = spot(); if (s) { blk[id(...s)] = 1; L.props.push([pick(['tomb', 'theme', 'theme']), ...s]); } }
      for (let i = ri(0, 3); i--;) { const s = pick([[r.x, r.z], [r.x + r.w - 1, r.z], [r.x, r.z + r.h - 1], [r.x + r.w - 1, r.z + r.h - 1], [r.x + 1, r.z], [r.x, r.z + 1]]); if (g[id(...s)] && !blk[id(...s)]) { blk[id(...s)] = 1; L.barrels.push(s); } }
      if (!r.start && Math.random() < 0.4) { const s = spot(); if (s) { blk[id(...s)] = 1; L.chests.push(s); } } else if (!r.start && !r.exit && Math.random() < 0.3) { const s = spot(); if (s) { blk[id(...s)] = 1; L.shrines.push(s); } }
      if (r.start) { const s = spot(); if (s) { blk[id(...s)] = 1; L.trader = s; } }
    }
    for (let i = ri(1, 4); i--;) L.props.push(['bones', rnd(r.x + 0.3, r.x + r.w - 0.3), rnd(r.z + 0.3, r.z + r.h - 0.3)]);
  }
  return L;
}
export function flood(L, tx, tz, max = 9999, d = new Int16Array(N * N)) {
  d.fill(-1); const q = [id(tx, tz)]; d[q[0]] = 0;
  for (let h = 0; h < q.length; h++) { const k = q[h], c = d[k]; if (c >= max) continue; for (const s of [1, -1, N, -N]) { const n = k + s; if (d[n] < 0 && L.g[n] && !L.blk[n]) { d[n] = c + 1; q.push(n); } } }
  return d;
}
export const wallAt = (L, x, z) => !L.g[id(x / TS | 0, z / TS | 0)];
export const solidAt = (L, x, z) => { const k = id(x / TS | 0, z / TS | 0); return !L.g[k] || L.blk[k] > 0; };
export function los(L, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, n = Math.ceil(Math.hypot(dx, dz) / 0.25); for (let i = 1; i < n; i++) if (wallAt(L, ax + dx * i / n, az + dz * i / n)) return false; return true; }

// --- textures: a stone height field gives both the colour and the normal map
const S = 512; const texCache = {};
function noiseField(cell, seed) { const n = S / cell, a = Array.from({ length: n * n }, (_, i) => { const s = Math.sin((i + seed) * 127.1) * 43758.5; return s - Math.floor(s); }); return (x, y) => { const u = x / cell, v = y / cell, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, F = f * f * (3 - 2 * f), H = g * g * (3 - 2 * g), A = (p, q) => a[((q + n) % n) * n + (p + n) % n]; return (A(i, j) * (1 - F) + A(i + 1, j) * F) * (1 - H) + (A(i, j + 1) * (1 - F) + A(i + 1, j + 1) * F) * H; }; }
function stone(th, wall) {
  const key = th + (wall ? 'w' : 'f'); if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), rects = [];
  x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
  if (wall) { const rows = 6; for (let r = 0; r < rows; r++) { let p = r % 2 ? -44 : 0; const h = S / rows; while (p < S) { const w = [86, 112, 128, 96][(r * 7 + rects.length) % 4]; rects.push([p, r * h, w, h]); p += w; } } }
  else { const u = S / 8; const used = new Set(), free = (a, b) => !used.has(a + b * 8) && a < 8 && b < 8; for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) if (free(a, b)) { const o = [[2, 2], [2, 1], [1, 2], [2, 2], [1, 1]][(a * 3 + b * 5 + th) % 5], ok = (w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!free(a + i, b + j)) return false; return true; }; const [w, h] = ok(...o) ? o : ok(2, 1) ? [2, 1] : ok(1, 2) ? [1, 2] : [1, 1]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used.add(a + i + (b + j) * 8); rects.push([a * u, b * u, w * u, h * u]); } }
  rects.forEach(([a, b, w, h], i) => { const v = 150 + (i * 53 % 60); for (let k = 0; k < 5; k++) { x.fillStyle = `rgb(${v * (k + 1) / 5 | 0},0,0)`; const m = 2 + k * 1.3; x.beginPath(); x.roundRect(a + m, b + m, w - m * 2, h - m * 2, 7); x.fill(); } });
  const im = x.getImageData(0, 0, S, S), d = im.data, H = new Float32Array(S * S), n1 = noiseField(64, 3 + th), n2 = noiseField(16, 9), n3 = noiseField(4, 21), T1 = THEMES[th], base = wall ? T1.wall : T1.stone;
  const col = x.createImageData(S, S), nor = x.createImageData(S, S), emi = th === 2 && !wall ? x.createImageData(S, S) : null;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, a = n1(i, j), b = n2(i, j), e = n3(i, j), s = d[k * 4] / 255, crack = Math.abs(n1(i + 17, j * 1 + 5) * 0.6 + b * 0.4 - 0.5) < 0.012 ? 0.35 : 0; H[k] = s * 1.5 + b * 0.55 + e * 0.22 - crack; let l = (0.32 + s * 0.85) * (0.68 + a * 0.35 + b * 0.22 + e * 0.12) - crack * 0.5; const moss = th === 0 ? Math.max(0, a - 0.55) * 1.4 : 0, fr = th === 1 ? Math.max(0, a + b * 0.3 - 0.72) * 2 : 0; col.data.set([base[0] * l * (1 - moss * 0.6) + fr * 110, base[1] * l * (1 + moss * 0.1) + fr * 125, base[2] * l * (1 - moss * 0.75) + fr * 140, 255], k * 4); if (emi) { const hot = Math.max(0, 1 - s * 4.5) * Math.max(0, (a - 0.52) * 3.2); emi.data.set([hot * 330, hot * hot * 150, hot * hot * 25, 255], k * 4); } }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, dx = H[j * S + (i + S - 1) % S] - H[j * S + (i + 1) % S], dy = H[((j + 1) % S) * S + i] - H[((j + S - 1) % S) * S + i], q = 1 / Math.hypot(dx * 1.5, dy * 1.5, 1); nor.data.set([128 + dx * 1.5 * q * 127, 128 + dy * 1.5 * q * 127, 128 + q * 127, 255], k * 4); }
  const tex = (data, srgb) => { const o = document.createElement('canvas'); o.width = o.height = S; o.getContext('2d').putImageData(data, 0, 0); const t = new T.CanvasTexture(o); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const m = new T.MeshStandardMaterial({ vertexColors: true, map: tex(col, true), normalMap: tex(nor), roughness: th === 1 ? 0.45 : 0.72, metalness: 0.05 }); if (emi) { m.emissiveMap = tex(emi, true); m.emissive.set('#ffffff'); m.emissiveIntensity = 1.6; }
  return texCache[key] = m;
}
const box = new T.BoxGeometry(1, 1, 1), ico = new T.IcosahedronGeometry(1, 0), cyl = (a, b, h, n = 8) => new T.CylinderGeometry(a, b, h, n);
const flameGeo = new T.PlaneGeometry(1, 1.6); flameGeo.attributes.position.array.forEach((v, i, a) => { if (i % 3 === 1) a[i] = v + 0.8; });
export const flameMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new T.Color('#ff9a3d') } },
  vertexShader: 'varying vec2 u;varying float s;void main(){u=uv;vec4 p=instanceMatrix*vec4(position,1.);s=fract(instanceMatrix[3].x*3.7+instanceMatrix[3].z*1.3)*9.;gl_Position=projectionMatrix*modelViewMatrix*p;}',
  fragmentShader: `uniform float t;uniform vec3 c;varying vec2 u;varying float s;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 p=u;float w=n(vec2(p.x*4.+s,p.y*3.-t*3.2+s))-.5;p.x+=w*.42*p.y;float r=abs(p.x-.5)*2.;float e=smoothstep(.0,.16,p.y)*smoothstep(1.,.25,p.y+n(vec2(p.x*6.,t*4.+s))*.28);float b=smoothstep(.62*(1.-p.y*.72),.05,r)*e;gl_FragColor=vec4(mix(c,vec3(1.,.95,.75),b*b*.85)*b*1.5,b);}` });

export function build(L) {
  const { g, th } = L, TH = THEMES[th], G = new T.Group(), P = [], Nn = [], U = [], K = [], acc = () => ({ P: [], N: [], U: [], K: [] }), fl = acc(), wl = acc();
  const quad = (o, v, n, uv, k) => { for (const i of [0, 1, 2, 0, 2, 3]) { o.P.push(...v[i]); o.N.push(...n); o.U.push(...uv[i]); const c = k[i]; o.K.push(c, c, c); } };
  const at = (x, z) => x >= 0 && z >= 0 && x < N && z < N ? g[id(x, z)] : 0;
  const ao = (x, z) => { let o = 0; for (const [a, b] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (!at(x + a, z + b)) o++; return o ? 0.42 : 1; };
  const high = (x, z) => { let near = false, hides = false; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if ((i || j) && at(x + i, z + j)) { near = true; if (i <= 0 && j <= 0) hides = true; } return !near ? 0 : hides ? 0.75 : 3.3; };
  const pit = new Set(L.stairs ? [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => id(L.stairs.tx + a, L.stairs.tz + b)) : []);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const X = x * TS, Z = z * TS;
    if (g[id(x, z)]) {
      if (pit.has(id(x, z))) continue; const c = [[ao(x, z), 0, ao(x + 1, z)], 0, [ao(x, z + 1), 0, ao(x + 1, z + 1)]];
      const e = (a, b) => { if (a === 1 && b === 1) return 1; if (a === 1) return at(x, z + b - 1) ? 1 : 0.42; if (b === 1) return at(x + a - 1, z) ? 1 : 0.42; return c[b][a]; };
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const p = [[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j]]; quad(fl, p.map(([a, b]) => [X + a, 0, Z + b]), [0, 1, 0], p.map(([a, b]) => [(X + a) / 8, -(Z + b) / 8]), p.map(([a, b]) => e(a, b))); }
    } else {
      const h = high(x, z); if (!h) continue; const uv = (a, b) => [a / 5, b / 5]; const s = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      quad(wl, [[X, h, Z + TS], [X + TS, h, Z + TS], [X + TS, h, Z], [X, h, Z]], [0, 1, 0], [uv(X, -Z - TS), uv(X + TS, -Z - TS), uv(X + TS, -Z), uv(X, -Z)], Array(4).fill(h > 1 ? 0.2 : 0.5));
      for (const [a, b] of s) { const nb = at(x + a, z + b), nh = nb ? 0 : high(x + a, z + b); if (nh >= h) continue; if (!nb && (a < 0 || b < 0) && !nh) continue; const y0 = nb ? 0 : nh || -2.2, lo = nb ? 0.45 : nh ? 0.5 : 0, A = a ? [X + (a > 0 ? TS : 0), Z + (a > 0 ? TS : 0)] : [X + (b > 0 ? 0 : TS), Z + (b > 0 ? TS : 0)], C = a ? [A[0], Z + (a > 0 ? 0 : TS)] : [X + (b > 0 ? TS : 0), A[1]], m = Math.min(1, h * 0.4), t0 = a ? A[1] * -a : A[0] * b, t1 = a ? C[1] * -a : C[0] * b;
        const seg = (p, q, kp, kq) => quad(wl, [[A[0], p, A[1]], [C[0], p, C[1]], [C[0], q, C[1]], [A[0], q, A[1]]], [a, 0, b], [uv(t0, p), uv(t1, p), uv(t1, q), uv(t0, q)], [kp, kp, kq, kq]); const mid = y0 + (h - y0) * m * 0.5; seg(y0, mid, lo, nb || nh ? 1 : 0.4); seg(mid, h, nb || nh ? 1 : 0.4, h > 1 ? 0.55 : 0.9); }
      if (h > 1 && !L.camp) for (const [a, b] of [[1, 0], [0, 1]]) if (at(x + a, z + b) && (x * 3 + z * 5) % 7 === 0) L.torches.push({ x: X + 1 + a * 1.18, y: 1.75, z: Z + 1 + b * 1.18, a, b });
    }
  }
  const mesh = (o, m) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(o.P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(o.N, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(o.U, 2)); q.setAttribute('color', new T.Float32BufferAttribute(o.K, 3)); const x = new T.Mesh(q, m); x.receiveShadow = true; G.add(x); return x; };
  mesh(fl, stone(th, false)); mesh(wl, stone(th, true)).castShadow = true;
  // props
  const st = '#' + new T.Color().setRGB(...TH.stone.map(v => v / 255 * 0.95), T.SRGBColorSpace).getHexString(), dk = '#' + new T.Color().setRGB(...TH.stone.map(v => v / 255 * 0.6), T.SRGBColorSpace).getHexString(), parts = [], glow = [], fires = [];
  for (const t of L.torches) { parts.push([box, '#4b3a2c', [t.x - t.a * 0.12, t.y - 0.18, t.z - t.b * 0.12], [t.b * 0.45, 0, -t.a * 0.45], [0.1, 0.6, 0.1]], [cyl(0.14, 0.08, 0.14, 6), '#2a2522', [t.x, t.y + 0.08, t.z]]); fires.push([t.x, t.y + 0.08, t.z, 0.75]); }
  for (const [k, x, z] of L.props) {
    const X = (x + 0.5) * TS, Z = (z + 0.5) * TS, r = Math.random;
    if (k === 'pillar') { const h = r() < 0.3 ? rnd(0.9, 1.5) : 3; parts.push([box, dk, [X, 0.2, Z], , [1.3, 0.4, 1.3]], [cyl(0.42, 0.46, h, 8), st, [X, h / 2, Z]]); if (h === 3) parts.push([box, dk, [X, 3, Z], , [1.15, 0.3, 1.15]]); }
    else if (k === 'tomb') { parts.push([box, dk, [X, 0.3, Z], , [1, 0.6, 1.8]], [box, st, [X + 0.08, 0.68, Z], [0, 0.12, 0], [1.1, 0.16, 1.9]], [box, dk, [X + 0.08, 0.78, Z], [0, 0.12, 0], [0.16, 0.08, 1.2]], [box, dk, [X + 0.04, 0.78, Z - 0.25], [0, 0.12, 0], [0.6, 0.08, 0.16]]); }
    else if (k === 'bones') { for (let i = 0; i < 4; i++) parts.push([cyl(0.025, 0.025, rnd(0.25, 0.45), 5), '#b9ae90', [x * TS + rnd(-0.35, 0.35), 0.04, z * TS + rnd(-0.35, 0.35)], [1.57, 0, r() * 3]]); if (r() < 0.6) parts.push([ico, '#cabf9f', [x * TS, 0.12, z * TS], [r(), r(), r()], 0.14]); }
    else if (th === 0) { parts.push([cyl(0.5, 0.6, 0.35, 8), dk, [X, 0.17, Z]]); for (let i = 0; i < 6; i++) { const a = i * 1.05, h = rnd(0.2, 0.55), q = i ? 0.33 : 0; parts.push([cyl(0.06, 0.07, h, 6), '#dccfa8', [X + Math.cos(a) * q, 0.35 + h / 2, Z + Math.sin(a) * q]]); fires.push([X + Math.cos(a) * q, 0.33 + h, Z + Math.sin(a) * q, 0.2]); } L.torches.push({ x: X, y: 1.1, z: Z, dim: 1 }); }
    else if (th === 1) { for (let i = 0; i < 5; i++) { const a = i * 1.3, h = i ? rnd(0.6, 1.2) : 1.9, q = i ? 0.36 : 0; parts.push([cyl(0, i ? 0.17 : 0.28, h, 5), i % 2 ? '#8fc6de' : '#b9e6f5', [X + Math.cos(a) * q, h / 2, Z + Math.sin(a) * q], [Math.sin(a) * q, 0, -Math.cos(a) * q]]); } }
    else { parts.push([cyl(0.55, 0.3, 0.5, 8), '#2c2422', [X, 0.65, Z]], [cyl(0.12, 0.4, 0.45, 6), '#2c2422', [X, 0.22, Z]]); glow.push([cyl(0.48, 0.48, 0.06, 8), '#ff7a26', [X, 0.9, Z]]); fires.push([X, 0.85, Z, 1.15]); L.torches.push({ x: X, y: 1.5, z: Z }); }
  }
  if (L.camp) { const X = 23 * TS - 1, Z = X; for (let i = 0; i < 7; i++) parts.push([cyl(0.1, 0.12, 1.5, 6), i % 2 ? '#4a3021' : '#5b3b27', [X, 0.35, Z], [1.05, i * 0.9, 0]]); for (let i = 0; i < 11; i++) parts.push([ico, dk, [X + Math.cos(i * 0.571) * 1.05, 0.12, Z + Math.sin(i * 0.571) * 1.05], [i, i, 0], [0.26, 0.2, 0.22]]); fires.push([X, 0.15, Z, 2.1], [X - 0.25, 0.1, Z + 0.25, 1.5]); L.torches.push({ x: X, y: 1.6, z: Z, big: 1 }); }
  if (L.stairs) { const { x, z } = L.stairs; for (let i = 0; i < 7; i++) parts.push([box, i % 2 ? dk : st, [x - 1.72 + i * 0.57, -0.15 - i * 0.42 - 0.6, z], , [0.57, 1.2, 4]]); for (const s of [-1, 1]) parts.push([box, st, [x, 0.14, z + s * 2.05], , [4.4, 0.34, 0.3]], [box, dk, [x, -1.8, z + s * 2.02], , [4, 3.6, 0.05]]); parts.push([box, st, [x + 2.1, 0.14, z], , [0.3, 0.34, 4.4]], [box, '#030303', [x + 2, -1.8, z], , [0.05, 3.6, 4]]); L.torches.push({ x, y: 0.6, z, dim: 1 }); }
  if (parts.length) { const m = new T.Mesh(merge(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: th === 1 ? 0.35 : 0.7 })); m.castShadow = m.receiveShadow = true; G.add(m); }
  if (glow.length) G.add(new T.Mesh(merge(glow), new T.MeshBasicMaterial({ vertexColors: true })));
  flameMat.uniforms.c.value.set(L.camp ? '#ff8a35' : TH.flame); const fm = new T.InstancedMesh(flameGeo, flameMat, Math.max(1, fires.length)); fm.frustumCulled = false; fm.renderOrder = 5; G.add(fm);
  const o = new T.Object3D(); o.rotation.set(0, Math.PI / 4, 0); L.showFlames = () => { fires.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.scale.setScalar(L.camp || L.seen[id(x / TS | 0, z / TS | 0)] || near(x, z) ? s : 0); o.updateMatrix(); fm.setMatrixAt(i, o.matrix); }); fm.instanceMatrix.needsUpdate = true; };
  const near = (x, z) => { const a = x / TS | 0, b = z / TS | 0; return L.seen[id(a + 1, b)] || L.seen[id(a, b + 1)]; }; L.showFlames();
  L.group = G; return L;
}
const bg = { };
export const barrelGeo = () => bg.b ||= merge([[cyl(0.36, 0.33, 0.3, 9), '#8a5a34', [0, 0.75, 0]], [cyl(0.36, 0.36, 0.34, 9), '#94623a', [0, 0.45, 0]], [cyl(0.33, 0.3, 0.3, 9), '#8a5a34', [0, 0.14, 0]], [cyl(0.375, 0.375, 0.06, 9), '#4c4a48', [0, 0.61, 0]], [cyl(0.375, 0.375, 0.06, 9), '#4c4a48', [0, 0.28, 0]], [cyl(0.3, 0.3, 0.02, 9), '#5f3c22', [0, 0.905, 0]]]);
export const chestGeo = () => bg.c ||= [merge([[box, '#7a4a2a', [0, 0.28, 0], , [1.05, 0.52, 0.7]], [box, '#c79a48', [0, 0.5, 0], , [1.1, 0.07, 0.75]], [box, '#c79a48', [-0.4, 0.28, 0], , [0.1, 0.56, 0.74]], [box, '#c79a48', [0.4, 0.28, 0], , [0.1, 0.56, 0.74]]]), merge([[new T.CylinderGeometry(0.35, 0.35, 1.05, 10, 1), '#8a5632', [0, 0, 0.35], [0, 0, 1.57], [0.75, 1, 1]], [box, '#c79a48', [0, 0.02, 0.7], , [0.2, 0.24, 0.08]], [new T.CylinderGeometry(0.37, 0.37, 0.1, 10, 1), '#c79a48', [-0.4, 0, 0.35], [0, 0, 1.57], [0.75, 1, 1]], [new T.CylinderGeometry(0.37, 0.37, 0.1, 10, 1), '#c79a48', [0.4, 0, 0.35], [0, 0, 1.57], [0.75, 1, 1]]])];
export const shrineGeo = () => bg.s ||= [merge([[cyl(0.55, 0.7, 0.3, 6), '#8a8f94', [0, 0.15, 0]], [cyl(0.22, 0.34, 0.9, 6), '#9aa0a6', [0, 0.7, 0]], [cyl(0.42, 0.25, 0.2, 6), '#8a8f94', [0, 1.2, 0]]]), merge([[ico, '#ffffff', [0, 1.72, 0], , [0.22, 0.36, 0.22]]])];
