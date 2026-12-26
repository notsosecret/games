// A game controller (Bluetooth or cable), and vibration of the controller or the phone.
export const pad = { on: false, x: 0, y: 0, gas: 0, brk: 0 }; let was = [], act = {}, off = () => {}, dir = 0;
const NAMES = ['go', 'cam', 'siren', 'rocket', 'less', 'more', '', '', 'map', 'pause', '', 'car', 'most', 'roof', 'left', 'right']; // the standard order: A B X Y, shoulders, triggers, back, start, sticks, cross
export function init(o) { act = o; addEventListener('gamepadconnected', e => { act.found && act.found(e.gamepad.id); }); addEventListener('gamepaddisconnected', () => { pad.on = false; pad.x = pad.y = pad.gas = pad.brk = 0; act.lost && act.lost(); }); }
const get = () => { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(g => g && g.connected && g.axes.length > 1) || null; } catch { return null; } };
const curve = (v, z = 0.1) => Math.sign(v) * (Math.max(0, Math.abs(v) - z) / (1 - z)) ** 1.6 || 0;
export function poll() {
  const g = get(); if (!g) { if (pad.on) { pad.on = false; pad.x = pad.y = pad.gas = pad.brk = 0; } return; } const b = i => g.buttons[i] ? Math.max(g.buttons[i].value, g.buttons[i].pressed ? 0.01 : 0) : 0, now = NAMES.map((_, i) => b(i) > 0.5);
  pad.x = curve(g.axes[0] || 0); pad.y = -curve(g.axes[1] || 0, 0.16); pad.gas = b(7) > 0.04 ? b(7) : 0; pad.brk = b(6) > 0.04 ? b(6) : 0; if (pad.x || pad.y || pad.gas || pad.brk || now.some(Boolean)) pad.on = true;
  now.forEach((v, i) => { if (v && !was[i] && NAMES[i] && act[NAMES[i]]) act[NAMES[i]](); }); was = now;
}
// strong and weak: 0 to 1, for ms. Phones know only on and off, so a weak buzz is a short one.
let quiet = 0; export function buzz(strong, weak, ms) {
  const t = performance.now(), s = Math.max(strong, weak); if (t < quiet || s < 0.05) return; quiet = t + Math.min(ms * 0.7, 120); const g = pad.on && get(), m = g && (g.vibrationActuator || g.hapticActuators && g.hapticActuators[0]);
  try { if (m && m.playEffect) { m.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(off); return; } if (!g && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(Math.round(ms * (0.25 + 0.75 * s))); } catch { /* not on this device */ }
}
export const canBuzz = () => 'vibrate' in navigator;
