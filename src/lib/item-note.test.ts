import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "indkob-note-"));
const dbFile = path.join(dir, "test.sqlite");
process.env.DATABASE_PATH = dbFile;

async function main() {
  const { ITEM_NOTE_MAX_LENGTH, ITEM_NOTE_STORED_MAX_LENGTH, normalizeStoredItemNote } =
    await import("./item-note");
  const {
    decryptHouseholdItems,
    deriveHouseholdKey,
    encryptItemName,
  } = await import("./crypto-client");
  const { sealItemNote } = await import("./crypto-sync");
  const db = await import("./db");

  assert.equal(normalizeStoredItemNote("   "), "");
  assert.equal(normalizeStoredItemNote("enc1.ivvalue.ciphertext"), "enc1.ivvalue.ciphertext");
  assert.throws(() => normalizeStoredItemNote("den økologiske"), /ugyldig/);
  assert.throws(() => normalizeStoredItemNote("2 pakker, til lørdag"), /ugyldig/);
  assert.throws(
    () =>
      normalizeStoredItemNote(
        `enc1.${"a".repeat(16)}.${"b".repeat(ITEM_NOTE_STORED_MAX_LENGTH)}`,
      ),
    /ugyldig/,
  );

  const home = db.createHousehold();
  const key = await deriveHouseholdKey(home.code, home.cryptoSalt);
  const milkName = await encryptItemName("Mælk", key);
  const milk = db.addItem(home.code, milkName, "Grønt");
  assert.ok(milk);
  assert.equal(milk.note, "");

  const organic = await sealItemNote("  den økologiske  ", key);
  assert.equal(organic.startsWith("enc1."), true);
  assert.equal(organic.includes("økologisk"), false);
  assert.equal(await sealItemNote("   ", key), "");
  await assert.rejects(
    () => sealItemNote("x".repeat(ITEM_NOTE_MAX_LENGTH + 1), key),
    /for lang/,
  );

  const withNote = db.updateItemDetails(home.code, milk.id, { note: organic });
  assert.ok(withNote);
  assert.equal(withNote.note, organic);
  assert.equal(withNote.name, milkName);

  const renamed = db.updateItemDetails(home.code, milk.id, {
    name: await encryptItemName("Letmælk", key),
  });
  assert.equal(renamed?.note, organic);

  const unchecked = db.setItemChecked(home.code, milk.id, false);
  assert.equal(unchecked?.note, organic);
  assert.equal(unchecked?.checked, false);

  const cucumber = db.addItem(home.code, await encryptItemName("Agurk", key), "Grønt");
  assert.equal(cucumber?.note, "");
  assert.ok(cucumber);
  const reordered = db.reorderAisleItems(home.code, "Grønt", [
    cucumber.id,
    milk.id,
  ]);
  assert.equal(
    reordered?.items.find((item) => item.id === milk.id)?.note,
    organic,
  );

  assert.throws(() =>
    db.updateItemDetails(home.code, milk.id, { note: "2 pakker, til lørdag" }),
  );
  assert.equal(
    db.getHousehold(home.code)?.items.find((item) => item.id === milk.id)?.note,
    organic,
  );

  const cleared = db.updateItemDetails(home.code, milk.id, { note: "  " });
  assert.equal(cleared?.note, "");
  const restored = db.updateItemDetails(home.code, milk.id, { note: organic });
  assert.equal(restored?.note, organic);

  const raw = new Database(dbFile, { readonly: true });
  const stored = raw
    .prepare(`SELECT note FROM items WHERE id = ?`)
    .get(milk.id) as { note: string };
  assert.equal(stored.note, organic);
  assert.equal(stored.note.includes("økologisk"), false);
  raw.close();

  const opened = await decryptHouseholdItems(
    [
      { name: milkName, note: organic },
      { name: "Brød", note: "" },
      { name: "Ost", note: "enc1.aa.bb" },
    ],
    key,
  );
  assert.equal(opened[0]?.name, "Mælk");
  assert.equal(opened[0]?.note, "den økologiske");
  assert.equal(opened[1]?.note, "");
  assert.equal(opened[2]?.note, "…");

  console.log("item-note tests ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
