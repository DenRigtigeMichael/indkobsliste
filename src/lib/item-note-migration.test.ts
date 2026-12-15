import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "indkob-note-mig-"));
const dbFile = path.join(dir, "test.sqlite");
process.env.DATABASE_PATH = dbFile;

const now = "2024-06-01T00:00:00.000Z";
const setup = new Database(dbFile);
setup.exec(`
  CREATE TABLE households (
    code TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    crypto_salt TEXT NOT NULL DEFAULT '',
    last_seen_at TEXT
  );
  CREATE TABLE items (
    id TEXT PRIMARY KEY,
    household_code TEXT NOT NULL,
    name TEXT NOT NULL,
    aisle TEXT NOT NULL,
    checked INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);
setup
  .prepare(
    `INSERT INTO households (code, created_at, crypto_salt) VALUES (?, ?, ?)`,
  )
  .run("LEGACY", now, "ab".repeat(16));
setup
  .prepare(
    `INSERT INTO items (
       id, household_code, name, aisle, checked, sort_order, created_at, updated_at
     ) VALUES (?, ?, ?, ?, 1, 0, ?, ?)`,
  )
  .run("legacyitem1", "LEGACY", "Mælk", "Grønt", now, now);
setup.close();

async function main() {
  const db = await import("./db");
  const legacy = db.getHousehold("LEGACY");
  assert.ok(legacy);
  assert.equal(legacy.items.length, 1);
  assert.equal(legacy.items[0]?.name, "Mælk");
  assert.equal(legacy.items[0]?.note, "");
  assert.equal(legacy.items[0]?.checked, true);

  const raw = new Database(dbFile, { readonly: true });
  const cols = raw.prepare(`PRAGMA table_info(items)`).all() as { name: string }[];
  assert.ok(cols.some((col) => col.name === "note"));
  const stored = raw
    .prepare(`SELECT note FROM items WHERE id = ?`)
    .get("legacyitem1") as { note: string };
  assert.equal(stored.note, "");
  raw.close();

  const added = db.addItem(legacy.code, "enc1.bread.cipher", "Tørvare");
  assert.equal(added?.note, "");

  console.log("item-note migration tests ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
