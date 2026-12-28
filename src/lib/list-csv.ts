import { AISLE_PALETTE, isAisleColorId, type AisleColorId } from "./aisle-colors";
import {
  DEFAULT_CHORE_COLOR,
  dateInputToIso,
  latestCompletionIso,
  normalizeIntervalDays,
  parseCompletedAt,
  toDateInputValue,
  type Chore,
} from "./chores";
import { guardFormula, parseCsv, unguardFormula, writeCsv } from "./csv";
import { IMPORT_MAX_ROWS } from "./import-payload";
import { ITEM_NOTE_MAX_LENGTH } from "./item-note";
import {
  PLACE_CATEGORY_NAME_MAX_LENGTH,
  PLACE_NAME_MAX_LENGTH,
  PLACE_NOTE_MAX_LENGTH,
  isValidCoordinates,
  type PlaceCoordinates,
  type PlaceList,
} from "./places";
import { normalizeItemName } from "./today-list";
import type { Item } from "./types";
import { parseWeeks, serializeWeeks } from "./weeks";

export type ListKind = "places" | "items" | "chores";

export const LIST_KINDS: readonly ListKind[] = ["places", "items", "chores"];

/** Stable headers in both languages so a file moves between Danish and English. */
export const CSV_COLUMNS: Record<ListKind, readonly string[]> = {
  places: ["category", "name", "note", "latitude", "longitude", "weeks"],
  items: ["name", "category", "note"],
  chores: ["name", "interval_days", "color", "note", "last_done"],
};

export const CSV_NAME_MAX_LENGTH = 200;
export const CSV_MAX_BYTES = 1_000_000;

const HEADER_ALIASES: Record<string, string> = {
  navn: "name",
  kategori: "category",
  afdeling: "category",
  aisle: "category",
  bemærkning: "note",
  notes: "note",
  lat: "latitude",
  breddegrad: "latitude",
  lng: "longitude",
  lon: "longitude",
  long: "longitude",
  længdegrad: "longitude",
  uger: "weeks",
  uge: "weeks",
  interval: "interval_days",
  interval_dage: "interval_days",
  dage: "interval_days",
  farve: "color",
  colour: "color",
  sidst_gjort: "last_done",
  last_completed: "last_done",
};

const LEGACY_AISLES: Record<string, string> = {
  vin: "Drikkevare/Snacks",
  "kød/fisk": "Animal",
};

export type PlaceCsvRow = {
  category: string;
  name: string;
  note: string;
  coords: PlaceCoordinates | null;
  weeks: number[];
};

export type ItemCsvRow = { name: string; aisle: string; note: string };

export type ChoreCsvRow = {
  name: string;
  note: string;
  color: AisleColorId;
  intervalDays: number;
  lastCompletedAt: string | null;
};

export type CsvIssueCode =
  | "unreadable"
  | "empty"
  | "missingName"
  | "unknownColumn"
  | "tooManyRows"
  | "extraCells"
  | "required"
  | "tooLong"
  | "unknownCategory"
  | "coordinates"
  | "weeks"
  | "interval"
  | "color"
  | "date";

export type CsvIssue = {
  code: CsvIssueCode;
  line?: number;
  column?: string;
  value?: string;
  max?: number;
};

export type CsvParseResult<T> =
  | { ok: true; rows: T[] }
  | { ok: false; issues: CsvIssue[] };

const text = (value: string) => guardFormula(value);

export function placesToCsv(list: PlaceList): string {
  const rows: string[][] = [[...CSV_COLUMNS.places]];
  for (const category of list.categories) {
    for (const place of list.places) {
      if (place.categoryId !== category.id) continue;
      const coords = place.coords ?? null;
      rows.push([
        text(category.name),
        text(place.name),
        text(place.note),
        coords ? String(coords.lat) : "",
        coords ? String(coords.lng) : "",
        serializeWeeks(place.availableWeeks ?? []),
      ]);
    }
  }
  return writeCsv(rows);
}

