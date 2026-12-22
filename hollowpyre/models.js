// Every character is built from primitives with baked vertex colours, one mesh per moving limb.
import * as T from '../drift/lib/three.min.js';

const boxG = new T.BoxGeometry(1, 1, 1), ico = new T.IcosahedronGeometry(1, 1);
const cyl = (a, b, h = 1, n = 7) => new T.CylinderGeometry(a, b, h, n);
const col = new T.Color(), mx = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(), v3 = new T.Vector3(), sc = new T.Vector3(), po = new T.Vector3();
// part: [geometry, colour, position, rotation, scale]
export function merge(parts) {
  const P = [], N = [], K = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), e = new T.Vector3(), f = new T.Vector3();
  for (const [g, hex, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of parts) {
    mx.compose(po.set(...p), q.setFromEuler(eu.set(...r)), Array.isArray(s) ? sc.set(...s) : sc.set(s, s, s)); col.set(hex);
    const pos = g.attributes.position, ix = g.index, n = ix ? ix.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      [a, b, c].forEach((w, k) => w.fromBufferAttribute(pos, ix ? ix.getX(i + k) : i + k).applyMatrix4(mx));
      e.subVectors(b, a); f.subVectors(c, a); e.cross(f).normalize();
      const j = 0.93 + 0.14 * (Math.abs(Math.sin(i * 12.9 + p[0] * 7)) % 1);
      for (const w of [a, b, c]) { P.push(w.x, w.y, w.z); N.push(e.x, e.y, e.z); K.push(col.r * j, col.g * j, col.b * j); }
    }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); out.setAttribute('color', new T.Float32BufferAttribute(K, 3));
  return out;
}
const B = (c, p, s, r) => [boxG, c, p, r, s], S = (c, p, s, r) => [ico, c, p, r, s], Y = (c, a, b, h, p, r, n) => [cyl(a, b, h, n), c, p, r];

const legs = (c, boot, w = 0.12, L = 0.85) => [Y(c, w, w * 0.75, L * 0.6, [0, -L * 0.28, 0]), Y(boot, w * 0.8, w * 0.75, L * 0.46, [0, -L * 0.74, 0]), B(boot, [0, -L + 0.05, 0.07], [w * 1.5, 0.1, 0.32])];
const boneLeg = c => [Y(c, 0.05, 0.04, 0.42, [0, -0.21, 0]), S(c, [0, -0.43, 0.02], 0.06), Y(c, 0.04, 0.04, 0.4, [0, -0.62, 0]), B(c, [0, -0.81, 0.08], [0.12, 0.07, 0.28])];
const boneArm = c => [S(c, [0, 0, 0], 0.075), Y(c, 0.04, 0.035, 0.3, [0, -0.17, 0]), S(c, [0, -0.33, 0], 0.045), Y(c, 0.035, 0.03, 0.28, [0, -0.46, 0]), S(c, [0, -0.62, 0], 0.06)];
const arm = (sleeve, hand, w = 0.09) => [Y(sleeve, w, w * 0.85, 0.36, [0, -0.17, 0]), Y(sleeve, w * 0.85, w * 0.7, 0.28, [0, -0.45, 0]), S(hand, [0, -0.62, 0], w * 0.85)];
const ribs = c => [Y(c, 0.045, 0.045, 0.62, [0, 0.33, -0.05]), ...[0.3, 0.41, 0.52].map((y, i) => B(c, [0, y, 0.02], [0.36 + i * 0.05, 0.05, 0.24])), B(c, [0, 0.62, 0], [0.5, 0.07, 0.12]), B(c, [0, 0.02, 0], [0.32, 0.12, 0.18])];
const skull = (c, y = 0.86, s = 1) => [S(c, [0, y, 0], [0.16 * s, 0.17 * s, 0.18 * s]), B(c, [0, y - 0.13 * s, 0.06 * s], [0.17 * s, 0.1 * s, 0.17 * s]), B('#120c0a', [-0.065 * s, y, 0.155 * s], [0.07 * s, 0.075 * s, 0.05 * s]), B('#120c0a', [0.065 * s, y, 0.155 * s], [0.07 * s, 0.075 * s, 0.05 * s])];
const eyes = (c, y, z, w = 0.065, s = 0.035) => [S(c, [-w, y, z], s), S(c, [w, y, z], s)];

