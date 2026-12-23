// Draws a Battle: the bridge, both armies, barrels, gates and the numbers on top.
import { WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, InstancedMesh, Mesh, Group, BufferGeometry, Float32BufferAttribute, BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, MeshLambertMaterial, MeshBasicMaterial, CanvasTexture, RepeatWrapping, SRGBColorSpace, DoubleSide, AdditiveBlending, DynamicDrawUsage, Matrix4, Euler, Quaternion, Vector3 } from '../drift/lib/three.min.js';
import { WALL, NECK, LANE, EDGE, MAX, SHOTS, valley, laneX } from './sim.js';

const SQUAD = 90, FALLEN = 160, FONT = 'italic 800 {}px Kanit, sans-serif';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), one = new Vector3();
const rand = (a, b) => a + Math.random() * (b - a);

function paint(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; return t;
}
function stone(base, spots, n) {
  return paint(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const r = rand(4, 46) * Math.random() + 3, x = rand(0, w), y = rand(0, h); g.fillStyle = spots[i % spots.length]; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.62, i, 0, 7); g.fill(); } }
    g.lineWidth = 1.5; for (let i = 0; i < 46; i++) { let x = rand(0, w), y = rand(0, h); g.strokeStyle = 'rgba(20,16,12,.3)'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += rand(-22, 22), y += rand(-22, 22)); g.stroke(); }
  }, true);
}
function label(g, text, x, y, size, fill = '#fff', edge = '#17233f') {
  g.font = FONT.replace('{}', size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * 0.2; g.strokeStyle = edge; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y);
}

/** Merge coloured parts into one geometry. `leg` is how far a part swings while walking. */
function build(parts) {
  const pos = [], nor = [], col = [], leg = [], c = new Color();
  for (const [geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sway = 0] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one.set(1, 1, 1)));
    c.set(color); const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); const k = 0.82 + 0.18 * Math.min(1, p.getY(i) / 0.8); col.push(c.r * k, c.g * k, c.b * k); leg.push(sway); }
  }
  const o = new BufferGeometry(); o.setAttribute('position', new Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new Float32BufferAttribute(nor, 3)); o.setAttribute('color', new Float32BufferAttribute(col, 3)); o.setAttribute('sway', new Float32BufferAttribute(leg, 1)); return o;
}
// Every soldier faces +z in its own space.
function soldier(main, dark, metal, bow, fine) {
  const s = fine ? 14 : 6, box = (a, b, c) => new BoxGeometry(a, b, c), P = [
    [box(0.13, 0.3, 0.15), dark, -0.095, 0.15, 0, 0, 0, 0, 1], [box(0.13, 0.3, 0.15), dark, 0.095, 0.15, 0, 0, 0, 0, -1],
    [new CylinderGeometry(0.2, 0.15, 0.36, s), main, 0, 0.47, 0], [new SphereGeometry(0.155, s, fine ? 10 : 4), metal, 0, 0.77, 0],
  ];
  if (bow) P.push([box(0.07, 0.07, 0.42), '#7a5230', 0.1, 0.56, 0.26], [box(0.44, 0.04, 0.06), '#e6edf5', 0.1, 0.57, 0.42], [box(0.1, 0.1, 0.3), main, 0.2, 0.53, 0.14, 0, -0.3], [box(0.05, 0.12, 0.24), '#e9f4ff', 0, 0.94, -0.02]);
  else P.push([new CylinderGeometry(0.21, 0.21, 0.05, fine ? 18 : 6), main, -0.2, 0.47, 0.19, Math.PI / 2, 0, 0.25], [box(0.045, 0.045, 0.5), '#d8d5cf', 0.25, 0.62, 0.26, -0.7], [box(0.09, 0.09, 0.24), main, 0.25, 0.52, 0.08]);
  if (fine) P.push([new SphereGeometry(0.115, 12, 8), main, -0.21, 0.62, 0], [new SphereGeometry(0.115, 12, 8), main, 0.21, 0.62, 0], [box(0.2, 0.035, 0.05), '#160808', 0, 0.77, 0.14], [box(0.05, 0.12, 0.05), '#160808', 0, 0.71, 0.14], [new CylinderGeometry(0.162, 0.162, 0.06, 14), '#d9a441', 0, 0.3, 0], [new SphereGeometry(0.06, 10, 6), '#d9a441', -0.21, 0.47, 0.23], [box(0.05, 0.16, 0.26), dark, 0, 0.94, -0.03], [box(0.16, 0.05, 0.06), '#d9a441', 0.25, 0.5, 0.13, -0.7]);
  return build(P);
}

