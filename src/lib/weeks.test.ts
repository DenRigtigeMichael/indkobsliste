import assert from "node:assert/strict";
import {
  formatWeeks,
  monthOfWeek,
  normalizeWeeks,
  parseWeeks,
  placesForWeek,
  serializeWeeks,
  setWeekRange,
  toggleWeek,
} from "./weeks";

assert.deepEqual(normalizeWeeks([5, 1, 5, 0, 54, 2.5, 53]), [1, 5, 53]);
assert.deepEqual(toggleWeek([3], 8), [3, 8]);
assert.deepEqual(toggleWeek([3, 8], 3), [8]);

const spring = setWeekRange([40], 12, 17, true);
assert.deepEqual(spring, [12, 13, 14, 15, 16, 17, 40]);
assert.deepEqual(setWeekRange(spring, 15, 13, false), [12, 16, 17, 40]);

assert.equal(serializeWeeks(spring), "12-17,40");
assert.equal(formatWeeks(spring), "12–17, 40");
assert.equal(serializeWeeks([]), "");
assert.deepEqual(parseWeeks("12-17,40"), spring);
assert.deepEqual(parseWeeks("12 – 17; 40"), spring);
assert.deepEqual(parseWeeks("12-17|40"), spring);
assert.deepEqual(parseWeeks(""), []);
assert.deepEqual(parseWeeks("52-2"), [1, 2, 52, 53]);
assert.equal(parseWeeks("0"), null);
assert.equal(parseWeeks("54"), null);
assert.equal(parseWeeks("forår"), null);

assert.equal(monthOfWeek(1, 2026), 0);
assert.equal(monthOfWeek(53, 2026), 11);
assert.equal(monthOfWeek(14, 2026), 3);

const cats = [{ id: "a" }, { id: "b" }];
const spots = [
  { id: 1, categoryId: "b", availableWeeks: [12] },
  { id: 2, categoryId: "a", availableWeeks: [11, 12] },
  { id: 3, categoryId: "a", availableWeeks: [] },
  { id: 4, categoryId: "a" },
  { id: 5, categoryId: "a", availableWeeks: [30] },
];
assert.deepEqual(placesForWeek(cats, spots, 12).map((r) => r.place.id), [2, 1]);
assert.deepEqual(placesForWeek(cats, spots, 1), []);

console.log("weeks tests ok");
