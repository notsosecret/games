import { Battle, UPGRADES, LANE } from './sim.js';
import { View } from './view.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id), KEY = 'narrowgate', STEP = 1 / 60;
const save = Object.assign({ level: 1, best: 0, gold: 0, sound: true, up: {} }, read());
save.up = Object.assign({ recruits: 0, bows: 0, barrels: 0 }, save.up);
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play on without saving */ } }

let view, battle, screen = 'menu', demo = true, acc = 0, last = 0, endT = 0, slow = 0, frames = 0, hint = '', seen = {}, keys = {};
try { view = new View($('view'), $('over')); } catch (err) { console.error(err); show('fail'); }

function show(s) { screen = s; document.body.dataset.screen = s; if (s !== 'play') audio.mood(0); }
function say(text) { if (hint === text) return; hint = text; if (text) $('hint').textContent = text; $('hint').classList.toggle('on', !!text); }
const num = n => n.toLocaleString('en-US');

function fresh(isDemo) { demo = isDemo; battle = new Battle(isDemo ? 3 : save.level, isDemo ? { recruits: 4 } : save.up); view.reset(battle); acc = 0; endT = 0; seen = {}; say(''); }
function start() { audio.init(); fresh(false); $('h-level').textContent = `Battle ${save.level}`; show('play'); audio.sfx('start'); }
function menu() { fresh(true); show('menu'); shop(); $('b-play').textContent = save.level > 1 ? `Start battle ${save.level}` : 'Start battle'; $('b-reset').hidden = save.level === 1 && !save.gold; $('b-reset').textContent = 'Start over'; }

function shop() {
  for (const box of document.querySelectorAll('.shop')) {
    box.replaceChildren(...Object.entries(UPGRADES).map(([k, u]) => {
      const l = save.up[k], cost = u.cost(l), b = document.createElement('button'); b.className = 'buy'; b.disabled = save.gold < cost;
      b.innerHTML = `<b></b><span></span><em></em>`; b.children[0].textContent = u.name; b.children[1].textContent = u.text(l + 1); b.children[2].textContent = num(cost);
      b.setAttribute('aria-label', `${u.name}: ${u.text(l + 1)}, costs ${cost} gold`);
      b.onclick = () => { if (save.gold < cost) return; audio.init(); save.gold -= cost; save.up[k]++; store(); audio.sfx('buy'); shop(); }; return b;
    }));
  }
  for (const g of document.querySelectorAll('.gold')) g.textContent = `${num(save.gold)} gold`;
}
function finish() {
  const b = battle, won = b.state === 'won', bonus = won ? 40 + 20 * b.level : 0; save.gold += b.gold + bonus;
  $('e-title').textContent = won ? 'The bridge holds!' : 'Overrun';
  $('e-text').textContent = won ? `${num(b.count)} of your soldiers are still standing. You earned ${num(b.gold + bonus)} gold.` : `${num(b.left)} of the ${num(b.total)} enemies were still standing. You earned ${num(b.gold)} gold to try again stronger.`;
  if (won) { save.level++; save.best = Math.max(save.best, b.level); } $('b-next').textContent = won ? `Start battle ${save.level}` : 'Try again'; store(); shop(); show('end'); $('end').classList.toggle('lost', !won);
}
function coach() { // first battle only: explain each thing when it matters
  const b = battle; if (save.level > 1 || demo) return; const loose = b.n && b.ez.subarray(0, b.n).some((z, i) => b.eu[i] > 2 && z < 9);
  if (Math.abs(b.goal) > 1) seen.moved = true; if (b.count > 15) seen.gate = true; if (b.breaks) seen.wood = true;
  say(b.volley > 0 ? '' : !seen.moved && b.t < 7 ? 'Slide left or right to move your squad' : !seen.gate && b.t < 16 ? 'Stand in the blue lane to collect soldiers' : loose && b.t < 40 && Math.abs(b.x) > 2.5 ? 'They are close! Line up with them and shoot' : seen.gate && !seen.wood && b.t < 45 ? 'Shoot down the barricade on the right to free the barrels' : '');
}
function autopilot() { const b = battle; let z = 99, x = 0; for (let i = 0; i < b.n; i++) if (b.eu[i] > 2 && b.ez[i] < z) { z = b.ez[i]; x = b.ex[i]; } b.goal = z < 8 ? x : Math.sin(b.t * 0.5) > 0 ? -LANE : LANE; b.count = Math.max(b.count, 20); }

