// The map: the real route on the satellite picture. Tap the picture or move the slider to pick a place, then drive from there.
import { G, frame, clamp } from './geo.js?v=24';
import { board } from './rest.js?v=13';
import { ROADS } from './roads.js?v=16';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg', PAD = () => G.rural ? 45 : 80;
const TOWNS = [['Salzburg', 1500, 1], ['Bad Reichenhall', 'Bad Reichenhall', 1], ['Traunstein', 'Traunstein', 1], ['Chiemsee', 'Übersee', 0], ['Rosenheim', 'Rosenheim', 0], ['Irschenberg', 'Irschenberg', 1], ['Holzkirchen', 'Holzkirchen', 1], ['Munich', 1e9, 0]];
const PUMP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3.500 21h13M7.500 6.500h5v4h-5zM15 12h1.500a1.500 1.500 0 0 1 1.500 1.500V17a1.500 1.500 0 0 0 3 0V9l-3-3"/></svg>';
let img = null, P = [], box, drawn = '', back = 'menu', from = 0, at = 60;
export const picture = i => { img = i; drawn = ''; if (!$('map').hidden && document.body.dataset.screen === 'map') { draw(); $('map-range').oninput({ target: $('map-range') }); } };
const px = s => { const f = frame(clamp(s, 0, G.L - 1)), q = G.far.img; return [(f.x - G.far.x) / q, (G.far.y - f.n) / q]; };
const el = (n, a, to) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); to.append(e); return e; };
const last = () => G.L - 1500;
const some = () => { // an even choice of exits along a section
  const R = ROADS[G.id], out = [[R.from, 1500, 0]], J = G.junc.filter(j => !/Dreieck|Kreuz/.test(j.name) && j.name.length < 17), n = 5; for (let i = 1; i < n; i++) { const w = G.L * i / n, j = J.reduce((a, b) => !a || Math.abs(b.s - w) < Math.abs(a.s - w) ? b : a, null); if (j && Math.abs(j.s - w) < G.L * 0.07) out.push([j.name.split('/')[0], j.s, i % 2]); } return [...out, [R.goal, 1e9, 1]];
};
const towns = () => ROADS[G.id].ab ? some() : G.rural ? [[ROADS[G.id].from, 0, !!ROADS[G.id].to], ...ROADS[G.id].places.filter(p => p[2]).map(p => [p[1], p[0], p[1] === ROADS[G.id].goal])] : G.id === 'ae' ? TOWNS.map(([n, w, b]) => [n, w === 1500 ? 1e9 : w === 1e9 ? 1500 : w, b]) : TOWNS;
function draw() { // when the map opens for another road
  drawn = G.id; P = []; $('map-svg').innerHTML = ''; $('map-in').querySelectorAll('span,.gas').forEach(e => e.remove()); $('map-in').classList.toggle('small', !!G.rural);
  for (let s = 0; s < G.L; s += 250) P.push([...px(s), s]); P.push([...px(G.L), G.L]);
  const X = P.map(p => p[0]), Y = P.map(p => p[1]), x0 = Math.floor(Math.min(...X) - PAD()), y0 = Math.floor(Math.min(...Y) - PAD()), w = Math.ceil(Math.max(...X) + PAD()) - x0, h = Math.ceil(Math.max(...Y) + PAD()) - y0; box = { x0, y0, w, h };
  const cv = $('map-pic'); cv.width = w; cv.height = h; if (img) cv.getContext('2d').drawImage(img, x0, y0, w, h, 0, 0, w, h); $('map-in').style.aspectRatio = `${w}/${h}`; $('map-in').style.setProperty('--ar', w / h);
  const svg = $('map-svg'), d = 'M' + P.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L'); svg.setAttribute('viewBox', `${x0} ${y0} ${w} ${h}`);
  el('path', { d, class: 'edge' }, svg); el('path', { d, class: 'line' }, svg); for (const j of G.rural ? [] : G.junc) { const [cx, cy] = px(j.s); el('circle', { cx, cy, r: 4.5 }, svg); }
  for (const e of G.areas || []) if (e.g !== undefined) { // petrol stations on our side: a tap goes to just before the way in
    const [x, y] = px((e.s || e.x) + 300), b = document.createElement('button'), t = `${e.n || 'Petrol station'}, ${board(G.fuel[e.g])}`; b.className = 'gas'; b.innerHTML = PUMP; b.setAttribute('aria-label', t); b.style.left = (x - x0) / w * 100 + '%'; b.style.top = (y - y0) / h * 100 + '%'; b.onclick = q => { q.stopPropagation(); pick((e.s || e.x) - 1400); $('map-where').textContent = `Petrol station ahead: ${t}`; }; $('map-in').append(b); }
  for (const [name, w0, below] of towns()) { const j = typeof w0 === 'string' && G.junc.find(q => q.name.startsWith(w0)); if (typeof w0 === 'string' && !j) continue; const [x, y] = px(j ? j.s : w0), t = document.createElement('span'); t.textContent = name; t.className = below ? 'below' : ''; t.style.left = (x - x0) / w * 100 + '%'; t.style.top = (y - y0) / h * 100 + '%'; $('map-in').append(t); }
}
const spot = (id, s) => { const [x, y] = px(s); $(id).style.left = (x - box.x0) / box.w * 100 + '%'; $(id).style.top = (y - box.y0) / box.h * 100 + '%'; };
function pick(s, follow) {
  at = clamp(Math.round(s), 60, last()); spot('map-pin', at); $('map-range').value = at; const j = G.junc.filter(q => q.s < at).pop(), left = Math.round((G.L - at) / 1000), home = ROADS[G.id].from, where = at < 200 ? home + ', the start' : j ? 'After ' + j.name : home;
  $('map-where').textContent = `${where}, ${left} km to ${ROADS[G.id].to || ROADS[G.id].goal}`; $('map-range').setAttribute('aria-valuetext', $('map-where').textContent); if (follow) { const v = $('map-view'), i = $('map-in'); v.scrollLeft = parseFloat($('map-pin').style.left) / 100 * i.offsetWidth - v.clientWidth / 2; v.scrollTop = parseFloat($('map-pin').style.top) / 100 * i.offsetHeight - v.clientHeight / 2; }
}
let show;
export function init(drive, sh) {
  show = sh; $('b-here').onclick = () => drive(at); $('b-back').onclick = () => show(back); $('map-range').oninput = e => pick(+e.target.value, true);
  $('map-in').onclick = e => { const r = $('map-in').getBoundingClientRect(), x = box.x0 + (e.clientX - r.left) / r.width * box.w, y = box.y0 + (e.clientY - r.top) / r.height * box.h; let b = 1e9, s = at; for (const p of P) { const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < b) { b = q; s = p[2]; } } pick(s); };
}
export function open(screen, s) { back = screen; if (drawn !== G.id) draw(); $('map-range').max = last(); $('map-range').style.direction = G.id === 'a8' ? 'rtl' : 'ltr'; from = s; show('map'); $('map-now').hidden = screen !== 'pause'; if (screen === 'pause') spot('map-now', from); pick(s, true); }
