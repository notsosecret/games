// Small messages between the players of one room. The game has no server of its own, so they travel over free public MQTT relays.
// Every message is encrypted with a key that only the invitation link holds; the relays see random bytes under a random name.
// Two relays are used at once, so one may fail: messages carry a number and the second copy is dropped.
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder(), b64 = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const code = () => b64(crypto.getRandomValues(new Uint8Array(15)));
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }, size = n => { const o = []; do { const d = n % 128; n = Math.floor(n / 128); o.push(n ? d | 128 : d); } while (n); return o; };
const packet = (type, ...parts) => { const n = parts.reduce((a, p) => a + p.length, 0), h = [type, ...size(n)], o = new Uint8Array(h.length + n); o.set(h); let i = h.length; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
function line(url, topic, got, changed) { // one connection, renewed when it breaks
  let ws = null, up = false, shut = false, tries = 0, ping = 0, buf = new Uint8Array(0);
  const set = v => { if (up !== v) { up = v; changed(); } }, open = () => {
    if (shut) return; buf = new Uint8Array(0); try { ws = new WebSocket(url, 'mqtt'); } catch { return again(); } ws.binaryType = 'arraybuffer'; const mine = ws, late = setTimeout(() => mine.close(), 12000);
    ws.onopen = () => mine.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 40], str('ls' + code().slice(0, 14)))); ws.onclose = () => { clearTimeout(late); clearInterval(ping); if (mine === ws) { set(false); again(); } }; ws.onerror = () => {};
    ws.onmessage = e => { const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b; for (;;) { let n = 0, m = 1, i = 1; for (;;) { if (i >= buf.length || i > 4) return; n += (buf[i] & 127) * m; m *= 128; if (!(buf[i++] & 128)) break; } if (n > 9000) return mine.close(); if (buf.length < i + n) return; const kind = buf[0] >> 4, body = buf.slice(i, i + n); buf = buf.slice(i + n);
      if (kind === 2) { if (body[1]) return mine.close(); mine.send(packet(0x82, [0, 1], str(topic), [0])); clearInterval(ping); ping = setInterval(() => mine.readyState === 1 && mine.send(packet(0xc0)), 18000); } else if (kind === 9) { clearTimeout(late); if (body[2] > 2) return mine.close(); tries = 0; set(true); } else if (kind === 3) got(body.slice(2 + body[0] * 256 + body[1])); } };
  }, again = () => { if (!shut) setTimeout(open, Math.min(30000, 1500 * 2 ** tries++)); };
  open(); return { up: () => up, send(p) { if (up && ws.readyState === 1 && ws.bufferedAmount < 20000) ws.send(packet(0x30, str(topic), p)); }, close() { shut = true; if (ws) ws.close(); } };
}
export async function join(room, got, changed, relays = RELAYS) { // got(object), changed(connected)
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('linke-spur ' + room))), key = await crypto.subtle.importKey('raw', h.slice(0, 16), 'AES-GCM', false, ['encrypt', 'decrypt']), topic = 'linkespur/' + b64(h.slice(16, 32)), seen = new Map(), L = [];
  const take = async p => { if (p.length < 30 || p.length > 2000) return; let o; try { o = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.slice(0, 12) }, key, p.slice(12)))); } catch { return; } if (!o || typeof o.i !== 'string' || !(o.q > (seen.get(o.i) || 0))) return; seen.set(o.i, o.q); got(o); };
  const note = () => changed(L.some(l => l.up())); let q = Date.now(), third = 0; for (const u of relays.slice(0, 2)) L.push(line(u, topic, take, note)); if (relays[2]) third = setTimeout(() => { if (!L.some(l => l.up())) L.push(line(relays[2], topic, take, note)); }, 7000);
  return { up: () => L.some(l => l.up()), async send(o) { o.q = q = Math.max(q + 1, Date.now()); const iv = crypto.getRandomValues(new Uint8Array(12)), b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o)))), p = new Uint8Array(12 + b.length); p.set(iv); p.set(b, 12); for (const l of L) l.send(p); }, close() { clearTimeout(third); for (const l of L) l.close(); } };
}
