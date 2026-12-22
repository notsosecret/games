// Tilt steering shared by both games. Tilt.value runs from -1 (left) to 1 (right).
'use strict';
window.Tilt = (() => {
  const FULL = 24, DEAD = 1.5; // degrees of lean for full lock, and the still zone in the middle
  let on = false, lean = 0, seen = 0, wait = null, lock = null, wantLock = false;
  const rad = Math.PI / 180;
  function read(e) {
    if (e.beta === null || e.gamma === null) return;
    // The direction "up" as the phone sees it. This holds however the phone is tipped towards you,
    // which the raw angles do not.
    const b = e.beta * rad, g = e.gamma * rad, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b);
    const a = ((screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : window.orientation) || 0) * rad;
    let right = x * Math.cos(a) - y * Math.sin(a); const top = x * Math.sin(a) + y * Math.cos(a);
    if (Math.abs(a) > 0.1 && top < -0.35) right = -right; // some browsers count the screen angle the other way round
    const now = Math.asin(Math.max(-1, Math.min(1, -right))) / rad;
    lean = seen ? lean + (now - lean) * 0.45 : now; seen = Date.now();
    if (wait) { const f = wait; wait = null; f(true); }
  }
  // Has to be called from a tap: iPhones show a permission prompt here.
  // Resolves to 'ok', 'denied' or 'missing' (no sensor).
  async function enable() {
    if (on) return 'ok';
    const E = window.DeviceOrientationEvent; if (!E) return 'missing';
    if (typeof E.requestPermission === 'function') { let r; try { r = await E.requestPermission(); } catch { r = 'denied'; } if (r !== 'granted') return 'denied'; }
    if (on) return 'ok';
    seen = 0; addEventListener('deviceorientation', read);
    const got = await new Promise(done => { wait = done; setTimeout(() => { if (wait === done) { wait = null; done(false); } }, 1500); });
    if (!got) { removeEventListener('deviceorientation', read); return 'missing'; }
    on = true; return 'ok';
  }
  function disable() { removeEventListener('deviceorientation', read); on = false; lean = 0; awake(false); }
  // Steering by tilt involves few touches, so stop the screen from dimming during a race.
  async function awake(v) {
    wantLock = v;
    try { if (v && !lock && navigator.wakeLock && !document.hidden) { const l = await navigator.wakeLock.request('screen'); if (!wantLock) { l.release(); return; } lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); } else if (!v && lock) { const l = lock; lock = null; await l.release(); } } catch { /* not supported, or low power mode */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wantLock) awake(true); });
  const why = { denied: 'Motion access was refused. Close this tab fully, reopen the game and tap Allow.', missing: 'No tilt sensor found on this device.' };
  return { enable, disable, awake, why, get on() { return on; }, get lean() { return lean; },
    get value() { if (!on || Date.now() - seen > 2000) return 0; const m = Math.min(1, Math.max(0, (Math.abs(lean) - DEAD) / (FULL - DEAD))); return Math.sign(lean) * m ** 1.15; } };
})();
