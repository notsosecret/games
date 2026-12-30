// Port screens and the chart. The chart follows the colours of printed sea charts: buff land, pale shallows, white deeps.
import * as E from './econ.js';
import * as G from './geo.js';
export const $ = q => document.querySelector(q);
export const money = n => Math.round(n).toLocaleString('en-US');
const esc = s => s, n1 = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const barrel = (a, b) => `<path d="M9 5h16q4 12 0 24H9Q5 17 9 5Z" fill="${a}"/><path d="M7.300 11h19.400M7.300 23h19.400" stroke="${b}" stroke-width="2.600"/>`, sack = (a, b) => `<path d="M12 9Q3 18 6 27q11 4 22 0 3-9-6-18Z" fill="${a}"/><path d="M11 5h12l-2 5h-8Z" fill="${a}"/><path d="M11.500 9.500h11" stroke="${b}" stroke-width="2.400"/>`;
const ICON = [
  sack('#d9b25c', '#8a6420') + '<path d="M17 26v-9m0 3-4-3m4 3 4-3m-4 7-4-3m4 3 4-3" stroke="#8a6420" stroke-width="1.800" fill="none"/>',
  '<g fill="#b67f4a"><rect x="3" y="19" width="28" height="8" rx="4"/><rect x="6" y="10" width="24" height="8" rx="4"/></g><g fill="#e8c48f"><circle cx="7" cy="23" r="3"/><circle cx="10" cy="14" r="3"/></g>',
  '<circle cx="12" cy="20" r="8" fill="#ee9424"/><circle cx="23" cy="21" r="7.500" fill="#f2b632"/><path d="M12 12q2-8 11-7-2 7-11 7Z" fill="#4f8a3a"/>',
  sack('#dfe5e6', '#7d8d94') + '<path d="M12 25l5-6 5 6Z" fill="#fff" stroke="#7d8d94"/>',
  '<g fill="none" stroke="#b08a4f" stroke-width="4.500"><ellipse cx="17" cy="17" rx="11" ry="10"/><ellipse cx="17" cy="17" rx="5" ry="4.500"/></g><path d="M26 24l5 6" stroke="#8a6a38" stroke-width="4" stroke-linecap="round"/>',
  '<g fill="#eceae2" stroke="#a9aba4" stroke-width="1.200"><circle cx="12" cy="14" r="7"/><circle cx="22" cy="14" r="7"/><circle cx="17" cy="21" r="7"/></g><path d="M17 28v4" stroke="#6b5a35" stroke-width="3"/>',
  '<path d="M17 3 27 29H7Z" fill="#f4ead6" stroke="#c0a987" stroke-width="1.300"/><path d="M12.500 15h9L25 24H9Z" fill="#4f79a8"/>',
  '<path d="M17 31Q3 20 17 3q14 17 0 28Z" fill="#8d6a2c"/><path d="M17 30V8m0 8-5-4m5 4 5-4m-5 11-6-4m6 4 6-4" stroke="#dcb765" stroke-width="1.500" fill="none"/>',
  '<path d="M17 3q14 14 0 28Q3 17 17 3Z" fill="#9a4b22"/><path d="M17 4v26M12 10q-3 8 0 15M22 10q3 8 0 15" stroke="#d98a4e" stroke-width="1.600" fill="none"/>',
  barrel('#7b3f1d', '#e0b04e'),
  '<path d="M8 30 21 13" stroke="#a9713d" stroke-width="4.500" stroke-linecap="round"/><path d="M12 7l13 9 4-5L17 3Z" fill="#76858d"/>',
  '<path d="M5 10h20v17H5Z" fill="#a83a50"/><path d="M5 10q0-5 5-5h19v17l-4 5V10Z" fill="#c9586d"/><path d="M5 15h20M5 21h20" stroke="#efc6a0" stroke-width="1.600"/>',
  barrel('#37508f', '#c5cfe6'),
  '<path d="M13 3h8v9q6 3 6 9v10H7V21q0-6 6-9Z" fill="#355b3a"/><path d="M10 19h14v8H10Z" fill="#f2e6c9"/>',
].map(p => `<svg viewBox="0 0 34 34" aria-hidden="true">${p}</svg>`);

