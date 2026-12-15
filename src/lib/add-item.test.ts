import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "indkob-add-"));
process.env.DATABASE_PATH = path.join(dir, "test.sqlite");

async function main() {
  const { addItem, createHousehold, getHousehold, setItemChecked } =
    await import("./db");

  const home = createHousehold();
  const other = createHousehold();

  const milk = addItem(home.code, "enc1.milk", "Grønt");
  assert.ok(milk);
  assert.equal(milk.checked, true);
  assert.equal(milk.note, "");
  assert.equal(milk.aisle, "Grønt");
  assert.equal(milk.purchaseCount, 0);
  assert.equal(milk.householdId, home.code);
  assert.equal(milk.lastPurchasedAt, null);

  const loaded = getHousehold(home.code);
  assert.ok(loaded);
  assert.equal(loaded.items.length, 1);
  assert.equal(loaded.items[0]?.checked, true);
  assert.equal(loaded.items[0]?.purchaseCount, 0);

  const otherLoaded = getHousehold(other.code);
  assert.ok(otherLoaded);
  assert.equal(otherLoaded.items.length, 0);

  const bread = addItem(home.code, "enc1.bread", "Tørvare");
  assert.ok(bread);
  assert.equal(bread.checked, true);
  assert.notEqual(bread.id, milk.id);

  const again = getHousehold(home.code);
  assert.equal(again?.items.length, 2);
  assert.equal(
    again?.items.filter((item) => item.checked).length,
    2,
  );

  const cleared = setItemChecked(home.code, milk.id, false);
  assert.ok(cleared);
  assert.equal(cleared.checked, false);
  assert.equal(cleared.purchaseCount, 0);

  const bought = setItemChecked(home.code, milk.id, true);
  assert.ok(bought);
  assert.equal(bought.checked, true);
  assert.equal(bought.purchaseCount, 1);
  assert.ok(bought.lastPurchasedAt);

  const stillOne = setItemChecked(home.code, milk.id, true);
  assert.ok(stillOne);
  assert.equal(stillOne.purchaseCount, 1);

  assert.throws(() => addItem(home.code, "   ", "Grønt"), /Varenavn mangler/);
  assert.equal(addItem("NOPE00", "enc1.x", "Grønt"), null);

  const untouched = getHousehold(other.code);
  assert.equal(untouched?.items.length, 0);

  console.log("add-item tests ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
