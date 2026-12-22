// Everything you see except the player's car and the effects.
import * as T from './lib/three.min.js';
import { HALF, VERGE } from './track.js';

export function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
export function canvasTex(w, h, fn, repeat, colour = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (colour) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
const grey = (v, a) => `rgba(${v},${v},${v},${a})`;
// Draws fn at wrapped positions so that the texture tiles.
function wrap(g, w, h, x, y, r, fn) { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -r && x + dx < w + r && y + dy > -r && y + dy < h + r) { g.save(); g.translate(x + dx, y + dy); fn(); g.restore(); } }
function soft(g, r, col, a) { const s = g.createRadialGradient(0, 0, 0, 0, 0, r); s.addColorStop(0, col.replace('A', a)); s.addColorStop(1, col.replace('A', 0)); g.fillStyle = s; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }

const THEMES = {
  dock: {
    clear: '#0b1722', fog: [70, 210], hemi: ['#5f86b0', '#171c20', 0.62], sun: ['#9fc0f5', 1.0, [-26, 48, 18]], night: true, exposure: 1.1,
    road: '#565d64', ground: '#4c5257', smoke: '#aebccb', env: ['#16283c', '#51708f', '#0c1116'], lamp: ['#ffc27a', '#d8ecff'],
  },
  maple: {
    clear: '#6d5a34', fog: [110, 260], hemi: ['#cfe0f2', '#7a5a30', 1.15], sun: ['#ffd29a', 4.1, [38, 34, -16]], night: false, exposure: 0.92,
    road: '#7d7a78', ground: '#6b6a40', smoke: '#f3e9dc', env: ['#6f9fcb', '#ffe2b4', '#6b4a22'], lamp: null,
  },
};

