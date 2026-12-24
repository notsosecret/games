// The road network: what each road is called, what lies along it, and where the driver can choose.
// To add a road: bake its data into data/<id>/, describe it here, and add a fork that leads to it.
//   places  [s, name, kind]: 1 = town signs where the limit drops to 50 near s, 0 = only a name on the way
//   refs    [s, number]: the road number from s on.   border: where Germany and Austria meet
const PLACES = {
  low: [[4850, 'Stegen', 0], [7950, 'Staudach-Egerndach', 1], [9900, 'Marquartstein', 1]],
};
export const ROADS = {
  a8: { name: 'Salzburg to Munich, A 8', from: 'Salzburg', goal: 'Munich', sign: 'München', big: ['Rosenheim', 'Holzkirchen'], last: 'München-Ramersdorf', lastRef: '91', austria: s => s < 9300, end: ['Welcome to Munich', 'You have reached Ramersdorf, where the A 8 becomes a city street.'] },
  ae: { name: 'Munich to Salzburg, A 8', from: 'Munich', goal: 'Salzburg', sign: 'Salzburg', big: ['Rosenheim', 'Holzkirchen'], last: 'Salzburg', lastRef: 'A 1', austria: (s, L) => s > L - 9300, end: ['Welcome to Salzburg', 'You have reached the edge of the city, where this drive ends.'] },
  ks: { name: 'Grabenstätt to Kössen via Schleching', short: 'Kössen via Schleching', from: 'Grabenstätt', goal: 'Kössen', places: [...PLACES.low, [14275, 'Raiten', 0], [16655, 'Mettenham', 1], [17965, 'Schleching', 1], [19800, 'Ettenhausen', 0], [23100, 'Klobenstein', 0], [24440, 'Kössen', 1]], refs: [[0, 'St 2096'], [8080, 'B 305'], [11600, 'B 307'], [22930, 'B 176']], border: 22930, end: ['Welcome to Kössen', 'You came the short way, through the gorge at Klobenstein.'] },
  kw: { name: 'Grabenstätt to Kössen via Reit im Winkl', short: 'Kössen via Reit im Winkl', from: 'Grabenstätt', goal: 'Kössen', places: [...PLACES.low, [12885, 'Unterwössen', 1], [17555, 'Oberwössen', 1], [23940, 'Reit im Winkl', 1], [29330, 'Kaltenbach', 0], [31825, 'Kössen', 1]], refs: [[0, 'St 2096'], [8080, 'B 305'], [27486, 'B 172'], [32430, 'B 176']], border: 27486, end: ['Welcome to Kössen', 'You came the long way, over the pass at Reit im Winkl.'] },
  rs: { name: 'Kössen to the A 8 via Schleching', short: 'A 8 via Schleching', from: 'Kössen', goal: 'A 8', to: 'the A 8', places: [[2616, 'Klobenstein', 0], [6040, 'Ettenhausen', 0], [7125, 'Schleching', 1], [8710, 'Mettenham', 1], [11200, 'Raiten', 0], [14220, 'Marquartstein', 1], [17430, 'Staudach-Egerndach', 1], [21900, 'Stegen', 0], [25500, 'A 8', 0]], refs: [[0, 'B 176'], [2825, 'B 307'], [14220, 'B 305'], [17700, 'St 2096']], border: 2825 },
  rw: { name: 'Kössen to the A 8 via Reit im Winkl', short: 'A 8 via Reit im Winkl', from: 'Kössen', goal: 'A 8', to: 'the A 8', places: [[3424, 'Kaltenbach', 0], [6015, 'Reit im Winkl', 1], [15485, 'Oberwössen', 1], [18030, 'Unterwössen', 1], [21350, 'Marquartstein', 1], [24555, 'Staudach-Egerndach', 1], [29000, 'Stegen', 0], [32600, 'A 8', 0]], refs: [[0, 'B 176'], [900, 'B 172'], [5458, 'B 305'], [24820, 'St 2096']], border: 5458 },
};
// at: where the choice takes effect. show: how far before it the question appears. The first option is what happens if
// nobody answers. go: [road, s]; a road that shares the way so far keeps its s.
// exit: leaving through the exit lane counts as taking it. stop: ends the drive.
export const OTHER = { a8: 'ae', ae: 'a8', ks: 'rs', rs: 'ks', kw: 'rw', rw: 'kw' }; // the way back
export const FORKS = {
  a8: [{ at: 44440, exit: true, show: 1500, ask: 'Exit Grabenstätt ahead', sign: 'Kössen', opts: [{ t: 'Stay on the A 8', sub: 'Munich' }, { t: 'Take the exit', sub: 'Marquartstein, Kössen', go: ['ks', 12] }] }],
  ae: [{ at: 90772, exit: true, show: 1500, ask: 'Exit Grabenstätt ahead', sign: 'Kössen', opts: [{ t: 'Stay on the A 8', sub: 'Salzburg' }, { t: 'Take the exit', sub: 'Marquartstein, Kössen', go: ['ks', 215] }] }],
  ks: [{ at: 11560, show: 750, ask: 'Which way to Kössen?', opts: [{ t: 'Via Schleching', sub: '14 km, through the gorge' }, { t: 'Via Reit im Winkl', sub: '21 km, over the pass', go: ['kw'] }] }],
  kw: [{ at: 11560, show: 750, ask: 'Which way to Kössen?', opts: [{ t: 'Via Reit im Winkl', sub: '21 km, over the pass' }, { t: 'Via Schleching', sub: '14 km, through the gorge', go: ['ks'] }] }],
};
const home = [{ t: 'Stop in Kössen', sub: 'See your result', stop: true }, { t: 'Back via Schleching', sub: '26 km to the A 8', go: ['rs', 12] }, { t: 'Back via Reit im Winkl', sub: '33 km to the A 8', go: ['rw', 12] }];
FORKS.ks.push({ at: -90, show: 900, ask: 'Kössen. Where next?', opts: home }); FORKS.kw.push({ at: -90, show: 900, ask: 'Kössen. Where next?', opts: home });
const join = { at: -290, show: 1100, ask: 'A 8 ahead. Which way?', opts: [{ t: 'To Munich', sub: '91 km', go: ['a8', 44560] }, { t: 'To Salzburg', sub: '44 km', go: ['ae', 90860] }] };
FORKS.rs = [join]; FORKS.rw = [join];
export const ref = (id, s) => { let r = ROADS[id].refs[0][1]; for (const [a, n] of ROADS[id].refs) if (s >= a) r = n; return r; };
