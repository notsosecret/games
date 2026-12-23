'use strict';
(() => {
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, n) => ((a % n) + n) % n;

// ---------------------------------------------------------------- constants
const SEG = 200;          // length of one road segment
const ROAD = 1000;        // half the road width
const DRAW = 170;         // segments drawn ahead of the camera
const PZ = 1000;          // distance from the camera to the player's car
const VMAX = 8000;        // top speed in units per second (shown as 280 km/h)
const LAPS = 3;
const CARS = 8;
const CARW = 0.36;        // car width as a share of half the road
const CARL = 420;         // car length
const FOGS = 24;

// ---------------------------------------------------------------- tracks
// Each piece: [segments, curve (- left, + right), climb]
const TRACKS = [
  { id: 'harbour', name: 'Harbour Loop', about: 'Fast sweepers by the sea',
    sky: ['#3f9fd0', '#bfe6ea'], haze: '#bfe3e2', grass: ['#e3c98f', '#dcc085'], road: ['#5d6670', '#59626c'],
    rumble: ['#f6f1e4', '#e2412b'], line: '#f6f1e4', far: '#7fb3bf', near: '#3f8c86', back: 'sea',
    props: ['palm', 'palm', 'bush', 'hut'],
    map: [[90,0,0],[70,3,0],[50,0,18],[80,-4,-10],[60,0,0],[60,5,8],[50,-5,-16],[110,0,0],[90,2.5,24],[60,-6,0],[70,0,-24],[80,-3,0],[60,5.5,12],[90,0,-12],[70,-2,0],[70,4,0],[70,0,0]] },
  { id: 'mesa', name: 'Red Mesa', about: 'Blind crests and long straights',
    sky: ['#e9794a', '#ffd694'], haze: '#fbcf95', grass: ['#c9743f', '#c06b38'], road: ['#6b5650', '#66524c'],
    rumble: ['#ffe9c4', '#7a3324'], line: '#ffe9c4', far: '#d08056', near: '#9c4a30', back: 'mesa',
    props: ['cactus', 'rock', 'cactus', 'scrub'],
    map: [[120,0,30],[60,4,-34],[70,0,40],[60,-5,-20],[90,0,-16],[70,6,26],[50,-6,-10],[120,0,44],[80,3,-50],[60,0,20],[70,-6.5,0],[90,0,-34],[60,5,30],[50,-3,-26],[110,0,0]] },
  { id: 'frost', name: 'Frostline', about: 'Tight mountain turns at night',
    sky: ['#0c1b3a', '#4b6a94'], haze: '#59779c', grass: ['#c3d5e6', '#b8ccdf'], road: ['#3d4759', '#394355'],
    rumble: ['#ffc53d', '#25304a'], line: '#ffc53d', far: '#38547f', near: '#22385c', back: 'peaks',
    props: ['pine', 'pine', 'pine', 'snowrock'],
    map: [[80,0,10],[60,5,24],[50,-6,20],[60,6.5,10],[70,0,-30],[60,-6,-24],[60,6,16],[90,0,20],[70,-4,-36],[50,6.5,0],[50,-6.5,14],[80,0,-10],[60,-5,30],[70,5,-24],[60,-3,-20],[80,0,0]] },
];
const RIVALS = [['#2f6fb5','#f6f1e4'],['#f0a51e','#10262b'],['#2f9a63','#f6f1e4'],['#ece7da','#e2412b'],['#7a4b9c','#ffc53d'],['#2b2f38','#ffc53d'],['#58b9c4','#10262b']];
const NAMES = ['Blue', 'Amber', 'Green', 'White', 'Violet', 'Black', 'Teal'];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], t)))})`; };

function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

function buildTrack(def, no) {
  const segs = [], rand = rng(991 + no * 77);
  let y = 0;
  for (const [n, curve, climb] of def.map) {
    const y0 = y, y1 = y + climb * SEG * 0.32;
    for (let i = 0; i < n; i++) {
      const t = i / n, e = 0.28;
      const bend = Math.sin(clamp(Math.min(t, 1 - t) / e, 0, 1) * Math.PI / 2);
      const a = lerp(y0, y1, (1 - Math.cos(t * Math.PI)) / 2);
      const b = lerp(y0, y1, (1 - Math.cos((i + 1) / n * Math.PI)) / 2);
      segs.push({ curve: curve * bend, y1: a, y2: b, props: [], cars: [], big: curve, k: i });
    }
    y = y1;
  }
  // Bring the end of the lap back to the starting height.
  const N = segs.length;
  segs.forEach((s, i) => { s.y1 -= y * i / N; s.y2 -= y * (i + 1) / N; s.i = i; s.odd = Math.floor(i / 3) % 2; });
  for (let i = 0; i < N; i++) {
    const s = segs[i];
    if (i > 6 && i % 4 === 0) for (const side of [-1, 1]) if (rand() < 0.62)
      s.props.push({ kind: def.props[Math.floor(rand() * def.props.length)], x: side * (1.55 + rand() * rand() * 4), solid: true });
    if (s.big && Math.abs(s.big) >= 4 && s.k % 9 === 4 && s.k < 42)
      s.props.push({ kind: s.big > 0 ? 'arrowR' : 'arrowL', x: s.big > 0 ? -1.32 : 1.32, solid: false });
    if (i % 173 === 90) s.props.push({ kind: 'board' + (i % 2), x: (i % 346 === 90 ? 1 : -1) * 1.75, solid: true });
  }
  segs[0].gate = true;
  const fog = [];
  for (let f = 0; f <= FOGS; f++) {
    const t = f / FOGS;
    fog.push({ grass: def.grass.map(c => mix(c, def.haze, t)), road: def.road.map(c => mix(c, def.haze, t)),
      rumble: def.rumble.map(c => mix(c, def.haze, t)), line: mix(def.line, def.haze, t) });
  }
  return { def, no, segs, N, len: N * SEG, fog };
}

// ---------------------------------------------------------------- painted sprites
function paint(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round'; fn(g, w, h); return c;
}
function poly(g, col, pts) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
function rr(g, col, x, y, w, h, r) { g.fillStyle = col; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); }
function blob(g, col, x, y, rx, ry = rx) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }

// Rear view of a car on a 240 x 160 sheet. turn runs from -2 to 2.
function carSprite(col, accent, turn) {
  const dark = mix(col, '#0a1216', 0.42), light = mix(col, '#ffffff', 0.3);
  return paint(480, 320, g => {
    g.scale(2, 2);
    blob(g, '#0006', 120, 146, 108, 11);
    const s = turn * 5, top = turn * 9;
    for (const x of [24, 178]) { rr(g, '#14181c', x + turn * 2, 94, 38, 54, 9); rr(g, '#2b3238', x + 5 + turn * 2, 98, 28, 5, 2); }
    poly(g, '#171d21', [42 + s, 110, 198 + s, 110, 190, 140, 50, 140]);
    // cabin
    poly(g, dark, [62 + s, 66, 78 + top, 28, 162 + top, 28, 178 + s, 66]);
    poly(g, '#12222a', [71 + s, 63, 83 + top, 33, 157 + top, 33, 169 + s, 63]);
    poly(g, '#7fa5b066', [88 + s, 63, 100 + top, 33, 118 + top, 33, 106 + s, 63]);
    rr(g, light, 80 + top, 24, 80, 7, 3);
    poly(g, accent, [108 + top, 24, 132 + top, 24, 132 + top, 31, 108 + top, 31]);
    // body
    const body = g.createLinearGradient(0, 60, 0, 124); body.addColorStop(0, light); body.addColorStop(0.3, col); body.addColorStop(1, dark);
    g.fillStyle = body; g.beginPath(); g.moveTo(18 + s, 86); g.quadraticCurveTo(26 + s, 64, 58 + s, 62); g.lineTo(182 + s, 62);
    g.quadraticCurveTo(214 + s, 64, 222 + s, 86); g.lineTo(218 + s, 122); g.lineTo(22 + s, 122); g.closePath(); g.fill();
    poly(g, accent, [104 + s, 62, 136 + s, 62, 138 + s, 84, 102 + s, 84]);
    // spoiler
    rr(g, '#10181c', 60 + s, 50, 9, 18, 2); rr(g, '#10181c', 171 + s, 50, 9, 18, 2); rr(g, dark, 34 + s * 1.3, 44, 172, 10, 4); rr(g, light, 38 + s * 1.3, 44, 164, 3, 1);
    // lights, plate, pipes
    rr(g, '#10181c', 30 + s, 84, 180, 18, 7);
    for (const x of [35, 163]) { rr(g, '#ff3a2a', x + s, 87, 42, 11, 4); rr(g, '#ffb09a', x + 5 + s, 89, 32, 3, 1); }
    rr(g, '#f6f1e4', 102 + s, 104, 36, 13, 2); rr(g, '#10262b', 108 + s, 108, 24, 5, 1);
    for (const x of [74, 166]) { blob(g, '#9aa5aa', x + s * 0.6, 128, 8, 6); blob(g, '#050809', x + s * 0.6, 128, 5, 4); }
  });
}

const PROPS = {
  palm: [900, 1500, paint(240, 400, g => {
    g.strokeStyle = '#8a6239'; g.lineWidth = 15; g.beginPath(); g.moveTo(112, 398); g.quadraticCurveTo(108, 230, 132, 118); g.stroke();
    g.strokeStyle = '#a67b4a'; g.lineWidth = 5; g.beginPath(); g.moveTo(109, 396); g.quadraticCurveTo(105, 230, 129, 120); g.stroke();
    const leaf = (a, l, c) => { g.save(); g.translate(132, 116); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -36, l, 24); g.quadraticCurveTo(l * 0.45, 2, 0, 12); g.fill(); g.restore(); };
    [[-2.7, 104], [-0.4, 104], [2.6, 98], [0.5, 100]].forEach(([a, l]) => leaf(a, l, '#1f6b4b'));
    [[-2.2, 100], [-1.3, 96], [-0.9, 104], [3, 112], [0, 108]].forEach(([a, l]) => leaf(a, l, '#2f8f5b'));
    blob(g, '#6e4a28', 126, 124, 9); blob(g, '#7d5630', 142, 126, 9);
  })],
  bush: [620, 330, paint(200, 106, g => { blob(g, '#0003', 100, 98, 92, 8); blob(g, '#2b7a55', 58, 66, 46, 36); blob(g, '#2b7a55', 142, 68, 46, 34); blob(g, '#38966a', 100, 52, 54, 44); blob(g, '#54b384', 86, 36, 26, 16); blob(g, '#ff7d6b', 120, 40, 6); blob(g, '#ff7d6b', 60, 58, 6); blob(g, '#ff7d6b', 148, 66, 6); })],
  hut: [1100, 900, paint(264, 216, g => { blob(g, '#0003', 132, 208, 120, 8); rr(g, '#f6f1e4', 44, 92, 176, 116, 3); rr(g, '#d8cfb8', 44, 92, 34, 116, 3); rr(g, '#2f7f95', 110, 124, 88, 46, 3); rr(g, '#173d4a', 116, 130, 76, 34, 2); poly(g, '#e2412b', [20, 98, 60, 40, 204, 40, 244, 98]); for (let i = 0; i < 4; i++) poly(g, '#f6f1e4', [66 + i * 40 - i * 2, 40, 82 + i * 38, 40, 76 + i * 50, 98, 48 + i * 50, 98]); })],
  cactus: [520, 900, paint(156, 270, g => { blob(g, '#0003', 78, 264, 50, 6); g.strokeStyle = '#3f7550'; g.lineWidth = 36; g.beginPath(); g.moveTo(78, 256); g.lineTo(78, 30); g.stroke(); g.lineWidth = 24; g.beginPath(); g.moveTo(78, 168); g.lineTo(26, 158); g.lineTo(26, 96); g.moveTo(78, 130); g.lineTo(130, 122); g.lineTo(130, 66); g.stroke(); g.strokeStyle = '#64a070'; g.lineWidth = 5; g.beginPath(); g.moveTo(70, 250); g.lineTo(70, 32); g.moveTo(20, 150); g.lineTo(20, 98); g.moveTo(124, 114); g.lineTo(124, 68); g.stroke(); })],
  rock: [900, 560, paint(216, 134, g => { blob(g, '#0003', 108, 126, 102, 8); poly(g, '#8c4630', [8, 128, 30, 60, 78, 18, 130, 10, 184, 56, 208, 128]); poly(g, '#b3603f', [30, 60, 78, 18, 130, 10, 112, 58, 60, 78]); poly(g, '#743724', [130, 10, 184, 56, 208, 128, 136, 128, 112, 58]); })],
  scrub: [420, 220, paint(126, 66, g => { g.strokeStyle = '#7d6a35'; g.lineWidth = 5; for (let i = 0; i < 13; i++) { g.beginPath(); g.moveTo(63, 64); g.quadraticCurveTo(63 + (i - 6) * 5, 34, 63 + (i - 6) * 9, 10 + Math.abs(i - 6) * 5); g.stroke(); } })],
  pine: [820, 1500, paint(200, 366, g => { blob(g, '#0003', 100, 358, 60, 7); rr(g, '#4a3830', 88, 300, 24, 60, 3); for (const [y, w] of [[210, 92], [130, 74], [56, 54]]) { poly(g, '#1d4a4c', [100, y - 56, 100 + w, y + 104, 100 - w, y + 104]); poly(g, '#153a3f', [100, y - 56, 100 + w, y + 104, 112, y + 104]); poly(g, '#e6eff7', [100, y - 56, 100 + w * 0.42, y + 12, 100 + w * 0.15, y + 2, 100 - w * 0.1, y + 20, 100 - w * 0.42, y + 12]); } })],
  snowrock: [760, 420, paint(200, 110, g => { blob(g, '#0003', 100, 103, 94, 7); poly(g, '#4d5d78', [6, 106, 36, 40, 92, 12, 154, 30, 194, 106]); poly(g, '#f2f7fb', [24, 66, 36, 40, 92, 12, 154, 30, 172, 64, 130, 48, 104, 62, 70, 46]); })],
};
const arrow = dir => paint(200, 180, g => {
  rr(g, '#2d3438', 40, 100, 10, 80, 2); rr(g, '#2d3438', 150, 100, 10, 80, 2); rr(g, '#10262b', 4, 6, 192, 104, 10); rr(g, '#ffc53d', 11, 13, 178, 90, 6);
  g.strokeStyle = '#10262b'; g.lineWidth = 19; g.lineCap = 'butt'; g.lineJoin = 'miter';
  for (const o of [-40, 6, 52]) { const x = 94 + o * dir; g.beginPath(); g.moveTo(x - 14 * dir, 25); g.lineTo(x + 14 * dir, 58); g.lineTo(x - 14 * dir, 91); g.stroke(); }
});
PROPS.arrowR = [420, 380, arrow(1)]; PROPS.arrowL = [420, 380, arrow(-1)];
const board = (bg, fg, text, sub) => paint(400, 250, g => {
  for (const x of [70, 316]) rr(g, '#3c464b', x, 130, 14, 120, 2);
  rr(g, '#10262b', 0, 0, 400, 156, 8); rr(g, bg, 8, 8, 384, 140, 4); g.fillStyle = fg; g.textAlign = 'center';
  g.font = 'italic 800 74px Barlow,"Arial Narrow",sans-serif'; g.fillText(text, 200, 84, 360); g.font = '600 32px Barlow,"Arial Narrow",sans-serif'; g.fillText(sub, 200, 126, 360);
});
let GATE;
function paintSigns() {
  PROPS.board0 = [1300, 812, board('#e2412b', '#f6f1e4', 'GRIP CO.', 'Tyres that hold on')];
  PROPS.board1 = [1300, 812, board('#f6f1e4', '#10262b', 'PIT STOP CAFE', 'Coffee in 2.4 seconds')];
  GATE = paint(800, 360, g => {
    for (const x of [8, 764]) { rr(g, '#2a3a40', x, 40, 28, 320, 3); rr(g, '#4a5d64', x + 4, 40, 7, 320, 2); }
    rr(g, '#10262b', 0, 10, 800, 104, 8);
    for (let i = 0; i < 40; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { g.fillStyle = '#f6f1e4'; g.fillRect(i * 20, 78 + j * 18, 20, 18); }
    g.fillStyle = '#f6f1e4'; g.font = 'italic 800 58px Barlow,"Arial Narrow",sans-serif'; g.textAlign = 'center'; g.fillText('SWITCHBACK', 400, 66);
  });
}
paintSigns();

const TURNS = [-2, -1, 0, 1, 2];
const sheet = (a, b) => TURNS.map(t => carSprite(a, b, t));
const PLAYER_ART = sheet('#e2412b', '#f6f1e4');
const RIVAL_ART = RIVALS.map(([a, b]) => sheet(a, b));

// Backdrop strips, tiled horizontally. The bottom edge sits on the horizon.
const BW = 1600, BH = 320;
function backdrops(def, no) {
  const r = rng(4242 + no);
  const ridge = (base, amp, step, f) => { // seamless jagged or rounded skyline
    const n = BW / step, p = []; for (let i = 0; i < n; i++) p.push(base + amp * f(i, r())); p.push(p[0]); return p.map((h, i) => [i * step, BH - h]);
  };
  const fill = (g, col, pts) => poly(g, col, [0, BH, ...pts.flat(), BW, BH]);
  const far = paint(BW, BH, g => {
    if (def.back === 'sea') {
      fill(g, def.far, ridge(26, 60, 80, (i, v) => v));
      const s = g.createLinearGradient(0, BH - 30, 0, BH); s.addColorStop(0, '#3a93ab'); s.addColorStop(1, '#8fd0d4'); g.fillStyle = s; g.fillRect(0, BH - 30, BW, 30);
      g.fillStyle = '#ffffff70'; for (let i = 0; i < 60; i++) g.fillRect(r() * (BW - 40), BH - 27 + r() * 24, 10 + r() * 30, 1.5);
      for (const x of [260, 820, 1310]) { poly(g, '#f6f1e4', [x, BH - 62, x + 24, BH - 26, x, BH - 26]); poly(g, '#e2412b', [x - 3, BH - 54, x - 3, BH - 26, x - 20, BH - 26]); poly(g, '#10262b', [x - 24, BH - 24, x + 28, BH - 24, x + 18, BH - 15, x - 16, BH - 15]); }
    } else if (def.back === 'mesa') {
      for (let i = 0; i < 9; i++) { const x = 40 + i * 172 + r() * 30, w = 60 + r() * 70, h = 50 + r() * 70; poly(g, def.far, [x - 18, BH, x, BH - h, x + w, BH - h, x + w + 22, BH]); poly(g, mix(def.far, '#5a2418', 0.18), [x + w * 0.6, BH, x + w * 0.66, BH - h, x + w, BH - h, x + w + 22, BH]); }
    } else {
      const p = ridge(50, 130, 50, (i, v) => (i % 2 ? 0.55 + v * 0.45 : v * 0.4)); fill(g, def.far, p);
      for (let i = 1; i < p.length - 1; i += 2) { const [x, y] = p[i]; const at = (q, t) => [lerp(x, q[0], t), lerp(y, q[1], t)]; poly(g, '#a9c0dc', [x, y, ...at(p[i + 1], 0.42), x + 5, y + 20, x - 4, y + 32, ...at(p[i - 1], 0.42)]); }
    }
  });
  const near = paint(BW, BH, g => {
    if (def.back === 'sea') {
      const p = []; for (let x = 0; x <= BW; x += 20) p.push([x, BH - Math.max(0, 34 * Math.sin(x / BW * Math.PI * 6) + 12 * Math.sin(x / BW * Math.PI * 14))]); fill(g, def.near, p);
      p.forEach(([x, y], i) => { if (y < BH - 16 && i % 2) { rr(g, i % 4 === 1 ? '#f6f1e4' : '#f3d9b0', x, y - 7, 15, 13, 1); poly(g, '#d9634a', [x - 2, y - 7, x + 7, y - 13, x + 17, y - 7]); } });
    } else if (def.back === 'mesa') {
      for (let i = 0; i < 5; i++) { const x = 60 + i * 310 + r() * 80, w = 90 + r() * 110, h = 60 + r() * 90; poly(g, def.near, [x - 40, BH, x - 6, BH - h * 0.45, x, BH - h, x + w, BH - h, x + w + 8, BH - h * 0.4, x + w + 46, BH]); g.fillStyle = '#ffffff1c'; g.fillRect(x + 1, BH - h * 0.82, w - 1, 6); g.fillRect(x, BH - h * 0.6, w + 2, 4); }
    } else {
      fill(g, def.near, ridge(22, 40, 20, (i, v) => (i % 2 ? 0.6 + v * 0.4 : v * 0.5)));
      g.fillStyle = '#ffd98a'; for (let i = 0; i < 26; i++) g.fillRect(r() * BW, BH - 3 - r() * 16, 3, 3);
    }
  });
  return { far, near };
}

// ---------------------------------------------------------------- view
const cv = $('view'), g = cv.getContext('2d', { alpha: false });
let W = 0, H = 0, dpr = 1, quality = 1, cx, hy, F, camH, sky, stars = [];
function resize() {
  const r = document.body.getBoundingClientRect(); W = r.width; H = r.height;
  dpr = Math.min(window.devicePixelRatio || 1, 2) * quality;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const tall = H > W, half = tall ? W * 0.7 : Math.min(W * 0.36, H * 0.74), drop = tall ? H * 0.3 : H * 0.42;
  cx = W / 2; hy = H * (tall ? 0.33 : 0.41); F = half * PZ / ROAD; camH = ROAD * drop / half; sky = null;
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));

const P = Array.from({ length: DRAW }, () => ({}));
let backs = {}, track, cars = [], me, fx = [], shake = 0, scrollX = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function groundY(z) { const s = track.segs[mod(Math.floor(z / SEG), track.N)]; return lerp(s.y1, s.y2, mod(z, SEG) / SEG); }

function quad(col, x1, y1, w1, x2, y2, w2) { g.fillStyle = col; g.beginPath(); g.moveTo(x1 - w1, y1); g.lineTo(x1 + w1, y1); g.lineTo(x2 + w2, y2); g.lineTo(x2 - w2, y2); g.fill(); }

function draw(now) {
  const def = track.def, cam = me.d - PZ, first = Math.floor(cam / SEG), part = mod(cam, SEG);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (shake > 0.3 && !calm) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  if (!sky) { sky = g.createLinearGradient(0, 0, 0, hy); sky.addColorStop(0, def.sky[0]); sky.addColorStop(1, def.sky[1]); const r = rng(7); stars = Array.from({ length: 70 }, () => [r(), r() * 0.8, 0.6 + r() * 1.2]); }
  g.fillStyle = sky; g.fillRect(-20, -20, W + 40, hy + 22);
  const orb = Math.min(W, H) * 0.075;
  if (def.back === 'peaks') { g.fillStyle = '#e8f0ff'; for (const [x, y, s] of stars) g.fillRect(x * W, y * hy, s, s); blob(g, '#f2ecd8', W * 0.76, hy * 0.5, orb * 0.8); blob(g, mix(def.sky[0], def.sky[1], 0.42), W * 0.76 - orb * 0.35, hy * 0.5 - orb * 0.12, orb * 0.68); }
  else { blob(g, def.back === 'mesa' ? '#fff0c0' : '#fff6d8', W * 0.7, hy * (def.back === 'mesa' ? 0.72 : 0.48), orb); }
  const back = backs[def.id] || (backs[def.id] = backdrops(def, track.no)), bs = Math.max(0.75, hy / 330);
  for (const [im, k] of [[back.far, 0.35], [back.near, 0.8]]) { const w = BW * bs; for (let x = -mod(scrollX * k, w); x < W + 20; x += w) g.drawImage(im, x, hy - BH * bs + 1, w, BH * bs); }
  g.fillStyle = track.fog[FOGS].grass[0]; g.fillRect(-20, hy, W + 40, H - hy + 20);

  const camY = groundY(me.d) + camH, camX = me.x * ROAD, seg = i => track.segs[mod(first + i, track.N)];
  const lead = Math.floor((part + PZ) / SEG);
  let x = 0, dx = 0;
  for (let i = 0; i < lead; i++) { x += dx; dx += seg(i).curve; }
  x = -x; dx = 0;
  let top = H + 20;
  for (let n = 0; n < DRAW; n++) {
    const s = seg(n), p = P[n], z1 = Math.max(n * SEG - part, 60), z2 = (n + 1) * SEG - part;
    p.s = s; p.x1 = x; p.x2 = x + dx; x += dx; dx += s.curve; p.clip = top; p.z0 = n * SEG - part;
    if (z2 < 200) { p.hide = true; continue; }
    p.hide = false;
    const k1 = F / z1, k2 = F / z2;
    const sx1 = cx + (p.x1 - camX) * k1, sx2 = cx + (p.x2 - camX) * k2;
    // Whole device pixels, so neighbouring segments meet without a hairline.
    const sy1 = Math.round((hy + (camY - s.y1) * k1) * dpr) / dpr, sy2 = Math.round((hy + (camY - s.y2) * k2) * dpr) / dpr;
    if (sy2 >= sy1 || sy2 >= top) continue;
    const far = n / DRAW, f = track.fog[Math.min(FOGS, Math.round(far * far * FOGS * 1.02))], w1 = ROAD * k1, w2 = ROAD * k2, o = s.odd, a = sy1;
    g.fillStyle = f.grass[o]; g.fillRect(-20, sy2, W + 40, Math.min(a, top) - sy2);
    quad(f.rumble[o], sx1, a, w1 * 1.13, sx2, sy2, w2 * 1.13);
    quad(f.road[o], sx1, a, w1, sx2, sy2, w2);
    if (s.i === 0 || s.i === track.N - 1) { // chequered line
      for (let c = 0; c < 12; c++) { g.fillStyle = (c + s.i) % 2 ? '#10262b' : '#f6f1e4'; const u = c / 6 - 1, v = (c + 1) / 6 - 1; g.beginPath(); g.moveTo(sx1 + u * w1, a); g.lineTo(sx1 + v * w1, a); g.lineTo(sx2 + v * w2, sy2); g.lineTo(sx2 + u * w2, sy2); g.fill(); }
    } else if (far < 0.75) {
      for (const e of [-0.94, 0.94]) quad(f.line, sx1 + e * w1, a, w1 * 0.013, sx2 + e * w2, sy2, w2 * 0.013);
      if (o) for (const e of [-1 / 3, 1 / 3]) quad(f.line, sx1 + e * w1, a, w1 * 0.012, sx2 + e * w2, sy2, w2 * 0.012);
    }
    top = sy2;
  }

  for (const s of track.segs) if (s.cars.length) s.cars.length = 0;
  for (const c of cars) if (c !== me) track.segs[mod(Math.floor(c.d / SEG), track.N)].cars.push(c);
  for (let n = DRAW - 1; n >= 0; n--) {
    const p = P[n], s = p.s;
    if (!p.hide) {
      const alpha = clamp((DRAW - n) / 22, 0, 1);
      if (s.gate && p.z0 > 120) sprite(GATE, p, 0, 0, 2500, 1125, alpha, camX, camY);
      for (const q of s.props) { const a = PROPS[q.kind]; if (p.z0 > 120) sprite(a[2], p, 0, q.x, a[0], a[1], alpha, camX, camY); }
      for (const c of s.cars) if (n !== lead || mod(c.d, SEG) >= mod(me.d, SEG)) drawRival(c, p, alpha, camX, camY);
    }
    if (n === lead) { // the player, then any rival just behind in the same segment
      drawMe(now);
      for (const c of s.cars) if (mod(c.d, SEG) < mod(me.d, SEG)) drawRival(c, p, 1, camX, camY);
    }
  }
  drawFx();
  if (me.boosting && !calm) { g.strokeStyle = '#ffffff66'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, r = Math.max(W, H) * (0.36 + Math.random() * 0.2), c = Math.cos(a), t = Math.sin(a); g.moveTo(cx + c * r, hy + 40 + t * r); g.lineTo(cx + c * (r + 70), hy + 40 + t * (r + 70)); } g.stroke(); }
}
function drawRival(c, p, alpha, camX, camY) {
  const t = mod(c.d, SEG) / SEG, z = p.z0 + t * SEG; if (z < 380) return;
  const curve = p.s.curve, off = (c.x - me.x) / Math.max(1, z / PZ);
  const i = clamp(Math.round(curve / 3.5 - off * 0.9), -2, 2) + 2;
  sprite(RIVAL_ART[c.art][i], p, t, c.x, 430, 287, alpha * clamp((z - 380) / 250, 0, 1), camX, camY);
}
function sprite(im, p, t, off, w, h, alpha, camX, camY) {
  const z = p.z0 + t * SEG, k = F / z, sw = w * k; if (sw < 1.5) return;
  const sx = cx + (lerp(p.x1, p.x2, t) + off * ROAD - camX) * k, sy = hy + (camY - lerp(p.s.y1, p.s.y2, t)) * k, sh = h * k;
  if (sx + sw / 2 < 0 || sx - sw / 2 > W || sy - sh > H) return;
  const vis = clamp((p.clip + 1 - (sy - sh)) / sh, 0, 1); if (vis <= 0) return; // hidden behind a crest
  g.globalAlpha = alpha; g.drawImage(im, 0, 0, im.width, im.height * vis, sx - sw / 2, sy - sh, sw, sh * vis); g.globalAlpha = 1;
}
function drawMe(now) {
  const k = F / PZ, w = 430 * k, h = 287 * k, y = hy + camH * k;
  const rough = me.off ? 5 : 1, bob = calm ? 0 : Math.sin(now / 28) * rough * me.v / VMAX * 0.8;
  const i = clamp(Math.round(me.lean * 2), -2, 2) + 2;
  g.save(); g.translate(cx, y + bob); if (me.spin > 0) g.rotate(Math.sin(me.spin * 14) * 0.16 * me.spin); else g.rotate(me.lean * 0.025);
  if (me.boosting) for (const s of [-1, 1]) { const l = h * (0.3 + Math.random() * 0.25); blob(g, '#ff8a2a', s * w * 0.19, -h * 0.17 + l * 0.35, w * 0.045, l * 0.5); blob(g, '#fff1b8', s * w * 0.19, -h * 0.19 + l * 0.2, w * 0.026, l * 0.3); }
  g.drawImage(PLAYER_ART[i], -w / 2, -h, w, h);
  if (me.braking) { g.fillStyle = '#ff5a3c88'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * w * 0.27, -h * 0.42, w * 0.1, 0, 7); g.fill(); } }
  g.restore();
}
function spray(kind, n) {
  const k = F / PZ, y = hy + camH * k, w = 200 * k;
  for (let i = 0; i < n && fx.length < 90; i++) {
    const s = Math.random() < 0.5 ? -1 : 1;
    fx.push(kind === 'spark' ? { x: cx + s * w * Math.random(), y: y - w * 0.4, vx: s * (60 + Math.random() * 260), vy: -80 - Math.random() * 180, r: 2, t: 0.4, c: '#ffd66b', gr: 700 }
      : { x: cx + s * w * 0.72, y: y - 4, vx: s * 40 - me.steer * 60, vy: -20 - Math.random() * 50, r: 5 + Math.random() * 7, t: 0.45, c: kind, gr: 0 });
  }
}
function drawFx() { for (const p of fx) { g.globalAlpha = clamp(p.t * 1.6, 0, 0.8); blob(g, p.c, p.x, p.y, p.r); } g.globalAlpha = 1; }

// ---------------------------------------------------------------- race
const input = { left: 0, right: 0, brake: 0, boost: 0, pad: 0 };
let screen = 'menu', clock = 0, count = 0, picked = 0, lastLit = -1, demo = true;

function setup(no, isDemo) {
  track = buildTrack(TRACKS[no], no); sky = null; fx = []; shake = 0; clock = 0; demo = isDemo; lastLit = -1; count = isDemo ? 0 : 3.6;
  cars = [];
  for (let i = 0; i < CARS; i++) {
    const last = i === CARS - 1;
    cars.push({ art: i, d: -(i + 1) * 330 + 100, x: i % 2 ? 0.45 : -0.45, v: isDemo ? VMAX * 0.7 : 0, lane: i % 2 ? 0.45 : -0.45, skill: 1.0 - i * 0.012, think: i * 0.13, done: 0 });
    if (last) { me = cars[i]; Object.assign(me, { steer: 0, lean: 0, boost: 0.15, boosting: false, spin: 0, lapStart: 0, best: 0, lap: 1, off: false, braking: false, draft: 0, hit: 0 }); }
  }
}

function driveAI(c, dt) {
  const s = track.segs[mod(Math.floor((c.d + 1200) / SEG), track.N)], bend = Math.abs(s.curve);
  let want = VMAX * c.skill * (1 - Math.max(0, bend - 2.5) * 0.014);
  if (!demo && c !== me) { const gap = c.d - me.d; want *= gap > 5000 ? 0.955 : gap < -1500 ? 1.05 : 1; }
  if ((c.think -= dt) < 0) { c.think = 0.7 + Math.random() * 1.3; if (Math.random() < 0.5) c.lane = clamp(Math.sign(s.curve) * Math.min(bend, 4) * 0.13 + (Math.random() - 0.5) * 0.9, -0.68, 0.68); }
  for (const o of cars) if (o !== c) {
    const gap = o.d - c.d;
    if (gap > 0 && gap < 1700 && Math.abs(o.x - c.x) < CARW * 1.15 && o.v < c.v + 150) {
      c.lane = clamp(o.x + (o.x > 0 ? -1 : 1) * CARW * 1.6, -0.75, 0.75); if (gap < CARL * 1.35) want = Math.min(want, o.v * 0.97);
    }
  }
  c.v += clamp(want - c.v, -6500 * dt, 3100 * (1.12 - 0.75 * c.v / VMAX) * dt);
  c.x += clamp(c.lane - c.x, -0.75 * dt, 0.75 * dt) * clamp(c.v / 3000, 0, 1);
  c.d += Math.max(0, c.v) * dt;
}

function driveMe(dt) {
  const s = track.segs[mod(Math.floor(me.d / SEG), track.N)], sp = me.v / VMAX;
  const aim = clamp(input.right - input.left + input.pad + (tilting() ? Tilt.value : 0), -1, 1);
  me.steer += (aim - me.steer) * Math.min(1, dt * (aim ? 9 : 13));
  me.lean += (clamp(me.steer * 0.8 + s.curve * 0.045, -1, 1) - me.lean) * Math.min(1, dt * 9);
  const slide = Math.min(1, sp * 1.7);
  me.x += me.steer * 2.35 * slide * dt;
  me.x -= s.curve * 0.29 * sp * sp * dt;
  me.x = clamp(me.x, -2.5, 2.5);
  me.off = Math.abs(me.x) > 1.08;
  // slipstream
  me.draft = 0;
  for (const c of cars) if (c !== me) { const gap = c.d - me.d; if (gap > CARL && gap < 3200 && Math.abs(c.x - me.x) < 0.3) me.draft = 1; }
  if (me.spin > 0) me.spin -= dt;
  if (!me.off && !me.boosting) me.boost = Math.min(1, me.boost + dt * sp * (me.draft ? 0.16 : 0.05));
  if (input.boost && me.boost > (me.boosting ? 0.005 : 0.12) && !me.off && me.spin <= 0) { if (!me.boosting) sfx.whoosh(); me.boosting = true; me.boost = Math.max(0, me.boost - dt * 0.42); } else me.boosting = false;
  me.braking = !!input.brake;
  let limit = VMAX * (me.boosting ? 1.2 : me.draft ? 1.04 : 1);
  if (me.off) limit = VMAX * 0.42;
  if (me.braking) me.v -= 7000 * dt;
  else if (me.v < limit) me.v = Math.min(limit, me.v + (me.boosting ? 4200 : 2900 * (1.1 - 0.75 * sp)) * dt);
  else me.v = Math.max(limit, me.v - (me.off ? 6500 : 1400) * dt);
  me.v = Math.max(0, me.v);
  me.d += me.v * dt;
  if (me.off && me.v > 1200 && Math.random() < dt * 40) spray(track.def.grass[0], 1);
  // contact with rivals
  me.hit -= dt;
  for (const c of cars) if (c !== me) {
    const gap = c.d - me.d, side = me.x - c.x;
    if (Math.abs(gap) < CARL && Math.abs(side) < CARW) {
      if (Math.abs(side) > CARW * 0.62) { const push = (CARW - Math.abs(side)) * (Math.sign(side) || 1); me.x += push * 0.6; c.x -= push * 0.4; }
      else if (gap > 0 && me.v > c.v) { me.v = c.v * 0.86; c.v += 250; me.d = Math.min(me.d, c.d - CARL); }
      else if (gap <= 0 && c.v > me.v) { c.v = me.v * 0.9; me.v += 200; c.lane = clamp(c.x + (c.x > 0 ? -0.6 : 0.6), -0.7, 0.7); }
      if (me.hit <= 0) { me.hit = 0.35; shake = 9; spray('spark', 9); sfx.bump(0.5); }
    }
  }
  // roadside objects
  if (me.off && me.v > 1800) for (const q of track.segs[mod(Math.floor(me.d / SEG), track.N)].props) {
    const w = PROPS[q.kind][0] / ROAD * (q.kind === 'palm' || q.kind === 'pine' || q.kind === 'cactus' ? 0.12 : 0.36);
    if (q.solid && Math.abs(q.x - me.x) < w + CARW * 0.45) { me.v = 900; me.spin = 0.8; me.boosting = false; shake = 18; me.x -= Math.sign(me.x) * 0.3; spray('spark', 16); sfx.bump(1); break; }
  }
}

function step(dt) {
  if (count > 0) {
    count -= dt; const lit = clamp(Math.floor(3.3 - count), 0, 3);
    if (lit !== lastLit && lit > 0 && count > 0) { lastLit = lit; sfx.beep(440, 0.16); }
    [...$('lights').children].forEach((e, i) => e.classList.toggle('lit', i < lit)); $('lights').className = 'on';
    if (count <= 0) { $('lights').className = 'on gone'; sfx.beep(880, 0.5); setTimeout(() => { $('lights').className = ''; }, 800); }
    return;
  }
  clock += dt; const was = me.d;
  for (const c of cars) {
    if (c !== me || demo || me.done) driveAI(c, dt); else driveMe(dt);
    if (!c.done && c.d >= LAPS * track.len) c.done = clock;
  }
  if (demo || me.done) { me.lean += (clamp(track.segs[mod(Math.floor(me.d / SEG), track.N)].curve * 0.12, -1, 1) - me.lean) * dt * 5; me.boosting = me.braking = me.off = false; me.spin = 0; }
  scrollX += track.segs[mod(Math.floor(me.d / SEG), track.N)].curve * me.v / VMAX * dt * 60;
  shake *= Math.pow(0.002, dt);
  for (const p of fx) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gr * dt; } fx = fx.filter(p => p.t > 0);
  if (demo) return;
  const lapNow = Math.floor(me.d / track.len) + 1;
  if (was > 0 && lapNow > me.lap && me.lap <= LAPS) {
    const t = clock - me.lapStart; if (!me.best || t < me.best) { if (me.best) note('Best lap ' + fmt(t)); me.best = t; } else note('Lap ' + fmt(t));
    if (lapNow === LAPS) note('Final lap');
    me.lapStart = clock; me.lap = lapNow;
    if (me.done) finish();
  }
}
const place = () => 1 + cars.filter(c => c !== me && (c.done && me.done ? c.done < me.done : c.done ? true : me.done ? false : c.d > me.d)).length;
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
const nth = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th');

const store = { get(k) { try { return JSON.parse(localStorage.getItem('switchback.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('switchback.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
function finish() {
  const pos = place(), key = track.def.id, old = store.get(key) || {}, record = !old.time || me.done < old.time;
  store.set(key, { time: record ? me.done : old.time, pos: Math.min(old.pos || 9, pos) });
  $('r-place').textContent = pos === 1 ? 'You won' : `${nth(pos)} place`;
  const ahead = cars.filter(c => c !== me && c.done).sort((a, b) => b.done - a.done)[0];
  $('r-line').textContent = record && old.time ? `New track record, ${(old.time - me.done).toFixed(2)} s faster.` : pos === 1 ? `Clean sweep at ${track.def.name}.` : `${(me.done - ahead.done).toFixed(2)} s behind ${NAMES[ahead.art]}.`;
  $('r-time').textContent = fmt(me.done); $('r-lap').textContent = fmt(me.best); $('r-rec').textContent = fmt(record ? me.done : old.time);
  $('b-next').textContent = 'Next: ' + TRACKS[(picked + 1) % TRACKS.length].name;
  sfx.fanfare(pos); note(''); const race = me; setTimeout(() => { if (me === race && screen === 'race') show('result'); }, 1300);
}

let noteT; function note(s) { $('note').textContent = s; $('note').classList.toggle('on', !!s); clearTimeout(noteT); noteT = setTimeout(() => $('note').classList.remove('on'), 1700); }

// ---------------------------------------------------------------- sound
const sfx = (() => {
  // The engine is a live simulation (../engine); the oscillators fill in until it has loaded,
  // and on devices that can't run it.
  let motor, ac, out, o1, o2, eg, lp, ng, nf, on = store.get('sound') !== false;
  // iPhones mute web audio when the ring switch is on silent unless the page asks for media playback.
  let silent;
  function claim() {
    if (navigator.audioSession) { try { navigator.audioSession.type = on ? 'playback' : 'ambient'; } catch { /* unsupported type */ } return; }
    if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
    if (!silent) { // older iOS: a silent looping media element has the same effect
      const n = 4000, d = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true);
      for (let i = 0; i < n; i++) d.setUint8(44 + i, 128);
      silent = new Audio(URL.createObjectURL(new Blob([d.buffer], { type: 'audio/wav' }))); silent.loop = true; silent.setAttribute('playsinline', '');
    }
    if (on) silent.play().catch(() => {}); else silent.pause();
  }
  const alive = () => window.EngineSound ? EngineSound.revive(ac) : (ac.state !== 'running' && ac.resume().catch(() => {}), 'running');
  function init() {
    claim();
    if (ac) { if (alive() !== 'dead') return; ac.close().catch(() => {}); if (motor) motor.close(); ac = null; } // rebuild a context the phone has given up on
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createGain(); out.gain.value = on ? 0.9 : 0; const cap = ac.createDynamicsCompressor(); cap.threshold.value = -14; cap.ratio.value = 8; out.connect(cap); cap.connect(ac.destination);
    eg = ac.createGain(); eg.gain.value = 0; lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.connect(eg); eg.connect(out);
    o1 = ac.createOscillator(); o1.type = 'sawtooth'; o2 = ac.createOscillator(); o2.type = 'square'; const m = ac.createGain(); m.gain.value = 0.4;
    o1.connect(lp); o2.connect(m); m.connect(lp); o1.start(); o2.start();
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = b; n.loop = true; nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 700; ng = ac.createGain(); ng.gain.value = 0; n.connect(nf); nf.connect(ng); ng.connect(out); n.start();
    const block = ac.createGain(); block.gain.value = 0.95; block.connect(out); motor = window.EngineSound && EngineSound.create(ac, block, 'flat-v8');
    ac.resume && ac.resume().catch(() => {});
  }
  let cog = 0, shifted = 0;
  const tone = (f, t, type = 'square', v = 0.2, to = f, at = 0) => { if (!ac) return; const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(0.001, s + t); o.connect(a); a.connect(out); o.start(s); o.stop(s + t); };
  return {
    init, get on() { return on; }, wake() { if (ac && on && !document.hidden) init(); },
    hush() { if (ac) ac.suspend().catch(() => {}); if (silent) silent.pause(); },
    toggle() { on = !on; store.set('sound', on); init(); if (out) out.gain.value = on ? 0.9 : 0; },
    beep: (f, t) => tone(f, t), bump: v => { tone(120, 0.22, 'triangle', 0.5 * v + 0.2, 40); tone(300, 0.08, 'sawtooth', 0.2, 80); }, whoosh: () => tone(160, 0.5, 'sawtooth', 0.12, 900),
    fanfare: p => (p === 1 ? [523, 659, 784, 1047] : [392, 523]).forEach((f, i) => tone(f, 0.35, 'triangle', 0.35, f, i * 0.14)),
    engine() {
      if (!ac) return; const t = ac.currentTime, live = screen === 'race' && !demo, sp = me.v / VMAX, gear = Math.min(4, Math.floor(sp * 5)), rev = count > 0 ? 0.25 + 0.2 * Math.abs(Math.sin(count * 4)) : 0.35 + (sp * 5 - gear) * 0.5 + gear * 0.07;
      const f = 70 + rev * 170; // phone speakers lose most of what is below 300 Hz, so keep the harmonics
      o1.frequency.setTargetAtTime(f, t, 0.04); o2.frequency.setTargetAtTime(f / 2, t, 0.04); lp.frequency.setTargetAtTime(900 + rev * 2400 + (me.boosting ? 1200 : 0), t, 0.05);
      const real = motor && motor.ready;
      if (motor) { // seven gears up to boosted top speed, with the clutch slipping off the line
        const tops = [0.17, 0.3, 0.44, 0.59, 0.75, 0.92, 1.22]; while (cog < 6 && sp > tops[cog]) { cog++; shifted = t; } while (cog && sp < tops[cog - 1] * 0.86) cog--;
        const gas = count > 0 ? (Math.sin(count * 5) > 0.2 ? 0.8 : 0) : me.braking || me.done || t - shifted < 0.08 ? 0 : 1, pull = count > 0 ? 0.12 + 0.4 * Math.max(0, Math.sin(count * 5 - 0.5)) : Math.max(sp / tops[cog], cog ? 0 : 0.42 * gas);
        motor.set({ rpm: motor.idle + (motor.redline - motor.idle) * pull, throttle: gas, gear: cog + 1, limiter: false, live });
      }
      eg.gain.setTargetAtTime(live && !real ? 0.24 : 0, t, 0.06);
      const skid = Math.abs(me.steer) > 0.9 && sp > 0.8 ? 0.05 : 0; nf.frequency.setTargetAtTime(me.off ? 350 : 1500, t, 0.05); ng.gain.setTargetAtTime(live ? (me.off ? 0.3 * Math.min(1, sp * 3) : me.boosting ? 0.14 : skid) : 0, t, 0.06);
    },
  };
})();

// ---------------------------------------------------------------- interface
const stripCv = $('strip'), sg = stripCv.getContext('2d'); let hudT = 0;
function hud(now) {
  $('b-boost').style.setProperty('--f', me.boost.toFixed(3)); $('b-boost').classList.toggle('ready', me.boost > 0.12); $('h-boost').style.transform = `scaleX(${me.boost})`;
  if (tilt) $('t-dot').style.transform = `translateX(${(Tilt.value * 49).toFixed(1)}px)`;
  if (now - hudT < 80) return; hudT = now;
  $('h-pos').textContent = place(); $('h-lap').textContent = `Lap ${clamp(me.lap, 1, LAPS)}/${LAPS}`;
  const t = me.done || clock; $('h-time').textContent = `${Math.floor(t / 60)}:${(Math.floor(t % 60 * 10) / 10).toFixed(1).padStart(4, '0')}`; $('h-speed').textContent = Math.round(me.v / VMAX * 280);
  const w = stripCv.clientWidth; if (stripCv.width !== w * 2) { stripCv.width = w * 2; stripCv.height = 28; }
  sg.setTransform(2, 0, 0, 2, 0, 0); sg.clearRect(0, 0, w, 14); rr(sg, '#f6f1e480', 0, 5, w, 4, 2);
  sg.fillStyle = '#f6f1e4'; for (let i = 1; i < LAPS; i++) sg.fillRect(i * w / LAPS - 1, 3, 2, 8);
  for (const c of [...cars].sort((a, b) => (a === me) - (b === me))) { const x = 7 + clamp(c.d / (LAPS * track.len), 0, 1) * (w - 14), m = c === me; blob(sg, '#10262b', x, 7, m ? 7 : 4.5); blob(sg, m ? '#e2412b' : RIVALS[c.art][0], x, 7, m ? 5.5 : 3.5); }
}
let tilt = store.get('tilt') === true;
const tilting = () => tilt && !document.body.classList.contains('keys');
// Turns the sensor on. Browsers only allow the permission prompt straight after a tap.
async function setTilt(v) {
  $('tilt-msg').textContent = ''; const r = v ? await Tilt.enable() : (Tilt.disable(), 'off');
  tilt = r === 'ok'; store.set('tilt', tilt); tiltLabel(); if (Tilt.why[r]) $('tilt-msg').textContent = Tilt.why[r];
}
function tiltLabel() { document.body.classList.toggle('tilt', tilt); $('b-tilt').textContent = tilt ? 'Turn tilt steering off' : 'Turn tilt steering on'; }
let asking = false;
function show(s) { screen = s; document.body.dataset.screen = s; Tilt.awake(s === 'race' && tilting()); if (s !== 'race') release(); if (s === 'menu') renderTracks(); }
async function start(no) {
  if (asking) return; sfx.init();
  if (tilting() && !Tilt.on) { asking = true; await setTilt(true); asking = false; if (!tilt) return; } // stay on the menu and say why
  picked = no; store.set('track', no); setup(no, false); note(''); show('race'); }
function toMenu() { $('lights').className = ''; note(''); setup(picked, true); show('menu'); }
function pause() { if (screen === 'race' && !me.done) show('pause'); }
function thumb(c, def, no) {
  c.width = 312; c.height = 186; const q = c.getContext('2d'), s = q.createLinearGradient(0, 0, 0, 100); s.addColorStop(0, def.sky[0]); s.addColorStop(1, def.sky[1]); q.fillStyle = s; q.fillRect(0, 0, 312, 100);
  const b = backs[def.id] || (backs[def.id] = backdrops(def, no)); q.drawImage(b.far, 0, 0, 700, BH, 0, -55, 340, 155); q.drawImage(b.near, 0, 0, 700, BH, 0, -55, 340, 155);
  q.fillStyle = def.grass[0]; q.fillRect(0, 100, 312, 86); poly(q, def.rumble[1], [150, 100, 162, 100, 290, 186, 22, 186]); poly(q, def.road[0], [151, 100, 161, 100, 272, 186, 40, 186]); poly(q, def.line, [155.5, 100, 156.5, 100, 161, 186, 151, 186]);
}
function renderTracks() {
  const box = $('tracks'); box.textContent = '';
  TRACKS.forEach((t, i) => {
    const b = document.createElement('button'), c = document.createElement('canvas'), d = document.createElement('div'), n = document.createElement('b'), s = document.createElement('small'), r = store.get(t.id);
    b.className = 'track'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === picked); thumb(c, t, i);
    n.textContent = t.name; s.textContent = r ? `Record ${fmt(r.time)}, best finish ${nth(r.pos)}` : t.about; d.append(n, s); b.append(c, d);
    b.onclick = () => { if (picked === i) return; picked = i; setup(i, true); [...box.children].forEach((e, j) => e.setAttribute('aria-checked', j === i)); }; box.append(b);
  });
  $('b-sound').textContent = sfx.on ? 'Turn sound off' : 'Turn sound on';
}
const tap = (id, f) => { $(id).onclick = f; };
tap('b-tilt', () => setTilt(!tilt)); tiltLabel();
tap('b-start', () => start(picked)); tap('b-pause', pause); tap('b-resume', () => { sfx.init(); show('race'); }); tap('b-restart', () => start(picked)); tap('b-quit', toMenu);
tap('b-again', () => start(picked)); tap('b-next', () => start((picked + 1) % TRACKS.length)); tap('b-menu', toMenu); tap('b-sound', () => { sfx.toggle(); $('b-sound').textContent = sfx.on ? 'Turn sound off' : 'Turn sound on'; });

// touch: an analogue steering pad plus two pedals, each tracking its own finger
const pad = $('pad'), knob = $('knob'); let padId = null;
function padMove(e) { const r = pad.getBoundingClientRect(), v = clamp((e.clientX - r.left - r.width / 2) / (r.width * 0.33), -1, 1); input.pad = Math.abs(v) < 0.1 ? 0 : v; knob.style.transform = `translateX(${v * r.width * 0.33}px)`; }
function padEnd() { padId = null; input.pad = 0; knob.style.transform = ''; }
pad.addEventListener('pointerdown', e => { padId = e.pointerId; pad.setPointerCapture(e.pointerId); padMove(e); });
pad.addEventListener('pointermove', e => { if (e.pointerId === padId) padMove(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => { if (e.pointerId === padId) padEnd(); });
for (const k of ['brake', 'boost']) {
  const b = $('b-' + k), set = v => { input[k] = v; b.classList.toggle('on', !!v); };
  b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); set(1); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(0));
}
function release() { input.left = input.right = input.brake = input.boost = 0; padEnd(); $('b-brake').classList.remove('on'); $('b-boost').classList.remove('on'); }
$('touch').addEventListener('touchstart', e => e.preventDefault(), { passive: false });
for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());

const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'brake', KeyS: 'brake', Space: 'boost' };
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'race') pause(); else if (screen === 'pause') show('race'); return; }
  if (screen === 'race' && KEYS[e.code]) { input[KEYS[e.code]] = 1; keys(true); e.preventDefault(); }
});
addEventListener('keyup', e => { if (KEYS[e.code]) input[KEYS[e.code]] = 0; });
const keys = v => document.body.classList.toggle('keys', v);
keys(matchMedia('(hover: hover) and (pointer: fine)').matches);
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') keys(false); });
addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sfx.hush(); } });
// iOS suspends audio after calls, app switches and locks; the next tap brings it back.
for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, () => sfx.wake(), { capture: true, passive: true });

// ---------------------------------------------------------------- loop
let last = 0, slow = 0;
function advance(dt) { for (let left = dt; left > 1e-6;) { const h = Math.min(left, 1 / 60); step(h); left -= h; } }
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(raw, 0.05); last = now;
  if (screen !== 'pause') advance(dt);
  // Drop the canvas resolution once or twice on slower phones.
  if (screen === 'race' && raw < 0.2) { slow = raw > 0.024 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 60 && quality > 0.6) { quality -= 0.2; slow = 0; resize(); } }
  draw(now); if (screen === 'race') hud(now); sfx.engine();
}
picked = clamp(store.get('track') | 0, 0, TRACKS.length - 1);
resize(); toMenu();
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('italic 800 20px Barlow'), document.fonts.load('600 20px Barlow')]).then(paintSigns, () => {});
if (location.hash === '#test') window.game = { input,  advance, draw, hud, start, get me() { return me; }, get cars() { return cars; }, get track() { return track; }, get clock() { return clock; }, place, SEG, VMAX, freeze() { screen = 'pause'; }, thaw() { screen = 'race'; } };
requestAnimationFrame(t => { last = t; frame(t); });
})();
