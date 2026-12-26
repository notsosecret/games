// Driving with friends: everyone with the same link sees the others' cars, on their own roads and in the same places.
// Each game sends where its car is five times a second (relay.js). In between, the car drives on at its speed and errors are blended out.
import * as Relay from './relay.js?v=1';
import { G, clamp } from './geo.js?v=31';
import { ref } from './roads.js?v=16';
import { text, extra } from './guide.js?v=6';
const $ = id => document.getElementById(id), HZ = 5, MAX = 7, LOCAL = /^(localhost|127\.)/.test(location.hostname) && new URLSearchParams(location.search).get('relay');
const mates = new Map(), clean = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) : '', num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : a;
let net = null, room = '', id = '', up = false, H = null, wait = 0, listT = 0, first = false;
export const on = () => !!room, list = () => [...mates.values()].filter(m => !m.gone);
export const link = () => `${location.origin}${location.pathname}#friend=${room}`;
const name = m => m.n || 'Your friend';
export function init(host) { // host: { scene, build(id, roof), place, origin, me(), say, go(mate), valid(road, car), name(), rename(v), car(id) }
  H = host; extra.marks = marks; const m = /friend=([\w-]{16,40})/.exec(location.hash); if (m) { enter(m[1]); first = true; } $('f-name').value = H.name(); $('f-name').onchange = () => H.rename(clean($('f-name').value, 20));
  $('f-share').onclick = async () => { if (!room) { enter(Relay.code()); history.replaceState(null, '', location.pathname + location.search + '#friend=' + room); } const url = link(), how = { title: 'Linke Spur', text: 'Drive with me on Linke Spur', url }; paint(); try { if (navigator.share) return await navigator.share(how); await navigator.clipboard.writeText(url); $('f-state').textContent = 'Link copied. Send it to your friend.'; } catch (e) { if (e && e.name !== 'AbortError') { $('f-state').textContent = 'Send this link: ' + url; } } };
  $('f-leave').onclick = () => { leave(); paint(); }; addEventListener('pagehide', () => { if (net) net.send({ i: id, p: 'gone' }); });
}
async function enter(code) { room = code; id = Relay.code().slice(0, 10); up = false; try { const n = await Relay.join(code, got, v => { up = v; paint(); }, LOCAL ? [LOCAL] : undefined); if (room !== code) return n.close(); net = n; } catch (e) { console.warn(e); $('f-state').textContent = 'This browser cannot connect.'; } }
export function leave() { if (net) { net.send({ i: id, p: 'gone' }); const n = net; setTimeout(() => n.close(), 400); } net = null; room = ''; up = false; for (const m of mates.values()) drop(m); mates.clear(); history.replaceState(null, '', location.pathname + location.search); }
const drop = m => { if (m.o) { m.o.g.removeFromParent(); if (m.o.free) m.o.free(); m.o = null; m.car = ''; } };
function got(o) { // a message: checked field by field, since anybody with the link can write one
  if (o.i === id) return; const k = clean(o.i, 12); let m = mates.get(k); if (o.p === 'gone') { if (m) { drop(m); mates.delete(k); H.say(`${name(m)} left`, '', 2200); paint(); } return; }
  if (!m) { if (mates.size >= MAX) return; m = { k, es: 0, ed: 0, ex: 0, en: 0, spin: 0, at: 0 }; mates.set(k, m); }
  const now = performance.now(), was = m.at ? guess(m, now) : null, back = m.gone; Object.assign(m, { n: clean(o.n, 20), car: m.car, want: H.valid.car(o.c) ? o.c : 'c63a', roof: !!o.o, r: H.valid.road(o.r) ? o.r : null, s: num(o.s, 0, 4e5), d: num(o.d, -60, 60), y: num(o.y, -7, 7), v: num(o.v, 0, 900), b: !!o.b, x: num(o.x, -1e6, 1e6), w: num(o.w, -1e6, 1e6), h: num(o.h, -500, 2e4), a: num(o.a, -7, 7), u: num(o.u, -2, 2), t: num(o.t, -2, 2), siren: !!o.k, p: clean(o.p, 8), l: clean(o.l, 12), se: clean(o.e, 12), X: num(o.X, -1, 1), Y: num(o.Y, -1, 1), last: now, gone: false });
  if (was && now - m.at < 2500 && was.r === m.r) { m.es += was.s - m.s; m.ed += was.d - m.d; if (Math.abs(m.es) > 60) m.es = 0; if (Math.abs(m.ed) > 9) m.ed = 0; } else m.es = m.ed = 0; if (was && now - m.at < 2500) { m.ex += was.x - m.x; m.en += was.w - m.w; if (Math.hypot(m.ex, m.en) > 60) m.ex = m.en = 0; } else m.ex = m.en = 0; m.at = now;
  if (was === null || back) { H.say(`${name(m)} is here`, '', 2600); wait = 0; } if (was === null) paint();
}
const guess = (m, now) => { const t = m.p === 'drive' ? Math.min(1.2, (now - m.at) / 1000) : 0, q = m.v * t; return { r: m.r, s: m.s + q, d: m.d, x: m.x - Math.sin(m.a) * q, w: m.w + Math.cos(m.a) * q, h: m.h + m.u * q }; }; // u: the slope of the road
export function step(dt, now = performance.now()) { // sends our place, moves the others
  if (!room) return; const me = H.me(); if (net && up && now > wait) { wait = now + (me.p === 'drive' ? 1000 / HZ : 1500); const r = (v, k = 100) => Math.round(v * k) / k; net.send({ i: id, n: clean(H.name(), 20), c: me.c, o: me.o, r: me.r, s: r(me.s), d: r(me.d), y: r(me.y, 1000), v: r(me.v), b: me.b ? 1 : 0, x: r(me.x), w: r(me.w), h: r(me.h), a: r(me.a, 1000), u: r(me.u, 1000), t: r(me.t, 1000), k: me.k ? 1 : 0, p: me.p, l: me.l, e: me.e, X: me.X, Y: me.Y }); }
  const f = Math.exp(-dt * 5); let near = null; for (const m of mates.values()) { if (now - m.last > 9000 && !m.gone) { m.gone = true; if (m.o) m.o.g.visible = false; H.say(`No connection to ${name(m)}`, '', 2600); } if (now - m.last > 180000) { drop(m); mates.delete(m.k); continue; } if (m.gone) continue;
    m.es *= f; m.ed *= f; m.ex *= f; m.en *= f; const q = guess(m, now), same = m.r === me.r && m.r !== 'free', X = q.x + m.ex, W = q.w + m.en, far = Math.hypot(X - me.x, W - me.w); m.far = far; m.ahead = same ? q.s - me.s : Math.cos(me.a) * (W - me.w) - Math.sin(me.a) * (X - me.x); m.q = { s: q.s + m.es, d: q.d + m.ed };
    const see = far < 1400 && (m.p === 'drive' || m.p === 'crash' || m.p === 'pause') && !H.hidden(); if (see && m.car !== m.want + m.roof) { drop(m); m.o = H.build(m.want, m.roof); m.car = m.want + m.roof; H.scene.add(m.o.g); m.o.g.rotation.order = 'YXZ'; }
    if (m.o) { const o = m.o; o.g.visible = see; if (see) { const jet = o.jet, air = jet && m.v > 60 && m.h > 0 && m.air; if (same && !jet) H.place(o.g, m.q.s, m.q.d, m.y); else { const c = H.origin(); o.g.position.set(X - c.x, q.h, -W - c.z); o.g.rotation.set(jet ? m.t : Math.atan(m.u), m.a, 0); } if (o.W) for (const w of o.W) { w.m.rotation.x -= m.v * dt / 0.34; } if (o.tint) o.tint.w = m.b ? 1 : 0; if (o.set) o.set({ gear: m.h > me.h + 30 ? 0 : 1, burn: 0, thrust: 0.6, pitch: 0, roll: 0, spin: 0, inside: false }); H.siren(m, o); } }
    if (!near || far < near.far) near = m; }
  const c = $('f-chip'), show = !!near && H.driving(); if (c.hidden === show) c.hidden = !show; if (now > listT) { listT = now + 400; if (show) { const t = `${name(near)} ${near.p === 'drive' || near.p === 'crash' ? '' : near.p === 'menu' ? 'in the menu' : 'paused'}`.trim() + (near.far < 60000 && near.p !== 'menu' ? `, ${text(near.far)}${near.far > 12 ? near.ahead > 0 ? ' ahead' : ' behind' : ''}` : ''); if (c.textContent !== t) c.textContent = t; } if (document.body.dataset.screen === 'mates' || document.body.dataset.screen === 'menu') paint(); }
}
export function marks() { return list().filter(m => m.p !== 'menu').map(m => ({ x: m.X, y: m.Y, n: name(m) })); } // for the small map
let drawn = '';
export function paint() { // the sheet, and the card in the menu for a guest
  const L = list(), key = [room, up, ...L.map(m => m.k + m.n + m.p + m.want + m.r + Math.round(m.s / 400))].join(); if (key === drawn) return; drawn = key; $('f-leave').hidden = !room; $('f-share').textContent = room ? 'Send the link again' : 'Invite a friend';
  $('f-state').textContent = !room ? 'Send a link. Whoever opens it sees your car on the road, and you see theirs.' : !up ? 'Connecting …' : L.length ? '' : 'Connected. Waiting for your friend to open the link.'; const box = $('f-list'); box.textContent = '';
  for (const m of L) { const b = document.createElement('button'), t = document.createElement('b'), s = document.createElement('span'); b.type = 'button'; b.className = 'alt mate'; t.textContent = m.p === 'menu' || !m.r ? `${name(m)} is in the menu` : `Drive to ${name(m)}`; s.textContent = [H.car(m.want), m.r && m.p !== 'menu' ? m.r === 'free' ? 'around the Chiemsee' : ref(m.r, m.s) : ''].filter(Boolean).join(', '); b.append(t, s); b.disabled = m.p === 'menu' || !m.r; b.onclick = () => H.go(m); box.append(b); }
  const ride = $('ride'); if (first) { ride.hidden = false; const m = L.find(q => q.p !== 'menu' && q.r); $('ride-n').textContent = m ? `${name(m)} is driving` : L.length ? `${name(L[0])} is here` : 'Drive with a friend'; $('ride-t').textContent = m ? `${H.car(m.want)}, ${H.where(m)}. Pick your car and tap Drive to start beside them.` : !up ? 'Connecting …' : L.length ? 'Pick your car. Once your friend is on the road, Drive starts beside them.' : 'Waiting for your friend. You can already pick your car.'; }
}
export const host = () => first ? list().find(m => m.p !== 'menu' && m.r) || null : null; // a guest's Drive button starts beside this one
export const joined = () => { first = false; };