export const WEAPONS = {
  sword: { m: [Y('#4a2f20', 0.03, 0.03, 0.34, [0, 0, 0], [Math.PI / 2, 0, 0]), B('#c09b52', [0, 0, 0.2], [0.34, 0.07, 0.07]), B('#dfe6ea', [0, 0, 0.75], [0.12, 0.035, 1.1]), [cyl(0, 0.085, 0.2, 4), '#dfe6ea', [0, 0, 1.39], [Math.PI / 2, 0, 0], [1, 1, 0.35]]] },
  axe: { m: [Y('#5b3c26', 0.035, 0.035, 1.25, [0, 0, 0.4], [Math.PI / 2, 0, 0]), B('#c3ccd1', [0, 0.17, 0.88], [0.05, 0.34, 0.42]), B('#8d989f', [0, -0.12, 0.88], [0.05, 0.2, 0.24])] },
  mace: { m: [Y('#4d3426', 0.035, 0.035, 1.05, [0, 0, 0.35], [Math.PI / 2, 0, 0]), S('#aab2b8', [0, 0, 0.98], 0.19), ...[0, 1, 2, 3].map(i => [cyl(0, 0.06, 0.18, 4), '#d5dbe0', [Math.cos(i * 1.57) * 0.2, Math.sin(i * 1.57) * 0.2, 0.98], [0, 0, i * 1.57 - 1.57]])] },
  bow: { m: [B('#7a4d2b', [0, 0, 0.12], [0.06, 0.24, 0.07]), B('#93602f', [0, 0.32, 0.06], [0.05, 0.46, 0.06], [-0.35, 0, 0]), B('#93602f', [0, -0.32, 0.06], [0.05, 0.46, 0.06], [0.35, 0, 0]), B('#e9dfc6', [0, 0, -0.03], [0.012, 1.02, 0.012])] },
  crossbow: { m: [B('#6b442a', [0, 0, 0.25], [0.09, 0.09, 0.75]), B('#b7bfc4', [0.22, 0, 0.55], [0.45, 0.05, 0.06], [0, 0.35, 0]), B('#b7bfc4', [-0.22, 0, 0.55], [0.45, 0.05, 0.06], [0, -0.35, 0])] },
  staff: { m: [Y('#6a4a35', 0.035, 0.045, 1.7, [0, 0.25, 0.05]), B('#b98b45', [0.09, 1.12, 0.05], [0.05, 0.24, 0.05], [0, 0, -0.4]), B('#b98b45', [-0.09, 1.12, 0.05], [0.05, 0.24, 0.05], [0, 0, 0.4])], g: [S('#ffb057', [0, 1.24, 0.05], 0.1)] },
  wand: { m: [Y('#e6d9bd', 0.02, 0.035, 0.6, [0, 0, 0.25], [Math.PI / 2, 0, 0])], g: [S('#ffb057', [0, 0, 0.6], 0.075)] },
};
const bone = '#d9cfae', ice = '#a9cfdc';
const horn = (x, y, c, s = 1, out = 1) => [[cyl(0.045 * s, 0.075 * s, 0.24 * s, 6), c, [x * (0.18 + 0.05 * out) * s, y, 0], [0, 0, -x * 1.1]], [cyl(0, 0.045 * s, 0.26 * s, 6), c, [x * (0.31 + 0.05 * out) * s, y + 0.15 * s, 0], [0, 0, -x * 0.25]]];
const DEF = {
  warden: { torso: [Y('#8d989f', 0.27, 0.2, 0.52, [0, 0.36, 0], undefined, 8), B('#8c2b22', [0, 0, 0.17], [0.26, 0.62, 0.05]), B('#8c2b22', [0, 0, -0.17], [0.28, 0.62, 0.05]), Y('#4b3428', 0.23, 0.23, 0.1, [0, 0.1, 0]), S('#c5ced3', [-0.36, 0.6, 0], [0.2, 0.16, 0.2]), S('#c5ced3', [0.36, 0.6, 0], [0.2, 0.16, 0.2]), B('#7a221c', [0, 0.22, -0.27], [0.56, 0.98, 0.05], [0.14, 0, 0]), S('#b9c3c9', [0, 0.86, 0], [0.18, 0.2, 0.2]), B('#1b1512', [0, 0.85, 0.17], [0.24, 0.045, 0.08]), B('#1b1512', [0, 0.78, 0.17], [0.04, 0.14, 0.08]), ...horn(-1, 0.96, '#e4d6b4', 0.9), ...horn(1, 0.96, '#e4d6b4', 0.9)], arm: arm('#8d989f', '#4b3428', 0.1), leg: legs('#6d777d', '#4b3428'), wpn: 'sword', s: 1.05 },
  strider: { torso: [Y('#4f6b45', 0.24, 0.17, 0.52, [0, 0.35, 0], undefined, 8), Y('#3d5437', 0.18, 0.3, 0.36, [0, -0.02, 0], undefined, 8), B('#7d5532', [0, 0.36, 0.02], [0.09, 0.62, 0.46], [0, 0, 0.7]), B('#324a33', [0, 0.2, -0.22], [0.48, 0.92, 0.05], [0.16, 0, 0]), S('#d9a883', [0, 0.82, 0.04], [0.13, 0.15, 0.14]), S('#38523a', [0, 0.86, -0.03], [0.19, 0.2, 0.18]), [cyl(0, 0.13, 0.3, 6), '#38523a', [0, 0.93, -0.18], [-1.9, 0, 0]], Y('#7d5532', 0.08, 0.07, 0.5, [0.16, 0.5, -0.27], [0, 0, -0.45]), ...[0, 1, 2].map(i => B('#eae0c6', [0.28 + i * 0.04, 0.78, -0.27], [0.03, 0.14, 0.03], [0, 0, -0.45]))], arm: arm('#4f6b45', '#7d5532', 0.075), leg: legs('#5b4634', '#7d5532', 0.1), wpn: 'bow', s: 1 },
  cinder: { torso: [Y('#6a2f55', 0.23, 0.18, 0.5, [0, 0.36, 0], undefined, 9), Y('#5a2749', 0.19, 0.42, 0.86, [0, -0.36, 0], undefined, 9), Y('#e0a043', 0.425, 0.43, 0.06, [0, -0.76, 0], undefined, 9), Y('#e0a043', 0.2, 0.2, 0.07, [0, 0.12, 0], undefined, 9), B('#e0a043', [0, -0.3, 0.27], [0.1, 0.8, 0.04], [-0.24, 0, 0]), S('#c99572', [0, 0.82, 0.05], [0.13, 0.15, 0.13]), S('#6a2f55', [0, 0.87, -0.02], [0.2, 0.21, 0.19]), [cyl(0, 0.15, 0.44, 7), '#6a2f55', [0, 1.0, -0.2], [-1.2, 0, 0]], [cyl(0.3, 0.24, 0.12, 9), '#8a4270', [0, 0.62, 0]]], arm: [Y('#6a2f55', 0.08, 0.15, 0.55, [0, -0.26, 0]), S('#c99572', [0, -0.6, 0], 0.07)], leg: legs('#3a2230', '#3a2230', 0.09), wpn: 'staff', s: 1 },
  skel: { torso: [...ribs(bone), ...skull(bone), B('#5a4632', [0, -0.06, 0.08], [0.3, 0.26, 0.05])], arm: boneArm(bone), leg: boneLeg(bone), eye: eyes('#6fffd2', 0.86, 0.17), hand: [Y('#4d3426', 0.025, 0.025, 0.26, [0, 0, 0], [Math.PI / 2, 0, 0]), B('#a7937b', [0, 0, 0.5], [0.09, 0.03, 0.78]), B('#6d5c4a', [0, 0, 0.14], [0.24, 0.05, 0.05])], s: 0.98 },
  archer: { torso: [...ribs(bone), ...skull(bone), Y('#4b3a4e', 0.2, 0.3, 0.2, [0, 0.62, 0]), S('#4b3a4e', [0, 0.92, -0.05], [0.18, 0.17, 0.17])], arm: boneArm(bone), leg: boneLeg(bone), eye: eyes('#ff7f6b', 0.86, 0.17), hand: WEAPONS.bow.m, bow: 1, s: 0.95 },
  ghoul: { torso: [S('#7f8f6b', [0, 0.32, 0], [0.27, 0.36, 0.23]), S('#6d7c5b', [0, 0.55, -0.12], [0.25, 0.2, 0.2]), S('#8fa078', [0, 0.72, 0.2], [0.17, 0.16, 0.2]), B('#3a0f0f', [0, 0.65, 0.36], [0.17, 0.07, 0.1]), ...[0, 1, 2].map(i => [cyl(0, 0.04, 0.16, 4), bone, [0, 0.2 + i * 0.18, -0.26 - i * 0.02], [-1.3, 0, 0]])], arm: [Y('#7f8f6b', 0.08, 0.06, 0.45, [0, -0.2, 0]), Y('#6d7c5b', 0.07, 0.06, 0.42, [0, -0.6, 0.02]), ...[-1, 0, 1].map(i => [cyl(0, 0.025, 0.22, 4), bone, [i * 0.05, -0.9, 0.05], [Math.PI, 0, 0]])], leg: legs('#6d7c5b', '#5d6b4d', 0.1), eye: eyes('#fff07a', 0.76, 0.37, 0.07, 0.03), hunch: 0.75, s: 0.92 },
  wraith: { torso: [Y('#6d97ad', 0.2, 0.28, 0.6, [0, 0.35, 0], undefined, 8), Y('#5784a0', 0.28, 0.05, 0.95, [0, -0.4, -0.05], [0.15, 0, 0], 8), S('#86b0c4', [0, 0.84, 0], [0.22, 0.24, 0.22]), S('#0d1a26', [0, 0.83, 0.1], [0.14, 0.17, 0.14])], arm: [Y('#6d97ad', 0.07, 0.16, 0.55, [0, -0.26, 0]), ...[-1, 0, 1].map(i => [cyl(0, 0.025, 0.22, 4), '#d7f2fa', [i * 0.05, -0.64, 0], [Math.PI, 0, 0]])], eye: eyes('#c8fbff', 0.85, 0.22, 0.06, 0.04), float: 1, s: 1.05 },
  husk: { torso: [...ribs(ice), ...skull(ice), Y('#58788a', 0.27, 0.22, 0.4, [0, 0.42, 0], undefined, 6), S('#7fa3b5', [-0.34, 0.62, 0], [0.17, 0.13, 0.17]), S('#7fa3b5', [0.34, 0.62, 0], [0.17, 0.13, 0.17]), ...[-1, 0, 1].map(i => [cyl(0, 0.06, 0.3, 4), '#dff6ff', [i * 0.13, 1.05 - Math.abs(i) * 0.05, 0], [0, 0, -i * 0.35]])], arm: boneArm(ice), leg: boneLeg(ice), eye: eyes('#8deaff', 0.86, 0.17), hand: [Y('#4a5f6c', 0.035, 0.035, 1, [0, 0, 0.25], [Math.PI / 2, 0, 0]), B('#cfeefa', [0, 0.14, 0.62], [0.05, 0.4, 0.34])], s: 1.08 },
  spider: { spider: 1, torso: [S('#59697c', [0, 0.5, -0.42], [0.38, 0.32, 0.46]), S('#8fa8bb', [0, 0.72, -0.5], [0.2, 0.14, 0.28]), S('#45525f', [0, 0.42, 0.12], [0.24, 0.19, 0.26]), ...[-1, 1].map(i => [cyl(0, 0.04, 0.2, 4), '#e8f6fb', [i * 0.08, 0.28, 0.36], [2.6, 0, 0]])], eye: [...eyes('#a4f5ff', 0.48, 0.34, 0.08, 0.035), ...eyes('#a4f5ff', 0.54, 0.28, 0.14, 0.025)], c: '#45525f', s: 0.95 },
  imp: { torso: [S('#b1452c', [0, 0.34, 0], [0.22, 0.28, 0.18]), S('#c4543a', [0, 0.72, 0.05], [0.2, 0.19, 0.2]), B('#2a0b08', [0, 0.65, 0.23], [0.2, 0.05, 0.06]), ...horn(-1, 0.84, '#3c2622', 0.8), ...horn(1, 0.84, '#3c2622', 0.8), B('#7c2a1f', [-0.36, 0.55, -0.2], [0.5, 0.36, 0.03], [0, 0.5, 0.35]), B('#7c2a1f', [0.36, 0.55, -0.2], [0.5, 0.36, 0.03], [0, -0.5, -0.35])], arm: arm('#b1452c', '#7c2a1f', 0.065), leg: legs('#9a3a26', '#3c2622', 0.08), eye: eyes('#ffe45c', 0.75, 0.23, 0.075, 0.04), s: 0.72 },
  brute: { torso: [S('#8a4a3a', [0, 0.4, 0], [0.48, 0.46, 0.38]), S('#7a3d30', [0, 0.72, -0.08], [0.52, 0.28, 0.34]), S('#9c5845', [0, 0.86, 0.22], [0.2, 0.2, 0.2]), B('#ede0c0', [-0.09, 0.8, 0.4], [0.04, 0.14, 0.05]), B('#ede0c0', [0.09, 0.8, 0.4], [0.04, 0.14, 0.05]), ...horn(-1, 0.98, '#2f2421', 1.1), ...horn(1, 0.98, '#2f2421', 1.1), B('#4c3527', [0, 0, 0], [0.6, 0.22, 0.5]), B('#30221c', [0.1, 0.5, 0.02], [0.12, 0.95, 0.8], [0, 0, 0.7])], arm: [S('#8a4a3a', [0, -0.05, 0], 0.22), Y('#8a4a3a', 0.17, 0.14, 0.4, [0, -0.28, 0]), Y('#30221c', 0.16, 0.18, 0.3, [0, -0.55, 0]), S('#7a3d30', [0, -0.76, 0], 0.17)], leg: legs('#7a3d30', '#30221c', 0.19), eye: eyes('#ffae3b', 0.9, 0.41, 0.075, 0.035), hand: [Y('#4a3022', 0.06, 0.05, 1.1, [0, -0.1, 0.3], [Math.PI / 2, 0, 0]), B('#5e6468', [0, -0.1, 0.95], [0.34, 0.46, 0.34])], wide: 1.75, s: 1.3 },
  cultist: { torso: [Y('#332a33', 0.23, 0.19, 0.5, [0, 0.36, 0], undefined, 8), Y('#2b232b', 0.2, 0.4, 0.86, [0, -0.36, 0], undefined, 8), B('#c2512c', [0, 0, 0.26], [0.14, 1.1, 0.04], [-0.12, 0, 0]), S('#332a33', [0, 0.87, -0.02], [0.2, 0.22, 0.2]), S('#e0d3b2', [0, 0.84, 0.13], [0.12, 0.16, 0.08])], arm: [Y('#332a33', 0.08, 0.15, 0.55, [0, -0.26, 0]), S('#b98f77', [0, -0.6, 0], 0.07)], eye: eyes('#ff8a3c', 0.86, 0.2, 0.05, 0.03), hand: [Y('#3b2a22', 0.035, 0.035, 1.7, [0, 0.2, 0.05]), ...skull(bone, 1.12, 0.7)], leg: null, s: 1.02 },
  // bosses
  abbot: { torso: [...ribs(bone), ...skull(bone, 0.88, 1.15), Y('#4a2a5c', 0.3, 0.24, 0.42, [0, 0.42, 0], undefined, 8), Y('#3c224c', 0.22, 0.46, 0.8, [0, -0.32, 0], undefined, 8), B('#d8b050', [0, 0.1, 0.27], [0.18, 1.1, 0.04], [-0.12, 0, 0]), Y('#d8b050', 0.38, 0.3, 0.1, [0, 0.66, 0], undefined, 8), [cyl(0.1, 0.17, 0.46, 4), '#4a2a5c', [0, 1.22, -0.02], [0, 0.785, 0], [1.1, 1, 0.8]], B('#d8b050', [0, 1.2, 0.12], [0.05, 0.36, 0.03]), B('#d8b050', [0, 1.25, 0.12], [0.18, 0.05, 0.03]), B('#38204a', [0, 0.1, -0.3], [0.7, 1.3, 0.05], [0.16, 0, 0])], arm: boneArm(bone), leg: null, eye: eyes('#6fffd2', 0.88, 0.2, 0.075, 0.045), hand: [Y('#a8823a', 0.035, 0.035, 2, [0, 0.15, 0.05]), ...[0, 1, 2, 3, 4, 5].map(i => S('#d8b050', [0, 1.35 + Math.sin(i * 0.95) * 0.2, 0.05 + Math.cos(i * 0.95) * 0.2], 0.06))], s: 2 },
  widow: { spider: 1, torso: [S('#3d5568', [0, 0.55, -0.5], [0.44, 0.38, 0.54]), ...[0, 1, 2, 3, 4].map(i => [cyl(0, 0.09, 0.42, 5), '#d5f4ff', [((i * 37) % 5 - 2) * 0.11, 0.92, -0.2 - i * 0.15], [-0.5, 0, ((i * 37) % 5 - 2) * -0.22]]), S('#2f4353', [0, 0.45, 0.15], [0.28, 0.22, 0.3]), ...[-1, 1].map(i => [cyl(0, 0.055, 0.3, 4), '#e8f6fb', [i * 0.1, 0.25, 0.42], [2.6, 0, 0]])], eye: [...eyes('#7df0ff', 0.52, 0.4, 0.09, 0.05), ...eyes('#7df0ff', 0.6, 0.33, 0.17, 0.035), ...eyes('#7df0ff', 0.44, 0.42, 0.04, 0.025)], c: '#2f4353', s: 2.5 },
  pyre: { torso: [S('#4a2c28', [0, 0.4, 0], [0.5, 0.48, 0.38]), S('#3c2320', [0, 0.74, -0.08], [0.56, 0.3, 0.36]), S('#5a342d', [0, 0.92, 0.2], [0.2, 0.22, 0.21]), ...horn(-1, 1.06, '#1f1716', 1.7), ...horn(1, 1.06, '#1f1716', 1.7), B('#c9943f', [0, 0.02, 0], [0.62, 0.18, 0.52]), B('#2b1a18', [-0.75, 0.8, -0.35], [1.1, 0.8, 0.04], [0, 0.55, 0.4]), B('#2b1a18', [0.75, 0.8, -0.35], [1.1, 0.8, 0.04], [0, -0.55, -0.4])], arm: [S('#4a2c28', [0, -0.05, 0], 0.22), Y('#4a2c28', 0.17, 0.13, 0.42, [0, -0.28, 0]), Y('#c9943f', 0.15, 0.17, 0.28, [0, -0.55, 0]), S('#3c2320', [0, -0.76, 0], 0.17)], leg: legs('#3c2320', '#1f1716', 0.18), eye: [...eyes('#ffd23b', 0.95, 0.4, 0.08, 0.045), S('#ff6a1f', [0, 0.48, 0.3], [0.2, 0.24, 0.12]), S('#ff8a2b', [-0.25, 0.3, 0.28], 0.07), S('#ff8a2b', [0.22, 0.26, 0.29], 0.06)], hand: [Y('#1f1716', 0.05, 0.05, 1, [0, -0.1, 0.2], [Math.PI / 2, 0, 0]), B('#6f6a66', [0, -0.1, 1.1], [0.09, 0.36, 1.15])], handGlow: [B('#ff7a22', [0, 0.1, 1.1], [0.05, 0.08, 1.2])], wide: 1.8, s: 2.05 },
  trader: { torso: [Y('#b0803d', 0.25, 0.22, 0.5, [0, 0.35, 0], undefined, 8), Y('#8d6330', 0.23, 0.4, 0.86, [0, -0.36, 0], undefined, 8), S('#d9a883', [0, 0.82, 0.03], [0.15, 0.17, 0.15]), S('#e9e2d2', [0, 0.7, 0.12], [0.13, 0.15, 0.08]), Y('#3f6a6a', 0.3, 0.32, 0.05, [0, 0.93, 0], undefined, 9), Y('#3f6a6a', 0.12, 0.18, 0.22, [0, 1.04, 0], undefined, 8), B('#6b4a2e', [0, 0.4, -0.36], [0.62, 0.7, 0.36]), Y('#a55a3a', 0.11, 0.11, 0.7, [0, 0.84, -0.36], [0, 0, 1.57])], arm: arm('#b0803d', '#d9a883', 0.085), leg: null, hand: [Y('#4a3022', 0.03, 0.03, 1.5, [0, 0.1, 0.05]), B('#3b3b3b', [0, 0.78, 0.2], [0.05, 0.05, 0.34])], handGlow: [S('#ffcf70', [0, 0.58, 0.34], [0.09, 0.13, 0.09])], s: 1 },
};
const geo = {}, G = (k, p) => geo[k] ||= merge(p);
const glowMat = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const spiderLegs = (c, odd) => { const o = []; for (const x of [-1, 1]) for (let i = 0; i < 4; i++) if ((i + (x > 0 ? 1 : 0)) % 2 === odd) { const a = (i - 1.5) * 0.52; const ca = Math.cos(a), sa = -Math.sin(a), yaw = Math.atan2(-sa, ca * x); o.push([cyl(0.045, 0.06, 0.6, 5), c, [x * ca * 0.42, 0.62, 0.1 + sa * 0.42], [0, yaw, -0.95]], [cyl(0.015, 0.045, 0.95, 5), c, [x * ca * 0.82, 0.42, 0.1 + sa * 0.82], [0, yaw, 0.42]]); } return o; };

