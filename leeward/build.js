// A small builder for low-poly models: coloured boxes, roofs, cylinders and sheets merged into one geometry.
import * as T from '../drift/lib/three.min.js';
const col = new T.Color(), v = new T.Vector3();
export class Build {
  constructor() { this.p = []; this.c = []; this.m = new T.Matrix4(); }
  /** Place what follows: position, turn about the vertical, scale. */
  to(x = 0, y = 0, z = 0, turn = 0, s = 1) { this.m.makeRotationY(turn); const e = this.m.elements; for (let i = 0; i < 12; i++) e[i] *= s; this.m.setPosition(x, y, z); return this; }
  tri(a, b, c, k) { col.set(k); for (const q of [a, b, c]) { v.set(q[0], q[1], q[2]).applyMatrix4(this.m); this.p.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); } }
  quad(a, b, c, d, k) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
  box(x, y, z, w, h, d, k, top = k) { // x z centre, y bottom
    const a = x - w / 2, b = x + w / 2, e = y + h, f = z - d / 2, g = z + d / 2;
    this.quad([a, y, g], [b, y, g], [b, e, g], [a, e, g], k); this.quad([b, y, f], [a, y, f], [a, e, f], [b, e, f], k);
    this.quad([b, y, g], [b, y, f], [b, e, f], [b, e, g], k); this.quad([a, y, f], [a, y, g], [a, e, g], [a, e, f], k); this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], top);
    return this;
  }
  gable(x, y, z, w, h, d, k, wall) { // ridge along x
    const a = x - w / 2, b = x + w / 2, f = z - d / 2, g = z + d / 2, o = 0.12, e = y + h;
    this.quad([a - o, y - o * .6, g + o], [b + o, y - o * .6, g + o], [b + o, e, z], [a - o, e, z], k); this.quad([b + o, y - o * .6, f - o], [a - o, y - o * .6, f - o], [a - o, e, z], [b + o, e, z], k);
    this.tri([b, y, g], [b, y, f], [b, e, z], wall); this.tri([a, y, f], [a, y, g], [a, e, z], wall); return this;
  }
  cone(x, y, z, r, h, k, n = 8, r2 = 0) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [x + Math.sin(a) * r, y, z + Math.cos(a) * r], B = [x + Math.sin(b) * r, y, z + Math.cos(b) * r], C = [x + Math.sin(b) * r2, y + h, z + Math.cos(b) * r2], D = [x + Math.sin(a) * r2, y + h, z + Math.cos(a) * r2]; if (r2) { this.quad(A, B, C, D, k); this.tri(D, C, [x, y + h, z], k); } else this.tri(A, B, C, k); }
    return this;
  }
  /** A round pole between two points. */
  pole(a, b, r, k, r2 = r, n = 5) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new T.Vector3(d.y > .9 ? 1 : 0, d.y > .9 ? 0 : 1, 0).cross(d).normalize(), w = new T.Vector3().copy(d).cross(u);
    const at = (p, i, q) => { const t = -i / n * 6.2832, c = Math.cos(t) * q, s = Math.sin(t) * q; return [p[0] + u.x * c + w.x * s, p[1] + u.y * c + w.y * s, p[2] + u.z * c + w.z * s]; };
    for (let i = 0; i < n; i++) this.quad(at(a, i, r), at(b, i, r2), at(b, i + 1, r2), at(a, i + 1, r), k); return this;
  }
  ball(x, y, z, r, k, sy = 1) { const g = new T.IcosahedronGeometry(r, 0).getAttribute('position'); for (let i = 0; i < g.count; i += 3) this.tri(...[0, 1, 2].map(j => [x + g.getX(i + j), y + g.getY(i + j) * sy, z + g.getZ(i + j)]), k); return this; }
  /** A grid of points f(u, v) as a surface, flat or smooth. */
  sheet(f, nu, nv, k) { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = f(i / nu, j / nv), b = f((i + 1) / nu, j / nv), c = f((i + 1) / nu, (j + 1) / nv), d = f(i / nu, (j + 1) / nv), q = typeof k === 'function' ? k((i + .5) / nu, (j + .5) / nv) : k; this.quad(a, b, c, d, q); } return this; }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
}
