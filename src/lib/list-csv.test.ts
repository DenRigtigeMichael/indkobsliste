import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseCsv, writeCsv, guardFormula, unguardFormula } from "./csv";
import { parseChoresCsv, parseItemsCsv, parsePlacesCsv } from "./list-csv";
import { STARTER_LISTS, copyChoreRows, starterRows } from "./chore-starters";
import { normalizeIntervalDays } from "./chores";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "list-csv-"));
process.env.DATABASE_PATH = path.join(dir, "test.sqlite");

const cells = (text: string) => parseCsv(text).map((row) => row.cells);

async function main() {
  // CSV syntax
  const tricky = [["name", "note"], ['A, "B"', "line1\nline2"], ["C", ""]];
  assert.deepEqual(cells("\uFEFF" + writeCsv(tricky)), tricky);
  assert.deepEqual(cells("name;note\n\nMælk;x"), [["name", "note"], ["Mælk", "x"]]);
  assert.throws(() => parseCsv('name\n"open'));
  for (const value of ["=1+1", "'=x", "-minus", "plain", "'quoted"]) {
    assert.equal(unguardFormula(guardFormula(value)), value);
  }
  assert.equal(guardFormula("=SUM(A1)"), "'=SUM(A1)");

  // Parsing
  const places = parsePlacesCsv(
    'kategori;navn;latitude;longitude;uger\nUrter;Ramsløg;55,6;12,5;12-17\n;Blåbær;;;\n',
    "Andet",
  );
  assert.ok(places.ok);
  assert.deepEqual(places.rows[0]!.weeks, [12, 13, 14, 15, 16, 17]);
  assert.equal(places.rows[0]!.coords?.lat, 55.6);
  assert.equal(places.rows[1]!.category, "Andet");

  const badPlaces = parsePlacesCsv("name,latitude,longitude,weeks\nX,55,,60\n", "Andet");
  assert.ok(!badPlaces.ok);
  assert.deepEqual(badPlaces.issues.map((i) => [i.code, i.line]), [
    ["coordinates", 2],
    ["weeks", 2],
  ]);

  const items = parseItemsCsv("name,category\nMælk,mælkeprodukter\nØl,Vin\nAgurk,\n", [
    "Grønt",
    "Mælkeprodukter",
    "Drikkevare/Snacks",
  ]);
  assert.ok(items.ok);
  assert.deepEqual(items.rows.map((r) => r.aisle), ["Mælkeprodukter", "Drikkevare/Snacks", "Grønt"]);
  const badItems = parseItemsCsv("name,category\nMælk,Ukendt\n", ["Grønt"]);
  assert.ok(!badItems.ok && badItems.issues[0]!.code === "unknownCategory");
  const wrongFile = parseItemsCsv("name,interval_days\nStøv,7\n", ["Grønt"]);
  assert.ok(!wrongFile.ok && wrongFile.issues[0]!.code === "unknownColumn");
  const extra = parseItemsCsv("name,note\nA,b,c\n", ["Grønt"]);
  assert.ok(!extra.ok && extra.issues[0]!.code === "extraCells");

  const chores = parseChoresCsv("name,interval_days,color,last_done\nStøv,14,Turkis,2026-03-04\nOvn,,,\n");
  assert.ok(chores.ok);
  assert.equal(chores.rows[0]!.color, "teal");
  assert.ok(chores.rows[0]!.lastCompletedAt);
  assert.equal(chores.rows[1]!.intervalDays, 7);
  const badChores = parseChoresCsv("name,interval_days,color,last_done\nX,400,pink,2026-02-30\n");
  assert.ok(!badChores.ok && badChores.issues.length === 3);

  // Starter lists
  for (const list of STARTER_LISTS) {
    for (const locale of ["da", "en"] as const) {
      const rows = starterRows(list, locale);
      assert.ok(list.title[locale]);
      assert.equal(new Set(rows.map((r) => r.name)).size, rows.length);
      for (const row of rows) assert.equal(normalizeIntervalDays(row.intervalDays), row.intervalDays);
    }
  }

  // Round trip through the transfer layer and the database
  const db = await import("./db");
  const { deriveHouseholdKey, encryptItemName } = await import("./crypto-client");
  const { hydratePlaces, sealPlaceWeeks, sealPlaceCategoryName, sealPlaceName } =
    await import("./crypto-sync");
  const { exportListCsv, planImport, applyImport, sealChoreRows } = await import("./list-transfer");

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const [, , , code, sub] = String(input).split("/");
    const json = (data: unknown, status = 200) => Response.json(data, { status });
    if (sub === "import") return json({ added: db.importRows(code!, JSON.parse(String(init!.body))) }, 201);
    if (sub === "places") return json(db.getPlaces(code!));
    if (sub === "chores") return json(db.getChores(code!));
    return json(db.getHousehold(code!));
  }) as typeof fetch;

  const home = db.createHousehold();
  const key = await deriveHouseholdKey(home.code, home.cryptoSalt);

  // Week availability is encrypted at rest
  const cat = db.createPlaceCategory(home.code, { name: await sealPlaceCategoryName("Urter", key) })!
    .categories[0]!;
  const placeName = await sealPlaceName("Ramsløg", key);
  assert.throws(() => db.addPlace(home.code, { categoryId: cat.id, name: placeName, weeks: "12-17" }));
  const withWeeks = db.addPlace(home.code, {
    categoryId: cat.id,
    name: placeName,
    weeks: await sealPlaceWeeks([12, 13, 14], key),
  })!;
  const stored = withWeeks.places[0]!;
  assert.ok(stored.weeks.startsWith("enc1."));
  assert.deepEqual((await hydratePlaces(withWeeks, key)).places[0]!.availableWeeks, [12, 13, 14]);
  assert.throws(() => db.updatePlace(home.code, stored.id, { weeks: "1-3" }));
  assert.equal(db.updatePlace(home.code, stored.id, { note: "" })!.places[0]!.weeks, stored.weeks);
  assert.equal(db.updatePlace(home.code, stored.id, { weeks: "" })!.places[0]!.weeks, "");

  // The server refuses plaintext in every encrypted import field
  const enc = await encryptItemName("x", key);
  assert.throws(() => db.importRows(home.code, { kind: "items", rows: [{ name: "Mælk", note: "", aisle: "Grønt" }] }));
  assert.throws(() => db.importRows(home.code, { kind: "items", rows: [{ name: enc, note: "note", aisle: "Grønt" }] }));
  assert.throws(() =>
    db.importRows(home.code, { kind: "chores", rows: [{ name: "Støv", note: "", color: "teal", intervalDays: 7 }] }),
  );
  for (const field of ["name", "note", "location", "weeks"] as const) {
    const row = { categoryRef: cat.id, name: enc, note: "", location: "", weeks: "", [field]: "plain" };
    assert.throws(() => db.importRows(home.code, { kind: "places", newCategories: [], rows: [row] }));
  }
  assert.throws(() =>
    db.importRows(home.code, {
      kind: "places",
      newCategories: [{ ref: "n", name: "Plain", color: "teal" }],
      rows: [{ categoryRef: "n", name: enc, note: "", location: "", weeks: "" }],
    }),
  );
  const other = db.createHousehold();
  assert.throws(() =>
    db.importRows(other.code, {
      kind: "places",
      newCategories: [],
      rows: [{ categoryRef: cat.id, name: enc, note: "", location: "", weeks: "" }],
    }),
  );
  assert.equal(db.getHousehold(home.code)!.items.length, 0);

  // Grocery import keeps existing items and their purchase history
  const milk = db.addItem(home.code, await encryptItemName("Mælk", key), "Mælkeprodukter")!;
  db.setItemChecked(home.code, milk.id, false);
  db.setItemChecked(home.code, milk.id, true);
  const itemPlan = await planImport(
    home.code,
    "items",
    "name,category,note\nmælk,Grønt,\nAgurk,Grønt,økologisk\nAgurk,Grønt,\n",
    "Andet",
  );
  assert.ok(itemPlan.ok && itemPlan.payload);
  assert.equal(itemPlan.added, 1);
  assert.equal(itemPlan.skipped, 2);
  assert.ok(!JSON.stringify(itemPlan.payload).includes("Agurk"));
  assert.equal(await applyImport(home.code, itemPlan.payload), 1);
  const after = db.getHousehold(home.code)!.items;
  const keptMilk = after.find((i) => i.id === milk.id)!;
  assert.equal(keptMilk.purchaseCount, 1);
  assert.equal(keptMilk.checked, true);
  assert.equal(keptMilk.aisle, "Mælkeprodukter");
  const cucumber = after.find((i) => i.id !== milk.id)!;
  assert.equal(cucumber.checked, false);
  assert.equal(cucumber.purchaseCount, 0);
  assert.ok(cucumber.note.startsWith("enc1."));
  const itemCsv = await exportListCsv(home.code, "items");
  assert.ok(itemCsv.csv.includes("Agurk,Grønt,økologisk"));
  const again = await planImport(home.code, "items", itemCsv.csv, "Andet");
  assert.ok(again.ok && again.added === 0 && again.payload === null);

  // Where-list import creates categories and round-trips
  const placePlan = await planImport(
    home.code,
    "places",
    'category,name,note,latitude,longitude,weeks\nurter,Ramsløg,,,,\nBær,Blåbær,"Ved stien, nord",56.1,10.2,"28-32,35"\n',
    "Andet",
  );
  assert.ok(placePlan.ok && placePlan.payload);
  assert.deepEqual(placePlan.newCategories, ["Bær"]);
  assert.equal(placePlan.skipped, 1);
  await applyImport(home.code, placePlan.payload);
  const placeCsv = await exportListCsv(home.code, "places");
  assert.ok(placeCsv.csv.includes('Bær,Blåbær,"Ved stien, nord",56.1,10.2,"28-32,35"'));
  const copy = await planImport(other.code, "places", placeCsv.csv, "Andet");
  assert.ok(copy.ok && copy.payload);
  await applyImport(other.code, copy.payload);
  assert.equal((await exportListCsv(other.code, "places")).csv, placeCsv.csv);

  // Starter list only applies to an empty plan
  const starter = await sealChoreRows(starterRows(STARTER_LISTS[0]!, "da"), key);
  assert.equal(db.importRows(home.code, { kind: "chores", rows: starter, onlyIfEmpty: true }), starter.length);
  assert.throws(
    () => db.importRows(home.code, { kind: "chores", rows: starter, onlyIfEmpty: true }),
    /ikke tom/,
  );
  const chorePlan = await planImport(home.code, "chores", "name,interval_days,last_done\nStøv,7,\nOvn,42,2026-03-04\n", "Andet");
  assert.ok(chorePlan.ok && chorePlan.payload);
  assert.equal(chorePlan.skipped, 1);
  await applyImport(home.code, chorePlan.payload);
  const choreCsv = await exportListCsv(home.code, "chores");
  assert.ok(choreCsv.csv.includes("Ovn,42,teal,,2026-03-04"));
  const copied = copyChoreRows(db.getChores(home.code)!.chores);
  assert.ok(copied.every((row) => row.lastCompletedAt === null));

  console.log("list csv tests ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
