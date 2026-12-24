// The autobahn sections, written by the data build: id, number, from, to, where the section proper begins and ends (each overlaps its
// neighbours a little) and the length, for the way there and the way back, the section before and the one after.
export const SECTIONS = [
  ["a7-1", "A 7", "Flensburg", "Hamburg", [0, 144145], 144740, [600, 145036], 145020, "", "a7-2"],
  ["a7-2", "A 7", "Hamburg", "Hannover", [600, 157261], 157860, [600, 157281], 157880, "a7-1", "a7-3"],
  ["a7-3", "A 7", "Hannover", "Göttingen", [600, 126104], 126700, [600, 126103], 126700, "a7-2", "a7-4"],
  ["a7-4", "A 7", "Göttingen", "Fulda", [600, 140934], 141520, [600, 140924], 141520, "a7-3", "a7-5"],
  ["a7-5", "A 7", "Fulda", "Würzburg", [600, 98227], 98820, [600, 98218], 98800, "a7-4", "a7-6"],
  ["a7-6", "A 7", "Würzburg", "Aalen", [600, 100960], 101560, [600, 100974], 101560, "a7-5", "a7-7"],
  ["a7-7", "A 7", "Aalen", "Ulm", [600, 82987], 83580, [600, 82977], 83560, "a7-6", "a7-8"],
  ["a7-8", "A 7", "Ulm", "Füssen", [600, 109652], 109640, [0, 109137], 109720, "a7-7", ""],
  ["a8-1", "A 8", "Perl", "Pirmasens", [0, 106046], 106040, [0, 106214], 106200, "", ""],
  ["a8-2", "A 8", "Karlsruhe", "Ulm", [0, 147700], 148300, [600, 148333], 148320, "", "a8-3"],
  ["a8-3", "A 8", "Ulm", "München", [600, 112784], 112780, [0, 113003], 113600, "a8-2", ""],
  ["a9-1", "A 9", "Berlin", "Leipzig", [0, 116831], 117420, [600, 117776], 117760, "", "a9-2"],
  ["a9-2", "A 9", "Leipzig", "Hof", [600, 137436], 138020, [600, 137442], 138040, "a9-1", "a9-3"],
  ["a9-3", "A 9", "Hof", "Nürnberg", [600, 118441], 119040, [600, 118336], 118920, "a9-2", "a9-4"],
  ["a9-4", "A 9", "Nürnberg", "München", [600, 156091], 156080, [0, 155358], 155940, "a9-3", ""],
];
// Where two autobahns meet: for each road [place, name, 1 if the road ends there, [[other road, place on it], ...]].
export const CROSS = {
  "a7-7": [[66731, "Kreuz Ulm/Elchingen", 0, [["a8-2r", 700], ["a8-3", 1925]]]],
  "a7-7r": [[15481, "Kreuz Ulm/Elchingen", 0, [["a8-3", 1925], ["a8-2r", 700]]]],
  "a8-2": [[147550, "Kreuz Ulm/Elchingen", 0, [["a7-7", 67950], ["a7-7r", 17050]]]],
  "a8-3r": [[111767, "Kreuz Ulm/Elchingen", 0, [["a7-7", 67975], ["a7-7r", 17025]]]],
};