class Swarm { // many copies of one shape, refilled each frame
  constructor(scene, geo, mat, max) { this.mesh = new InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.a = this.mesh.instanceMatrix.array; this.max = max; this.n = 0; scene.add(this.mesh); }
  add(x, y, z, yaw = 0, s = 1, lean = 0) {
    if (this.n >= this.max) return; const o = this.n++ * 16, a = this.a, c = Math.cos(yaw) * s, n = Math.sin(yaw) * s;
    a[o] = c; a[o + 1] = 0; a[o + 2] = -n; a[o + 3] = 0; a[o + 4] = n * lean; a[o + 5] = s; a[o + 6] = c * lean; a[o + 7] = 0; a[o + 8] = n; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = -z; a[o + 15] = 1;
  }
  put(m) { if (this.n < this.max) m.toArray(this.a, this.n++ * 16); }
  done() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.n = 0; }
}

export class View {
  constructor(canvas, over) {
    this.r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.outputColorSpace = SRGBColorSpace;
    this.over = over; this.g = over.getContext('2d'); this.scene = new Scene(); this.cam = new PerspectiveCamera(50, 1, 0.5, 170); this.t = 0; this.shake = 0; this.pops = []; this.flash = []; this.bits = []; this.dead = []; this.quality = 1;
    this.world(); this.troops(); this.resize();
  }
  world() {
    const S = this.scene; S.background = new Color('#5f8f83'); S.fog = new Fog('#5f8f83', 34, 105);
    S.add(new HemisphereLight('#e2f3f2', '#4b4a3a', 2.1)); const sun = new DirectionalLight('#ffe2b8', 2.9); sun.position.set(-7, 14, 5); S.add(sun);
    const zs = []; for (let z = -16; z <= 92; z += z < 24 ? 2 : 1) zs.push(z); const W = z => valley(z) + EDGE - NECK;
    const strip = (l, r, yl, yr, mat, from = -99) => {
      const p = [], u = [], ix = []; const Z = zs.filter(z => z >= from);
      Z.forEach((z, i) => { const a = l(z), b = r(z); p.push(a, yl, -z, b, yr, -z); u.push((a + yl) / 6, z / 6, (b + yr) / 6, z / 6); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
      const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new Mesh(g, mat); S.add(m); return m;
    };
    const L = (map, color = '#fff') => new MeshLambertMaterial({ map, color, side: DoubleSide });
    const dirt = L(stone('#8a7457', ['rgba(112,92,66,.16)', 'rgba(166,144,110,.13)', 'rgba(84,74,60,.13)'], 420)), slab = L(stone('#5b5a56', ['rgba(40,40,42,.4)', 'rgba(130,128,118,.25)'], 200)), rock = L(stone('#4f7466', ['rgba(28,52,48,.45)', 'rgba(130,170,146,.28)', 'rgba(20,40,38,.35)'], 240));
    const N = z => valley(z);
    strip(z => -W(z), W, 0, 0, dirt);
    for (const s of [-1, 1]) {
      const A = z => s * W(z), B = z => s * (W(z) + 0.42), I = z => s * (N(z) + 0.02), J = z => s * (N(z) + 0.24);
      strip(A, A, 0, 0.42, slab); strip(A, B, 0.42, 0.42, slab); strip(B, B, 0.42, -2.2, slab); strip(B, z => s * (W(z) + 1.6 + Math.sin(z * 1.7) * 0.5), -2.2, -26, rock);
      strip(I, I, 0, 0.55, slab, WALL); strip(I, J, 0.55, 0.55, slab, WALL); strip(J, J, 0.55, 0, slab, WALL);
      strip(z => s * (N(z) + 0.26), z => s * (W(z) - 0.02), 0.012, 0.012, new MeshLambertMaterial({ color: '#4a4438', transparent: true, opacity: 0.45 }), WALL);
    }
    // The gorge on both sides
    const cliff = (x, z, w, h, d, y, r) => { const g = new CylinderGeometry(w * 0.72, w, h, 7, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.2 * Math.sin(p.getY(i) * 1.7 + i * 2.1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * d); } const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 4, u.getY(i) * h / 8); g.computeVertexNormals(); const m = new Mesh(g, rock); m.position.set(x, y, -z); m.rotation.y = r; S.add(m); };
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) cliff(s * (13 + (i % 3) * 4 + Math.max(0, i - 3) * 3.6), -6 + i * 7.5, 4.4 + (i % 2) * 1.4, 20 + (i * 7 % 9), 1, -19 + (i * 5 % 7), i);
    const floor = new Mesh(new PlaneGeometry(260, 220), L(stone('#3f7568', ['rgba(30,70,64,.5)', 'rgba(120,180,150,.2)'], 160))); floor.material.map.repeat.set(16, 14); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -26, -50); S.add(floor);
    // Gate posts, the shield door and the barricade
    const wood = this.wood = L(paint(256, 128, (g, w, h) => { g.fillStyle = '#7b5a3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = i % 2 ? 'rgba(50,32,18,.28)' : 'rgba(190,150,105,.2)'; g.fillRect(rand(-30, w), rand(0, h), rand(40, 160), rand(1, 4)); } g.fillStyle = 'rgba(30,18,10,.8)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 3); }, true)), iron = new MeshLambertMaterial({ color: '#3b3d42' });
    const part = (geo, mat, x, y, z, to) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; };
    for (const s of [-1, 1]) { part(new BoxGeometry(0.5, 1.7, 0.6), slab, s * (NECK + 0.12), 0.85, -WALL, S); part(new BoxGeometry(0.62, 0.2, 0.72), slab, s * (NECK + 0.12), 1.75, -WALL, S); part(new BoxGeometry(0.45, 1.5, 0.6), slab, s * (EDGE + 0.1), 0.75, -WALL, S); }
    this.door = new Group(); part(new BoxGeometry(NECK, 1.25, 0.2), wood, 0, 0.72, 0, this.door); for (const x of [-0.85, 0.85]) part(new BoxGeometry(0.12, 1.35, 0.28), iron, x, 0.72, 0, this.door);
    const sh = part(new CylinderGeometry(0.42, 0.42, 0.1, 6), new MeshLambertMaterial({ color: '#e2ac3f' }), 0, 0.76, 0.16, this.door); sh.rotation.x = Math.PI / 2; sh.rotation.y = Math.PI / 6; this.door.position.set(-NECK / 2, 0, -WALL); S.add(this.door);
    this.fence = new Group(); part(new BoxGeometry(EDGE - NECK - 0.35, 1.3, 0.22), wood, 0, 0.75, 0, this.fence); for (const x of [-1, 0, 1]) part(new BoxGeometry(0.12, 1.45, 0.3), iron, x, 0.75, 0, this.fence); this.fence.position.set(LANE, 0, -WALL); S.add(this.fence);
    this.plainFont = false;
  }
  troops() {
    const S = this.scene, walk = { value: 0 }; this.walk = walk;
    const cloth = own => { const m = new MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.walk = walk; s.vertexShader = 'attribute float sway; uniform float walk;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float ph = instanceMatrix[3].z * 5.2 + instanceMatrix[3].x * 9.0 ${own ? '+ walk * 11.0' : '+ walk * 3.0'}; transformed.z += sway * sin(ph) * 0.16; transformed.y += abs(cos(ph)) * 0.045;`); }; m.customProgramCacheKey = () => own ? 'own' : 'foe'; return m; };
    const red = cloth(false);
    this.blue = new Swarm(S, soldier('#2f8fe8', '#1b4f93', '#58aef5', true), cloth(true), SQUAD + FALLEN);
    this.red = new Swarm(S, soldier('#c9252b', '#5c1216', '#e23a3c', false), red, MAX + FALLEN); this.dark = new Swarm(S, soldier('#8e1428', '#38101a', '#5c0f20', false), red, MAX + FALLEN);
    this.big = new Swarm(S, soldier('#c31f26', '#4a1014', '#9b1a20', false, true), red, 12);
    const soft = paint(64, 64, (g) => { const k = g.createRadialGradient(32, 32, 4, 32, 32, 31); k.addColorStop(0, 'rgba(12,8,6,.62)'); k.addColorStop(1, 'rgba(12,8,6,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); }), flat = new PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
    this.shade = new Swarm(S, flat, new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }), MAX + SQUAD + 60); this.shade.mesh.renderOrder = 1;
    const glow = (color, o = 1) => new MeshBasicMaterial({ color, transparent: true, opacity: o, blending: AdditiveBlending, depthWrite: false });
    this.bolts = new Swarm(S, new BoxGeometry(0.075, 0.075, 0.95), glow('#ffd873'), SHOTS); this.sparks = new Swarm(S, new BoxGeometry(0.11, 0.11, 0.11), glow('#ffcf6a'), 140); this.shine = new Swarm(S, new BoxGeometry(0.12, 0.12, 0.12), glow('#62c8ff'), 140); this.planks = new Swarm(S, new BoxGeometry(0.85, 0.09, 0.2), new MeshLambertMaterial({ color: '#8a6440' }), 80);
    this.lx = new Float32Array(SQUAD); this.lz = new Float32Array(SQUAD);
    this.tileGeo = new PlaneGeometry(1.95, 1.0); this.tilePool = []; this.barrelPool = []; this.maps = {};
    this.staves = paint(256, 128, (g, w, h) => { g.fillStyle = '#a8682c'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 21) { g.fillStyle = `rgba(${x % 42 ? '70,38,12' : '232,170,96'},.24)`; g.fillRect(x, 0, 21, h); g.fillStyle = 'rgba(45,24,8,.75)'; g.fillRect(x, 0, 2, h); } g.fillStyle = '#5a5e66'; for (const y of [8, 34, 84, 110]) g.fillRect(0, y, w, 10); }, true);
    this.barrelMat = new MeshLambertMaterial({ map: this.staves }); this.keg = new MeshLambertMaterial({ map: this.staves, color: '#ff8d78' }); this.lid = new MeshLambertMaterial({ color: '#7d4d22' }); this.barrelGeo = new CylinderGeometry(0.8, 0.8, 1.9, 18, 4); const p = this.barrelGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1.1 - 0.2 * (p.getY(i) / 0.95) ** 2 + 0.02; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } this.barrelGeo.rotateZ(Math.PI / 2);
  }
  signMat(kind, text) {
    return this.maps[kind + text] ||= new MeshBasicMaterial({ transparent: true, side: DoubleSide, depthWrite: kind !== 'text', fog: true, map: paint(256, 128, (g, w, h) => {
      if (kind !== 'text') { const [a, b, c] = { plus: ['#1c62c9', '#4fa9f5', '#a9e0ff'], rich: ['#b77a10', '#ffcb45', '#fff0b0'], trap: ['#8d1717', '#e0483a', '#ffb3a4'] }[kind], k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, b); k.addColorStop(1, a); g.globalAlpha = 0.93; g.fillStyle = k; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 9; g.strokeRect(5, 5, w - 10, h - 10); }
      label(g, text, w / 2, h / 2 + 5, text.length > 3 ? 74 : 92, '#fff', kind === 'trap' ? '#4a0b0b' : kind === 'rich' ? '#5d3a02' : '#12336d');
    }) });
  }
  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2) * this.quality; this.w = w; this.h = h; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.od = Math.min(devicePixelRatio || 1, 2); this.over.width = w * this.od; this.over.height = h * this.od;
    const a = w / h; this.cam.aspect = a; const need = Math.atan(0.335 / a) * 2 * 180 / Math.PI; this.cam.fov = Math.min(82, Math.max(a > 1 ? 56 : 47, need)); this.cam.updateProjectionMatrix();
  }
  /** World units per CSS pixel at the squad, for dragging. */
  get unit() { this.at(0, 0, 0); const a = this.px; this.at(1, 0, 0); return 1 / (this.px - a); }
  at(x, y, z) { v.set(x, y, -z).project(this.cam); this.px = (v.x + 1) / 2 * this.w; this.py = (1 - v.y) / 2 * this.h; return v.z < 1; }
  reset(b) { this.dead.length = this.bits.length = this.pops.length = this.flash.length = 0; this.fenceY = 0; this.doorT = 0; this.lx.fill(b.x); this.lz.fill(0); this.hitT = 0; this.shown = b.count; }
  pop(text, x, y, z, color, size = 26) { const p = this.pops.find(o => o.color === color && o.t < 0.25 && o.n && typeof text === 'number'); if (p) { p.n += text; p.text = (p.n > 0 ? '+' : '') + p.n; p.t = Math.min(p.t, 0.08); return; } this.pops.push({ text: typeof text === 'number' ? (text > 0 ? '+' : '') + text : text, n: typeof text === 'number' ? text : 0, x, y, z, color, size, t: 0 }); if (this.pops.length > 14) this.pops.shift(); }
  spray(kind, n, x, y, z, pow = 3) { for (let i = 0; i < n && this.bits.length < 260; i++) this.bits.push({ kind, x, y, z, vx: rand(-pow, pow), vy: rand(1, pow * 1.5), vz: rand(-pow, pow), r: rand(0, 6), w: rand(-9, 9), t: rand(0.35, 0.8) * (kind === 'planks' ? 2 : 1), s: rand(0.6, 1.3) }); }
  event([k, x, z, a, by]) {
    if (k === 'kill') { if (this.dead.length < FALLEN) this.dead.push({ kind: a ? 'dark' : 'red', x, y: 0.1, z, vx: rand(-1.6, 1.6), vy: rand(2.5, 5), vz: by ? rand(1.5, 5) : rand(-1, 1), r: 0, w: rand(-9, 9), yaw: rand(0, 6), t: 0.75 }); if (Math.random() < 0.3) this.spray('sparks', 1, x, 0.6, z, 2); }
    else if (k === 'fall') { for (let i = 0; i < Math.min(a, 10) && this.dead.length < FALLEN; i++) this.dead.push({ kind: 'blue', x: x + rand(-0.4, 0.4), y: 0.1, z: z + rand(-0.4, 0.4), vx: rand(-2, 2), vy: rand(2, 5), vz: rand(-4, -1), r: 0, w: rand(-9, 9), yaw: 3, t: 0.8 }); this.hitT = 1; }
    else if (k === 'gain') { this.pop(a, x, 1.7, z, '#9fe2ff', a > 4 ? 38 : 28); this.flash.push({ x, z, t: 0, side: x }); this.spray('shine', a > 4 ? 22 : 6, x, 0.6, z, a > 4 ? 4 : 2.4); if (a > 9) this.shake = 0.25; }
    else if (k === 'trap') { this.pop(a, x, 1.7, z, '#ff8a78', 34); this.hitT = 1; }
    else if (k === 'volley') { this.pop('Double fire!', x, 2, z, '#ffd873', 34); this.spray('sparks', 26, x, 0.8, z, 4.5); }
    else if (k === 'chip') { this.fenceY = 1; if (Math.random() < 0.3) this.spray('sparks', 1, x, 0.8, z, 2.5); }
    else if (k === 'smash') { this.spray('planks', 26, LANE, 0.8, WALL, 5.5); this.shake = 0.5; }
    else if (k === 'burst') { this.spray('planks', 22, x, 0.8, z, 5); this.shake = 0.6; }
    else if (k === 'clang') { if (Math.random() < 0.4) this.spray('sparks', 1, x, rand(0.8, 2.2), z - 0.6, 2.5); }
    else if (k === 'slam') { this.shake = 0.8; this.spray('sparks', 14, x, 0.4, z - 0.8, 4); }
    else if (k === 'fell') { this.shake = 0.7; this.spray('sparks', 40, x, 1.4, z, 6); this.dead.push({ kind: 'big', x, y: 0.2, z, vx: 0.4, vy: 3.4, vz: 2.6, r: 0, w: -2.4, yaw: 0, t: 1.5, s: 3.1 }); }
  }
  draw(b, dt, hud = true) {
    this.t += dt; this.walk.value = this.t; const t = this.t, move = b.state === 'play';
    this.shake = Math.max(0, this.shake - dt * 1.6); const sh = calm ? 0 : this.shake * this.shake * 0.5;
    this.cam.position.set(rand(-sh, sh), 13.6 + rand(-sh, sh), 10.6); this.cam.lookAt(0, 0, -8.6);
    // Squad
    const n = Math.min(b.count, SQUAD), R = b.radius, k = 1 - Math.exp(-dt * 13);
    for (let i = 0; i < n; i++) {
      const r = R * Math.sqrt((i + 0.4) / n), a = i * 2.39996, tx = Math.max(-EDGE + 0.2, Math.min(EDGE - 0.2, b.x + Math.cos(a) * r)), tz = Math.sin(a) * r * 0.85;
      this.lx[i] += (tx - this.lx[i]) * k * (1 - i / n * 0.35); this.lz[i] += (tz - this.lz[i]) * k; const won = b.state === 'won' ? Math.abs(Math.sin(t * 7 + i)) * 0.35 : 0;
      this.blue.add(this.lx[i], won, this.lz[i], Math.PI + Math.sin(i * 7) * 0.12, 1.06); this.shade.add(this.lx[i], 0.02, this.lz[i], 0, 0.72);
    }
    for (let i = n; i < SQUAD; i++) { this.lx[i] = b.x + rand(-0.4, 0.4); this.lz[i] = -1; }
    // Horde
    const { ex, ez, eu, ep, ekind } = b;
    for (let i = 0; i < b.n; i++) {
      const z = ez[i], loose = eu[i] > 2, yaw = loose ? Math.max(-0.7, Math.min(0.7, (b.x - ex[i]) / Math.max(2, z))) : Math.sin(ep[i]) * 0.25; (ekind[i] ? this.dark : this.red).add(ex[i], loose ? 0 : Math.max(0, Math.sin(t * 5 + ep[i])) * 0.06, z, yaw, (ekind[i] ? 1.08 : 0.98) + Math.sin(ep[i] * 5) * 0.05, loose ? 0.16 : 0.05);
      if (z < 40) this.shade.add(ex[i], 0.02, z, 0, 0.68);
    }
    for (const g of b.giants) { const s = 3.1 + (g.hit ? 0.12 : 0), yaw = g.loose ? (b.x - g.x) / Math.max(3, g.z) : Math.sin(t * 0.8) * 0.2; this.big.add(g.x, g.swing > 0.5 ? 0.35 : 0, g.z, yaw, s, g.swing > 0.45 ? 0.4 : 0.06); this.shade.add(g.x, 0.03, g.z, 0, 2.9); }
    // Fallen soldiers and debris
    const tumble = (o, name, s) => { o.t -= dt; o.vy -= 13 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.r += o.w * dt; if (o.y < 0.05 && Math.abs(o.x) < valley(o.z) + 2.6) { o.y = 0.05; o.vy *= -0.3; o.vx *= 0.7; o.vz *= 0.7; o.w *= 0.6; } const z = s * Math.min(1, o.t * 4); if (z > 0) this[name].put(m4.compose(v.set(o.x, o.y, -o.z), q.setFromEuler(e.set(o.r, o.yaw ?? o.r, 0)), one.set(z, z, z))); return o.t > 0; };
    this.dead = this.dead.filter(o => tumble(o, o.kind, o.s || 1)); this.bits = this.bits.filter(o => tumble(o, o.kind, o.s));
    for (let i = 0; i < b.sn; i++) this.bolts.add(b.sx[i], 0.62, b.sz[i], 0, b.sd[i] > 3 ? 1.5 : 1);
    this.lanes(b, dt);
    for (const s of [this.blue, this.red, this.dark, this.big, this.shade, this.bolts, this.sparks, this.shine, this.planks]) s.done();
    this.r.render(this.scene, this.cam); this.numbers(b, dt, hud);
  }
  lanes(b, dt) {
    b.tiles.forEach((o, i) => {
      const m = this.tilePool[i] ||= this.scene.add(new Mesh(this.tileGeo, this.signMat('plus', '+1'))) && this.scene.children[this.scene.children.length - 1];
      m.material = this.signMat(o.v < 0 ? 'trap' : o.v > 1 ? 'rich' : 'plus', o.v < 0 ? '−' + -o.v : '+' + o.v); m.visible = true;
      m.position.set(laneX(o.z, -1), 0.5, -o.z); m.rotation.set(-0.62, 0, 0); const d = laneX(o.z + 0.5, -1) - laneX(o.z - 0.5, -1); m.rotation.y = -Math.atan(d) * -0.5; m.scale.setScalar(o.z < 0 ? Math.max(0.01, 1 + o.z / 9) : 1);
    });
    for (let i = b.tiles.length; i < this.tilePool.length; i++) this.tilePool[i].visible = false;
    const all = [...b.queued, ...b.barrels];
    all.forEach((o, i) => {
      let m = this.barrelPool[i]; if (!m) { m = new Group(); m.body = new Mesh(this.barrelGeo, [this.barrelMat, this.lid, this.lid]); m.sign = new Mesh(new PlaneGeometry(1.9, 0.95), this.signMat('text', '+1')); m.sign.position.set(0, 0.62, 0.78); m.sign.rotation.x = -0.75; m.sign.renderOrder = 3; m.add(m.body, m.sign); this.scene.add(m); this.barrelPool[i] = m; }
      m.visible = true; m.body.material[0] = o.kind === 'volley' ? this.keg : this.barrelMat; m.sign.material = this.signMat('text', o.kind === 'volley' ? '2× fire' : '+' + o.v); m.position.set(laneX(o.z, 1), 0.88, -o.z); m.body.rotation.x = -o.z / 0.88; const d = laneX(o.z + 0.5, 1) - laneX(o.z - 0.5, 1); m.rotation.y = -Math.atan(d) * 0.6; m.scale.setScalar(o.z < 0 ? Math.max(0.01, 1 + o.z / 9) : 1); this.shade.add(m.position.x, 0.03, o.z, 0, 2.3);
    });
    for (let i = all.length; i < this.barrelPool.length; i++) this.barrelPool[i].visible = false;
    this.fenceY = Math.max(0, this.fenceY - dt * 8); this.fence.position.z = -WALL - this.fenceY * 0.1; if (b.wood === b.woodMax && b.breaks && b.queued[0].z > WALL + 5) this.fence.scale.y = 0.05; this.fence.scale.y = Math.min(1, this.fence.scale.y + dt * 1.6);
    this.door.visible = !b.burst;
  }
  numbers(b, dt, hud) {
    const g = this.g, d = this.od; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.w, this.h); if (!hud) return; const u = Math.min(1.25, Math.max(0.8, this.w / 400));
    this.at(LANE, 0.75, WALL - 0.3); label(g, b.wood > 99999 ? Math.round(b.wood / 1000) + 'k' : Math.max(0, b.wood), this.px, this.py, (b.wood > 9999 ? 19 : 24) * u * (1 + this.fenceY * 0.1), '#fff', '#2d1a0c');
    for (const o of b.giants) if (o.z < WALL + 12) { this.at(o.x, 3.5, o.z); const w = 58 * u, x = this.px - w / 2, y = this.py; g.fillStyle = '#1d0808d9'; g.fillRect(x - 2, y - 2, w + 4, 11); g.fillStyle = '#ff5140'; g.fillRect(x, y, w * Math.max(0, o.hp / o.max), 7); }
    this.shown += (b.count - this.shown) * Math.min(1, dt * 14); if (Math.abs(b.count - this.shown) < 0.6) this.shown = b.count; this.hitT = Math.max(0, this.hitT - dt * 4);
    if (b.count) { this.at(b.x, 1.5, b.radius * 0.8); label(g, Math.round(this.shown), Math.max(40, Math.min(this.w - 40, this.px)), this.py - 14, 32 * u * (1 + this.hitT * 0.12), this.hitT > 0.2 ? '#ffb7a8' : '#fff', '#12386f'); }
    this.flash = this.flash.filter(o => { o.t += dt * 3; const a = 1 - o.t; if (a <= 0) return false; const s = 1 + o.t * 0.35, pts = [[-1.1, 0], [1.1, 0], [1.1, 1], [-1.1, 1]].map(([x, y]) => { this.at(o.x + x * s, y * s, o.z); return [this.px, this.py]; }); g.strokeStyle = `rgba(150,226,255,${a})`; g.lineWidth = 5 * a + 1; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.stroke(); return true; });
    this.pops = this.pops.filter(o => { o.t += dt; if (o.t > 1) return false; this.at(o.x, o.y + o.t * 1.6, o.z); g.globalAlpha = Math.min(1, (1 - o.t) * 2.5); const s = o.size * u * (1 + Math.max(0, 0.16 - o.t) * 3); g.font = FONT.replace('{}', s); const hw = g.measureText(o.text).width / 2 + 10; label(g, o.text, Math.max(hw, Math.min(this.w - hw, this.px)), this.py - 34, s, o.color, '#0d1d33'); g.globalAlpha = 1; return true; });
  }
}
