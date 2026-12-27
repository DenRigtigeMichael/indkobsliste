import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "places-db-"));
const dbFile = path.join(dir, "test.sqlite");
process.env.DATABASE_PATH = dbFile;

async function main() {
  const { deriveHouseholdKey } = await import("./crypto-client");
  const {
    hydratePlaces,
    sealPlaceCategoryName,
    sealPlaceLocation,
    sealPlaceName,
    sealPlaceNote,
  } = await import("./crypto-sync");
  const db = await import("./db");

  const home = db.createHousehold();
  const other = db.createHousehold();
  const key = await deriveHouseholdKey(home.code, home.cryptoSalt);

  assert.equal(db.getPlaces("NOPE"), null);
  const initial = db.getPlaces(home.code);
  assert.ok(initial);
  assert.equal(initial.categories.length, 0);
  assert.equal(initial.places.length, 0);

  // Reject plaintext category name at DB boundary
  assert.throws(() =>
    db.createPlaceCategory(home.code, { name: "Urter", color: "gront" }),
  );
  // Reject invalid color
  assert.throws(() =>
    db.createPlaceCategory(home.code, {
      name: "enc1.iv.ct",
      color: "not-a-color",
    }),
  );

  // Create two encrypted categories for home
  const herbsEnc = await sealPlaceCategoryName("Urter & bær", key);
  const decorEnc = await sealPlaceCategoryName("Julepynt", key);

  const afterHerbs = db.createPlaceCategory(home.code, {
    name: herbsEnc,
    color: "gront",
  });
  assert.ok(afterHerbs);
  assert.equal(afterHerbs.categories.length, 1);
  const herbsCat = afterHerbs.categories[0]!;

  const afterDecor = db.createPlaceCategory(home.code, {
    name: decorEnc,
    color: "animal",
  });
  assert.ok(afterDecor);
  assert.equal(afterDecor.categories.length, 2);
  const decorCat = afterDecor.categories[1]!;

  // Categories are isolated per household
  assert.equal(db.getPlaces(other.code)?.categories.length, 0);
  assert.throws(() =>
    db.addPlace(other.code, {
      categoryId: herbsCat.id,
      name: "enc1.iv.ct",
    }),
  );

  // Reject plaintext name, note, or coordinates
  assert.throws(() =>
    db.addPlace(home.code, {
      categoryId: herbsCat.id,
      name: "Kamille",
    }),
  );
  assert.throws(() =>
    db.addPlace(home.code, {
      categoryId: herbsCat.id,
      name: "enc1.iv.ct",
      note: "Ved stien",
    }),
  );
  assert.throws(() =>
    db.addPlace(home.code, {
      categoryId: herbsCat.id,
      name: "enc1.iv.ct",
      location: '{"lat":55.6761,"lng":12.5683}',
    }),
  );

  // Add place with encrypted name, note, and GPS coordinates
  const chamomileName = await sealPlaceName("Kamille", key);
  const chamomileNote = await sealPlaceNote("Ved stien til højre for egetræet", key);
  const chamomileLoc = await sealPlaceLocation(
    { lat: 55.676123, lng: 12.568345, accuracy: 9 },
    key,
  );
  const afterChamomile = db.addPlace(home.code, {
    categoryId: herbsCat.id,
    name: chamomileName,
    note: chamomileNote,
    location: chamomileLoc,
  });
  assert.ok(afterChamomile);
  assert.equal(afterChamomile.places.length, 1);
  const chamomile = afterChamomile.places[0]!;
  assert.ok(chamomile.locatedAt);

  // Add place without coordinates (optional GPS)
  const conesName = await sealPlaceName("Kogler", key);
  const afterCones = db.addPlace(home.code, {
    categoryId: decorCat.id,
    name: conesName,
  });
  assert.ok(afterCones);
  const cones = afterCones.places.find((p) => p.id !== chamomile.id);
  assert.ok(cones);
  assert.equal(cones.location, "");
  assert.equal(cones.locatedAt, null);

  // Hydrate client-side and confirm full decryption
  const hydrated = await hydratePlaces(afterCones, key);
  assert.equal(hydrated.categories[0]?.name, "Urter & bær");
  assert.equal(hydrated.categories[1]?.name, "Julepynt");
  const hydratedChamomile = hydrated.places.find((p) => p.id === chamomile.id);
  assert.equal(hydratedChamomile?.name, "Kamille");
  assert.equal(hydratedChamomile?.note, "Ved stien til højre for egetræet");
  assert.deepEqual(hydratedChamomile?.coords, {
    lat: 55.676123,
    lng: 12.568345,
    accuracy: 9,
  });
  const hydratedCones = hydrated.places.find((p) => p.id === cones.id);
  assert.equal(hydratedCones?.name, "Kogler");
  assert.equal(hydratedCones?.coords, null);

  // Editing name/note without location preserves locatedAt
  const originalLocatedAt = chamomile.locatedAt;
  const updatedName = await sealPlaceName("Vild kamille", key);
  const afterRename = db.updatePlace(home.code, chamomile.id, {
    name: updatedName,
  });
  assert.ok(afterRename);
  const renamedChamomile = afterRename.places.find((p) => p.id === chamomile.id);
  assert.equal(renamedChamomile?.locatedAt, originalLocatedAt);

  // Clearing location clears locatedAt
  const afterClearLoc = db.updatePlace(home.code, chamomile.id, {
    location: "",
  });
  const clearedChamomile = afterClearLoc?.places.find(
    (p) => p.id === chamomile.id,
  );
  assert.equal(clearedChamomile?.location, "");
  assert.equal(clearedChamomile?.locatedAt, null);

  // Restore location on chamomile
  const restoredLoc = await sealPlaceLocation(
    { lat: 55.7012, lng: 12.4567, accuracy: 15 },
    key,
  );
  const afterRestore = db.updatePlace(home.code, chamomile.id, {
    location: restoredLoc,
  });
  assert.ok(
    afterRestore?.places.find((p) => p.id === chamomile.id)?.locatedAt,
  );

  // Verify raw SQLite contains ZERO plaintext
  const raw = new Database(dbFile, { readonly: true });
  const rawCats = raw
    .prepare(`SELECT name FROM place_categories WHERE household_code = ?`)
    .all(home.code) as { name: string }[];
  for (const row of rawCats) {
    assert.equal(row.name.startsWith("enc1."), true);
    assert.equal(row.name.includes("Urter"), false);
    assert.equal(row.name.includes("Julepynt"), false);
  }
  const rawPlaces = raw
    .prepare(`SELECT name, note, location FROM places WHERE household_code = ?`)
    .all(home.code) as { name: string; note: string; location: string }[];
  for (const row of rawPlaces) {
    assert.equal(row.name.startsWith("enc1."), true);
    assert.equal(row.name.includes("Kamille"), false);
    assert.equal(row.name.includes("Kogler"), false);
    assert.equal(row.note.includes("egetræet"), false);
    assert.equal(row.location.includes("55.7012"), false);
    assert.equal(row.location.includes("12.4567"), false);
  }
  raw.close();

  // Reorder categories
  const reordered = db.reorderPlaceCategories(home.code, [
    decorCat.id,
    herbsCat.id,
  ]);
  assert.deepEqual(
    reordered?.categories.map((c) => c.id),
    [decorCat.id, herbsCat.id],
  );
  assert.throws(() =>
    db.reorderPlaceCategories(home.code, [decorCat.id, decorCat.id]),
  );

  // Update category name and color
  const renamedCatEnc = await sealPlaceCategoryName("Skov & julepynt", key);
  const updatedCat = db.updatePlaceCategory(home.code, decorCat.id, {
    name: renamedCatEnc,
    color: "teal",
  });
  assert.equal(
    updatedCat?.categories.find((c) => c.id === decorCat.id)?.color,
    "teal",
  );

  // Deleting a category cascades to its places
  const afterDeleteCat = db.deletePlaceCategory(home.code, decorCat.id);
  assert.ok(afterDeleteCat);
  assert.equal(afterDeleteCat.categories.length, 1);
  assert.equal(
    afterDeleteCat.places.some((p) => p.id === cones.id),
    false,
  );
  assert.equal(
    afterDeleteCat.places.some((p) => p.id === chamomile.id),
    true,
  );

  // Delete place
  const afterDeletePlace = db.deletePlace(home.code, chamomile.id);
  assert.ok(afterDeletePlace);
  assert.equal(afterDeletePlace.places.length, 0);
  assert.equal(db.deletePlace(home.code, chamomile.id), null);

  console.log("places db tests ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
