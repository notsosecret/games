# Games

Browser games built for phones first. Plain HTML, CSS and JavaScript with no build step. Each game has its own folder and its own address:

| Game | Folder | Play |
|---|---|---|
| Switchback | `switchback/` | https://notsosecret.github.io/games/switchback/ |
| Opposite Lock | `drift/` | https://notsosecret.github.io/games/drift/ |
| Hollowpyre | `hollowpyre/` | https://notsosecret.github.io/games/hollowpyre/ |
| Narrowgate | `narrowgate/` | https://notsosecret.github.io/games/narrowgate/ |

To add a game, put it in a new folder with relative links and a 1200 × 750 `cover.jpg`, then add it to the list in `index.html` and to the table above.

Shared files: `tilt.js` (tilt steering, used by both driving games), `fonts/` (Barlow Condensed, SIL Open Font License) and `drift/lib/three.min.js`.

To run it locally: `python3 -m http.server`, then open http://localhost:8000.

The games used to live in the `racing-game` repository, which now only forwards old links here.

# Switchback

A three-lap racing game in `switchback/`. Play: https://notsosecret.github.io/games/switchback/

| | Touch | Keyboard |
|---|---|---|
| Steer | Slide on the left pad, or lean the phone with tilt steering on | ← → or A D |
| Brake | Brake button | ↓ or S |
| Boost | Boost button | Space |
| Pause | Pause button | Esc or P |

The throttle is automatic. Drive close behind a rival to fill the boost meter faster.

Tracks are lists of corners and hills near the top of `game.js`.

# Opposite Lock

A top-down 3D drift simulator in `drift/`. Play: https://notsosecret.github.io/games/drift/

- `car.js`: rear-wheel-drive physics (combined-slip tyres, load transfer, driven wheel speed) plus the menu's autopilot
- `track.js`: the two courses, each a list of points in metres
- `world.js`, `model.js`, `fx.js`: scenery, the car, and smoke, sparks and tyre marks
- `lib/three.min.js`: a trimmed bundle of three.js r188 (MIT)

Keyboard: arrows or WASD to drive, Space for the handbrake, R to restart, Esc to pause.

# Hollowpyre

A Diablo-style action RPG in `hollowpyre/`: three heroes, random dungeons, loot and three bosses. Play: https://notsosecret.github.io/games/hollowpyre/

- `game.js`: simulation, combat, monsters, input and the frame loop
- `dungeon.js`: floor generation, stone textures and static geometry
- `items.js`: classes, loot tables, stats and saves (localStorage)
- `models.js`, `fx.js`, `audio.js`, `ui.js`: characters, effects, synthesised sound, and HUD and menus
- It shares `drift/lib/three.min.js` with Opposite Lock. The Grenze fonts are under the SIL Open Font License (`hollowpyre/fonts/OFL.txt`)

Keyboard and mouse: hold the left button to walk and strike, or WASD to move and J to attack. 1, 2, 3 for skills, Space to dodge, Q for a potion, E to use, I for the bag, M for the map.

# Narrowgate

A crowd battle in `narrowgate/`: collect soldiers from the blue lane, shoot down the barricade to free the barrels, and stop the horde before it reaches your squad. Play: https://notsosecret.github.io/games/narrowgate/

- `sim.js`: all the rules and the level curve (`levelSpec`). It has no browser code, so Node can import it to play battles automatically
- `view.js`: the 3D scene, instanced crowds and the numbers drawn on top
- `main.js`, `audio.js`: input, menus, saves (localStorage), and synthesised sound
- It shares `drift/lib/three.min.js`. The Kanit font is under the SIL Open Font License (`narrowgate/fonts/OFL.txt`)

Drag or slide to move, or use the arrow keys or A and D. Esc pauses.
