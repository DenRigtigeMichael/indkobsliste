import assert from "node:assert/strict";
import {
  aisleItemCounts,
  expandAisle,
  isAisleOpen,
  removeOpenAisle,
  renameOpenAisle,
  toggleAisle,
} from "./aisle-collapse";

const closed = new Set<string>();

assert.equal(isAisleOpen(closed, "Grønt"), false);
assert.equal(isAisleOpen(closed, "Tørvare"), false);

const gront = toggleAisle(closed, "Grønt");
assert.equal(isAisleOpen(gront, "Grønt"), true);
assert.equal(isAisleOpen(gront, "Tørvare"), false);
assert.equal(closed.has("Grønt"), false);

const both = toggleAisle(gront, "Tørvare");
assert.equal(isAisleOpen(both, "Grønt"), true);
assert.equal(isAisleOpen(both, "Tørvare"), true);

const onlyDry = toggleAisle(both, "Grønt");
assert.equal(isAisleOpen(onlyDry, "Grønt"), false);
assert.equal(isAisleOpen(onlyDry, "Tørvare"), true);

const stillBoth = expandAisle(both, "Grønt");
assert.equal(stillBoth, both);
const withDairy = expandAisle(both, "Mælkeprodukter");
assert.equal(isAisleOpen(withDairy, "Grønt"), true);
assert.equal(isAisleOpen(withDairy, "Tørvare"), true);
assert.equal(isAisleOpen(withDairy, "Mælkeprodukter"), true);
assert.equal(isAisleOpen(both, "Mælkeprodukter"), false);

const renamed = renameOpenAisle(withDairy, "Tørvare", "Kolonial");
assert.equal(isAisleOpen(renamed, "Tørvare"), false);
assert.equal(isAisleOpen(renamed, "Kolonial"), true);
assert.equal(isAisleOpen(renamed, "Grønt"), true);
assert.equal(renameOpenAisle(renamed, "Hygiejne", "Bad"), renamed);
assert.equal(renameOpenAisle(renamed, "Grønt", "Grønt"), renamed);

const removed = removeOpenAisle(renamed, "Kolonial");
assert.equal(isAisleOpen(removed, "Kolonial"), false);
assert.equal(isAisleOpen(removed, "Grønt"), true);
assert.equal(isAisleOpen(removed, "Mælkeprodukter"), true);
assert.equal(removeOpenAisle(removed, "Hygiejne"), removed);

assert.deepEqual(aisleItemCounts([]), { total: 0, onToday: 0 });
assert.deepEqual(
  aisleItemCounts([
    { checked: true },
    { checked: false },
    { checked: true },
  ]),
  { total: 3, onToday: 2 },
);
assert.deepEqual(aisleItemCounts([{ checked: false }]), {
  total: 1,
  onToday: 0,
});

console.log("aisle-collapse tests ok");