export function toast(text, ms = 3200) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove('on'), ms); }
export function note(title, text, label = 'Continue') { return new Promise(res => { const was = document.body.dataset.screen, n = $('#note'); n.querySelector('h2').textContent = title; n.querySelector('p').textContent = text; const b = n.querySelector('button'); b.textContent = label; b.onclick = () => { document.body.dataset.screen = was; res(); }; document.body.dataset.screen = 'note'; }); }

/* ---- port ---- */
let A, S, P, tab = 'market', sel = -1, amount = 0;
export function setup(app) { A = app; for (const b of document.querySelectorAll('nav button')) b.onclick = () => { A.sound('tap'); tab = b.dataset.tab; sel = -1; port(); $('#p-body').scrollTop = 0; }; $('#b-leave').onclick = () => A.leave(); $('#b-travel').onclick = () => A.openChart(); chartInput(); }
export function openPort(s, p) { S = s; P = p; tab = 'market'; sel = -1; port(); $('#p-body').scrollTop = 0; }
function head() {
  $('#p-name').textContent = P.name; $('#p-sub').textContent = `${E.NATIONS[P.nation][0]} · ${['', 'small port', 'busy port', 'great port'][P.size]} · day ${Math.floor(S.day) + 1}`; $('#p-gold').textContent = money(S.gold) + ' gold'; $('#p-hold').textContent = `Hold ${E.load(S)} of ${E.holdMax(S)}`;
  for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-selected', b.dataset.tab === tab);
}
export function port() { head(); $('#deal').hidden = true; ({ market, work, yard })[tab](); }
const near = g => { const l = E.PORTS.filter(q => q !== P && q.wants.includes(g.i)).sort((a, b) => A.dist(P, a) - A.dist(P, b)); l.sort((a, b) => S.known.includes(b.i) - S.known.includes(a.i)); return l.slice(0, 2).map(q => q.name).join(' and '); };
function market() {
  const row = g => { const v = E.price(S, P, g), r = v / g.base, b = E.bestElsewhere(S, P, g), h = S.cargo[g.i], tag = r < .85 ? ['cheap', 'cheap'] : r > 1.2 ? ['dear', 'pays well'] : ['', 'usual'];
    return `<button class="good${g.i === sel ? ' on' : ''}" data-g="${g.i}">${ICON[g.i]}<span><strong>${g.name}</strong>${h ? `<span class="aboard">${h} aboard</span>` : ''}<small>${h && S.paid[g.i] ? `You paid ${money(S.paid[g.i])}` : b ? `${b.port.name} pays ${b.price}` : `Wanted in ${near(g)}`}</small></span><span class="pr">${money(v)}<small class="${tag[0]}">${tag[1]}</small></span></button>`; };
  const part = (t, l) => l.length ? `<h3>${t}</h3>` + l.map(row).join('') : ''; const m = E.GOODS.filter(g => P.makes.includes(g.i)), w = E.GOODS.filter(g => P.wants.includes(g.i)), o = E.GOODS.filter(g => !m.includes(g) && !w.includes(g));
  const k = $('#p-body').scrollTop; $('#p-body').innerHTML = part('Made here', m) + part('Wanted here', w) + part('Other goods', o); $('#p-body').scrollTop = k;
  for (const b of document.querySelectorAll('.good')) b.onclick = () => { sel = +b.dataset.g === sel ? -1 : +b.dataset.g; A.sound('tap'); const g = E.GOODS[sel]; amount = 0; market(); if (g) { const buy = E.maxBuy(S, P, g); amount = S.cargo[g.i] && !P.makes.includes(g.i) ? -S.cargo[g.i] : Math.min(buy, Math.ceil(E.target(P, g) * .5)); while (amount > 1 && E.quote(S, P, g, amount) > S.gold * .75) amount--; } deal(); $('.good.on')?.scrollIntoView({ block: 'nearest' }); };
  deal();
}
function deal() {
  const d = $('#deal'), g = E.GOODS[sel]; d.hidden = !g; if (!g) return; const lo = -S.cargo[g.i], hiN = E.maxBuy(S, P, g);
  if (!lo && !hiN) { d.innerHTML = `<div class="dl"><b>${E.load(S) >= E.holdMax(S) ? 'Your hold is full.' : S.gold < E.price(S, P, g) ? 'You can’t afford any.' : 'The town has none left.'}</b></div>`; return; }
  amount = Math.max(lo, Math.min(hiN, amount)); const z = -lo / (hiN - lo) * 100;
  d.innerHTML = `<div class="dl"><b>${g.name}</b><span id="d-info"></span></div><div class="sl"><button aria-label="One less">−</button><input type="range" min="${lo}" max="${hiN}" value="${amount}" style="--z:${z}%" aria-label="Barrels to sell or buy"><button aria-label="One more">+</button></div><div class="trio"><button class="alt" ${lo ? '' : 'disabled'}>Sell all</button><button class="main" id="d-go"></button><button class="alt" ${hiN ? '' : 'disabled'}>Most</button></div>`;
  const inp = d.querySelector('input'), show = () => { inp.value = amount; const q = amount ? E.quote(S, P, g, amount) : 0, n = Math.abs(amount), go = $('#d-go'); go.disabled = !amount; go.textContent = !amount ? 'Slide to choose' : `${amount > 0 ? 'Buy' : 'Sell'} ${n} for ${money(q)}`; const win = amount < 0 ? q - S.paid[g.i] * n : 0; $('#d-info').innerHTML = !amount ? `${S.cargo[g.i]} aboard` : `${money(q / n)} each` + (amount < 0 && S.paid[g.i] ? ` · <b class="${win >= 0 ? 'cheap' : 'dear'}">${win >= 0 ? 'profit' : 'loss'} ${money(Math.abs(win))}</b>` : ''); };
  inp.oninput = () => { amount = +inp.value; show(); }; const [a, b] = d.querySelectorAll('.sl button'), [all, , most] = d.querySelectorAll('.trio button'); a.onclick = () => { amount = Math.max(lo, amount - 1); show(); }; b.onclick = () => { amount = Math.min(hiN, amount + 1); show(); }; all.onclick = () => { amount = lo; show(); }; most.onclick = () => { amount = hiN; show(); };
  $('#d-go').onclick = () => { const sold = amount < 0, r = E.trade(S, P, g, amount); A.sound(sold ? 'coin' : 'load'); if (sold && r.gain > 0) toast(`${money(r.gain)} gold profit`, 1800); amount = 0; sel = -1; A.changed(); head(); market(); }; show();
}
function work() {
  const list = E.offers(S, P, A.dist), good = j => `${j.n} ${E.GOODS[j.good].name.toLowerCase()}`; let h = '';
  if (S.jobs.length) h += '<h3>Your contracts</h3>' + S.jobs.map(j => `<div class="offer"><span><strong>${good(j)} to ${E.PORTS[j.to].name}</strong><small>${Math.max(0, Math.ceil(j.until - S.day))} days left · ${S.cargo[j.good]} of ${j.n} aboard</small></span><b>${money(j.pay)}</b></div>`).join('');
  h += '<h3>Contracts on offer</h3>' + (list.length ? list.map((j, i) => { const d = A.dist(P, E.PORTS[j.to]) / (E.speed(S) * E.DAY * .9); return `<div class="offer"><span><strong>${good(j)} to ${E.PORTS[j.to].name}</strong><small>Pays ${money(j.pay)} within ${j.days} days. About ${n1(Math.max(.1, d).toFixed(1), 'day')} away. You bring the goods.</small></span><button class="alt" data-j="${i}" ${S.jobs.length >= 4 ? 'disabled' : ''}>Accept</button></div>`; }).join('') : '<p class="news">Nothing right now. New work turns up every few days.</p>');
  h += '<h3>News</h3>' + (S.news.length ? S.news.map(n => `<p class="news">${esc(n.text)}</p>`).join('') : '<p class="news">All quiet across the islands.</p>'); $('#p-body').innerHTML = h;
  for (const b of document.querySelectorAll('[data-j]')) b.onclick = () => { const j = list.splice(+b.dataset.j, 1)[0]; S.jobs.push({ ...j, until: S.day + j.days }); A.sound('pick'); toast(`Bring ${good(j)} to ${E.PORTS[j.to].name}`); A.changed(); work(); };
}
function yard() {
  const k = E.ship(S), rep = E.repairCost(S), up = E.upCost(S), pips = n => `<span class="pips" aria-label="${n} of 3">${'●'.repeat(n)}${'○'.repeat(3 - n)}</span>`;
  const ups = [['sails', 'Finer sails', '6% faster each time'], ['hold', 'Bigger hold', `Room for ${E.holdMax(S)} now, ${Math.round(k.hold * .12)} more each time`], ['guns', 'More guns', `${E.guns(S)} guns now, 2 more each time`]];
  let h = `<h3>Your ${k.name.toLowerCase()}</h3><div class="offer"><span><strong>Hull ${Math.round(S.hull / k.hull * 100)}%</strong><small>${rep > 0 ? 'Holes to patch' : 'Sound as a bell'}</small></span><button class="alt" id="y-fix" ${rep > 0 && S.gold > 0 ? '' : 'disabled'}>${rep > 0 ? `Repair ${money(Math.min(rep, S.gold))}` : 'No repairs'}</button></div>` + ups.map(([id, t, d]) => `<div class="offer"><span><strong>${t}</strong> ${pips(S.up[id])}<small>${d}</small></span><button class="alt" data-u="${id}" ${S.up[id] > 2 || S.gold < up ? 'disabled' : ''}>${S.up[id] > 2 ? 'Done' : money(up)}</button></div>`).join('');
  h += '<h3>Ships for sale</h3>' + E.SHIPS.filter(q => q !== k).map(q => { const c = q.cost - E.tradeIn(S), ok = q.size <= P.size, room = E.load(S) <= q.hold; return `<div class="offer"><span><strong>${q.name}</strong><small>${q.note} Holds ${q.hold}, ${q.guns} guns, ${Math.round(q.speed)} knots.${ok ? '' : ` Only built in ${q.size === 3 ? 'great' : 'busy'} ports.`}${ok && !room ? ' Your cargo won’t fit.' : ''}</small></span><button class="alt" data-s="${q.id}" ${ok && room && S.gold >= c ? '' : 'disabled'}>${c < 0 ? `Get ${money(-c)}` : money(c)}</button></div>`; }).join('') + `<p class="news">Prices include ${money(E.tradeIn(S))} for your ${k.name.toLowerCase()}.</p>`; const at = $('#p-body').scrollTop; $('#p-body').innerHTML = h; $('#p-body').scrollTop = at;
  const done = snd => { A.sound(snd); A.changed(); head(); yard(); }; $('#y-fix').onclick = () => { const c = Math.min(rep, S.gold); S.hull = Math.min(k.hull, S.hull + c / 2.2); if (c === rep) S.hull = k.hull; S.gold -= c; done('load'); };
  for (const b of document.querySelectorAll('[data-u]')) b.onclick = () => { S.gold -= up; S.up[b.dataset.u]++; done('load'); };
  for (const b of document.querySelectorAll('[data-s]')) b.onclick = () => { const q = E.SHIPS.find(x => x.id === b.dataset.s); S.gold -= q.cost - E.tradeIn(S); S.ship = q.id; S.up = { sails: 0, hold: 0, guns: 0 }; S.hull = q.hull; A.newShip(); toast(`The ${q.name.toLowerCase()} is yours`); done('rank'); };
}

