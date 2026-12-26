// Keeps the game, and the groups of roads you choose, on this device. sw.js serves them when there is no connection.
const NAME = 'linke-spur', can = 'serviceWorker' in navigator && 'caches' in window && (location.protocol === 'https:' || location.hostname === 'localhost'), $ = id => document.getElementById(id); let list = null, busy = false, group = '';
const lib = async () => list || (list = await (await fetch('data/offline.json')).json()), abs = u => new URL(u, location.href).href;
async function put(c, url) { const u = abs(url); if (await c.match(u)) return 0; const r = await fetch(u); if (!r.ok) throw new Error(url); const n = +r.headers.get('content-length') || 0; await c.put(u, r); return n; }
async function clean(c) { // older versions of a file go once the new one is here
  const by = {}; for (const r of await c.keys()) { const u = new URL(r.url); (by[u.pathname] = by[u.pathname] || []).push([+u.searchParams.get('v') || 0, r]); } for (const k in by) if (by[k].length > 1) { by[k].sort((a, b) => b[0] - a[0]); for (const [, r] of by[k].slice(1)) await c.delete(r); }
}
async function shell() { // the game itself: everything this page has loaded, the page, and what only some cars need
  const c = await caches.open(NAME), L = await lib(), own = performance.getEntriesByType('resource').map(e => e.name).filter(n => n.startsWith(location.origin) && (/\.(js|css|woff2|wasm)(\?|$)/.test(n) || /\/data\/(far\.jpg|route\.bin|trees\.webp|hochfelln|ways|landmarks)/.test(n))); for (const u of [...own, ...L.shell]) await put(c, u);
  for (const u of ['./', 'index.html', 'data/roads.json', 'data/offline.json', 'data/exits.json?v=1']) { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) await c.put(abs(u), r); } for (const g of kept()) if (L.groups[g]) for (const f of L.groups[g].files) await put(c, f); await clean(c);
}
const kept = () => { try { return JSON.parse(localStorage.getItem('linke-spur-kept')) || []; } catch { return []; } }, keep = v => { try { localStorage.setItem('linke-spur-kept', JSON.stringify(v)); } catch { /* private mode */ } };
export async function pick(g) { group = g; const b = $('b-keep'); if (!can || !b) return; try { const q = (await lib()).groups[g]; if (group !== g || busy) return; b.hidden = !q; if (q) { const has = kept().includes(g); b.textContent = has ? `Saved on this device: ${g}. Tap to remove` : `Save ${g} for driving offline (${Math.max(1, Math.round(q.bytes / 1e6))} MB)`; } } catch { b.hidden = true; } }
async function toggle() {
  if (busy) return; const g = group, b = $('b-keep'), L = await lib(), c = await caches.open(NAME), files = L.groups[g].files; busy = true;
  try { if (kept().includes(g)) { keep(kept().filter(x => x !== g)); const need = new Set([...kept().flatMap(x => L.groups[x] ? L.groups[x].files : []), 'data/route.bin?v=3']); for (const f of files) if (!need.has(f)) await c.delete(abs(f)); }
    else { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); let n = 0; const Q = files.slice(), run = async () => { while (Q.length) { await put(c, Q.shift()); b.textContent = `Saving ${g}: ${Math.round(++n / files.length * 100)} %`; } }; await Promise.all([run(), run(), run(), run()]); await shell(); keep([...new Set([...kept(), g])]); }
    busy = false; pick(group);
  } catch { busy = false; b.textContent = 'That did not work. Check the connection and tap again.'; }
}
export function init() { if (!can) return; $('b-keep').onclick = toggle; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); const go = () => shell().catch(() => {}); setTimeout(go, 9000); }
