// Particles, slashes, shockwaves, danger zones, lightning and ground stains.
import * as T from '../drift/lib/three.min.js';
const col = new T.Color();
function cloud(max, add) {
  const g = new T.BufferGeometry(), P = new Float32Array(max * 3), C = new Float32Array(max * 4), Z = new Float32Array(max);
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('c', new T.BufferAttribute(C, 4)); g.setAttribute('z', new T.BufferAttribute(Z, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, ...(add ? { blending: T.AdditiveBlending } : {}), uniforms: { k: { value: 1 } }, vertexShader: 'attribute vec4 c;attribute float z;uniform float k;varying vec4 v;void main(){v=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=z*k/-p.z;}', fragmentShader: add ? 'varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(v.rgb*(a*a*1.7),a*v.a)*vec4(vec3(v.a),1.);}' : 'varying vec4 v;void main(){vec2 q=abs(gl_PointCoord-.5);if(max(q.x,q.y)>.42)discard;gl_FragColor=v;}' });
  const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = add ? 6 : 1; const L = []; let next = 0;
  return { pts, m, add(o) { if (L.length < max) L.push(o); else L[next++ % max] = o; }, clear() { L.length = 0; }, tick(dt) {
    for (let i = L.length; i--;) { const p = L[i]; if ((p.t += dt) >= p.life) { L[i] = L[L.length - 1]; L.pop(); continue; } p.vy -= (p.g || 0) * dt; const d = Math.exp(-(p.d || 0) * dt); p.vx *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.04 && p.g > 0) { p.y = 0.04; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; } }
    L.forEach((p, i) => { P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; const u = p.t / p.life; C[i * 4] = p.r; C[i * 4 + 1] = p.gr; C[i * 4 + 2] = p.b; C[i * 4 + 3] = add ? (1 - u) * (p.a || 1) : Math.min(1, (1 - u) * 3); Z[i] = p.s * (1 + (p.grow || 0) * u); });
    g.setDrawRange(0, L.length); for (const k of ['position', 'c', 'z']) g.attributes[k].needsUpdate = true; } };
}
export function create(scene) {
  const add = cloud(700, true), sol = cloud(300, false); scene.add(add.pts, sol.pts);
  const flat = new T.PlaneGeometry(2, 2); flat.attributes.position.array.forEach((_, i, a) => { if (i % 3 === 0) { a[i + 2] = -a[i + 1]; a[i + 1] = 0; } }); flat.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; });
  const VS = 'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const mk = (fs, blend = true) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...(blend ? { blending: T.AdditiveBlending } : {}), uniforms: { c: { value: new T.Color() }, t: { value: 0 } }, vertexShader: VS, fragmentShader: 'uniform vec3 c;uniform float t;varying vec2 u;' + fs });
  const SH = { // u: -1..1 on the ground, t: 0..1 progress
    ring: 'void main(){float r=length(u),e=t*.92;float a=smoothstep(e-.28,e,r)*smoothstep(e+.05,e,r)*(1.-t);gl_FragColor=vec4(c*a*1.8,a);}',
    slash: 'void main(){float r=length(u),a=atan(u.x,u.y);float w=2.4*(t*1.5)-1.25;float m=smoothstep(.45,.93,r)*smoothstep(1.,.93,r)*smoothstep(w-1.5,w,a)*smoothstep(w+.08,w,a)*step(abs(a),1.25)*(1.-t*t);gl_FragColor=vec4((c+vec3(.35)*m)*m*1.6,m);}',
    zone: 'void main(){float r=length(u);if(r>1.)discard;float e=smoothstep(.93,.97,r),f=step(r,t)*.42*(.5+.5*r);float a=(e+f+.13)*.8;gl_FragColor=vec4(c*a,a);}',
    aura: 'void main(){float r=length(u),a=atan(u.x,u.y);float m=smoothstep(.62,.8,r)*smoothstep(1.,.82,r)*(.55+.45*sin(a*6.+t*6.));gl_FragColor=vec4(c*m,m);}',
    glow: 'void main(){float a=max(0.,1.-length(u));a*=a;gl_FragColor=vec4(c*a,a);}',
    rain: 'void main(){float r=length(u);if(r>1.)discard;float a=smoothstep(.9,.98,r)*.5+.1;gl_FragColor=vec4(c*a,a);}',
  };
  const pool = {}, live = [], beams = [];
  const get = k => { const p = pool[k] ||= []; const m = p.pop() || new T.Mesh(flat, mk(SH[k])); m.kind = k; m.renderOrder = 3; scene.add(m); return m; };
  const F = {
    add, sol, live,
    put(k, x, z, r, c, { life = 0.35, rot = 0, y = 0.06, follow } = {}) { const m = get(k); m.position.set(x, y, z); m.scale.set(r, 1, r); m.rotation.y = rot; m.material.uniforms.c.value.set(c); m.material.uniforms.t.value = 0; m.life = life; m.age = 0; m.follow = follow; live.push(m); return m; },
    drop(m) { const i = live.indexOf(m); if (i >= 0) { live.splice(i, 1); scene.remove(m); pool[m.kind].push(m); } },
    burst(x, y, z, n, c, { v = 3, up = 2, s = 0.3, life = 0.5, g = 0, d = 2, solid, grow, a, jit = 0.1 } = {}) { col.set(c); if (!solid) col.convertLinearToSRGB(); else col.convertLinearToSRGB().multiplyScalar(0.6); for (let i = 0; i < n; i++) { const q = Math.random() * 6.28, w = v * (0.3 + Math.random() * 0.7); (solid ? sol : add).add({ x: x + (Math.random() - 0.5) * jit * 2, y: y + (Math.random() - 0.5) * jit * 2, z: z + (Math.random() - 0.5) * jit * 2, vx: Math.cos(q) * w, vz: Math.sin(q) * w, vy: up * (0.3 + Math.random() * 0.9), r: col.r, gr: col.g, b: col.b, s: s * (0.6 + Math.random() * 0.7), life: life * (0.6 + Math.random() * 0.7), t: 0, g, d, grow, a }); } },
    bolt(ax, ay, az, bx, by, bz, c = '#9fd8ff') { const n = Math.max(3, Math.hypot(bx - ax, bz - az) * 1.6 | 0); let p = [ax, ay, az]; for (let i = 1; i <= n; i++) { const u = i / n, j = i < n ? 0.35 : 0, q = [ax + (bx - ax) * u + (Math.random() - 0.5) * j * 2, ay + (by - ay) * u + (Math.random() - 0.5) * j, az + (bz - az) * u + (Math.random() - 0.5) * j * 2]; F.beam(p, q, 0.07, c); p = q; } },
    beam(a, b, w, c, life = 0.18) { const m = beams.find(o => !o.visible) || (() => { const o = new T.Mesh(F.bg ||= new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false })); o.renderOrder = 6; scene.add(o); beams.push(o); return o; })(); m.visible = true; m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.up.set(0, 1, 0.01); m.lookAt(b[0], b[1], b[2]); m.scale.set(w, w, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); m.material.color.set(c); m.life = life; m.age = 0; },
    tick(dt) {
      add.tick(dt); sol.tick(dt);
      for (let i = live.length; i--;) { const m = live[i]; m.age += dt; m.material.uniforms.t.value = m.kind === 'aura' ? m.age : Math.min(1, m.age / m.life); if (m.follow) { m.position.x = m.follow.x; m.position.z = m.follow.z; } if (m.age >= m.life) { live.splice(i, 1); scene.remove(m); pool[m.kind].push(m); } }
      for (const m of beams) if (m.visible) { m.age += dt; m.material.opacity = 1 - m.age / m.life; if (m.age >= m.life) m.visible = false; }
    },
    clear() { add.clear(); sol.clear(); while (live.length) F.drop(live[0]); beams.forEach(b => b.visible = false); },
  };
  return F;
}