/* ---- chart ---- */
let base, V = { x: 0, z: 0, k: .5 }, pick = -1, way = null, trip = null, dirty = false; const cv = $('#c-map');
function bake() {
  const s = 2, w = G.W * s, h = G.H * s; base = document.createElement('canvas'); base.width = w; base.height = h; const g = base.getContext('2d'), d = g.createImageData(w, h), o = d.data; let i = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const X = (x + .5) / s * G.PX - G.MX, Z = (y + .5) / s * G.PX - G.MZ, c = G.coast(X, Z); let r, q, b;
    if (c > 0) { const e = G.at(G.hi, X, Z), t = 1 - Math.max(0, e - .28) * .42; r = 243 * t; q = 226 * t * (1 - Math.max(0, e - .3) * .06); b = 169 * t; } else { const p = G.at(G.dp, X, Z); if (p < .135 || c > -3) { r = 164; q = 209; b = 226; } else if (p < .21) { r = 198; q = 226; b = 236; } else if (p < .34) { r = 226; q = 240; b = 243; } else { r = 251; q = 250; b = 245; } }
    const l = Math.max(0, 1 - Math.abs(c) / .75); r += (70 - r) * l * .8; q += (72 - q) * l * .8; b += (62 - b) * l * .8; o[i] = r; o[i + 1] = q; o[i + 2] = b; o[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
}
export const chartView = () => ({ ...V, at: i => [sx(A.site(i).h.x), sy(A.site(i).h.z)] });
const cw = () => cv.clientWidth, chh = () => cv.clientHeight, sx = x => (x - V.x) * V.k + cw() / 2, sy = z => (z - V.z) * V.k + chh() / 2;
function clampV() { V.k = Math.max(cw() / (G.MX * 2), chh() / (G.MZ * 2), Math.min(2.2, V.k)); const a = Math.max(0, G.MX - cw() / 2 / V.k), b = Math.max(0, G.MZ - chh() / 2 / V.k); V.x = Math.max(-a - room.left / V.k, Math.min(a, V.x)); V.z = Math.max(-b, Math.min(b + room.below / V.k, V.z)); }
// The chart stays put when a port is tapped. Only a port that the card would hide slides out from under it, by the shortest way.
let room = { left: 0, below: 0 }, slide = 0;
function uncover(i) {
  const c = $('#c-card').getBoundingClientRect(), q = A.site(i).h, x = sx(q.x), y = sy(q.z), gap = 34; if (y < c.top - gap || x > c.right + gap || x < c.left - gap) return;
  const up = y - c.top + gap, right = c.right + gap - x, side = c.right + 120 < cw() && right < up, x0 = V.x, z0 = V.z, x1 = side ? x0 - right / V.k : x0, z1 = side ? z0 : z0 + up / V.k, t0 = performance.now(), me = ++slide;
  if (side) room.left = Math.max(room.left, right); else room.below = Math.max(room.below, up);
  const f = () => { if (me !== slide) return; const t = Math.min(1, (performance.now() - t0) / 220), e = t * (2 - t); V.x = x0 + (x1 - x0) * e; V.z = z0 + (z1 - z0) * e; draw(); if (t < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}
export function openChart(s, me, target = -1) {
  S = s; if (!base) bake(); trip = null; document.body.classList.remove('moving'); document.body.dataset.screen = 'chart'; V.k = Math.max(.42, Math.min(.75, cw() / 900)); V.x = me.x; V.z = me.z; room = { left: 0, below: 0 }; slide++; pick = -1; way = null; $('#c-card').hidden = true; if (target >= 0) choose(target); draw();
}
const shipMark = (g, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(7, -2, 4.5, 9); g.lineTo(-4.5, 9); g.quadraticCurveTo(-7, -2, 0, -11); g.fillStyle = '#a81e63'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fill(); g.restore(); };
function line(g, pts, dash) { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](sx(p.x), sy(p.z))); g.setLineDash(dash); g.strokeStyle = '#a81e63'; g.lineWidth = 2.5; g.lineJoin = g.lineCap = 'round'; g.stroke(); g.setLineDash([]); }
function draw() {
  const r = Math.min(2.5, devicePixelRatio || 1), w = cw(), h = chh(); if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); } clampV(); const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(base, sx(-G.MX), sy(-G.MZ), G.MX * 2 * V.k, G.MZ * 2 * V.k);
  g.strokeStyle = '#5264702e'; g.lineWidth = 1; g.beginPath(); for (let lo = -95; lo < -57; lo += 5) { const x = Math.round(sx(G.place(0, lo).x)) + .5; g.moveTo(x, 0); g.lineTo(x, h); } for (let la = 10; la < 31; la += 5) { const y = Math.round(sy(G.place(la, 0).z)) + .5; g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
  const seaName = (t, la, lo, s) => { const p = G.place(la, lo); g.font = `${s * Math.min(1.5, V.k * 1.7)}px Fell`; g.fillStyle = '#3d7f9acc'; g.textAlign = 'center'; g.letterSpacing = '3px'; g.fillText(t, sx(p.x), sy(p.z)); g.letterSpacing = '0px'; }; seaName('Caribbean Sea', 14.6, -73, 30); seaName('Gulf of Mexico', 25.2, -91, 28); seaName('Atlantic Ocean', 26, -67, 28);
  if (way) line(g, way.pts, [2, 7]); const me = A.me(); if (trip) line(g, trip.done, []);
  const boxes = []; const order = E.PORTS.map((p, i) => i).sort((a, b) => (b === pick) - (a === pick) || E.PORTS[b].size - E.PORTS[a].size);
  for (const i of order) { const p = E.PORTS[i], q = A.site(i), x = sx(q.h.x), y = sy(q.h.z); if (x < -60 || y < -30 || x > w + 60 || y > h + 30) continue; const been = S.known.includes(i), R = 4 + p.size, job = S.jobs.some(j => j.to === i);
    if (i === pick) { g.beginPath(); g.arc(x, y, R + 6, 0, 7); g.strokeStyle = '#a81e63'; g.lineWidth = 2.5; g.stroke(); } g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = been ? '#1b2a35' : '#fff'; g.fill(); g.strokeStyle = '#1b2a35'; g.lineWidth = 2; g.stroke(); if (job) { g.beginPath(); g.arc(x + R, y - R, 4.5, 0, 7); g.fillStyle = '#d98200'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
    const fs = i === pick ? 20 : 15 + p.size; g.font = `${fs}px Fell`; const tw = g.measureText(p.name).width; for (const [ox, oy] of [[R + 5, 5], [-R - 5 - tw, 5], [-tw / 2, -R - 6], [-tw / 2, R + 17]]) { const b = [x + ox - 2, y + oy - fs * .8, tw + 4, fs]; if (b[0] < 4 || b[0] + tw > w - 4 || boxes.some(c => b[0] < c[0] + c[2] && c[0] < b[0] + b[2] && b[1] < c[1] + c[3] && c[1] < b[1] + b[3])) continue; boxes.push(b); g.textAlign = 'left'; g.lineWidth = 3.5; g.strokeStyle = '#fbfaf5e0'; g.lineJoin = 'round'; g.strokeText(p.name, x + ox, y + oy); g.fillStyle = '#1b2a35'; g.fillText(p.name, x + ox, y + oy); break; } }
  const m = trip ? trip.at : me; shipMark(g, sx(m.x), sy(m.z), m.a);
}
function choose(i) {
  pick = i; const p = E.PORTS[i], c = $('#c-card'), here = A.docked() === i; way = here ? null : A.wayTo(i); const list = a => a.map(g => E.GOODS[g].name).join(', '), seen = S.seen[i], days = here ? 0 : way.len / (E.speed(S) * .93 * E.DAY), cost = A.fare(days), been = S.known.includes(i), can = been && !A.chased() && S.gold >= cost;
  const jobs = S.jobs.filter(j => j.to === i).map(j => `${j.n} ${E.GOODS[j.good].name.toLowerCase()} in ${Math.max(0, Math.ceil(j.until - S.day))} days for ${money(j.pay)}`).join('; ');
  const mine = E.GOODS.filter(g => S.cargo[g.i] && seen).map(g => `${g.name} ${seen.price[g.i]}`).join(', ');
  c.innerHTML = `<div><h2>${p.name}</h2><p id="p-sub">${E.NATIONS[p.nation][0]}${here ? ' · you are here' : ` · ${n1(Math.max(.1, days).toFixed(1), 'day')} away`}</p></div><dl><dt>Makes</dt><dd>${list(p.makes)}</dd><dt>Wants</dt><dd>${list(p.wants)}</dd>${jobs ? `<dt>Contract</dt><dd>${jobs}</dd>` : ''}${mine ? `<dt>Paid for your cargo</dt><dd>${mine} <span style="color:var(--soft)">(${n1(Math.floor(S.day - seen.day), 'day')} ago)</span></dd>` : ''}</dl>` + (here ? '' : `<div class="two"><button class="main" id="c-fast" ${can ? '' : 'disabled'}>Fast travel<small>${!been ? 'Sail there once first' : A.chased() ? 'Not with pirates near' : S.gold < cost ? `Needs ${money(cost)} gold` : `${money(cost)} gold for the crew`}</small></button><button class="alt" id="c-sail">Sail there<small>Free, crew steers</small></button></div>`);
  c.hidden = false; if (!here) { $('#c-fast').onclick = () => A.travel(i, way, days, cost); $('#c-sail').onclick = () => A.course(i, way); } uncover(i); draw();
}
/** Plays the voyage on the chart, then resolves. */
export function voyage(w, days, from) {
  slide++; $('#c-card').hidden = true; document.body.classList.add('moving'); const T0 = performance.now(), D = Math.min(3200, 1300 + days * 700); let mn = [1e9, 1e9], mx = [-1e9, -1e9]; for (const p of w.pts) { mn = [Math.min(mn[0], p.x), Math.min(mn[1], p.z)]; mx = [Math.max(mx[0], p.x), Math.max(mx[1], p.z)]; }
  V.k = Math.min(1.4, (cw() - 90) / (mx[0] - mn[0] + 20), (chh() - 220) / (mx[1] - mn[1] + 20)); V.x = (mn[0] + mx[0]) / 2; V.z = (mn[1] + mx[1]) / 2; way = w;
  return new Promise(res => { const f = () => { const t = Math.min(1, (performance.now() - T0) / D), e = t * t * (3 - 2 * t); let l = e * w.len, i = 1; const done = [w.pts[0]]; for (; i < w.pts.length; i++) { const a = w.pts[i - 1], b = w.pts[i], d = Math.hypot(b.x - a.x, b.z - a.z); if (l > d && i < w.pts.length - 1) { l -= d; done.push(b); continue; } const q = Math.min(1, l / (d || 1)); trip = { at: { x: a.x + (b.x - a.x) * q, z: a.z + (b.z - a.z) * q, a: Math.atan2(b.x - a.x, a.z - b.z) }, done }; done.push(trip.at); break; } draw(); toast(`Day ${Math.floor(from + days * e) + 1}`, 900); if (t < 1) requestAnimationFrame(f); else setTimeout(() => { trip = null; document.body.classList.remove('moving'); res(); }, 250); }; f(); });
}
function chartInput() {
  const ps = new Map(); let moved = 0, gap = 0; const soon = () => { if (!dirty) { dirty = true; requestAnimationFrame(() => { dirty = false; draw(); }); } };
  const zoom = (f, x, y) => { const wx = (x - cw() / 2) / V.k + V.x, wz = (y - chh() / 2) / V.k + V.z; V.k *= f; clampV(); V.x = wx - (x - cw() / 2) / V.k; V.z = wz - (y - chh() / 2) / V.k; soon(); };
  cv.onpointerdown = e => { if (trip) return; slide++; cv.setPointerCapture(e.pointerId); ps.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ps.size === 1) moved = 0; else { const [a, b] = [...ps.values()]; gap = Math.hypot(a.x - b.x, a.y - b.y); moved = 99; } };
  cv.onpointermove = e => { const p = ps.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (ps.size === 1) { if (moved > 8) { V.x -= dx / V.k; V.z -= dy / V.k; soon(); } } else { const [a, b] = [...ps.values()], d = Math.hypot(a.x - b.x, a.y - b.y); zoom(d / (gap || d), (a.x + b.x) / 2, (a.y + b.y) / 2); gap = d; } };
  cv.onpointerup = cv.onpointercancel = e => { if (!ps.delete(e.pointerId) || moved > 8 || e.type !== 'pointerup') return; let b = -1, bd = 34; E.PORTS.forEach((p, i) => { const q = A.site(i).h, d = Math.hypot(sx(q.x) - e.clientX, sy(q.z) - e.clientY); if (d < bd) { bd = d; b = i; } }); A.sound('tap'); if (b >= 0) choose(b); else { pick = -1; way = null; $('#c-card').hidden = true; draw(); } };
  cv.onwheel = e => { e.preventDefault(); if (!trip) zoom(Math.exp(-e.deltaY * .0015), e.clientX, e.clientY); }; addEventListener('resize', () => { if (document.body.dataset.screen === 'chart') soon(); });
}
