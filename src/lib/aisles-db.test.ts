import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "indkob-aisles-"));
const dbFile = path.join(dir, "test.sqlite");
process.env.DATABASE_PATH = dbFile;

async function main() {
  const { deriveHouseholdKey } = await import("./crypto-client");
  const { hydrateHousehold, sealItemName, sealItemNote } = await import(
    "./crypto-sync"
  );
  const { getSeedAisleNames } = await import("./aisles");
  const db = await import("./db");

  // Seeding from kategorier.ini still works
  const seedNames = getSeedAisleNames();
  assert.ok(seedNames.length >= 2);
  const initialAisles = db.listAisles();
  assert.deepEqual(
    initialAisles.map((a) => a.name),
    seedNames,
  );

  // Create two households and encrypted items in the same aisle
  const homeA = db.createHousehold();
  const homeB = db.createHousehold();
  const keyA = await deriveHouseholdKey(homeA.code, homeA.cryptoSalt);
  const keyB = await deriveHouseholdKey(homeB.code, homeB.cryptoSalt);

  const frost = db.createAisle("Frost", "teal");
  const gront = db.listAisles().find((a) => a.name === "Grønt")!;
  const torvare = db.listAisles().find((a) => a.name === "Tørvare")!;
  assert.ok(gront);
  assert.ok(torvare);

  // Existing item in target aisle Tørvare (sort_order 0)
  const pastaEnc = await sealItemName("Pasta", keyA);
  const pasta = db.addItem(homeA.code, pastaEnc, torvare.name)!;
  assert.ok(pasta);

  // Two encrypted items in Frost for homeA (one with note + purchase history, one unchecked)
  const peasEnc = await sealItemName("Ærter", keyA);
  const peasNoteEnc = await sealItemNote("Økologiske", keyA);
  const peas = db.addItem(homeA.code, peasEnc, frost.name)!;
  db.updateItemDetails(homeA.code, peas.id, { note: peasNoteEnc });
  db.setItemChecked(homeA.code, peas.id, false);
  db.setItemChecked(homeA.code, peas.id, true);

  const iceEnc = await sealItemName("Vaniljeis", keyA);
  const ice = db.addItem(homeA.code, iceEnc, frost.name)!;
  db.setItemChecked(homeA.code, ice.id, false);

  // One encrypted item in Frost for homeB so we verify cross-household safety
  const berriesEnc = await sealItemName("Blåbær", keyB);
  const berries = db.addItem(homeB.code, berriesEnc, frost.name)!;
  assert.ok(berries);

  // Reject invalid moveToAisleId (missing or self)
  assert.throws(
    () => db.deleteAisle(frost.id, "does-not-exist"),
    /gyldig modtagerkategori/,
  );
  assert.throws(
    () => db.deleteAisle(frost.id, frost.id),
    /gyldig modtagerkategori/,
  );
  assert.throws(() => db.deleteAisle("missing-id"), /findes ikke/);

  // Delete Frost, explicitly moving items into Tørvare
  const deletedFrost = db.deleteAisle(frost.id, torvare.name ? torvare.id : undefined);
  assert.equal(deletedFrost.movedTo.id, torvare.id);
  assert.equal(deletedFrost.movedItems, 3);
  assert.equal(
    deletedFrost.aisles.some((a) => a.id === frost.id),
    false,
  );
  // sort_order stays contiguous 0..n-1
  assert.deepEqual(
    deletedFrost.aisles.map((a) => a.sortOrder),
    deletedFrost.aisles.map((_, idx) => idx),
  );

  // Verify homeA items moved safely with ciphertext, note, checked state, and purchases intact
  const loadedA = db.getHousehold(homeA.code)!;
  const hydratedA = await hydrateHousehold(loadedA, keyA);
  const torvareItemsA = hydratedA.items.filter((i) => i.aisle === torvare.name);
  assert.deepEqual(
    torvareItemsA.map((i) => i.name),
    ["Pasta", "Ærter", "Vaniljeis"],
  );
  assert.deepEqual(
    torvareItemsA.map((i) => i.sortOrder),
    [0, 1, 2],
  );
  const movedPeas = torvareItemsA.find((i) => i.id === peas.id)!;
  assert.equal(movedPeas.note, "Økologiske");
  assert.equal(movedPeas.checked, true);
  assert.equal(movedPeas.purchaseCount, 1);
  assert.ok(movedPeas.lastPurchasedAt);
  const movedIce = torvareItemsA.find((i) => i.id === ice.id)!;
  assert.equal(movedIce.checked, false);

  // Reordering moved items inside Tørvare works immediately
  const reorderedA = db.reorderAisleItems(homeA.code, torvare.name, [
    ice.id,
    pasta.id,
    peas.id,
  ])!;
  assert.deepEqual(
    reorderedA.items
      .filter((i) => i.aisle === torvare.name)
      .map((i) => i.id),
    [ice.id, pasta.id, peas.id],
  );

  // Verify homeB's item was also moved instead of wiped or orphaned
  const loadedB = db.getHousehold(homeB.code)!;
  const hydratedB = await hydrateHousehold(loadedB, keyB);
  assert.equal(hydratedB.items.length, 1);
  assert.equal(hydratedB.items[0]?.name, "Blåbær");
  assert.equal(hydratedB.items[0]?.aisle, torvare.name);

  // Verify raw SQLite still has zero plaintext for item names & notes
  const raw = new Database(dbFile, { readonly: true });
  const rawItems = raw
    .prepare(`SELECT name, note FROM items`)
    .all() as { name: string; note: string }[];
  for (const row of rawItems) {
    assert.equal(row.name.startsWith("enc1."), true);
    assert.equal(row.name.includes("Ærter"), false);
    assert.equal(row.name.includes("Blåbær"), false);
    assert.equal(row.note.includes("Økologiske"), false);
  }
  raw.close();

  // Deleting Animal (a legacy map target) invalidates legacy alias "Kød/fisk"
  const animal = db.listAisles().find((a) => a.name === "Animal")!;
  assert.ok(animal);
  assert.equal(db.normalizeAisle("Kød/fisk"), "Animal");
  db.deleteAisle(animal.id);
  assert.equal(db.normalizeAisle("Kød/fisk"), null);

  // Delete without moveToAisleId falls back to first remaining aisle;
  // deleting down to 1 aisle succeeds, deleting the last aisle is refused and does not re-seed
  let current = db.listAisles();
  while (current.length > 1) {
    const res = db.deleteAisle(current[current.length - 1]!.id);
    current = res.aisles;
  }
  assert.equal(current.length, 1);
  assert.throws(
    () => db.deleteAisle(current[0]!.id),
    /sidste kategori/,
  );
  // Confirm deleted aisles are not re-seeded by getDb()/migrate()
  assert.equal(db.listAisles().length, 1);
  assert.equal(db.getHousehold(homeA.code)?.items.length, 3);
  assert.equal(db.getHousehold(homeB.code)?.items.length, 1);

  console.log("aisles db tests ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
