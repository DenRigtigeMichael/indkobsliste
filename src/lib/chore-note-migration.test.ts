import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "indkob-chore-note-mig-"));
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
  CREATE TABLE chores (
    id TEXT PRIMARY KEY,
    household_code TEXT NOT NULL,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    interval_days INTEGER NOT NULL,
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
    `INSERT INTO chores (
       id, household_code, name, color, interval_days, sort_order, created_at, updated_at
     ) VALUES (?, ?, ?, ?, 14, 0, ?, ?)`,
  )
  .run("legacychore1", "LEGACY", "Sengetøj", "teal", now, now);
setup.close();

async function main() {
  const db = await import("./db");
  const list = db.getChores("LEGACY");
  assert.ok(list);
  assert.equal(list.chores.length, 1);
  assert.equal(list.chores[0]?.name, "Sengetøj");
  assert.equal(list.chores[0]?.note, "");

  const raw = new Database(dbFile, { readonly: true });
  const cols = raw.prepare(`PRAGMA table_info(chores)`).all() as { name: string }[];
  assert.ok(cols.some((col) => col.name === "note"));
  const stored = raw
    .prepare(`SELECT note FROM chores WHERE id = ?`)
    .get("legacychore1") as { note: string };
  assert.equal(stored.note, "");
  raw.close();

  const added = db.addChore("LEGACY", {
    name: "enc1.dust.cipher",
    color: "teal",
    intervalDays: 7,
  });
  assert.equal(
    added?.chores.find((chore) => chore.name === "enc1.dust.cipher")?.note,
    "",
  );

  console.log("chore-note migration tests ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
