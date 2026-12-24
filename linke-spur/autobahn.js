// The autobahn sections, written by the data build: id, number, from, to, where the section proper begins and ends (each overlaps its
// neighbours a little) and the length, for the way there and the way back, the section before and the one after.
export const SECTIONS = [
  ["a9-1", "A 9", "Berlin", "Leipzig", [0, 116831], 117420, [600, 117776], 117760, "", "a9-2"],
  ["a9-2", "A 9", "Leipzig", "Hof", [600, 137436], 138020, [600, 137442], 138040, "a9-1", "a9-3"],
  ["a9-3", "A 9", "Hof", "Nürnberg", [600, 118441], 119040, [600, 118336], 118920, "a9-2", "a9-4"],
  ["a9-4", "A 9", "Nürnberg", "München", [600, 156091], 156080, [0, 155358], 155940, "a9-3", ""],
];