function environment(renderer, th) {
  const s = new T.Scene(), g = new T.SphereGeometry(50, 32, 16), p = g.attributes.position, col = [], [top, mid, low] = th.env.map(c => new T.Color(c)), c = new T.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; c.copy(mid).lerp(y > 0 ? top : low, Math.min(1, Math.abs(y) * (y > 0 ? 1.3 : 4))); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
  const glow = (x, y, z, w, h, k, hue) => { const m = new T.Mesh(new T.BoxGeometry(w, 0.5, h), new T.MeshBasicMaterial({ color: new T.Color(hue).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  if (th.night) { glow(-14, 30, 6, 5, 26, 9, '#d8ecff'); glow(16, 28, -8, 4, 22, 7, '#ffc27a'); glow(0, 34, -26, 30, 3, 4, '#9fc4ff'); } else { glow(26, 24, -10, 10, 10, 22, '#ffe0a8'); glow(-10, 34, 8, 30, 6, 1.6, '#ffffff'); }
  const pm = new T.PMREMGenerator(renderer), t = pm.fromScene(s, 0.02).texture; pm.dispose(); return t;
}

// Strip that follows the course between two sideways offsets (+ is left).
function ribbon(c, o1, o2, y, tile, from = 0, count = c.N, taper = 0) {
  const pos = [], uv = [], nor = [], idx = [];
  for (let k = 0; k <= count; k++) {
    const p = c.s[(from + k + c.N) % c.N], f = taper ? Math.min(1, k / taper, (count - k) / taper) : 1, e = o1 + (o2 - o1) * f;
    pos.push(p.x + p.lx * o1, y, p.z + p.lz * o1, p.x + p.lx * e, y, p.z + p.lz * e); nor.push(0, 1, 0, 0, 1, 0);
    uv.push(0, k * c.ds / tile, 1, k * c.ds / tile);
    if (k < count) { const a = k * 2; o2 > o1 ? idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
// Extrudes an [offset, height] outline along the course. paint(k, face) returns a colour.
function wall(c, side, outline, paint) {
  const pos = [], col = [], idx = []; let n = 0; const tint = new T.Color();
  for (let f = 0; f < outline.length - 1; f++) for (let k = 0; k < c.N; k++) {
    const a = c.s[k], b = c.s[(k + 1) % c.N], [o1, y1] = outline[f], [o2, y2] = outline[f + 1]; tint.set(paint(k, f));
    for (const [p, o, y] of [[a, o1, y1], [b, o1, y1], [a, o2, y2], [b, o2, y2]]) { pos.push(p.x + p.lx * o * side, y, p.z + p.lz * o * side); col.push(tint.r, tint.g, tint.b); }
    side > 0 ? idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2) : idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); n += 4;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function join(parts) { // [geometry, colour] pairs into one coloured, flat-shaded mesh
  const pos = [], nor = [], col = [], c = new T.Color();
  for (const [g0, hue] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; if (!g.userData.keep) g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); if (typeof hue === 'function') hue(c, p.getX(i), p.getY(i), p.getZ(i)); else c.set(hue); col.push(c.r, c.g, c.b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Array.from({ length: pos.length / 3 * 2 }, (_, i) => pos[(i >> 1) * 3 + (i & 1) * 2] / 3), 2)); return g; // artwork seen from above
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);

// Instances split into map tiles, so that only the ones in view are drawn.
function scatter(root, geo, mat, items, cast = true, tile = 48) {
  const cells = new Map(); for (const it of items) { const k = Math.floor(it.x / tile) + ',' + Math.floor(it.z / tile); cells.has(k) || cells.set(k, []); cells.get(k).push(it); }
  const o = new T.Object3D();
  for (const list of cells.values()) {
    const m = new T.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { o.position.set(it.x, it.y || 0, it.z); o.rotation.set(0, it.r || 0, 0); o.scale.setScalar(1).multiplyScalar(it.s || 1); if (it.sy) o.scale.y *= it.sy; o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (it.c) m.setColorAt(i, new T.Color(it.c)); });
    m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); root.add(m);
  }
}

export function buildWorld(course, renderer) {
  const id = course.def.id, th = THEMES[id], R = rng(id === 'dock' ? 5177 : 8161), root = new T.Scene(), dock = id === 'dock';
  root.background = new T.Color(th.clear); root.fog = new T.Fog(th.clear, ...th.fog); root.environment = environment(renderer, th); root.environmentIntensity = dock ? 0.5 : 0.5;
  const near = (x, z) => { let d = 1e9; for (let i = 0; i < course.N; i += 2) { const p = course.s[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) d = q; } return Math.sqrt(d); };
  const flat = (geo, mat, order) => { const m = new T.Mesh(geo, mat); m.receiveShadow = true; m.renderOrder = order; root.add(m); return m; };

  // lights
  root.add(new T.HemisphereLight(...th.hemi));
  const sun = new T.DirectionalLight(th.sun[0], th.sun[1]); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 150 }); root.add(sun, sun.target);

  // ground
  const groundTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    if (dock) {
      for (let i = 0; i < 260; i++) { const v = R() < 0.5 ? 40 : 255, r = 20 + R() * 120; wrap(g, w, h, R() * w, R() * h, r, () => soft(g, r, `rgba(${v},${v},${v},A)`, 0.09)); }
      for (let i = 0; i < 9000; i++) { g.fillStyle = grey(R() < 0.6 ? 30 : 255, 0.12); g.fillRect(R() * w, R() * h, 1.5, 1.5); }
      g.strokeStyle = grey(20, 0.6); g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, h); g.moveTo(0, i * 256); g.lineTo(w, i * 256); g.stroke(); }
      g.strokeStyle = grey(30, 0.35); g.lineWidth = 1.6; for (let i = 0; i < 12; i++) { let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) g.lineTo(x += (R() - 0.5) * 60, y += (R() - 0.3) * 40); g.stroke(); }
    } else {
      for (let i = 0; i < 500; i++) { const r = 16 + R() * 80; const c = ['rgba(60,74,24,A)', 'rgba(214,168,84,A)', 'rgba(255,236,170,A)', 'rgba(150,84,30,A)'][Math.floor(R() * 4)]; wrap(g, w, h, R() * w, R() * h, r, () => soft(g, r, c, 0.22)); }
      for (let i = 0; i < 16000; i++) { g.fillStyle = ['rgba(40,52,14,.4)', 'rgba(230,220,140,.35)'][i % 2]; g.fillRect(R() * w, R() * h, 1.5, 4); }
      for (let i = 0; i < 2600; i++) wrap(g, w, h, R() * w, R() * h, 6, () => { g.rotate(R() * 7); g.fillStyle = ['#e8632a', '#f4a233', '#c33a22', '#ffd05a', '#8f3b1b'][Math.floor(R() * 5)]; g.beginPath(); g.ellipse(0, 0, 4.4, 2.4, 0, 0, 7); g.fill(); });
    }
  }, true); groundTex.repeat.set(dock ? 25 : 34, dock ? 25 : 34);
  const ground = flat(new T.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: th.ground, map: groundTex, roughness: dock ? 0.62 : 1, envMapIntensity: dock ? 1 : 0.4 }), -10); ground.position.y = -0.06;

  // road surface
  const roadTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const v = R() < 0.6 ? 60 : 255, r = 30 + R() * 130; wrap(g, w, h, R() * w, R() * h, r, () => { g.scale(1, 1.8); soft(g, r, `rgba(${v},${v},${v},A)`, dock ? 0.05 : 0.09); }); }
    for (let i = 0; i < 42000; i++) { const v = R(); g.fillStyle = grey(v < 0.55 ? 40 : 255, 0.1 + R() * 0.2); g.fillRect(R() * w, R() * h, 2, 2); }
    for (const x of [0.3, 0.7]) { const s = g.createLinearGradient((x - 0.13) * w, 0, (x + 0.13) * w, 0); s.addColorStop(0, grey(20, 0)); s.addColorStop(0.5, grey(20, 0.2)); s.addColorStop(1, grey(20, 0)); g.fillStyle = s; g.fillRect(0, 0, w, h); }
    if (dock) for (let i = 0; i < 4; i++) { g.fillStyle = grey(30, 0.07); const x = R() * w * 0.7, y = R() * h * 0.7; g.fillRect(x, y, 90 + R() * 160, 80 + R() * 200); }
    g.strokeStyle = grey(15, 0.38); g.lineWidth = 2; for (let i = 0; i < 6; i++) { let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 12; j++) g.lineTo(x += (R() - 0.5) * 34, y += R() * 22); g.stroke(); }
    if (!dock) for (let i = 0; i < 260; i++) { const e = R() ** 2 * 0.24; g.save(); g.translate((R() < 0.5 ? e : 1 - e) * w, R() * h); g.rotate(R() * 7); g.fillStyle = ['#e8632a', '#f4a233', '#c33a22', '#ffd05a'][i % 4]; g.beginPath(); g.ellipse(0, 0, 7, 4, 0, 0, 7); g.fill(); g.restore(); }
  }, true);
  const wet = dock && canvasTex(512, 512, (g, w, h) => { // green channel is roughness: dark patches are standing water
    g.fillStyle = 'rgb(255,150,0)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const r = 12 + R() * 58; wrap(g, w, h, R() * w, R() * h, r, () => { g.scale(1, 1.5); soft(g, r, 'rgba(255,40,0,A)', 0.6); }); }
  }, true, false);
  const roadMat = new T.MeshStandardMaterial({ color: th.road, map: roadTex, roughness: dock ? 1 : 0.92, roughnessMap: wet || null, envMapIntensity: dock ? 1.0 : 0.5 });
  flat(ribbon(course, -HALF - 0.05, HALF + 0.05, 0, 14), roadMat, -8);
  const line = new T.MeshStandardMaterial({ color: dock ? '#d9dcd2' : '#f2eee2', roughness: 0.7 }), lines = o => flat(ribbon(course, o - 0.08, o + 0.08, 0.012, 14), line, -7);
  lines(HALF - 0.35); lines(-HALF + 0.35);
  const dash = canvasTex(4, 64, g => { g.fillStyle = dock ? '#e0b53a' : '#f2eee2'; g.fillRect(0, 0, 4, 20); }, true); dash.anisotropy = 1;
  flat(ribbon(course, -0.07, 0.07, 0.012, course.len / Math.round(course.len / 14)), new T.MeshStandardMaterial({ map: dash, alphaTest: 0.5, roughness: 0.7 }), -7);

  // kerbs and clipping points
  const kerbTex = canvasTex(16, 128, (g) => { g.fillStyle = dock ? '#b9bab0' : '#ece8dc'; g.fillRect(0, 0, 16, 128); g.fillStyle = dock ? '#c4930c' : '#c8341f'; g.fillRect(0, 0, 16, 64); }, true);
  const kerb = new T.MeshStandardMaterial({ map: kerbTex, roughness: 0.65 });
  for (const q of course.clips) { const m = flat(ribbon(course, q.side * (HALF - 0.05), q.side * (HALF + 1.25), 0.03, 3, q.i - 9, 18, 3), kerb, -6); m.castShadow = false; }
  const clipMat = new T.MeshBasicMaterial({ color: '#d9ff3d', transparent: true, opacity: 0.95 }), clipRing = canvasTex(128, 128, g => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.setLineDash([26, 14]); g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); });
  course.clips.forEach(q => {
    const m = new T.Mesh(new T.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: clipRing, color: '#d9ff3d', transparent: true, opacity: 0.55, depthWrite: false })); const p = course.s[q.i];
    m.position.set(p.x + p.lx * q.side * (HALF - 1.9), 0.05, p.z + p.lz * q.side * (HALF - 1.9)); m.renderOrder = -4; root.add(m); q.mesh = m;
    const post = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 1.1, 8), clipMat); post.position.set(q.x + p.lx * q.side * 0.9, 0.55, q.z + p.lz * q.side * 0.9); post.castShadow = true; root.add(post);
  });
  // start line
  const startTex = canvasTex(256, 32, g => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#14181b' : '#efece2'; g.fillRect(i * 16, j * 16, 16, 16); } });
  flat(ribbon(course, -HALF + 0.5, HALF - 0.5, 0.014, 2, 4, 1), new T.MeshStandardMaterial({ map: startTex, roughness: 0.7 }), -6);

  // barriers
  const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: dock ? 0.75 : 0.45, metalness: dock ? 0 : 0.35 }), edge = HALF + VERGE;
  const tight = k => { for (let d = -6; d <= 6; d += 3) if (Math.abs(course.s[(k + d + course.N) % course.N].k) > 0.03) return true; return false; };
  for (const side of [-1, 1]) {
    const g = dock ? wall(course, side, [[edge, 0], [edge + 0.16, 0.34], [edge + 0.24, 0.95], [edge + 0.5, 0.95], [edge + 0.58, 0.34], [edge + 0.74, 0]], (k) => tight(k) ? (k % 2 ? '#d8e03a' : '#23282b') : k % 3 ? '#a7aca9' : '#969b98')
      : wall(course, side, [[edge + 0.1, 0.42], [edge, 0.55], [edge + 0.1, 0.66], [edge, 0.78], [edge + 0.1, 0.9], [edge + 0.2, 0.9], [edge + 0.2, 0.42]], (k) => tight(k) && k % 4 < 2 ? '#c8341f' : '#d5d7d6');
    const m = new T.Mesh(g, solid); m.castShadow = m.receiveShadow = true; root.add(m);
  }

  const lamps = [], tick = [];
  if (dock) dressDock(); else dressMaple();
  function dressDock() {
    const quay = -84;
    // containers
    const ribs = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(i * 8, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(i * 8 + 4, 0, 1, h); } g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 9; g.strokeRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.save(); g.translate(R() * w, R() * h); soft(g, 6 + R() * 22, 'rgba(96,48,20,A)', 0.35); g.restore(); } });
    const cGeo = new T.BoxGeometry(12.1, 2.58, 2.42).translate(0, 1.29, 0), cMat = new T.MeshStandardMaterial({ map: ribs, roughness: 0.5, metalness: 0.15 });
    const hues = ['#b5402c', '#2c6a86', '#d08a2a', '#3f7a58', '#8f9698', '#7a2f35', '#24506e', '#c9c4b4'], items = [];
    for (let bx = -14; bx <= 14; bx++) for (let bz = -5; bz <= 12; bz++) {
      const x0 = bx * 15.5, z0 = bz * 15 + 4, tall = R();
      for (let r = 0; r < 5; r++) { const z = z0 + r * 2.55; if (z < quay + 12) continue; let clear = 1e9; for (const dx of [-6, 0, 6]) for (const dz of [-1.2, 1.2]) clear = Math.min(clear, near(x0 + dx, z + dz)); if (clear < edge + 3.2 || clear > 78 || R() < 0.1) continue; const n = clear < edge + 6 ? 1 + (tall > 0.5) : 1 + Math.floor((tall * 0.7 + R() * 0.3) * 3.4); for (let y = 0; y < n; y++) items.push({ x: x0 + (R() - 0.5) * 0.25, y: y * 2.6, z, c: hues[Math.floor(R() * hues.length)] }); }
    }
    // water, quay edge and a moored ship
    const waves = canvasTex(512, 512, (g, w, h) => { g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { const r = 8 + R() * 30; wrap(g, w, h, R() * w, R() * h, r, () => { g.scale(1.8, 0.7); soft(g, r, R() < 0.5 ? 'rgba(170,110,240,A)' : 'rgba(88,150,240,A)', 0.4); }); } }, true, false); waves.repeat.set(26, 8);
    const sea = new T.Mesh(new T.PlaneGeometry(700, 220).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#0d2c38', roughness: 0.16, metalness: 0.1, normalMap: waves, envMapIntensity: 1.6 })); sea.position.set(0, 0, quay - 110); sea.renderOrder = -9; root.add(sea); tick.push(t => waves.offset.set(t * 0.006, t * 0.011));
    const lip = new T.Mesh(box(700, 0.5, 1.6, 0, 0.25, quay), new T.MeshStandardMaterial({ color: '#8d928d', roughness: 0.8 })); lip.castShadow = lip.receiveShadow = true; root.add(lip);
    const stripe = new T.Mesh(box(700, 0.02, 0.5, 0, 0.51, quay), new T.MeshStandardMaterial({ color: '#d9b22e', roughness: 0.7 })); root.add(stripe);
    const boll = join([[new T.CylinderGeometry(0.4, 0.5, 1, 10).translate(0, 0.5, 0), '#20282c'], [new T.CylinderGeometry(0.62, 0.55, 0.3, 10).translate(0, 1.1, 0), '#d9b22e']]); scatter(root, boll, solid, Array.from({ length: 24 }, (_, i) => ({ x: -170 + i * 15, z: quay + 2.2 })));
    const hull = new T.Group(), zc = quay - 19, shape = [];
    for (let i = 0; i <= 22; i++) { const t = i / 22, w = 13 * Math.min(1, Math.sqrt(Math.min(1, (1 - t) * 5.5)), 0.72 + Math.min(1, t * 9) * 0.28); shape.push([-88 + t * 176, w]); }
    const hp = [], hi = []; shape.forEach(([x, w], i) => { hp.push(x, -1, -w * 0.86, x, 5, -w, x, 5, w, x, -1, w * 0.86); if (i) { const a = i * 4 - 4; for (let k = 0; k < 3; k++) hi.push(a + k, a + k + 1, a + k + 4, a + k + 1, a + k + 5, a + k + 4); } });
    const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); hg.setIndex(hi); hg.computeVertexNormals(); const hm = new T.Mesh(hg.toNonIndexed(), new T.MeshStandardMaterial({ color: '#7c2a26', roughness: 0.6, side: T.DoubleSide })); hm.geometry.computeVertexNormals(); hm.castShadow = hm.receiveShadow = true; hull.add(hm);
    const house = new T.Mesh(join([[box(12, 12, 20, -72, 11, 0), '#e4e3da'], [box(7, 3, 24, -70, 18.5, 0), '#cfd2cc'], [box(0.4, 1.4, 22, -66.4, 18.6, 0), '#142028'], [box(5, 6, 6, -80, 19, 0), '#d08a2a']]), solid); house.castShadow = true; hull.add(house); hull.position.set(20, 0, zc); root.add(hull);
    for (let i = 0; i < 9; i++) for (let r = 0; r < 8; r++) if (R() < 0.93) { const n = 1 + Math.floor(R() * 2.6); for (let y = 0; y < n; y++) items.push({ x: 20 - 54 + i * 13.6, y: 5 + y * 2.6, z: zc - 9 + r * 2.55, c: hues[Math.floor(R() * hues.length)] }); }
    scatter(root, cGeo, cMat, items);
    // quayside cranes, booms reaching out over the ship
    const red = '#c9482c', crane = join([[box(1.2, 24, 1.2, -8, 12, 0), red], [box(1.2, 24, 1.2, 8, 12, 0), red], [box(18, 1.6, 1.6, 0, 23, 0), red], [box(1.4, 1.4, 52, -3, 25, -22), red], [box(1.4, 1.4, 52, 3, 25, -22), red], ...Array.from({ length: 9 }, (_, i) => [box(6, 0.5, 0.6, 0, 25, 2 - i * 6), red]), [box(5, 3, 4, 0, 24, 2), '#e4e3da'], [box(18, 1, 2.4, 0, 0.5, 0), '#23282b']]); scatter(root, crane, solid, [{ x: -62, z: quay + 5 }, { x: 60, z: quay + 5 }, { x: 118, z: quay + 5 }]);
    // floodlight masts
    const mast = join([[new T.CylinderGeometry(0.14, 0.22, 11, 8).translate(0, 5.5, 0), '#5b666c'], [box(2.6, 0.2, 0.7, 0, 11, 0), '#30383c'], [box(1.2, 0.8, 1.2, 0, 0.4, 0), '#8d928d']]), spots = [];
    for (let k = 6, n = 0; k < course.N; k += 17, n++) { const p = course.s[k], side = n % 2 ? 1 : -1, o = edge + 1.9, x = p.x + p.lx * side * o, z = p.z + p.lz * side * o; if (near(x, z) < edge + 1.4 || z < quay + 1) continue; spots.push({ x, z, r: Math.atan2(p.tx, p.tz) + Math.PI / 2 }); lamps.push({ x: p.x + p.lx * side * 4.5, z: p.z + p.lz * side * 4.5, hx: x, hz: z, c: th.lamp[n % 3 === 2 ? 1 : 0] }); }
    scatter(root, mast, solid, spots);
    const pool = canvasTex(256, 256, (g) => { g.translate(128, 128); const s = g.createRadialGradient(0, 0, 0, 0, 0, 127); s.addColorStop(0, 'rgba(255,255,255,.85)'); s.addColorStop(0.25, 'rgba(255,255,255,.45)'); s.addColorStop(0.6, 'rgba(255,255,255,.12)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(-128, -128, 256, 256); });
    const poolG = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (const l of lamps) { const m = new T.Mesh(poolG, new T.MeshBasicMaterial({ map: pool, color: l.c, transparent: true, opacity: 0.24, blending: T.AdditiveBlending, depthWrite: false })); m.scale.setScalar(34); m.position.set(l.x, 0.06, l.z); m.renderOrder = -3; root.add(m); const h = new T.Mesh(poolG, new T.MeshBasicMaterial({ map: pool, color: l.c, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); h.scale.setScalar(4.2); h.position.set(l.hx, 11.3, l.hz); root.add(h); }
    // stacked tyres on the inside of corners, cones around the yard
    const tyre = new T.CylinderGeometry(0.36, 0.36, 0.26, 12), stack = join([0, 1, 2].map(i => [tyre.clone().translate(0, 0.14 + i * 0.28, 0), i === 1 ? '#d9dcd2' : '#1b1f22'])), ty = [];
    for (const q of course.clips) for (let d = -8; d <= 8; d++) { const p = course.s[(q.i + d + course.N) % course.N]; for (const o of [0.45, 1.25]) ty.push({ x: p.x + p.lx * q.side * (edge + 0.75 + o), z: p.z + p.lz * q.side * (edge + 0.75 + o), r: R() * 6 }); }
    scatter(root, stack, solid, ty.filter(t => near(t.x, t.z) > edge + 0.6));
  }
  function dressMaple() {
    const leaf = [['#d9481f', '#ff8a2e'], ['#e0851c', '#ffc04a'], ['#a82a1c', '#e65a2c'], ['#8d8a2a', '#cfc04a'], ['#4c6a2c', '#8aa03e']], foliage = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const v = 140 + Math.floor((i / 5200) * 90 + R() * 25), x = R() * w, y = R() * h, a = R() * 7, l = 6 + R() * 6; wrap(g, w, h, x, y, 20, () => { g.rotate(a); g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(1.5, 2, l, l * 0.5, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.75, l, 0); g.quadraticCurveTo(0, l * 0.75, -l, 0); g.fill(); }); } }, true),
      mat = new T.MeshStandardMaterial({ vertexColors: true, map: foliage, roughness: 0.9, envMapIntensity: 0.35 });
    const kinds = leaf.map(([lo, hi], v) => {
      const a = new T.Color(lo), b = new T.Color(hi), parts = [[new T.CylinderGeometry(0.22, 0.4, 3.4, 6).translate(0, 1.7, 0), '#4a3524']], r = rng(300 + v * 31);
      for (let i = 0; i < 9; i++) {
        const an = i * 2.4, d = i ? 0.6 + 1.05 * Math.sqrt(i / 9) : 0, s = i ? 0.95 + r() * 0.6 : 1.85, y = i ? 3.3 + r() * 1.3 : 5.1, g = new T.IcosahedronGeometry(s, 1), p = g.attributes.position, nn = g.attributes.normal; g.userData.keep = true;
        for (let j = 0; j < p.count; j++) { const x = p.getX(j), q = p.getY(j), z = p.getZ(j), k = 1 + 0.2 * Math.sin(x * 7.1 + i) * Math.cos(z * 6.3 + q * 5); p.setXYZ(j, x * k, q * k * 0.85, z * k); const w = 0.75, l = Math.hypot(x, q, z); nn.setXYZ(j, x / l * w + (k - 1) * 2, q / l * w + 0.4, z / l * w - (k - 1) * 2); }
        g.translate(Math.cos(an) * d * 1.5, y, Math.sin(an) * d * 1.5);
        parts.push([g, (c, x, yy, z) => c.copy(a).lerp(b, Math.min(1, Math.max(0, (yy - 2.6) / 4.2 + Math.sin(x * 5 + z * 7) * 0.12)))]);
      }
      return join(parts);
    });
    const groups = kinds.map(() => []), taken = []; let lodges = [];
    const free = (x, z, r) => { for (let i = taken.length - 1; i >= 0; i--) if ((taken[i][0] - x) ** 2 + (taken[i][1] - z) ** 2 < (r + taken[i][2]) ** 2) return false; return true; };
    for (let i = 0; i < 4000 && lodges.length < 7; i++) { const x = -180 + R() * 360, z = -130 + R() * 290, d = near(x, z); if (d > 19 && d < 30 && free(x, z, 30)) { taken.push([x, z, 8]); lodges.push({ x, z, r: R() * 6.3 }); } }
    for (let i = 0; i < 9000; i++) { const x = -215 + R() * 430, z = -165 + R() * 355, d = near(x, z); if (d < edge + 4.2 || d > 72) continue; const s = 0.75 + R() * 0.75; if (!free(x, z, 1.9 * s)) continue; taken.push([x, z, 1.9 * s]); const wood = Math.sin(x * 0.035) + Math.cos(z * 0.04); const k = R() < 0.16 ? 4 : Math.floor((wood + 2) / 4 * 3.99 * (0.6 + R() * 0.6)) % 4; groups[k].push({ x, z, s, sy: 0.85 + R() * 0.4, r: R() * 6.3 }); }
    kinds.forEach((g, i) => scatter(root, g, mat, groups[i]));
    const rockG = new T.IcosahedronGeometry(1, 1).toNonIndexed(), rp = rockG.attributes.position; for (let j = 0; j < rp.count; j++) { const x = rp.getX(j), y = rp.getY(j), z = rp.getZ(j), k = 1 + 0.25 * Math.sin(x * 4 + y * 3) * Math.cos(z * 5); rp.setXYZ(j, x * k * 1.2, y * k * 0.7, z * k); }
    const rocks = []; for (let i = 0; i < 1500 && rocks.length < 130; i++) { const x = -190 + R() * 380, z = -140 + R() * 310, d = near(x, z); if (d > edge + 1.8 && d < 26) rocks.push({ x, z, s: 0.3 + R() * 0.9, r: R() * 6, y: 0.1 }); } scatter(root, join([[rockG, '#8f8a80']]), solid, rocks);
    const post = join([[box(0.14, 0.95, 0.14, 0, 0.47, 0), '#7d8283']]), posts = []; for (let k = 0; k < course.N; k += 2) for (const s of [-1, 1]) { const p = course.s[k], o = s * (edge + 0.28); posts.push({ x: p.x + p.lx * o, z: p.z + p.lz * o, r: Math.atan2(p.tx, p.tz) }); } scatter(root, post, solid, posts);
    const roof = (w, d, h, y) => { const g = new T.BufferGeometry(), a = w / 2, b = d / 2; g.setAttribute('position', new T.Float32BufferAttribute([-a, y, b, a, y, b, a, y + h, 0, -a, y, b, a, y + h, 0, -a, y + h, 0, a, y, -b, -a, y, -b, -a, y + h, 0, a, y, -b, -a, y + h, 0, a, y + h, 0, a, y, b, a, y, -b, a, y + h, 0, -a, y, -b, -a, y, b, -a, y + h, 0], 3)); return g; };
    const planks = Array.from({ length: 9 }, (_, i) => [box(0.05, 0.05, 3.9, -4.6 + i * 1.15, 0, 0).rotateX(0.62).translate(0, 4.1, 1.9), '#33251d']);
    scatter(root, join([[box(9, 3, 6, 0, 1.5, 0), '#7a5233'], [roof(10.6, 7.8, 2.6, 2.9), '#4a342a'], ...planks, [box(1, 2.4, 1, 2.6, 5, -1.4), '#8f8a80'], [box(5, 0.3, 3, 0, 0.15, 4.4), '#94683f']]), solid, lodges);
  }

  // falling rain or drifting leaves
  const n = dock ? 260 : 90, seed = Array.from({ length: n }, () => [R(), R(), R(), R()]), ap = new Float32Array(n * (dock ? 6 : 3)), ag = new T.BufferGeometry(); ag.setAttribute('position', new T.BufferAttribute(ap, 3).setUsage(T.DynamicDrawUsage));
  let air; if (dock) air = new T.LineSegments(ag, new T.LineBasicMaterial({ color: '#bcd6ee', transparent: true, opacity: 0.32 }));
  else { const col = []; for (let i = 0; i < n; i++) { const c = new T.Color(['#ff8a2e', '#e0481f', '#ffc04a'][i % 3]); col.push(c.r, c.g, c.b); } ag.setAttribute('color', new T.Float32BufferAttribute(col, 3)); air = new T.Points(ag, leafMat()); }
  air.frustumCulled = false; root.add(air);
  const m1 = (a, n) => ((a % n) + n) % n, box2 = 64;
  function weather(t, x, z) {
    for (let i = 0; i < n; i++) { const [a, b, c, d] = seed[i], sp = dock ? 26 : 1.3 + d, y = (1 - m1(c + t * sp / 24, 1)) * 24, px = x + m1(a * box2 + (dock ? t * 3 : Math.sin(t + d * 9) * 1.5 + t) - x, box2) - box2 / 2, pz = z + m1(b * box2 + (dock ? 0 : Math.cos(t * 0.8 + a * 9) * 1.5) - z, box2) - box2 / 2; if (dock) { ap.set([px, y, pz, px - 0.1, y + 1.3, pz], i * 6); } else ap.set([px, y * 0.5, pz], i * 3); }
    ag.attributes.position.needsUpdate = true;
  }
  // two real lamps follow the car from mast to mast
  const bulbs = dock ? [0, 1].map(() => { const l = new T.PointLight('#fff', 0, 46, 1.6); root.add(l); return l; }) : [];
  return { scene: root, theme: th, update(t, car) {
    sun.target.position.set(car.x, 0, car.z); sun.position.set(car.x + th.sun[2][0], th.sun[2][1], car.z + th.sun[2][2]); tick.forEach(f => f(t)); weather(t, car.x, car.z);
    if (bulbs.length) { const q = lamps.map(l => [Math.hypot(l.x - car.x, l.z - car.z), l]).sort((a, b) => a[0] - b[0]); bulbs.forEach((b, i) => { const [d, l] = q[i], out = q[2][0]; b.position.set(l.x, 9, l.z); b.color.set(l.c); b.intensity = 190 * Math.min(1, Math.max(0, (out - d) / 6)); }); }
  } };
}
function leafMat() {
  const m = new T.ShaderMaterial({ vertexColors: true, transparent: true, depthWrite: false, uniforms: { k: { value: 900 } }, vertexShader: 'uniform float k;varying vec3 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=k*.24/-p.z;}', fragmentShader: 'varying vec3 c;void main(){vec2 q=gl_PointCoord-.5;q=vec2(q.x+q.y,q.x-q.y);if(q.x*q.x*1.2+q.y*q.y*4.>.42)discard;gl_FragColor=vec4(c*.9,.95);\n#include <colorspace_fragment>\n}' }); return m;
}
