# Games

Browser games built for phones first. Plain HTML, CSS and JavaScript with no build step. Each game has its own folder and its own address:

| Game | Folder | Play |
|---|---|---|
| Switchback | `switchback/` | https://notsosecret.github.io/games/switchback/ |
| Opposite Lock | `drift/` | https://notsosecret.github.io/games/drift/ |
| Hollowpyre | `hollowpyre/` | https://notsosecret.github.io/games/hollowpyre/ |
| Narrowgate | `narrowgate/` | https://notsosecret.github.io/games/narrowgate/ |
| Sway | `sway/` | https://notsosecret.github.io/games/sway/ |
| Orrowen | `orrowen/` | https://notsosecret.github.io/games/orrowen/ |
| Linke Spur | `linke-spur/` | https://notsosecret.github.io/games/linke-spur/ |
| Leeward | `leeward/` | https://notsosecret.github.io/games/leeward/ |

To add a game, put it in a new folder with relative links and a 1200 × 750 `cover.jpg`, then add it to the list in `index.html` and to the table above.

Shared files: `engine/` (live engine sound, see below), `tilt.js` (tilt steering, used by the driving games), `fonts/` (Barlow Condensed, SIL Open Font License) and `drift/lib/three.min.js`.

To run it locally: `python3 -m http.server`, then open http://localhost:8000.

The games used to live in the `racing-game` repository, which now only forwards old links here.

# Engine sound

