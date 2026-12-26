import assert from "node:assert/strict";
import {
  LARGE_TEXT_ATTR,
  LARGE_TEXT_BOOT_SCRIPT,
  LARGE_TEXT_KEY,
  defaultLocaleFromHostname,
  parseStoredLargeText,
  serializeLargeText,
} from "./preferences";

assert.equal(defaultLocaleFromHostname("householdlist.eu"), "en");
assert.equal(defaultLocaleFromHostname("www.householdlist.eu"), "en");
assert.equal(defaultLocaleFromHostname("HouseholdList.EU"), "en");
assert.equal(defaultLocaleFromHostname("www.householdlist.eu."), "en");

assert.equal(defaultLocaleFromHostname("indkoebsliste.dk"), "da");
assert.equal(defaultLocaleFromHostname("www.indkoebsliste.dk"), "da");
assert.equal(
  defaultLocaleFromHostname("indkobsliste-production.up.railway.app"),
  "da",
);
assert.equal(defaultLocaleFromHostname("localhost"), "da");
assert.equal(defaultLocaleFromHostname("127.0.0.1"), "da");

assert.equal(parseStoredLargeText("1"), true);
assert.equal(parseStoredLargeText("0"), false);
assert.equal(parseStoredLargeText(null), false);
assert.equal(parseStoredLargeText("true"), false);
assert.equal(parseStoredLargeText("on"), false);
assert.equal(serializeLargeText(true), "1");
assert.equal(serializeLargeText(false), "0");
assert.equal(parseStoredLargeText(serializeLargeText(true)), true);
assert.equal(parseStoredLargeText(serializeLargeText(false)), false);
assert.equal(LARGE_TEXT_KEY, "indkobsliste.largeText");
assert.match(LARGE_TEXT_BOOT_SCRIPT, /indkobsliste\.largeText/);
assert.match(LARGE_TEXT_BOOT_SCRIPT, /data-large-text/);
assert.equal(LARGE_TEXT_ATTR, "data-large-text");

console.log("preferences hostname locale and large-text tests ok");