export function make(key, { weapon, tint } = {}) {
  const d = DEF[key], mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 }); if (tint) mat.color.set(tint);
  const root = new T.Group(), body = new T.Group(); root.add(body); body.scale.setScalar(d.s);
  const M = (g, m = mat) => { const x = new T.Mesh(g, m); x.castShadow = m === mat; return x; };
  const r = { root, body, mat, d, key, h: d.s * (d.spider ? 0.9 : 1.95), ph: Math.random() * 6, seed: Math.random() * 9 };
  r.torso = M(G(key + 't', d.torso)); body.add(r.torso);
  if (d.eye) r.torso.add(M(G(key + 'e', d.eye), glowMat));
  if (d.spider) { r.legL = M(G(key + 'l', spiderLegs(d.c, 0))); r.legR = M(G(key + 'r', spiderLegs(d.c, 1))); body.add(r.legL, r.legR); return r; }
  r.torso.position.y = 0.85; const w = 0.3 * (d.wide || 1);
  r.armL = M(G(key + 'a', d.arm)); r.armR = M(G(key + 'a', d.arm)); r.armL.position.set(-w, 0.58, 0); r.armR.position.set(w, 0.58, 0); r.torso.add(r.armL, r.armR);
  r.hand = new T.Group(); r.hand.position.y = d.wide ? -0.76 : -0.62; (d.bow || weapon === 'bow' ? r.armL : r.armR).add(r.hand);
  if (d.leg) { r.legL = M(G(key + 'l', d.leg)); r.legR = M(G(key + 'l', d.leg)); r.legL.position.set(-0.13 * (d.wide || 1), 0.85, 0); r.legR.position.set(0.13 * (d.wide || 1), 0.85, 0); body.add(r.legL, r.legR); }
  if (d.hand) r.hand.add(M(G(key + 'h', d.hand))); if (d.handGlow) r.hand.add(M(G(key + 'hg', d.handGlow), glowMat));
  r.arm = k => { r.hand.clear(); const W = WEAPONS[k]; r.wk = k; r.hand.removeFromParent(); (k === 'bow' ? r.armL : r.armR).add(r.hand); r.hand.add(M(G('w' + k, W.m))); if (W.g) r.hand.add(M(G('wg' + k, W.g), glowMat)); };
  if (d.wpn) r.arm(weapon || d.wpn);
  return r;
}
const ease = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
// mv: 0..1 stride, act: {k, t:0..1}, dead: seconds since death or 0
export function pose(r, dt, { mv = 0, act = null, dead = 0, stun = 0 } = {}, clock = 0) {
  const { d } = r; r.ph += dt * (d.spider ? 15 : 9.5) * mv; const s = Math.sin(r.ph), idle = Math.sin(clock * 2 + r.seed);
  if (d.spider) {
    r.legL.rotation.y = s * 0.28 * mv; r.legR.rotation.y = -s * 0.28 * mv; r.legL.position.y = Math.max(0, Math.cos(r.ph)) * 0.1 * mv; r.legR.position.y = Math.max(0, -Math.cos(r.ph)) * 0.1 * mv;
    r.torso.position.y = idle * 0.02; r.torso.rotation.x = act ? -Math.sin(act.t * Math.PI) * 0.45 : 0;
    if (dead) { const k = Math.min(1, dead * 3); r.body.rotation.z = k * 2.9; r.body.position.y = Math.sin(k * 3) * 0.5 + k * 0.6 * d.s; r.legL.scale.setScalar(1 - k * 0.4); r.legR.scale.setScalar(1 - k * 0.4); } return;
  }
  const t = r.torso; t.position.y = 0.85 + Math.abs(Math.cos(r.ph)) * 0.05 * mv + idle * 0.008 + (d.float ? 0.35 + Math.sin(clock * 2.4 + r.seed) * 0.08 : 0);
  let tx = (d.hunch || 0) + 0.1 * mv, ty = s * 0.1 * mv, tz = 0, aL = -s * 0.75 * mv - 0.12, aR = s * 0.6 * mv - 0.3, hx = 0.15, zL = -0.16, zR = 0.16;
  if (d.hunch) { aL -= 0.8; aR -= 0.8; } if (d.float) { aL = aR = -0.9 + idle * 0.15; }
  const wk = r.wk; if (wk === 'staff') { hx = 0.3 - aR * 0 ; aR = aR * 0.4 - 0.25; hx = -aR; } if (key2h(r)) { hx = -aR; }
  if (act) {
    const u = act.t, w = u < 0.4 ? ease(u / 0.4) : 1 - ease((u - 0.4) / 0.6), f = u < 0.4 ? 0 : ease(Math.min(1, (u - 0.4) / 0.25)), out = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
    if (act.k === 'swing') { const dir = act.f ? -1 : 1; ty = L(-0.9 * w, 1.0 * out, f) * dir; aR = -1.45 * Math.max(w, out * (f > 0 ? 1 : 0)); hx = 1.35 * Math.max(w, f ? out : 0); zR = 0.35; tx += 0.18 * f * out; }
    else if (act.k === 'chop') { aR = L(-2.9 * w, -0.5, f); aL = d.wide ? aR : aL; tx += L(-0.25 * w, 0.4 * out, f); hx = 0.5; }
    else if (act.k === 'shoot') { ty = 0.5 * out * Math.max(w, f); aL = -1.55 * Math.max(w, f ? out : 0); aR = L(-1.5 * w, -1.1 * out, f); zR = -0.4 * w; hx = wk === 'crossbow' ? 1.5 : 1.5; }
    else if (act.k === 'cast') { aR = L(-2.4 * w, -1.5 * out, f); aL = L(-1.2 * w, -1.7 * out, f); tx += L(-0.15 * w, 0.2 * out, f); hx = 0.7; }
    else if (act.k === 'spin') { ty = clock * 22; aR = -1.5; hx = 1.5; aL = -1.2; zR = 0.7; zL = -0.8; }
    else if (act.k === 'raise') { aR = aL = -2.8 * w; tx -= 0.2 * w; }
  }
  if (r.hand.parent === r.armL && !(act && act.k === 'shoot')) hx = 1.2;
  t.rotation.set(tx, ty, tz); r.armL.rotation.set(aL, 0, zL); r.armR.rotation.set(aR, 0, zR); r.hand.rotation.x = hx;
  if (r.legL) { r.legL.rotation.x = s * 0.75 * mv; r.legR.rotation.x = -s * 0.75 * mv; }
  if (stun) t.rotation.z = Math.sin(clock * 18) * 0.06;
  if (dead) { const k = Math.min(1, dead * 2.6), e = k * k; r.body.rotation.x = -e * 1.5; r.body.position.y = e * 0.12; if (d.float) r.body.scale.setScalar(d.s * (1 - k * 0.98) + 0.01); }
}
const key2h = r => ['cultist', 'abbot', 'trader'].includes(r.key);