export function itemsToCsv(items: readonly Item[]): string {
  return writeCsv([
    [...CSV_COLUMNS.items],
    ...items.map((item) => [text(item.name), text(item.aisle), text(item.note)]),
  ]);
}

export function choresToCsv(chores: readonly Chore[]): string {
  return writeCsv([
    [...CSV_COLUMNS.chores],
    ...chores.map((chore) => [
      text(chore.name),
      String(chore.intervalDays),
      chore.color,
      text(chore.note),
      toDateInputValue(latestCompletionIso(chore.completions)),
    ]),
  ]);
}

type Record_ = { line: number; get: (column: string) => string };

function readRecords(
  kind: ListKind,
  input: string,
): CsvParseResult<Record_> {
  let parsed;
  try {
    parsed = parseCsv(input);
  } catch {
    return { ok: false, issues: [{ code: "unreadable" }] };
  }
  const [header, ...body] = parsed;
  if (!header) return { ok: false, issues: [{ code: "empty" }] };

  const allowed = CSV_COLUMNS[kind];
  const index = new Map<string, number>();
  const issues: CsvIssue[] = [];
  header.cells.forEach((raw, i) => {
    const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (!key) return;
    const column = HEADER_ALIASES[key] ?? key;
    if (!allowed.includes(column) || index.has(column)) {
      issues.push({ code: "unknownColumn", line: header.line, value: raw.trim() });
      return;
    }
    index.set(column, i);
  });
  if (!index.has("name")) issues.push({ code: "missingName", line: header.line });
  if (issues.length) return { ok: false, issues };
  if (body.length === 0) return { ok: false, issues: [{ code: "empty" }] };
  if (body.length > IMPORT_MAX_ROWS) {
    return { ok: false, issues: [{ code: "tooManyRows", max: IMPORT_MAX_ROWS }] };
  }

  const records: Record_[] = [];
  for (const row of body) {
    if (row.cells.slice(header.cells.length).some((cell) => cell.trim())) {
      issues.push({ code: "extraCells", line: row.line });
      continue;
    }
    records.push({
      line: row.line,
      get: (column) => {
        const i = index.get(column);
        return i === undefined ? "" : (row.cells[i] ?? "").trim();
      },
    });
  }
  return issues.length ? { ok: false, issues } : { ok: true, rows: records };
}

function readText(
  record: Record_,
  column: string,
  max: number,
  issues: CsvIssue[],
  required = false,
): string {
  const value = unguardFormula(record.get(column)).trim();
  if (required && !value) issues.push({ code: "required", line: record.line, column });
  if (value.length > max) issues.push({ code: "tooLong", line: record.line, column, max });
  return value;
}

function finish<T>(rows: T[], issues: CsvIssue[]): CsvParseResult<T> {
  return issues.length ? { ok: false, issues } : { ok: true, rows };
}

function readCoordinate(raw: string): number {
  const normalized = raw.replace(",", ".");
  return /^-?\d+(?:\.\d+)?$/.test(normalized) ? Number(normalized) : Number.NaN;
}

export function parsePlacesCsv(
  input: string,
  fallbackCategory: string,
): CsvParseResult<PlaceCsvRow> {
  const records = readRecords("places", input);
  if (!records.ok) return records;
  const issues: CsvIssue[] = [];
  const rows = records.rows.map((record) => {
    const category =
      readText(record, "category", PLACE_CATEGORY_NAME_MAX_LENGTH, issues) ||
      fallbackCategory;
    const name = readText(record, "name", PLACE_NAME_MAX_LENGTH, issues, true);
    const note = readText(record, "note", PLACE_NOTE_MAX_LENGTH, issues);

    const latRaw = record.get("latitude");
    const lngRaw = record.get("longitude");
    let coords: PlaceCoordinates | null = null;
    if (latRaw || lngRaw) {
      const lat = readCoordinate(latRaw);
      const lng = readCoordinate(lngRaw);
      if (isValidCoordinates(lat, lng)) coords = { lat, lng, accuracy: null };
      else issues.push({ code: "coordinates", line: record.line });
    }

    const weeksRaw = record.get("weeks");
    const weeks = parseWeeks(weeksRaw);
    if (!weeks) issues.push({ code: "weeks", line: record.line, value: weeksRaw });
    return { category, name, note, coords, weeks: weeks ?? [] };
  });
  return finish(rows, issues);
}

