import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { completionWindow } from "./chores";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "indkob-chore-note-"));
const dbFile = path.join(dir, "test.sqlite");
process.env.DATABASE_PATH = dbFile;

async function main() {
  const { ITEM_NOTE_MAX_LENGTH } = await import("./item-note");
  const { decryptHouseholdItems, deriveHouseholdKey, encryptItemName } =
    await import("./crypto-client");
  const { sealItemNote } = await import("./crypto-sync");
  const db = await import("./db");

  const home = db.createHousehold();
  const key = await deriveHouseholdKey(home.code, home.cryptoSalt);
  const created = db.addChore(home.code, {
    name: await encryptItemName("Vinduer", key),
    color: "teal",
    intervalDays: 7,
  });
  assert.ok(created);
  const chore = created.chores[0];
  assert.ok(chore);
  assert.equal(chore.note, "");

  const windows = await sealItemNote("  husk vinduerne  ", key);
  assert.equal(windows.startsWith("enc1."), true);
  assert.equal(windows.includes("vinduerne"), false);
  await assert.rejects(
    () => sealItemNote("x".repeat(ITEM_NOTE_MAX_LENGTH + 1), key),
    /for lang/,
  );

  const withNote = db.updateChoreDetails(home.code, chore.id, { note: windows });
  assert.equal(
    withNote?.chores.find((row) => row.id === chore.id)?.note,
    windows,
  );

  const renamed = db.updateChoreDetails(home.code, chore.id, {
    name: await encryptItemName("Vinduer ovenpå", key),
  });
  assert.equal(
    renamed?.chores.find((row) => row.id === chore.id)?.note,
    windows,
  );

  const window = completionWindow(new Date());
  const done = db.setChoreDoneThisWeek(home.code, chore.id, true, window);
  assert.equal(done?.chores.find((row) => row.id === chore.id)?.note, windows);

  const brought = db.includeChoreThisWeek(home.code, chore.id, window);
  assert.equal(
    brought?.chores.find((row) => row.id === chore.id)?.note,
    windows,
  );

  assert.throws(() =>
    db.updateChoreDetails(home.code, chore.id, { note: "husk vinduerne" }),
  );
  assert.equal(
    db.getChores(home.code)?.chores.find((row) => row.id === chore.id)?.note,
    windows,
  );

  const cleared = db.updateChoreDetails(home.code, chore.id, { note: "   " });
  assert.equal(cleared?.chores.find((row) => row.id === chore.id)?.note, "");
  db.updateChoreDetails(home.code, chore.id, { note: windows });

  const raw = new Database(dbFile, { readonly: true });
  const stored = raw
    .prepare(`SELECT note FROM chores WHERE id = ?`)
    .get(chore.id) as { note: string };
  assert.equal(stored.note, windows);
  assert.equal(stored.note.includes("vinduerne"), false);
  raw.close();

  const opened = await decryptHouseholdItems(
    [{ name: "Vinduer", note: windows }],
    key,
  );
  assert.equal(opened[0]?.note, "husk vinduerne");

  console.log("chore-note tests ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
