import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { completionWindow } from "./chores";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chores-db-"));
process.env.DATABASE_PATH = path.join(dir, "test.sqlite");

async function main() {
  const db = await import("./db");

  const household = db.createHousehold();
  assert.equal(db.getChores("nope"), null);

  const created = db.addChore(household.code, {
    name: "Sengetøj",
    color: "teal",
    intervalDays: 14,
  });
  assert.ok(created);
  assert.equal(created.chores.length, 1);
  assert.equal(created.chores[0]?.completions.length, 0);
  assert.equal(created.chores[0]?.intervalDays, 14);

  assert.throws(() =>
    db.addChore(household.code, {
      name: "Fodlister",
      color: "not-a-color",
      intervalDays: 28,
    }),
  );

  const floors = db.addChore(household.code, {
    name: "Gulvvask",
    color: "maelke",
    intervalDays: 7,
    lastCompletedAt: new Date(2026, 2, 4, 12).toISOString(),
  });
  assert.ok(floors);
  assert.equal(floors.chores.length, 2);
  const floor = floors.chores.find((chore) => chore.name === "Gulvvask");
  assert.ok(floor);
  assert.equal(floor.completions.length, 1);
  assert.equal(floor.color, "maelke");

  const window = completionWindow(new Date());
  const done = db.setChoreDoneThisWeek(household.code, floor.id, true, window);
  assert.ok(done);
  const doneFloor = done.chores.find((chore) => chore.id === floor.id);
  assert.equal(doneFloor?.completions.length, 2);

  const again = db.setChoreDoneThisWeek(household.code, floor.id, true, window);
  assert.equal(
    again?.chores.find((chore) => chore.id === floor.id)?.completions.length,
    2,
  );

  const undone = db.setChoreDoneThisWeek(household.code, floor.id, false, window);
  assert.equal(
    undone?.chores.find((chore) => chore.id === floor.id)?.completions.length,
    1,
  );

  const sheets = created.chores[0]!;
  const renamed = db.updateChoreDetails(household.code, sheets.id, {
    name: "Sengetøj skift",
    intervalDays: 14,
    color: "drikke",
  });
  assert.equal(
    renamed?.chores.find((chore) => chore.id === sheets.id)?.name,
    "Sengetøj skift",
  );
  assert.equal(
    renamed?.chores.find((chore) => chore.id === sheets.id)?.color,
    "drikke",
  );

  const redone = db.setChoreDoneThisWeek(household.code, floor.id, true, window);
  assert.equal(
    redone?.chores.find((chore) => chore.id === floor.id)?.completions.length,
    2,
  );
  const kept = db.includeChoreThisWeek(household.code, floor.id, window);
  assert.equal(
    kept?.chores.find((chore) => chore.id === floor.id)?.completions.length,
    2,
  );
  const broughtBack = db.includeChoreThisWeek(household.code, floor.id, window, true);
  assert.equal(
    broughtBack?.chores.find((chore) => chore.id === floor.id)?.completions.length,
    1,
  );
  assert.equal(
    broughtBack?.chores.find((chore) => chore.id === floor.id)?.includedFrom,
    new Date(window.from).toISOString(),
  );

  const cleared = db.updateChoreDetails(household.code, floor.id, {
    lastCompletedAt: null,
  });
  assert.equal(
    cleared?.chores.find((chore) => chore.id === floor.id)?.completions.length,
    0,
  );

  const pinned = db.includeChoreThisWeek(household.code, floor.id, window);
  assert.equal(
    pinned?.chores.find((chore) => chore.id === floor.id)?.includedFrom,
    new Date(window.from).toISOString(),
  );
  assert.equal(
    pinned?.chores.find((chore) => chore.id === floor.id)?.completions.length,
    0,
  );
  const pinnedAgain = db.includeChoreThisWeek(household.code, floor.id, window);
  assert.equal(
    pinnedAgain?.chores.find((chore) => chore.id === floor.id)?.includedFrom,
    new Date(window.from).toISOString(),
  );
  assert.equal(db.includeChoreThisWeek(household.code, "missing", window), null);
  assert.throws(() =>
    db.includeChoreThisWeek(household.code, floor.id, {
      from: window.from,
      to: window.from,
    }),
  );

  const removed = db.deleteChore(household.code, sheets.id);
  assert.ok(removed);
  assert.equal(
    removed.chores.some((chore) => chore.id === sheets.id),
    false,
  );
  assert.equal(db.deleteChore(household.code, sheets.id), null);

  assert.throws(() =>
    db.addChore(household.code, {
      name: "Støv",
      color: "teal",
      intervalDays: 14,
      lastCompletedAt: "not-a-date",
    }),
  );

  console.log("chores db tests ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