export function parseItemsCsv(
  input: string,
  aisles: readonly string[],
): CsvParseResult<ItemCsvRow> {
  const records = readRecords("items", input);
  if (!records.ok) return records;
  const byName = new Map(aisles.map((aisle) => [normalizeItemName(aisle), aisle]));
  const issues: CsvIssue[] = [];
  const rows = records.rows.map((record) => {
    const name = readText(record, "name", CSV_NAME_MAX_LENGTH, issues, true);
    const note = readText(record, "note", ITEM_NOTE_MAX_LENGTH, issues);
    const raw = unguardFormula(record.get("category")).trim();
    const key = normalizeItemName(raw);
    const legacy = LEGACY_AISLES[key];
    const aisle = raw
      ? (byName.get(key) ?? (legacy ? byName.get(normalizeItemName(legacy)) : undefined))
      : aisles[0];
    if (!aisle) issues.push({ code: "unknownCategory", line: record.line, value: raw });
    return { name, note, aisle: aisle ?? "" };
  });
  return finish(rows, issues);
}

function readColor(raw: string): AisleColorId | null {
  if (!raw) return DEFAULT_CHORE_COLOR;
  const key = raw.toLowerCase();
  if (isAisleColorId(key)) return key;
  return AISLE_PALETTE.find((c) => c.label.toLowerCase() === key)?.id ?? null;
}

export function parseChoresCsv(
  input: string,
  now = Date.now(),
): CsvParseResult<ChoreCsvRow> {
  const records = readRecords("chores", input);
  if (!records.ok) return records;
  const issues: CsvIssue[] = [];
  const rows = records.rows.map((record) => {
    const name = readText(record, "name", CSV_NAME_MAX_LENGTH, issues, true);
    const note = readText(record, "note", ITEM_NOTE_MAX_LENGTH, issues);

    const intervalRaw = record.get("interval_days");
    const intervalDays = intervalRaw ? normalizeIntervalDays(intervalRaw) : 7;
    if (intervalDays == null) {
      issues.push({ code: "interval", line: record.line, value: intervalRaw });
    }

    const colorRaw = record.get("color");
    const color = readColor(colorRaw);
    if (!color) issues.push({ code: "color", line: record.line, value: colorRaw });

    const dateRaw = record.get("last_done");
    let lastCompletedAt: string | null = null;
    if (dateRaw) {
      lastCompletedAt = parseCompletedAt(dateInputToIso(dateRaw), now);
      if (!lastCompletedAt) issues.push({ code: "date", line: record.line, value: dateRaw });
    }

    return {
      name,
      note,
      color: color ?? DEFAULT_CHORE_COLOR,
      intervalDays: intervalDays ?? 7,
      lastCompletedAt,
    };
  });
  return finish(rows, issues);
}

/** Keep only rows whose key is new. Existing rows are left alone. */
export function withoutExisting<T>(
  rows: readonly T[],
  keyOf: (row: T) => string,
  existingKeys: Iterable<string>,
): { added: T[]; skipped: number } {
  const seen = new Set(existingKeys);
  const added: T[] = [];
  for (const row of rows) {
    const key = keyOf(row);
    if (seen.has(key)) continue;
    seen.add(key);
    added.push(row);
  }
  return { added, skipped: rows.length - added.length };
}

export function nameKey(name: string): string {
  return normalizeItemName(name);
}

export function placeKey(category: string, name: string): string {
  return `${normalizeItemName(category)}\u0000${normalizeItemName(name)}`;
}
