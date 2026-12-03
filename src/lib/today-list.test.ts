import assert from "node:assert/strict";
import { isAlreadyOnTodaysList, normalizeItemName } from "./today-list";

assert.equal(normalizeItemName("  Mælk  "), "mælk");
assert.equal(normalizeItemName("ÆBLE"), "æble");
assert.equal(normalizeItemName("let  mælk"), "let mælk");

const items = [
  { name: "Mælk", checked: true },
  { name: "Brød", checked: false },
  { name: "Æbler", checked: true },
];

assert.equal(isAlreadyOnTodaysList(items, "mælk"), true);
assert.equal(isAlreadyOnTodaysList(items, "  MÆLK "), true);
assert.equal(isAlreadyOnTodaysList(items, "æbler"), true);
assert.equal(isAlreadyOnTodaysList(items, "Brød"), false);
assert.equal(isAlreadyOnTodaysList(items, "ost"), false);
assert.equal(isAlreadyOnTodaysList(items, "   "), false);
assert.equal(isAlreadyOnTodaysList([], "mælk"), false);

console.log("today-list tests ok");