function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (document.hidden) return;
  const live = screen === 'play' || screen === 'menu';
  if (live) {
    if (screen === 'play') { if (keys.l) battle.goal = Math.max(-4.05, battle.goal - 9 * dt); if (keys.r) battle.goal = Math.min(4.05, battle.goal + 9 * dt); }
    acc += dt; while (acc >= STEP) { acc -= STEP; if (demo) autopilot(); battle.step(STEP); }
    for (const ev of battle.events) { view.event(ev); if (!demo) audio.sfx(ev[0] === 'gain' && ev[3] > 4 ? 'big' : ev[0]); } battle.events.length = 0;
    if (screen === 'play') {
      const gone = 1 - battle.left / battle.total; $('h-bar').style.transform = `scaleX(${1 - gone})`; $('h-left').textContent = num(battle.left); $('h-gold').textContent = num(battle.gold); $('h-fire').classList.toggle('on', battle.volley > 0); audio.mood(battle.state === 'play' ? 0.25 + 0.75 * gone : 0); coach();
      if (battle.state !== 'play') { say(''); endT += dt; if (endT > 1.5) finish(); }
    } else if (battle.state !== 'play' || battle.t > 60) fresh(true);
  }
  view.draw(battle, live ? dt : 0, screen === 'play');
  // Drop the resolution if the phone can't keep up
  if (live && dt > 0) { frames++; slow += dt; if (frames === 90) { if (slow / 90 > 1 / 42 && view.quality > 0.5) { view.quality -= 0.17; view.resize(); } frames = slow = 0; } }
}

let grab = null;
addEventListener('pointerdown', ev => { audio.wake(); if (screen === 'play' && !ev.target.closest('button')) grab = { id: ev.pointerId, x: ev.clientX, from: battle.goal, unit: view.unit }; });
addEventListener('pointermove', ev => { if (grab?.id !== ev.pointerId || screen !== 'play') return; const g = grab.from + (ev.clientX - grab.x) * grab.unit * 1.25, c = Math.max(-4.05, Math.min(4.05, g)); battle.goal = c; if (c !== g) { grab.x = ev.clientX; grab.from = c; } });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, ev => { if (grab?.id === ev.pointerId) grab = null; });
const side = c => c === 'ArrowLeft' || c === 'KeyA' ? 'l' : c === 'ArrowRight' || c === 'KeyD' ? 'r' : '';
addEventListener('keydown', ev => { const s = side(ev.code); if (s) keys[s] = true; if ((ev.code === 'Escape' || ev.code === 'KeyP') && !ev.repeat) screen === 'play' ? pause() : screen === 'pause' && resume(); });
addEventListener('keyup', ev => { const s = side(ev.code); if (s) keys[s] = false; });
addEventListener('touchmove', ev => { if (!ev.target.closest('.sheet')) ev.preventDefault(); }, { passive: false }); addEventListener('contextmenu', ev => ev.preventDefault());
function pause() { if (battle.state !== 'play') return; grab = null; keys = {}; show('pause'); }
function resume() { audio.init(); show('play'); }
function sound() { for (const b of document.querySelectorAll('.b-sound')) b.textContent = save.sound ? 'Turn sound off' : 'Turn sound on'; audio.setOn(save.sound); }

if (view) {
  $('b-play').onclick = $('b-next').onclick = $('b-again').onclick = start; $('b-pause').onclick = pause; $('b-resume').onclick = resume; $('b-quit').onclick = $('b-menu').onclick = menu;
  $('b-reset').onclick = ev => { if (ev.target.textContent !== 'Tap again to erase') { ev.target.textContent = 'Tap again to erase'; return; } Object.assign(save, { level: 1, gold: 0, up: { recruits: 0, bows: 0, barrels: 0 } }); store(); menu(); };
  for (const b of document.querySelectorAll('.b-sound')) b.onclick = () => { save.sound = !save.sound; store(); sound(); audio.init(); audio.sfx('tap'); };
  addEventListener('resize', () => view.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.hush(); if (screen === 'play') pause(); } else audio.wake(); });
  sound(); (document.fonts?.load('italic 800 40px Kanit') || Promise.resolve()).catch(() => {}).then(() => { menu(); requestAnimationFrame(frame); });
  if (location.hash === '#test') window.game = { get battle() { return battle; }, view, save, start, menu, frame };
}
