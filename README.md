# Switchback

A three-lap racing game that runs in any modern browser, built for phones first. Plain HTML, CSS and JavaScript with no build step.

Play: https://notsosecret.github.io/racing-game/

| | Touch | Keyboard |
|---|---|---|
| Steer | Slide on the left pad, or lean the phone with tilt steering on | ← → or A D |
| Brake | Brake button | ↓ or S |
| Boost | Boost button | Space |
| Pause | Pause button | Esc or P |

The throttle is automatic. Drive close behind a rival to fill the boost meter faster.

To run it locally: `python3 -m http.server`, then open http://localhost:8000.

Tracks are lists of corners and hills near the top of `game.js`. The Barlow Condensed font is under the SIL Open Font License (`fonts/OFL.txt`).

`tilt.js` is the tilt steering used by both games.

# Opposite Lock

A top-down 3D drift simulator in `drift/`. Play: https://notsosecret.github.io/racing-game/drift/

- `car.js`: rear-wheel-drive physics (combined-slip tyres, load transfer, driven wheel speed) plus the menu's autopilot
- `track.js`: the two courses, each a list of points in metres
- `world.js`, `model.js`, `fx.js`: scenery, the car, and smoke, sparks and tyre marks
- `lib/three.min.js`: a trimmed bundle of three.js r188 (MIT)

Keyboard: arrows or WASD to drive, Space for the handbrake, R to restart, Esc to pause.
