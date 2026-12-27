import assert from "node:assert/strict";
import {
  appleMapsUrl,
  formatCoordinates,
  formatSavedDate,
  googleMapsUrl,
  isAppleMobilePlatform,
  isPlaceEnvelope,
  isValidCoordinates,
  normalizeOptionalPlaceEnvelope,
  normalizePlaceColor,
  normalizeRequiredPlaceEnvelope,
  parseCoordinatesInput,
  parseCoordinatesPayload,
  preferredMapsUrl,
  serializeCoordinatesPayload,
} from "./places";

assert.equal(isPlaceEnvelope("enc1.iv123.ct456"), true);
assert.equal(isPlaceEnvelope("enc1..ct"), false);
assert.equal(isPlaceEnvelope("enc1.iv."), false);
assert.equal(isPlaceEnvelope("Kamille"), false);

assert.equal(
  normalizeRequiredPlaceEnvelope("  enc1.iv.ct  ", "bad"),
  "enc1.iv.ct",
);
assert.throws(() => normalizeRequiredPlaceEnvelope("", "bad"), /bad/);
assert.throws(() => normalizeRequiredPlaceEnvelope("Kamille", "bad"), /bad/);

assert.equal(normalizeOptionalPlaceEnvelope("   ", "bad"), "");
assert.equal(
  normalizeOptionalPlaceEnvelope("enc1.iv.ct", "bad"),
  "enc1.iv.ct",
);
assert.throws(() => normalizeOptionalPlaceEnvelope("plaintext", "bad"), /bad/);

assert.equal(normalizePlaceColor("gront"), "gront");
assert.equal(normalizePlaceColor("invalid"), null);
assert.equal(normalizePlaceColor("invalid", "default"), "default");

assert.equal(isValidCoordinates(55.6761, 12.5683), true);
assert.equal(isValidCoordinates(-90, 180), true);
assert.equal(isValidCoordinates(90.001, 12), false);
assert.equal(isValidCoordinates(55, -181), false);
assert.equal(isValidCoordinates(Number.NaN, 12), false);

assert.deepEqual(parseCoordinatesInput("55.6761, 12.5683"), {
  lat: 55.6761,
  lng: 12.5683,
  accuracy: null,
});
assert.deepEqual(parseCoordinatesInput("55.6761 12.5683"), {
  lat: 55.6761,
  lng: 12.5683,
  accuracy: null,
});
assert.deepEqual(parseCoordinatesInput("55,6761; 12,5683"), {
  lat: 55.6761,
  lng: 12.5683,
  accuracy: null,
});
assert.deepEqual(parseCoordinatesInput("-33.8688, 151.2093"), {
  lat: -33.8688,
  lng: 151.2093,
  accuracy: null,
});
assert.deepEqual(
  parseCoordinatesInput(
    "https://www.google.com/maps/@55.676123,12.568345,17z",
  ),
  {
    lat: 55.676123,
    lng: 12.568345,
    accuracy: null,
  },
);
assert.deepEqual(
  parseCoordinatesInput("https://maps.apple.com/?ll=56.162939,10.203921&q=Mos"),
  {
    lat: 56.162939,
    lng: 10.203921,
    accuracy: null,
  },
);
assert.equal(parseCoordinatesInput(""), null);
assert.equal(parseCoordinatesInput("95.0, 12.0"), null);
assert.equal(parseCoordinatesInput("55.6, 200.0"), null);
assert.equal(parseCoordinatesInput("not coordinates"), null);

const spot = { lat: 55.676123, lng: 12.568345, accuracy: 12.4 };
assert.equal(formatCoordinates(spot), "55.67612, 12.56835");

const payload = serializeCoordinatesPayload(spot);
assert.deepEqual(parseCoordinatesPayload(payload), {
  lat: 55.676123,
  lng: 12.568345,
  accuracy: 12,
});
assert.equal(parseCoordinatesPayload("not json"), null);
assert.equal(parseCoordinatesPayload('{"lat":95,"lng":12}'), null);

assert.equal(
  googleMapsUrl(spot),
  "https://www.google.com/maps/search/?api=1&query=55.676123,12.568345",
);
assert.equal(
  appleMapsUrl(spot),
  "https://maps.apple.com/?q=55.676123,12.568345&ll=55.676123,12.568345",
);

assert.equal(isAppleMobilePlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)"), true);
assert.equal(isAppleMobilePlatform("Mozilla/5.0 (Macintosh)", "MacIntel", 5), true);
assert.equal(isAppleMobilePlatform("Mozilla/5.0 (Linux; Android 15)", "Linux armv8l", 5), false);

assert.equal(
  preferredMapsUrl(spot, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)"),
  appleMapsUrl(spot),
);
assert.equal(
  preferredMapsUrl(spot, "Mozilla/5.0 (Linux; Android 15)"),
  googleMapsUrl(spot),
);

assert.ok(formatSavedDate("2026-12-27T12:00:00.000Z", "da").includes("2026"));
assert.ok(formatSavedDate("2026-12-27T12:00:00.000Z", "en").includes("2026"));
assert.equal(formatSavedDate("not-a-date", "da"), "");

console.log("places tests ok");