`engine/` simulates a car engine live in the browser, from [Firing Order](https://github.com/Meenic/firing-order) by Meenic (MIT, `engine/LICENSE`). `src/firing-order.cpp` is the original, unchanged; `src/bridge.cpp` lets a game set the revs and throttle; `src/build.sh` compiles both to `firing-order.wasm`. `engine/worker.js` runs it in the background and `engine/engine.js` plays the result, brightened so a phone speaker can carry it. How to use it is at the top of `engine/engine.js`.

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

# Sway

A multiplayer map game in `sway/`: start an influence bubble at your GPS location, grow it, and hold the biggest share of your area. Play: https://notsosecret.github.io/games/sway/

The whole game is `sway/index.html`. `lib/` holds Leaflet 1.9.4 (BSD-2) and a small bundle of nostr-tools (public domain).

- **Land:** at each point a bubble's strength is grip × (1 − d²/r²), and the strongest bubble holds the point. The grey wild bubbles come from a hash of their location, so everyone sees the same ones
- **Cities:** `lib/cities.js` lists about 1,600 cities with 250,000 people or more (GeoNames, CC BY 4.0). Wild bubbles there are smaller and there are more of them
- **Springs and drops:** also placed by a hash, and owned by whoever holds the land under them. A spring adds 10% income. Drops are new every 20 minutes and are collected by tapping. Nothing in the game needs walking
- **Shared world:** there is no server of our own. Each player signs one record (kind 30078) with a key kept in their browser and sends it to the public Nostr relays in `RELAYS`. To use your own relay, change that list
- **Privacy:** the published position is a grid cell of about 1.8 km plus a nudge derived from the public key, so it is up to 2 km off. GPS is only read to place or move the main bubble, and the exact position stays on the device. Outposts are published where the player taps
- **Cheating:** records are signed, so nobody can change another player's bubble, but players report their own levels and position. Values are clamped to the game's limits. Stopping a modified client needs a real server
- **Removing a player:** tap their bubble, choose Copy player ID and add the ID to `REMOVED`. Every game then ignores them. Copies on the relays stay until that player's browser next opens the game and asks for deletion
- **Resetting the world:** change the version at the end of `TAG`. Records are signed by players, so only their own browsers can ask the relays to delete old ones
- **Map:** tiles come from openstreetmap.org, which is fine for light use only. For many players, set `TILES` to another provider

To test with a local relay, open `sway/?relay=ws://localhost:7777`. Only localhost addresses are accepted.

The landing page is `sway/welcome.html`: https://notsosecret.github.io/games/sway/welcome.html. Its battles are staged in the `CITIES` list with made-up players and never touch the live game. The maps in `sway/cities/` are water, parks and main roads from Overture Maps and OpenStreetMap (ODbL), in units of 10 m from the city centre.

# Orrowen

An open-world fantasy RPG in `orrowen/`: one island, 57 places, 11 dungeons, a main story and ten side quests. Play: https://notsosecret.github.io/games/orrowen/

The whole game is `orrowen/index.html`: styles, fonts, three.js r186 (MIT) and the game code are all inside it, except for the scanned surfaces and models of the Emberwood in `orrowen/assets/` (7 MB). If those fail to load, the Emberwood falls back to its painted look. They are made from CC0 scans by [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com). The code sections are marked with their original file names, such as `// ../orrowen/js/player.js`. Saves are kept in the browser (localStorage). Alegreya Sans and Grenze Gotisch are under the SIL Open Font License (`orrowen/OFL.txt`).

Keyboard and mouse: WASD to move, mouse to look, left button to attack, right button to block, F to cast, E to use, Space to jump, X to dodge, M for the map, I for the satchel, Esc for settings. Touch controls appear on phones.

# Linke Spur

A drive on the A 1 and A 8 between Salzburg and Munich in `linke-spur/`, 135 km at true length in either direction, and on the country roads from the Grabenstätt exit to Kössen, via Schleching (26 km) or via Reit im Winkl (33 km), there and back. All single-digit autobahns, A 1 to A 9, are there too: 44 sections of about 120 km, both ways, that lead into each other, with a choice where two of them meet. Traunstein and its main roads are a network of their own: 16 drives (about 49 km of road) with a choice at every junction, reached from the exits Bergen, Siegsdorf-West and Siegsdorf-Ost. One road is in Belgium: Ertvelde to Eeklo, 13 km, there and back. Play: https://notsosecret.github.io/games/linke-spur/

| | Touch | Keyboard |
|---|---|---|
| Steer | Slide on the left pad, or lean the phone with tilt steering on | ← → or A D |
| Gas and brake | Gas and Brake buttons | ↑ ↓ or W S |
| Cruise control | Tap the speed, − and + change it | E, + and − |
| Siren, rockets, camera, pause | Buttons at the top | B, R, C, P |

Real: the course of the road, lanes and speed limits where OpenStreetMap has them, exits, bridges, tunnels, terrain, forests, lakes, and the position and size of buildings. The ground is a satellite photo. Made up: the look of buildings and trees, some noise and crash barriers, speed cameras, electronic speed signs and all traffic. There are no street-level photos in it: Google's terms do not allow building a game from Street View pictures, so the pause menu links to the same spot in Street View instead.

At the Grabenstätt exit and at every fork after it a card asks which way to go. The menu starts a drive on any of the roads, and "Turn around" in the pause menu continues in the other direction at the same spot. Where the roads to Kössen cross the A 8, `motorway()` in `world.js` builds the real autobahn below the bridge. Country roads have oncoming traffic; cruise control slows down for bends.

With the siren on, cars ahead leave your lane and stay out of it (`P.siren` in `traffic.js`). There are 13 cars from 285 to 2,220 kW, listed in `MODELS` in `main.js`; the C 63 S (saloon, coupé, cabriolet), the Bugatti Chiron and the Yangwang U9 Xtreme (electric, 503 km/h, one gear) use the real power and size and about the real weight, the others are made up. The map in the menu and the pause screen starts a drive anywhere on the route.

Files: `main.js` (driving, cars, controls, rules, camera), `roads.js` (the roads, their places and the forks; its first lines say how to add a road), `map.js` (the map), `geo.js` (loads the route), `world.js` (landscape and road, built in 500 m pieces), `mats.js` (materials), `rest.js` (slip roads, service areas and petrol stations beside the autobahn; their places come from `exits.json` next to each route, made from Overture Maps data), `pit.js` (driving through a petrol station), `signs.js`, `cars.js`, `c63body.js` and `c63.js` (outside and inside of the C 63 S, modelled from photos, with an invented number plate), `hyper.js` (outside of the U9 Xtreme), `traffic.js`, `rockets.js` (blows up whatever blocks your lane), `line.js` (the racing line and how fast each metre can be taken; cruise follows it, uses all lanes when they are empty and overtakes), `siren.js` (the blue lights: roof bar, flashers, glare and the light they throw), `skid.js` (the rear stepping out in fast corners, tyre smoke and rubber), `sky.js` (morning, evening, rain, night), `audio.js` (road and wind noise, plus the shared `engine/`), `v8/` (the sound of the C 63 S: the same simulation with its own engine, built by `v8/src/build.sh`). It also uses `drift/lib/three.min.js` and `tilt.js`.

More parts: `own.js` (shapes and paint of the made-up cars and the Chiron; `hyper.js` builds them), `cabin.js` (their interiors, one style for each car), `modes.js` (time trials with a ghost, challenges), `damage.js` (dents, crashes, repair), `pad.js` (game controllers), `seasons.js` (snow, leaves; "Today" follows the date), `studio.js` (photo mode, replay, clips), `offline.js`, `sw.js` and `data/offline.json` (roads kept for driving without a connection; run `node linke-spur/offline.mjs` after changing any file).

`friend.js` and `relay.js` let friends drive together: the invitation link holds a random room code, each game sends the place of its car five times a second, encrypted with a key made from that code, over two free public MQTT relays at once. To test without them, run a local relay and open the game with `?relay=ws://localhost:9001`.

`landmarks.js` and `data/landmarks.json` hold 462 churches, chapels and castles near the roads in their surveyed shape, from the LoD2 building model of the Bayerische Vermessungsverwaltung (CC BY 4.0).

Free roaming (`roam.js`, `area.js`) is its own small world: 26 by 20 km around the Chiemsee with all 2,770 km of streets and tracks. `data/free/net.bin` holds the streets as edges between junctions with their names, widths, limits and heights, `data/free/<i>_<j>.bin` the land every 10 m, houses, trees and junction corners of 2 km squares, loaded around the car, and `land.jpg` the satellite picture. `area.js` reads and draws it, `roam.js` steers, follows streets, finds ways (Dijkstra) and moves the traffic. The heights are from the 1 m laser model of Bavaria (DGM1).

`roads.html` is a separate page with a map and a list of every road in the game. It reads the list from `roads.js` and the lines from `data/roads.json`; run `python3 linke-spur/roads.py` after adding a road.

Traunstein is in `traunstein.js` (names, signs, streets and every choice at a junction, written by a script from the road data) and `data/ts/`: one folder for each drive, and short ones, named after three junctions, for the turns between them.

The traffic lights round Traunstein are in `tlights.js` (where they stand, from OpenStreetMap, written by a script) and `lights.js` (when they change, the posts and lamps, and where cars have to stop). With the siren on, the next lights turn green.

Where country roads part or cross, `arms.js` draws the road you do not take as a real road: surface, lines, pavements, and round corners. The lines of all roads come from `data/ways.json`; run `python3 linke-spur/arms.py` after adding or changing a country road.

The map that opens during a drive is `nav.js`: it works out the way to the place picked on it over the choices in `FORKS`, and answers the junction cards. `roads.py` writes the lengths it needs.

`ride.html` sets up a ride (road, start, finish, car, conditions, traffic, name) and puts it into a link that `main.js` reads (`shared`). Both pages draw their map with `roadmap.js`.

Data in `data/` (Salzburg to Munich, and the distant hills for all roads), `data/ae/` (Munich to Salzburg), `data/ks/`, `data/kw/` (to Kössen via Schleching and via Reit im Winkl), `data/rs/`, `data/rw/` (back), `data/ee/`, `data/er/` (Ertvelde to Eeklo and back; `ee/far.*` is shared by both), `data/ab/` (the other autobahns, one folder per section, `r` for the way back; `far.*` is shared by both): © OpenStreetMap contributors (ODbL) and Overture Maps Foundation (December 2026); contains modified Copernicus Sentinel data 2025 and 2026; elevation from Mapzen Terrain Tiles. Lettering: a subset of D-DIN (SIL Open Font License, `fonts/OFL.txt`). Road and land heights: laser terrain model DGM1 of the Bayerische Vermessungsverwaltung (CC BY 4.0) in Bavaria, the 20 m laser terrain model by Sonny (https://sonny.4lima.de, CC BY 4.0) on the autobahns elsewhere in Germany (on roads in Bavaria it is 9 to 15 cm off the 1 m model at half of all places, and within 40 cm at 95 %), Copernicus DEM GLO-30 for a few distant hills, DGM Österreich in Austria.

# Leeward

A sailing and trading game in the Caribbean of 1680, in `leeward/`. Play: https://notsosecret.github.io/games/leeward/

- `econ.js`: goods, towns, prices, ships, contracts and news. No graphics, so it can be tested in Node
- `geo.js`: the map (coast, heights, depths), land shape and way-finding for ships
- `world.js`, `ships.js`, `build.js`: sea, land, towns and light; ships, sails and wakes; the model builder
- `main.js`, `ui.js`, `audio.js`: sailing, pirates and saving (localStorage); port screens and chart; synthesised sound
- `map.png`: three grey pictures stacked (coast distance, land height, sea depth), made by `tools/bake.py` from Natural Earth coastlines (public domain) and Terrarium elevation tiles (Mapzen/AWS: SRTM, GMTED2010, ETOPO1). Small islands are drawn larger than life

Fonts: IM Fell Double Pica and Alegreya Sans, SIL Open Font License (`leeward/fonts/`).

Keyboard: A and D steer, W and S set or furl the sails, Space fires, M opens the chart. Raise the `?v=` numbers in `index.html` when files change.
