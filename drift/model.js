// The player's coupe: lofted panels with artwork projected from above.
import * as T from './lib/three.min.js';
import { canvasTex } from './world.js';
export const PAINTS = [['Bone', '#ece6d6', '#1c2326'], ['Harbour red', '#c8321f', '#f3ead8'], ['Petrol', '#1b6f7a', '#f0b429'], ['Violet', '#5a3a8c', '#d9ff3d']];

const table = (rows, z, k) => { for (let i = 1; i < rows.length; i++) if (z <= rows[i][0]) { const a = rows[i - 1], b = rows[i]; let t = (z - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t); return a[k] + (b[k] - a[k]) * t; } return rows[rows.length - 1][k]; };
// rows: [z, half width, top height, bottom height]
function loft(rows, power, steps, across) {
  const pos = [], uv = [], idx = [], z0 = rows[0][0], z1 = rows[rows.length - 1][0];
  for (let i = 0; i <= steps; i++) {
    const z = z0 + (z1 - z0) * i / steps, w = table(rows, z, 1), top = table(rows, z, 2), low = table(rows, z, 3);
    for (let j = 0; j <= across; j++) { const a = Math.PI * j / across, c = Math.cos(a), s = Math.max(0, Math.sin(a)), x = w * Math.sign(c) * Math.abs(c) ** power, y = low + (top - low) * s ** (power * 0.8); pos.push(x, y, z); uv.push(0.5 - x / 2, (z + 2.3) / 4.6); }
  }
  const n = across + 1; for (let i = 0; i < steps; i++) for (let j = 0; j < across; j++) { const a = i * n + j; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const BODY = [[-2.24, 0.62, 0.62, 0.34], [-2.14, 0.82, 0.86, 0.26], [-1.7, 0.92, 0.93, 0.2], [-1.3, 0.96, 0.94, 0.2], [-0.8, 0.88, 0.9, 0.2], [0.1, 0.86, 0.86, 0.2], [0.8, 0.88, 0.85, 0.2], [1.32, 0.94, 0.8, 0.2], [1.75, 0.88, 0.68, 0.2], [2.12, 0.74, 0.54, 0.2], [2.26, 0.5, 0.42, 0.26]];
const CABIN = [[-1.62, 0.5, 0.9, 0.8], [-1.2, 0.66, 1.1, 0.8], [-0.72, 0.7, 1.29, 0.8], [-0.1, 0.7, 1.31, 0.8], [0.32, 0.72, 1.16, 0.8], [0.98, 0.7, 0.86, 0.8]];

function art(paint, trim, cabin) {
  return canvasTex(512, 1178, (g, W, H) => { // metres to pixels, nose at the top
    const S = 256; g.translate(W / 2, H / 2); g.scale(S, -S); g.scale(-1, 1);
    const R = (c, x, z, w, h) => { g.fillStyle = c; g.fillRect(x - w / 2, z - h / 2, w, h); }, P = (c, p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); }, L = (p, w = 0.012, c = 'rgba(0,0,0,.55)') => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    g.fillStyle = paint; g.fillRect(-2, -3, 4, 6);
    if (cabin) { // dark glass with a painted roof and pillars
      g.fillStyle = '#0a1115'; g.fillRect(-2, -3, 4, 6); P(paint, [-0.6, -0.86, 0.6, -0.86, 0.6, 0.12, -0.6, 0.12]);
      for (const s of [-1, 1]) { P(paint, [s * 0.52, -0.84, s * 0.62, -0.84, s * 0.74, -1.7, s * 0.52, -1.7]); P(paint, [s * 0.54, 0.1, s * 0.62, 0.1, s * 0.76, 1, s * 0.68, 1]); R(paint, s * 0.66, -0.42, 0.06, 0.05); }
      P(trim, [-0.24, -0.86, -0.06, -0.86, -0.06, 0.12, -0.24, 0.12]); P(trim, [0.24, -0.86, 0.06, -0.86, 0.06, 0.12, 0.24, 0.12]);
      R('rgba(170,205,220,.22)', -0.2, 0.5, 0.26, 0.6); R('rgba(0,0,0,.6)', 0, 0.02, 0.5, 0.012); return;
    }
    for (const s of [-1, 1]) { P(trim, [s * 0.24, -2.4, s * 0.06, -2.4, s * 0.06, 2.4, s * 0.24, 2.4]); }
    for (const s of [-1, 1]) {
      L([s * 0.6, 2.02, s * 0.76, 0.98]); L([s * 0.76, 0.98, s * 0.8, 0.9, s * 0.8, -0.72]); L([s * 0.8, -0.72, s * 0.95, -0.72]); L([s * 0.8, 0.82, s * 0.95, 0.82]); L([s * 0.62, -1.62, s * 0.7, -2.12]);
      P('#0b1013', [s * 0.3, 1.5, s * 0.54, 1.36, s * 0.54, 1.18, s * 0.3, 1.32]); for (let i = 0; i < 3; i++) L([s * 0.31, 1.46 - i * 0.05, s * 0.53, 1.32 - i * 0.05], 0.014, 'rgba(150,165,172,.7)');
      P('#0d1418', [s * 0.42, 2.14, s * 0.74, 1.96, s * 0.8, 1.76, s * 0.5, 1.94]); P('#f4fbff', [s * 0.48, 2.08, s * 0.71, 1.95, s * 0.75, 1.83, s * 0.52, 1.98]);
      P('#4a0c08', [s * 0.3, -2.2, s * 0.84, -2.12, s * 0.86, -2.0, s * 0.3, -2.08]); P('#ff3a22', [s * 0.34, -2.18, s * 0.8, -2.11, s * 0.82, -2.04, s * 0.34, -2.1]);
      R('rgba(0,0,0,.6)', s * 0.9, 0.5, 0.05, 0.14);
    }
    L([-0.6, 2.02, 0.6, 2.02]); L([-0.62, -1.62, 0.62, -1.62]); R('rgba(0,0,0,.75)', 0, 2.2, 0.9, 0.07); R('rgba(0,0,0,.5)', 0, 1.02, 1.3, 0.05);
  });
}

export function buildCar(paintNo) {
  const [, paint, trim] = PAINTS[paintNo], car = new T.Group(), shell = new T.Group(); car.add(shell);
  const add = (geo, mat, to = shell) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const gloss = map => new T.MeshStandardMaterial({ map, roughness: 0.24, metalness: 0.25, envMapIntensity: 1.5 }), dark = new T.MeshStandardMaterial({ color: '#12181b', roughness: 0.55 }), col = new T.MeshStandardMaterial({ color: paint, roughness: 0.25, metalness: 0.25, envMapIntensity: 1.5 });
  add(loft(BODY, 0.42, 44, 26), gloss(art(paint, trim, false))); const glass = gloss(art(paint, trim, true)); glass.roughness = 0.12; add(loft(CABIN, 0.55, 26, 20), glass);
  const b = (w, h, d, x, y, z, m) => add(new T.BoxGeometry(w, h, d).translate(x, y, z), m);
  b(1.72, 0.1, 4.2, 0, 0.24, 0, dark); b(1.5, 0.05, 0.4, 0, 0.2, 2.18, dark); // floor and splitter
  b(1.78, 0.05, 0.36, 0, 1.24, -2.06, col); b(1.7, 0.03, 0.08, 0, 1.28, -2.2, dark); for (const s of [-1, 1]) { b(0.05, 0.42, 0.24, s * 0.5, 1.04, -2.02, dark); b(0.04, 0.24, 0.42, s * 0.89, 1.22, -2.06, dark); b(0.24, 0.13, 0.13, s * 0.93, 0.97, 0.62, col); }
  const tail = new T.MeshBasicMaterial({ color: '#ff2a14' }); for (const s of [-1, 1]) b(0.44, 0.09, 0.05, s * 0.52, 0.72, -2.21, tail);
  const rubber = new T.CylinderGeometry(0.34, 0.34, 0.27, 20).rotateZ(Math.PI / 2), rim = new T.CylinderGeometry(0.22, 0.22, 0.285, 10).rotateZ(Math.PI / 2), alloy = new T.MeshStandardMaterial({ color: '#c9ced0', roughness: 0.3, metalness: 0.8 }), tyre = new T.MeshStandardMaterial({ color: '#15181a', roughness: 0.9 }), wheels = [];
  for (const [x, z] of [[0.86, 1.3], [-0.86, 1.3], [0.87, -1.3], [-0.87, -1.3]]) { const w = new T.Group(); w.position.set(x, 0.34, z); add(rubber, tyre, w); add(rim, alloy, w); car.add(w); wheels.push(w); }
  // night lighting: a real spot plus a painted beam on the ground
  const beamTex = canvasTex(128, 256, (g, W, H) => { const im = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = 1 - y / H, u = (x / W - 0.5) * 2; let v = 0; for (const s of [-1, 1]) v += Math.exp(-(((u - s * 0.17 * (1 - d * 0.2)) / (0.08 + d * 0.42)) ** 2)); v *= Math.min(1, d * 9) * (1 - d) ** 1.3 * Math.min(1, 0.35 + d); im.data.set([255, 255, 255, Math.min(255, v * 190)], (y * W + x) * 4); } g.putImageData(im, 0, 0); });
  const beam = new T.Mesh(new T.PlaneGeometry(13, 21).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.08, 12.4), new T.MeshBasicMaterial({ map: beamTex, color: '#fff0cf', transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false })); beam.renderOrder = -2; car.add(beam);
  const spot = new T.SpotLight('#fff0cf', 90, 40, 0.5, 0.8, 1.5); spot.position.set(0, 1.6, 0.6); spot.target.position.set(0, 0, 16); car.add(spot, spot.target);
  const glowTex = canvasTex(64, 64, g => { const s = g.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, 'rgba(255,255,255,1)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 64, 64); });
  const glow = new T.Mesh(new T.PlaneGeometry(3.4, 2.8).rotateX(-Math.PI / 2).translate(0, 0.09, -2.9), new T.MeshBasicMaterial({ map: glowTex, color: '#ff2a14', transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false })); glow.renderOrder = -2; car.add(glow);
  let spin = 0;
  return { group: car, pose(c, input, night, dt) {
    car.position.set(c.x, 0, c.z); car.rotation.y = c.h; shell.rotation.z = Math.max(-0.07, Math.min(0.07, c.ay * 0.0065)); shell.rotation.x = Math.max(-0.04, Math.min(0.04, -c.ax * 0.005));
    spin += c.vx / 0.34 * dt; wheels[0].rotation.set(0, c.steer, 0); wheels[1].rotation.set(0, c.steer, 0); wheels.forEach((w, i) => { w.children.forEach(m => { m.rotation.x = i < 2 ? spin : spin + c.u * 0.2; }); });
    beam.visible = spot.visible = night; const br = input.brake || input.hand; glow.material.opacity = br ? 0.85 : night ? 0.35 : 0; tail.color.set(br ? '#ff5a3a' : '#c81a0c');
  } };
}
