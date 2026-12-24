// The road network: what each road is called, what lies along it, and where the driver can choose.
// To add a road: bake its data into data/<id>/, describe it here, and add a fork that leads to it.
//   places  [s, name, kind]: 1 = town signs where the limit drops to 50 near s, 0 = only a name on the way
//   refs    [s, number]: the road number from s on.   border: where Germany and Austria meet
//   ways    [s, rows, options]: yellow direction signs, s < 0 counts from the end.   kreis: the district on town signs
import { SECTIONS, CROSS } from './autobahn.js?v=5';
const PLACES = {
  low: [[4850, 'Stegen', 0], [7950, 'Staudach-Egerndach', 1], [9900, 'Marquartstein', 1]],
};
export const ROADS = {
  a8: { name: 'Salzburg to Munich, A 8', from: 'Salzburg', goal: 'Munich', sign: 'München', big: ['Rosenheim', 'Holzkirchen'], last: 'München-Ramersdorf', lastRef: '91', austria: s => s < 9300, end: ['Welcome to Munich', 'You have reached Ramersdorf, where the A 8 becomes a city street.'] },
  ae: { name: 'Munich to Salzburg, A 8', from: 'Munich', goal: 'Salzburg', sign: 'Salzburg', big: ['Rosenheim', 'Holzkirchen'], last: 'Salzburg', lastRef: 'A 1', austria: (s, L) => s > L - 9300, end: ['Welcome to Salzburg', 'You have reached the edge of the city, where this drive ends.'] },
  ks: { name: 'Grabenstätt to Kössen via Schleching', short: 'Kössen via Schleching', from: 'Grabenstätt', goal: 'Kössen', places: [...PLACES.low, [14280, 'Raiten', 0], [16660, 'Mettenham', 1], [17970, 'Schleching', 1], [19805, 'Ettenhausen', 0], [23105, 'Klobenstein', 0], [24445, 'Kössen', 1]], refs: [[0, 'St 2096'], [8085, 'B 305'], [11605, 'B 307'], [22935, 'B 176']], ways: [[40, [['Marquartstein', 0], ['Kössen', 0]]], [8060, [['Marquartstein', 0], ['Reit im Winkl', 0]]], [11380, [['Reit im Winkl', 0], ['Schleching', 1], ['Kössen', 1]], { h: 1.3, e: 0.8 }]], border: 22935, end: ['Welcome to Kössen', 'You came the short way, through the gorge at Klobenstein.'] },
  kw: { name: 'Grabenstätt to Kössen via Reit im Winkl', short: 'Kössen via Reit im Winkl', from: 'Grabenstätt', goal: 'Kössen', places: [...PLACES.low, [12890, 'Unterwössen', 1], [17560, 'Oberwössen', 1], [23945, 'Reit im Winkl', 1], [29335, 'Kaltenbach', 0], [31830, 'Kössen', 1]], refs: [[0, 'St 2096'], [8085, 'B 305'], [27490, 'B 172'], [32440, 'B 176']], ways: [[40, [['Marquartstein', 0], ['Kössen', 0]]], [8060, [['Marquartstein', 0], ['Reit im Winkl', 0]]], [11380, [['Reit im Winkl', 0], ['Schleching', 1], ['Kössen', 1]], { h: 1.3, e: 0.8 }]], border: 27490, end: ['Welcome to Kössen', 'You came the long way, over the pass at Reit im Winkl.'] },
  rs: { name: 'Kössen to the A 8 via Schleching', short: 'A 8 via Schleching', from: 'Kössen', goal: 'A 8', to: 'the A 8', places: [[2835, 'Klobenstein', 0], [6260, 'Ettenhausen', 0], [7345, 'Schleching', 1], [8930, 'Mettenham', 1], [11420, 'Raiten', 0], [14440, 'Marquartstein', 1], [17650, 'Staudach-Egerndach', 1], [22125, 'Stegen', 0], [25740, 'A 8', 0]], refs: [[0, 'B 176'], [3045, 'B 307'], [14440, 'B 305'], [17930, 'St 2096']], ways: [[-420, [['A 8 München', 1], ['Traunstein', 0]]]], border: 3045 },
  rw: { name: 'Kössen to the A 8 via Reit im Winkl', short: 'A 8 via Reit im Winkl', from: 'Kössen', goal: 'A 8', to: 'the A 8', places: [[3675, 'Kaltenbach', 0], [6270, 'Reit im Winkl', 1], [15740, 'Oberwössen', 1], [18285, 'Unterwössen', 1], [21605, 'Marquartstein', 1], [24810, 'Staudach-Egerndach', 1], [29265, 'Stegen', 0], [32880, 'A 8', 0]], refs: [[0, 'B 176'], [1115, 'B 172'], [5710, 'B 305'], [25085, 'St 2096']], ways: [[-420, [['A 8 München', 1], ['Traunstein', 0]]]], border: 5710 },
  be: { name: 'Bernau to Eggstätt via Prien', short: 'Eggstätt via Prien', from: 'Bernau', goal: 'Eggstätt', kreis: 'Rosenheim', places: [[1555, 'Weisham', 0], [2790, 'Prien am Chiemsee', 1], [7160, 'Rimsting', 1], [9980, 'Stetten', 0], [11540, 'Langbürgen', 0], [13050, 'Natzing', 0], [14135, 'Straß', 0], [14250, 'Eggstätt', 1]], refs: [[0, 'St 2092'], [8150, 'St 2093'], [9590, 'RO 10']], ways: [[420, [['Prien', 0], ['Rimsting', 0]]], [8020, [['Bad Endorf', 0], ['Breitbrunn', 1], ['Eggstätt', 1]]], [9505, [['Eggstätt', 0], ['Breitbrunn', 1]]]], end: ['Welcome to Eggstätt', 'You drove from the A 8 past Prien and the Chiemsee lakes.'] },
  eb: { name: 'Eggstätt to the A 8 via Prien', short: 'A 8 via Prien', from: 'Eggstätt', goal: 'A 8', to: 'the A 8', kreis: 'Rosenheim', places: [[965, 'Straß', 0], [2090, 'Natzing', 0], [3560, 'Langbürgen', 0], [5120, 'Stetten', 0], [5635, 'Rimsting', 1], [9345, 'Prien am Chiemsee', 1], [13520, 'Weisham', 0], [14850, 'A 8', 0]], refs: [[0, 'RO 10'], [5500, 'St 2093'], [6960, 'St 2092']], ways: [[860, [['Rimsting', 0], ['Prien', 0]]], [-480, [['A 8 München', -1], ['A 8 Salzburg', 0]]]] },
};
// at: where the choice takes effect. show: how far before it the question appears. The first option is what happens if
// nobody answers. go: [road, s]; a road that shares the way so far keeps its s.
// exit: leaving through the exit lane counts as taking it. stop: ends the drive.
export const OTHER = { a8: 'ae', ae: 'a8', ks: 'rs', rs: 'ks', kw: 'rw', rw: 'kw', be: 'eb', eb: 'be' }; // the way back
export const FORKS = {
  a8: [{ at: 44440, exit: true, show: 1500, ask: 'Exit Grabenstätt ahead', sign: 'Kössen', opts: [{ t: 'Stay on the A 8', sub: 'Munich' }, { t: 'Take the exit', sub: 'Marquartstein, Kössen', go: ['ks', 12] }] }, { at: 57374, exit: true, show: 1500, ask: 'Exit Bernau ahead', sign: 'Prien', opts: [{ t: 'Stay on the A 8', sub: 'Munich' }, { t: 'Take the exit', sub: 'Prien, Eggstätt', go: ['be', 12] }] }],
  ae: [{ at: 77878, exit: true, show: 1500, ask: 'Exit Bernau ahead', sign: 'Prien', opts: [{ t: 'Stay on the A 8', sub: 'Salzburg' }, { t: 'Take the exit', sub: 'Prien, Eggstätt', go: ['be', 380] }] }, { at: 90772, exit: true, show: 1500, ask: 'Exit Grabenstätt ahead', sign: 'Kössen', opts: [{ t: 'Stay on the A 8', sub: 'Salzburg' }, { t: 'Take the exit', sub: 'Marquartstein, Kössen', go: ['ks', 262] }] }],
  ks: [{ at: 11560, show: 750, ask: 'Which way to Kössen?', opts: [{ t: 'Via Schleching', sub: '14 km, through the gorge' }, { t: 'Via Reit im Winkl', sub: '21 km, over the pass', go: ['kw'] }] }],
  kw: [{ at: 11560, show: 750, ask: 'Which way to Kössen?', opts: [{ t: 'Via Reit im Winkl', sub: '21 km, over the pass' }, { t: 'Via Schleching', sub: '14 km, through the gorge', go: ['ks'] }] }],
};
const home = [{ t: 'Stop in Kössen', sub: 'See your result', stop: true }, { t: 'Back via Schleching', sub: '26 km to the A 8', go: ['rs', 12] }, { t: 'Back via Reit im Winkl', sub: '33 km to the A 8', go: ['rw', 12] }];
FORKS.ks.push({ at: -90, show: 900, ask: 'Kössen. Where next?', opts: home }); FORKS.kw.push({ at: -90, show: 900, ask: 'Kössen. Where next?', opts: home });
const join = { at: -200, show: 1100, ask: 'A 8 ahead. Which way?', opts: [{ t: 'To Munich', sub: '91 km', go: ['a8', 44560] }, { t: 'To Salzburg', sub: '44 km', go: ['ae', 90860] }] };
FORKS.be = [{ at: -90, show: 700, ask: 'Eggstätt. Where next?', opts: [{ t: 'Stop in Eggstätt', sub: 'See your result', stop: true }, { t: 'Drive back', sub: '15 km to the A 8', go: ['eb', 12] }] }];
FORKS.eb = [{ at: -260, show: 1100, ask: 'A 8 ahead. Which way?', opts: [{ t: 'To Munich', sub: '78 km', go: ['a8', 57510] }, { t: 'To Salzburg', sub: '57 km', go: ['ae', 77950] }] }];
FORKS.rs = [join]; FORKS.rw = [join];
const NAMES = { München: 'Munich', Nürnberg: 'Nuremberg', Köln: 'Cologne' }, english = n => NAMES[n] || n;
// The other autobahns: every section in both directions. next, prev: the road that carries straight on, and the one before, with the place where they meet.
for (const [id, num, from, to, cut, L, cutR, LR, prev, next] of SECTIONS) {
  const way = (me, from, to, on, back, c, k) => { const a = english(from), b = english(to), join = (q, end) => { const n = q && SECTIONS.find(v => v[0] === q); return n ? [q + (k === 6 ? 'r' : ''), n[k][end]] : null; }; ROADS[me] = { ab: true, num, name: `${a} to ${b}, ${num}`, short: `${a} to ${b}`, from: a, goal: b, sign: to, big: [], end: [`Welcome to ${b}`, `This is the end of the drive from ${a} on the ${num}.`], cut: c, next: join(on, 0), prev: join(back, 1) }; };
  way(id, from, to, next, prev, cut, 4); way(id + 'r', to, from, prev, next, cutR, 6); OTHER[id] = id + 'r'; OTHER[id + 'r'] = id;
}
// Where two of them meet: [place, name of the junction, 1 if this road ends there, [[road, s], ...]]. Leaving by the exit lane counts as the first choice.
for (const id in CROSS) for (const [at, name, ends, go] of CROSS[id]) {
  const dest = (to, s) => { const R = ROADS[to], n = R.next, left = lengthOf(to) - s; return n && left < 40000 ? [ROADS[n[0]].goal, left + lengthOf(n[0])] : [R.goal, left]; }; // close to the end of a section, name the next one
  const opts = go.map(([to, s]) => { const [name, m] = dest(to, s); return { t: `${ref(to, s)} to ${name}`, sub: `${Math.round(m / 1000)} km`, go: [to, s] }; }), stay = { t: `Stay on the ${ref(id, at)}`, sub: dest(id, at)[0] };
  (FORKS[id] = FORKS[id] || []).push({ at, exit: !ends, show: ends ? 1800 : 2000, ask: `${name || 'Junction'} ahead`, sign: go.map(g => ROADS[g[0]].goal).join(', '), opts: ends && !ROADS[id].next ? opts : [stay, ...opts] }); FORKS[id].sort((a, b) => (a.at < 0 ? 1e9 : a.at) - (b.at < 0 ? 1e9 : b.at));
}
function lengthOf(id) { const q = SECTIONS.find(v => v[0] === id.replace(/r$/, '')); return q ? q[id.endsWith('r') ? 7 : 5] : id === 'a8' ? 135360 : 135240; }
export function ref(id, s) { if (ROADS[id].num) return ROADS[id].num; if (!ROADS[id].refs) return ROADS[id].austria(s, id === 'a8' ? 135360 : 135240) ? 'A 1' : 'A 8'; let r = ROADS[id].refs[0][1]; for (const [a, n] of ROADS[id].refs) if (s >= a) r = n; return r; } // the number of the road at s
