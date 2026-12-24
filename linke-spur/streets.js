// The street at every place of the country roads: [from s, number, name]. Names and numbers come from OpenStreetMap.
// 'Ramp' is a slip road of the A 8.
import { STREETS as TRAUNSTEIN } from './traunstein.js?v=1';
import { ROADS, ref } from './roads.js?v=16';
const STREETS = {
  ...TRAUNSTEIN,
  ks: [[0, '', 'Ramp'], [220, 'St 2096', ''], [8065, '', ''], [8110, '', 'Bahnhofstraße'], [8405, '', 'Staudacher Straße'], [10770, '', 'Bahnhofstraße'], [10985, '', 'Schlechinger Straße'], [11565, 'B 307', ''], [14150, 'B 307', 'Achentalstraße'], [14450, 'B 307', 'Raitener Straße'], [17350, 'B 307', 'Hauptstraße'], [18320, 'B 307', 'Kirchplatz'], [18625, 'B 307', ''], [20475, 'B 307', 'Klobensteiner Straße'], [24860, 'B 176', 'Klobensteiner Straße'], [25755, 'B 176', 'Alleestraße'], [25825, '', 'Dorf']],
  kw: [[0, '', 'Ramp'], [220, 'St 2096', ''], [8065, '', ''], [8110, '', 'Bahnhofstraße'], [8405, '', 'Staudacher Straße'], [10770, '', 'Bahnhofstraße'], [10985, '', 'Schlechinger Straße'], [11565, 'B 307', ''], [11625, '', 'Schlechinger Straße'], [12300, '', 'Hauptstraße'], [13890, '', ''], [14170, '', 'Hauptstraße'], [15055, '', ''], [15165, '', 'Hauptstraße'], [16055, '', ''], [17275, '', 'Dorfstraße'], [18270, '', 'Chiemseestraße'], [24825, '', 'Dorfstraße'], [25580, '', 'Kirchplatz'], [25730, '', 'Rathausplatz'], [25785, '', 'Tiroler Straße'], [27485, 'B 172', 'Tiroler Straße'], [27600, 'B 172', 'Kaltenbach'], [31085, 'B 172', ''], [31425, 'B 172', 'Schwandorf'], [31850, 'B 172', 'Lendgasse'], [31990, 'B 172', ''], [32060, 'B 176', 'Alleestraße'], [32945, '', 'Dorf']],
  rs: [[0, '', 'Dorf'], [220, 'B 176', ''], [260, 'B 176', 'Klobensteiner Straße'], [1125, 'B 307', 'Klobensteiner Straße'], [5510, 'B 307', ''], [7360, 'B 307', 'Kirchplatz'], [7665, 'B 307', 'Hauptstraße'], [8635, 'B 307', 'Raitener Straße'], [11535, 'B 307', 'Achentalstraße'], [11835, 'B 307', ''], [14385, '', 'Schlechinger Straße'], [15005, '', 'Bahnhofstraße'], [15220, '', 'Staudacher Straße'], [17585, '', 'Bahnhofstraße'], [17930, 'St 2096', ''], [25865, '', 'Ramp']],
  rw: [[0, '', 'Dorf'], [205, 'B 176', 'Alleestraße'], [1130, 'B 172', ''], [1220, 'B 172', 'Lendgasse'], [1360, 'B 172', 'Schwandorf'], [1785, 'B 172', ''], [2125, 'B 172', 'Kaltenbach'], [5610, 'B 172', 'Tiroler Straße'], [5725, '', 'Tiroler Straße'], [7425, '', 'Rathausplatz'], [7555, '', 'Dorfstraße'], [8310, '', 'Chiemseestraße'], [14865, '', 'Dorfstraße'], [15860, '', ''], [17080, '', 'Hauptstraße'], [17970, '', ''], [18080, '', 'Hauptstraße'], [18965, '', ''], [19245, '', 'Hauptstraße'], [20835, '', 'Schlechinger Straße'], [22145, '', 'Bahnhofstraße'], [22360, '', 'Staudacher Straße'], [24725, '', 'Bahnhofstraße'], [25070, 'St 2096', ''], [33005, '', 'Ramp']],
  be: [[0, '', 'Ramp'], [345, '', 'Priener Straße'], [2420, '', 'Bernauer Straße'], [5010, '', 'Alte Rathausstraße'], [5375, '', 'Rimstinger Straße'], [7320, '', 'Priener Straße'], [7950, '', 'Endorfer Straße'], [8160, '', 'Bahnhofstraße'], [9370, '', ''], [14280, '', 'Priener Straße']],
  eb: [[0, '', 'Priener Straße'], [825, '', ''], [5730, '', 'Bahnhofstraße'], [6965, '', 'Endorfer Straße'], [7195, '', 'Priener Straße'], [7805, '', 'Rimstinger Straße'], [9775, '', 'Alte Rathausstraße'], [10130, '', 'Bernauer Straße'], [12245, '', ''], [12285, '', 'Bernauer Straße'], [12720, '', 'Priener Straße'], [14830, '', 'Ramp']],
  bg: [[0, '', 'Ramp'], [365, '', ''], [645, '', 'Bahnhofstraße'], [1010, '', 'Schlipfinger Straße']],
  gb: [[0, '', 'Schlipfinger Straße'], [875, '', 'Bahnhofstraße'], [1240, '', ''], [1495, '', 'Ramp']],
  bk: [[0, '', 'Ramp'], [365, '', ''], [645, '', 'Bahnhofstraße'], [2950, '', 'Dorfplatz'], [3090, '', 'Hochfellnstraße'], [3905, '', 'Staudacher Straße'], [8145, '', ''], [10325, '', 'Bergener Straße'], [12545, '', 'Bahnhofstraße'], [13445, '', ''], [13505, '', 'Bahnhofstraße'], [13800, '', 'Staudacher Straße']],
  kb: [[0, '', 'Staudacher Straße'], [555, '', 'Bahnhofstraße'], [1775, '', 'Bergener Straße'], [3995, '', ''], [6175, '', 'Staudacher Straße'], [10415, '', 'Hochfellnstraße'], [11235, '', 'Dorfplatz'], [11370, '', 'Bahnhofstraße'], [13675, '', ''], [13930, '', 'Ramp']],
  gk: [[0, '', 'Schlipfinger Straße'], [870, '', 'Bahnhofstraße']],
  kg: [[0, '', 'Bahnhofstraße'], [595, '', 'Schlipfinger Straße']],
  xg: [[0, '', 'Ramp'], [225, '', ''], [340, '', 'Bahnhofstraße'], [705, '', 'Schlipfinger Straße']],
  xk: [[0, '', 'Ramp'], [160, 'St 2096', '']],
  yg: [[0, '', 'Schlipfinger Straße'], [155, '', 'Bahnhofstraße'], [525, '', ''], [615, '', 'Ramp']],
  yk: [[0, 'St 2096', ''], [785, '', 'Ramp']],
  xb: [[0, '', 'Ramp'], [215, '', 'Priener Straße']],
  yb: [[0, '', 'Priener Straße'], [675, '', ''], [800, '', 'Ramp']],
};
export function street(id, s, L) { // [number, name] of the road at s
  const R = ROADS[id], no = ref(id, s), list = STREETS[id]; if (!list) return /\d/.test(no) && (R.num || R.ab || !R.refs) ? [no, `to ${R.goal}`] : /^[A-Z]+ ?\d+$/.test(no) ? [no, `to ${R.goal}`] : ['', no];
  let r = list[0]; for (const q of list) if (s >= q[0]) r = q; const [, n0, name] = r; if (name === 'Ramp') return ['', s < L / 2 ? (/^Exit/.test(R.from) ? R.from : `Exit ${R.from}`) : 'Slip road to the A 8'];
  const n = n0 || (/\d/.test(no) ? no : ''); if (name || n) { if (name) return [n, name]; } const p = R.places.find(q => q[0] > s + 60); return [n, `to ${p ? p[1] : R.goal}`];
}
