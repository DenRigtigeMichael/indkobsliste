import assert from "node:assert/strict";
import {
  formatWeeks,
  monthOfWeek,
  normalizeWeeks,
  parseWeeks,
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

console.log("weeks tests ok");
