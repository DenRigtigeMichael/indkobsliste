/** Browser-side CSV export and import. Plaintext never leaves this layer. */
import { AISLE_PALETTE } from "./aisle-colors";
import { fetchChores, fetchHousehold, fetchPlaces, importRowsApi } from "./api-client";
import { decryptItemName, deriveHouseholdKey } from "./crypto-client";
import {
  sealItemName,
  sealItemNote,
  sealPlaceCategoryName,
  sealPlaceLocation,
  sealPlaceName,
  sealPlaceNote,
  sealPlaceWeeks,
} from "./crypto-sync";
import type { ImportPayload, ImportPlaceCategory } from "./import-payload";
import {
  choresToCsv,
  itemsToCsv,
  nameKey,
  parseChoresCsv,
  parseItemsCsv,
  parsePlacesCsv,
  placeKey,
  placesToCsv,
  withoutExisting,
  type ChoreCsvRow,
  type CsvIssue,
  type ListKind,
} from "./list-csv";
import { parseCoordinatesPayload } from "./places";
import { parseWeeks } from "./weeks";

/** Decrypt or fail, so an export never silently contains a placeholder. */
async function open(stored: string, key: CryptoKey): Promise<string> {
  return stored ? decryptItemName(stored, key) : "";
}

async function loadItems(code: string) {
  const household = await fetchHousehold(code);
  const key = await deriveHouseholdKey(code, household.cryptoSalt);
  const items = await Promise.all(
    household.items.map(async (item) => ({
      ...item,
      name: await open(item.name, key),
      note: await open(item.note, key),
    })),
  );
  return { key, items, aisles: household.aisles.map((aisle) => aisle.name) };
}

export async function loadChores(code: string) {
  const list = await fetchChores(code);
  const key = await deriveHouseholdKey(code, list.cryptoSalt);
  const chores = await Promise.all(
    list.chores.map(async (chore) => ({
      ...chore,
      name: await open(chore.name, key),
      note: await open(chore.note, key),
    })),
  );
  return { key, chores };
}

async function loadPlaces(code: string) {
  const list = await fetchPlaces(code);
  const key = await deriveHouseholdKey(code, list.cryptoSalt);
  const categories = await Promise.all(
    list.categories.map(async (category) => ({
      ...category,
      name: await open(category.name, key),
    })),
  );
  const places = await Promise.all(
    list.places.map(async (place) => {
      const location = await open(place.location, key);
      const weeks = await open(place.weeks, key);
      return {
        ...place,
        name: await open(place.name, key),
        note: await open(place.note, key),
        coords: location ? parseCoordinatesPayload(location) : null,
        availableWeeks: parseWeeks(weeks) ?? [],
      };
    }),
  );
  return { key, list: { ...list, categories, places } };
}

export async function exportListCsv(
  code: string,
  kind: ListKind,
): Promise<{ csv: string; count: number }> {
  if (kind === "items") {
    const { items } = await loadItems(code);
    return { csv: itemsToCsv(items), count: items.length };
  }
  if (kind === "chores") {
    const { chores } = await loadChores(code);
    return { csv: choresToCsv(chores), count: chores.length };
  }
  const { list } = await loadPlaces(code);
  return { csv: placesToCsv(list), count: list.places.length };
}

export async function sealChoreRows(rows: readonly ChoreCsvRow[], key: CryptoKey) {
  return Promise.all(
    rows.map(async (row) => ({
      name: await sealItemName(row.name, key),
      note: await sealItemNote(row.note, key),
      color: row.color,
      intervalDays: row.intervalDays,
      lastCompletedAt: row.lastCompletedAt,
    })),
  );
}

export type ImportPlan =
  | { ok: false; issues: CsvIssue[]; aisles?: string[] }
  | {
      ok: true;
      kind: ListKind;
      added: number;
      skipped: number;
      newCategories: string[];
      payload: ImportPayload | null;
    };

/** Validate a CSV file against the current list and encrypt the rows to add. */
export async function planImport(
  code: string,
  kind: ListKind,
  input: string,
  fallbackCategory: string,
): Promise<ImportPlan> {
  if (kind === "items") {
    const { key, items, aisles } = await loadItems(code);
    const parsed = parseItemsCsv(input, aisles);
    if (!parsed.ok) return { ...parsed, aisles };
    const { added, skipped } = withoutExisting(
      parsed.rows,
      (row) => nameKey(row.name),
      items.map((item) => nameKey(item.name)),
    );
    const rows = await Promise.all(
      added.map(async (row) => ({
        name: await sealItemName(row.name, key),
        note: await sealItemNote(row.note, key),
        aisle: row.aisle,
      })),
    );
    return {
      ok: true,
      kind,
      added: rows.length,
      skipped,
      newCategories: [],
      payload: rows.length ? { kind, rows } : null,
    };
  }

  if (kind === "chores") {
    const { key, chores } = await loadChores(code);
    const parsed = parseChoresCsv(input);
    if (!parsed.ok) return parsed;
    const { added, skipped } = withoutExisting(
      parsed.rows,
      (row) => nameKey(row.name),
      chores.map((chore) => nameKey(chore.name)),
    );
    const rows = await sealChoreRows(added, key);
    return {
      ok: true,
      kind,
      added: rows.length,
      skipped,
      newCategories: [],
      payload: rows.length ? { kind, rows } : null,
    };
  }

  const { key, list } = await loadPlaces(code);
  const parsed = parsePlacesCsv(input, fallbackCategory);
  if (!parsed.ok) return parsed;
  const categoryNames = new Map(list.categories.map((c) => [c.id, c.name]));
  const { added, skipped } = withoutExisting(
    parsed.rows,
    (row) => placeKey(row.category, row.name),
    list.places.map((place) =>
      placeKey(categoryNames.get(place.categoryId) ?? "", place.name),
    ),
  );

  const refs = new Map(list.categories.map((c) => [nameKey(c.name), c.id]));
  const newCategories: ImportPlaceCategory[] = [];
  const newNames: string[] = [];
  for (const row of added) {
    const k = nameKey(row.category);
    if (refs.has(k)) continue;
    const ref = `new-${newCategories.length}`;
    const color =
      AISLE_PALETTE[(list.categories.length + newCategories.length) % (AISLE_PALETTE.length - 1)]!.id;
    refs.set(k, ref);
    newNames.push(row.category);
    newCategories.push({ ref, name: await sealPlaceCategoryName(row.category, key), color });
  }
  const rows = await Promise.all(
    added.map(async (row) => ({
      categoryRef: refs.get(nameKey(row.category))!,
      name: await sealPlaceName(row.name, key),
      note: await sealPlaceNote(row.note, key),
      location: await sealPlaceLocation(row.coords, key),
      weeks: await sealPlaceWeeks(row.weeks, key),
    })),
  );
  return {
    ok: true,
    kind,
    added: rows.length,
    skipped,
    newCategories: newNames,
    payload: rows.length ? { kind, newCategories, rows } : null,
  };
}

export async function applyImport(code: string, payload: ImportPayload): Promise<number> {
  const { added } = await importRowsApi(code, payload);
  return added;
}
