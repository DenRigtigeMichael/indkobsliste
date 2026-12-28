import Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { customAlphabet } from "nanoid";
import {
  defaultColorForAisleName,
  normalizeAisleColor,
} from "./aisle-colors";
import { getSeedAisleDefs, LEGACY_AISLE_MAP } from "./aisles";
import {
  ACTIVITY_THROTTLE_MS,
  backfillSeenFromStamps,
  fillWeekCounts,
  isoWeekStartUtc,
  rollingWindowStart,
  shouldRecordSeen,
  type AdminStats,
} from "./admin-stats";
import { computeCadence, estimateIntervalDays } from "./cadence";
import {
  normalizeChoreColor,
  normalizeIntervalDays,
  parseCompletedAt,
  parseCompletionWindow,
  type Chore,
  type ChoreList,
} from "./chores";
import { normalizeStoredItemNote } from "./item-note";
import { IMPORT_MAX_ROWS, type ImportPayload } from "./import-payload";
import {
  normalizeOptionalPlaceEnvelope,
  normalizePlaceColor,
  normalizeRequiredPlaceEnvelope,
  type Place,
  type PlaceCategory,
  type PlaceList,
} from "./places";
import type { AisleDef, Household, Item } from "./types";

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const makeCode = customAlphabet(CODE_ALPHABET, 6);
const makeId = customAlphabet(
  "0123456789abcdefghijklmnopqrstuvwxyz",
  12,
);

type HouseholdRow = {
  code: string;
  created_at: string;
  crypto_salt: string;
};

function randomSaltHex(): string {
  return randomBytes(16).toString("hex");
}

type ItemRow = {
  id: string;
  household_code: string;
  name: string;
  /** "" or an enc1 ciphertext envelope. Never plaintext. */
  note: string;
  aisle: string;
  checked: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

const ITEM_COLUMNS =
  "id, household_code, name, note, aisle, checked, sort_order, created_at, updated_at";

type AisleRow = {
  id: string;
  name: string;
  color: string;
  sort_order: number;
};

declare global {
  var __indkobslisteDb: Database.Database | undefined;
}

function dbPath() {
  const fromEnv = process.env.DATABASE_PATH?.trim();
  if (fromEnv) {
    fs.mkdirSync(path.dirname(fromEnv), { recursive: true });
    return fromEnv;
  }

  if (process.env.RAILWAY_ENVIRONMENT || fs.existsSync("/data")) {
    try {
      fs.mkdirSync("/data", { recursive: true });
      return path.join("/data", "indkobsliste.sqlite");
    } catch {
      // fall through
    }
  }

  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, "indkobsliste.db");
}

function mapAisle(row: AisleRow): AisleDef {
  return {
    id: row.id,
    name: row.name,
    color: normalizeAisleColor(row.color),
    sortOrder: row.sort_order,
  };
}

function seedAislesIfEmpty(db: Database.Database) {
  const count = db.prepare(`SELECT COUNT(*) AS n FROM aisles`).get() as {
    n: number;
  };
  if (count.n > 0) return;

  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT INTO aisles (id, name, color, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const tx = db.transaction(() => {
    for (const def of getSeedAisleDefs()) {
      insert.run(makeId(), def.name, def.color, def.sortOrder, now);
    }
  });
  tx();
}

function migrate(db: Database.Database) {
  const cols = db
    .prepare(`PRAGMA table_info(items)`)
    .all() as { name: string }[];
  const names = new Set(cols.map((c) => c.name));

  if (!names.has("sort_order")) {
    db.exec(
      `ALTER TABLE items ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0`,
    );
  }

  if (!names.has("note")) {
    db.exec(`ALTER TABLE items ADD COLUMN note TEXT NOT NULL DEFAULT ''`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS aisles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const householdCols = db
    .prepare(`PRAGMA table_info(households)`)
    .all() as { name: string }[];
  const householdColNames = new Set(householdCols.map((c) => c.name));
  if (!householdColNames.has("crypto_salt")) {
    db.exec(
      `ALTER TABLE households ADD COLUMN crypto_salt TEXT NOT NULL DEFAULT ''`,
    );
  }
  if (!householdColNames.has("last_seen_at")) {
    db.exec(`ALTER TABLE households ADD COLUMN last_seen_at TEXT`);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS household_weeks (
      household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
      week_start TEXT NOT NULL,
      seen_at TEXT NOT NULL,
      PRIMARY KEY (household_code, week_start)
    );
    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_household_weeks_start ON household_weeks(week_start);
    CREATE INDEX IF NOT EXISTS idx_households_last_seen ON households(last_seen_at);
  `);
  backfillHouseholdActivity(db);
  const missingSalt = db
    .prepare(
      `SELECT code FROM households WHERE crypto_salt IS NULL OR crypto_salt = ''`,
    )
    .all() as { code: string }[];
  const setSalt = db.prepare(
    `UPDATE households SET crypto_salt = ? WHERE code = ?`,
  );
  for (const { code } of missingSalt) {
    setSalt.run(randomSaltHex(), code);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS chores (
      id TEXT PRIMARY KEY,
      household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
      name TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL,
      interval_days INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chore_completions (
      id TEXT PRIMARY KEY,
      chore_id TEXT NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
      completed_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_chores_household ON chores(household_code);
    CREATE INDEX IF NOT EXISTS idx_chore_completions_chore ON chore_completions(chore_id);
  `);

  const choreCols = db.prepare(`PRAGMA table_info(chores)`).all() as {
    name: string;
  }[];
  if (!choreCols.some((col) => col.name === "included_from")) {
    db.exec(`ALTER TABLE chores ADD COLUMN included_from TEXT`);
  }
  if (!choreCols.some((col) => col.name === "note")) {
    db.exec(`ALTER TABLE chores ADD COLUMN note TEXT NOT NULL DEFAULT ''`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS place_categories (
      id TEXT PRIMARY KEY,
      household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS places (
      id TEXT PRIMARY KEY,
      household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES place_categories(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      located_at TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_place_categories_household ON place_categories(household_code);
    CREATE INDEX IF NOT EXISTS idx_places_household ON places(household_code);
    CREATE INDEX IF NOT EXISTS idx_places_category ON places(category_id);
  `);

  const placeCols = db.prepare(`PRAGMA table_info(places)`).all() as {
    name: string;
  }[];
  if (!placeCols.some((col) => col.name === "weeks")) {
    db.exec(`ALTER TABLE places ADD COLUMN weeks TEXT NOT NULL DEFAULT ''`);
  }

  seedAislesIfEmpty(db);

  // Rename legacy aisles on items + aisle catalog
  for (const [from, to] of Object.entries(LEGACY_AISLE_MAP)) {
    db.prepare(`UPDATE items SET aisle = ? WHERE aisle = ?`).run(to, from);
    db.prepare(`UPDATE aisles SET name = ? WHERE name = ?`).run(to, from);
  }

  // Ensure default colors for known names if still default/empty
  for (const [name, color] of Object.entries(
    Object.fromEntries(
      getSeedAisleDefs().map((d) => [d.name, d.color]),
    ),
  )) {
    db.prepare(
      `UPDATE aisles SET color = ? WHERE name = ? AND (color = '' OR color = 'default')`,
    ).run(color, name);
  }

  const households = db
    .prepare(`SELECT code FROM households`)
    .all() as { code: string }[];

  for (const { code } of households) {
    const rows = db
      .prepare(
        `SELECT id, aisle, sort_order, created_at FROM items
         WHERE household_code = ? ORDER BY aisle ASC, sort_order ASC, created_at ASC`,
      )
      .all(code) as {
      id: string;
      aisle: string;
      sort_order: number;
      created_at: string;
    }[];

    const byAisle = new Map<string, typeof rows>();
    for (const row of rows) {
      const list = byAisle.get(row.aisle) ?? [];
      list.push(row);
      byAisle.set(row.aisle, list);
    }

    const update = db.prepare(
      `UPDATE items SET sort_order = ? WHERE id = ?`,
    );
    for (const list of byAisle.values()) {
      const hasDupes =
        new Set(list.map((r) => r.sort_order)).size !== list.length;
      if (!hasDupes) continue;
      list.forEach((row, index) => {
        update.run(index, row.id);
      });
    }
  }
}

function getDb() {
  if (!globalThis.__indkobslisteDb) {
    const db = new Database(dbPath());
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    db.exec(`
      CREATE TABLE IF NOT EXISTS households (
        code TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        crypto_salt TEXT NOT NULL DEFAULT '',
        last_seen_at TEXT
      );

      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY,
        household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
        name TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        aisle TEXT NOT NULL,
        checked INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS purchases (
        id TEXT PRIMARY KEY,
        item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        purchased_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS aisles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        color TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS household_weeks (
        household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
        week_start TEXT NOT NULL,
        seen_at TEXT NOT NULL,
        PRIMARY KEY (household_code, week_start)
      );

      CREATE TABLE IF NOT EXISTS schema_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_items_household ON items(household_code);
      CREATE INDEX IF NOT EXISTS idx_purchases_item ON purchases(item_id);
      CREATE INDEX IF NOT EXISTS idx_household_weeks_start ON household_weeks(week_start);

      CREATE TABLE IF NOT EXISTS chores (
        id TEXT PRIMARY KEY,
        household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
        name TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL,
        interval_days INTEGER NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chore_completions (
        id TEXT PRIMARY KEY,
        chore_id TEXT NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
        completed_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_chores_household ON chores(household_code);
      CREATE INDEX IF NOT EXISTS idx_chore_completions_chore ON chore_completions(chore_id);

      CREATE TABLE IF NOT EXISTS place_categories (
        id TEXT PRIMARY KEY,
        household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS places (
        id TEXT PRIMARY KEY,
        household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
        category_id TEXT NOT NULL REFERENCES place_categories(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        location TEXT NOT NULL DEFAULT '',
        located_at TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_place_categories_household ON place_categories(household_code);
      CREATE INDEX IF NOT EXISTS idx_places_household ON places(household_code);
      CREATE INDEX IF NOT EXISTS idx_places_category ON places(category_id);
    `);
    globalThis.__indkobslisteDb = db;
  }
  migrate(globalThis.__indkobslisteDb);
  return globalThis.__indkobslisteDb;
}

const seenMemory = new Map<string, { at: number; week: string }>();

/**
 * Record that a household list was loaded. Writes are skipped when the same
 * ISO week was already recorded inside ACTIVITY_THROTTLE_MS, so list polling
 * does not write on every request. A week boundary still records immediately.
 */
export function noteHouseholdSeen(code: string, now = new Date()): void {
  const db = getDb();
  const normalized = code.trim().toUpperCase();
  if (!normalized) return;

  const week = isoWeekStartUtc(now);
  const cached = seenMemory.get(normalized);
  if (
    cached &&
    cached.week === week &&
    now.getTime() >= cached.at &&
    now.getTime() - cached.at < ACTIVITY_THROTTLE_MS
  ) {
    return;
  }

  const row = db
    .prepare(`SELECT last_seen_at FROM households WHERE code = ?`)
    .get(normalized) as { last_seen_at: string | null } | undefined;
  if (!row) return;

  if (!shouldRecordSeen(row.last_seen_at, now)) {
    const prevMs = row.last_seen_at ? Date.parse(row.last_seen_at) : Number.NaN;
    seenMemory.set(normalized, {
      at: Number.isNaN(prevMs) ? now.getTime() : prevMs,
      week:
        row.last_seen_at && !Number.isNaN(prevMs)
          ? isoWeekStartUtc(new Date(prevMs))
          : week,
    });
    return;
  }

  const iso = now.toISOString();
  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE households
       SET last_seen_at = ?
       WHERE code = ? AND (last_seen_at IS NULL OR last_seen_at < ?)`,
    ).run(iso, normalized, iso);
    db.prepare(
      `INSERT INTO household_weeks (household_code, week_start, seen_at)
       VALUES (?, ?, ?)
       ON CONFLICT(household_code, week_start) DO UPDATE SET
         seen_at = CASE
           WHEN excluded.seen_at > household_weeks.seen_at THEN excluded.seen_at
           ELSE household_weeks.seen_at
         END`,
    ).run(normalized, week, iso);
  });
  tx();
  seenMemory.set(normalized, { at: now.getTime(), week });
}

export function getAdminStats(now = new Date()): AdminStats {
  const db = getDb();
  const total = db.prepare(`SELECT COUNT(*) AS n FROM households`).get() as {
    n: number;
  };
  const active7 = db
    .prepare(
      `SELECT COUNT(*) AS n FROM households
       WHERE last_seen_at IS NOT NULL AND last_seen_at >= ?`,
    )
    .get(rollingWindowStart(now)) as { n: number };
  const weekStart = isoWeekStartUtc(now);
  const activeWeek = db
    .prepare(`SELECT COUNT(*) AS n FROM household_weeks WHERE week_start = ?`)
    .get(weekStart) as { n: number };
  const createdWeek = db
    .prepare(`SELECT COUNT(*) AS n FROM households WHERE created_at >= ?`)
    .get(`${weekStart}T00:00:00.000Z`) as { n: number };

  const earliest = fillWeekCounts(now, new Map())[0]?.weekStart ?? weekStart;
  const rows = db
    .prepare(
      `SELECT week_start, COUNT(*) AS n
       FROM household_weeks
       WHERE week_start >= ?
       GROUP BY week_start`,
    )
    .all(earliest) as { week_start: string; n: number }[];

  return {
    totalHouseholds: total.n,
    activeLast7Days: active7.n,
    activeIsoWeek: activeWeek.n,
    createdIsoWeek: createdWeek.n,
    isoWeekStart: weekStart,
    generatedAt: now.toISOString(),
    weeks: fillWeekCounts(
      now,
      new Map(rows.map((row) => [row.week_start, row.n])),
    ),
  };
}

function backfillHouseholdActivity(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS household_weeks (
      household_code TEXT NOT NULL REFERENCES households(code) ON DELETE CASCADE,
      week_start TEXT NOT NULL,
      seen_at TEXT NOT NULL,
      PRIMARY KEY (household_code, week_start)
    );
    CREATE INDEX IF NOT EXISTS idx_household_weeks_start ON household_weeks(week_start);
  `);

  const flag = database.prepare(
    `SELECT value FROM schema_meta WHERE key = ?`,
  );
  const householdsStmt = database.prepare(
    `SELECT code, created_at FROM households`,
  );
  const itemStmt = database.prepare(
    `SELECT created_at, updated_at FROM items WHERE household_code = ?`,
  );
  const purchaseStmt = database.prepare(
    `SELECT p.purchased_at AS purchased_at
     FROM purchases p
     INNER JOIN items i ON i.id = p.item_id
     WHERE i.household_code = ?`,
  );
  const setSeen = database.prepare(
    `UPDATE households
     SET last_seen_at = ?
     WHERE code = ? AND (last_seen_at IS NULL OR last_seen_at < ?)`,
  );
  const insertWeek = database.prepare(
    `INSERT INTO household_weeks (household_code, week_start, seen_at)
     VALUES (?, ?, ?)
     ON CONFLICT(household_code, week_start) DO UPDATE SET
       seen_at = CASE
         WHEN excluded.seen_at > household_weeks.seen_at THEN excluded.seen_at
         ELSE household_weeks.seen_at
       END`,
  );
  const mark = database.prepare(
    `INSERT INTO schema_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO NOTHING`,
  );

  const tx = database.transaction(() => {
    const existing = flag.get("activity_backfill_v1") as
      | { value: string }
      | undefined;
    if (existing) return;

    const households = householdsStmt.all() as {
      code: string;
      created_at: string;
    }[];
    for (const household of households) {
      const stamps = [household.created_at];
      const items = itemStmt.all(household.code) as {
        created_at: string;
        updated_at: string;
      }[];
      for (const item of items) {
        stamps.push(item.created_at, item.updated_at);
      }
      const purchases = purchaseStmt.all(household.code) as {
        purchased_at: string;
      }[];
      for (const purchase of purchases) stamps.push(purchase.purchased_at);

      const derived = backfillSeenFromStamps(stamps);
      if (!derived) continue;
      setSeen.run(derived.lastSeenAt, household.code, derived.lastSeenAt);
      for (const week of derived.weeks) {
        insertWeek.run(household.code, week.weekStart, week.seenAt);
      }
    }

    mark.run("activity_backfill_v1", new Date().toISOString());
  });
  tx();
}

export function listAisles(): AisleDef[] {
  const rows = getDb()
    .prepare(
      `SELECT id, name, color, sort_order FROM aisles ORDER BY sort_order ASC, name ASC`,
    )
    .all() as AisleRow[];
  return rows.map(mapAisle);
}

export function getAisleNames(): string[] {
  return listAisles().map((a) => a.name);
}

export function getAisleOrder(): Record<string, number> {
  return Object.fromEntries(
    listAisles().map((aisle) => [aisle.name, aisle.sortOrder]),
  );
}

export function defaultAisle(): string {
  return listAisles()[0]?.name ?? "Grønt";
}

export function normalizeAisle(value: string): string | null {
  const aisles = getAisleNames();
  if (aisles.includes(value)) return value;

  const mapped = LEGACY_AISLE_MAP[value];
  if (mapped && aisles.includes(mapped)) {
    return mapped;
  }

  return null;
}

export function createAisle(name: string, color?: string): AisleDef {
  const db = getDb();
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Kategorinavn mangler");
  if (trimmed.length > 40) throw new Error("Kategorinavn er for langt");

  const existing = db
    .prepare(`SELECT id FROM aisles WHERE name = ? COLLATE NOCASE`)
    .get(trimmed) as { id: string } | undefined;
  if (existing) throw new Error("Kategorien findes allerede.");

  const max = db
    .prepare(`SELECT COALESCE(MAX(sort_order), -1) AS m FROM aisles`)
    .get() as { m: number };

  const id = makeId();
  const now = new Date().toISOString();
  const colorId = normalizeAisleColor(
    color ?? defaultColorForAisleName(trimmed),
  );
  db.prepare(
    `INSERT INTO aisles (id, name, color, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(id, trimmed, colorId, max.m + 1, now);

  const row = db
    .prepare(
      `SELECT id, name, color, sort_order FROM aisles WHERE id = ?`,
    )
    .get(id) as AisleRow;
  return mapAisle(row);
}

export function updateAisle(
  id: string,
  details: { name?: string; color?: string },
): AisleDef {
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id, name, color, sort_order FROM aisles WHERE id = ?`,
    )
    .get(id) as AisleRow | undefined;
  if (!existing) throw new Error("Kategorien findes ikke.");

  const nextName =
    details.name !== undefined ? details.name.trim() : existing.name;
  if (!nextName) throw new Error("Kategorinavn mangler");
  if (nextName.length > 40) throw new Error("Kategorinavn er for langt");

  const nextColor =
    details.color !== undefined
      ? normalizeAisleColor(details.color)
      : normalizeAisleColor(existing.color);

  if (nextName !== existing.name) {
    const clash = db
      .prepare(
        `SELECT id FROM aisles WHERE name = ? COLLATE NOCASE AND id != ?`,
      )
      .get(nextName, id) as { id: string } | undefined;
    if (clash) throw new Error("Kategorien findes allerede.");
  }

  const tx = db.transaction(() => {
    db.prepare(`UPDATE aisles SET name = ?, color = ? WHERE id = ?`).run(
      nextName,
      nextColor,
      id,
    );
    if (nextName !== existing.name) {
      db.prepare(`UPDATE items SET aisle = ? WHERE aisle = ?`).run(
        nextName,
        existing.name,
      );
    }
  });
  tx();

  const row = db
    .prepare(
      `SELECT id, name, color, sort_order FROM aisles WHERE id = ?`,
    )
    .get(id) as AisleRow;
  return mapAisle(row);
}

export function reorderAisles(orderedIds: string[]): AisleDef[] {
  const db = getDb();
  const current = db
    .prepare(`SELECT id FROM aisles`)
    .all() as { id: string }[];
  const currentIds = new Set(current.map((r) => r.id));

  if (
    orderedIds.length !== currentIds.size ||
    orderedIds.some((id) => !currentIds.has(id))
  ) {
    throw new Error("Ugyldig rækkefølge for kategorier.");
  }

  const update = db.prepare(
    `UPDATE aisles SET sort_order = ? WHERE id = ?`,
  );
  const tx = db.transaction(() => {
    orderedIds.forEach((id, index) => {
      update.run(index, id);
    });
  });
  tx();

  return listAisles();
}

export function deleteAisle(
  id: string,
  moveToAisleId?: string,
): { aisles: AisleDef[]; movedTo: AisleDef; movedItems: number } {
  const db = getDb();
  const existing = db
    .prepare(`SELECT id, name, color, sort_order FROM aisles WHERE id = ?`)
    .get(id) as AisleRow | undefined;
  if (!existing) throw new Error("Kategorien findes ikke.");

  const remaining = db
    .prepare(
      `SELECT id, name, color, sort_order FROM aisles WHERE id != ? ORDER BY sort_order ASC, name ASC`,
    )
    .all(id) as AisleRow[];
  if (remaining.length === 0) {
    throw new Error("Du kan ikke fjerne den sidste kategori.");
  }

  const trimmedTarget = moveToAisleId?.trim();
  const target = trimmedTarget
    ? remaining.find((row) => row.id === trimmedTarget)
    : remaining[0];
  if (!target) {
    throw new Error("Vælg en gyldig modtagerkategori.");
  }

  const now = new Date().toISOString();
  let movedItems = 0;

  const tx = db.transaction(() => {
    const rows = db
      .prepare(
        `SELECT id, household_code FROM items
         WHERE aisle = ?
         ORDER BY household_code ASC, sort_order ASC, created_at ASC`,
      )
      .all(existing.name) as { id: string; household_code: string }[];

    const byHousehold = new Map<string, string[]>();
    for (const row of rows) {
      const ids = byHousehold.get(row.household_code) ?? [];
      ids.push(row.id);
      byHousehold.set(row.household_code, ids);
    }

    const maxOrderStmt = db.prepare(
      `SELECT COALESCE(MAX(sort_order), -1) AS max_order
       FROM items WHERE household_code = ? AND aisle = ?`,
    );
    const moveItemStmt = db.prepare(
      `UPDATE items SET aisle = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
    );

    for (const [householdCode, itemIds] of byHousehold) {
      const { max_order } = maxOrderStmt.get(householdCode, target.name) as {
        max_order: number;
      };
      itemIds.forEach((itemId, index) => {
        moveItemStmt.run(target.name, max_order + 1 + index, now, itemId);
      });
      movedItems += itemIds.length;
    }

    db.prepare(`DELETE FROM aisles WHERE id = ?`).run(id);

    const updateOrder = db.prepare(
      `UPDATE aisles SET sort_order = ? WHERE id = ?`,
    );
    remaining.forEach((row, index) => {
      updateOrder.run(index, row.id);
    });
  });
  tx();

  const aisles = listAisles();
  const movedTo = aisles.find((a) => a.id === target.id) ?? mapAisle(target);
  return { aisles, movedTo, movedItems };
}

function mapItem(row: ItemRow): Item {
  const purchases = getDb()
    .prepare(
      `SELECT purchased_at FROM purchases WHERE item_id = ? ORDER BY purchased_at ASC`,
    )
    .all(row.id) as { purchased_at: string }[];

  const times = purchases.map((p) => new Date(p.purchased_at).getTime());
  const estimatedIntervalDays = estimateIntervalDays(times);
  const lastPurchasedAt =
    purchases.length > 0 ? purchases[purchases.length - 1]!.purchased_at : null;
  const { cadenceStatus, daysUntilDue } = computeCadence({
    lastPurchasedAt,
    estimatedIntervalDays,
  });

  const aisle = normalizeAisle(row.aisle) ?? defaultAisle();

  return {
    id: row.id,
    householdId: row.household_code,
    name: row.name,
    note: row.note ?? "",
    aisle,
    checked: row.checked === 1,
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastPurchasedAt,
    estimatedIntervalDays,
    purchaseCount: purchases.length,
    cadenceStatus,
    daysUntilDue,
  };
}

function sortItems(items: Item[]): Item[] {
  const order = getAisleOrder();
  const unknownRank = 10_000;
  return [...items].sort((a, b) => {
    const aisleDiff =
      (order[a.aisle] ?? unknownRank) - (order[b.aisle] ?? unknownRank);
    if (aisleDiff !== 0) return aisleDiff;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name, "da");
  });
}

function withAisles(
  household: Omit<Household, "aisles"> | Household,
): Household {
  return { ...household, aisles: listAisles() };
}

function getItemRow(itemId: string, householdCode: string): ItemRow | undefined {
  return getDb()
    .prepare(
      `SELECT ${ITEM_COLUMNS}
       FROM items WHERE id = ? AND household_code = ?`,
    )
    .get(itemId, householdCode) as ItemRow | undefined;
}

function nextSortOrder(householdCode: string, aisle: string): number {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(MAX(sort_order), -1) AS max_order
       FROM items WHERE household_code = ? AND aisle = ?`,
    )
    .get(householdCode, aisle) as { max_order: number };
  return row.max_order + 1;
}

export function createHousehold(): Household {
  const db = getDb();
  const now = new Date().toISOString();
  let code = makeCode();
  const cryptoSalt = randomSaltHex();
  for (let i = 0; i < 8; i++) {
    try {
      db.prepare(
        `INSERT INTO households (code, created_at, crypto_salt) VALUES (?, ?, ?)`,
      ).run(code, now, cryptoSalt);
      return withAisles({
        code,
        createdAt: now,
        cryptoSalt,
        items: [],
      });
    } catch {
      code = makeCode();
    }
  }
  throw new Error("Kunne ikke oprette husstandskode");
}

export function getHousehold(code: string): Household | null {
  const db = getDb();
  const normalized = code.trim().toUpperCase();
  let household = db
    .prepare(
      `SELECT code, created_at, crypto_salt FROM households WHERE code = ?`,
    )
    .get(normalized) as HouseholdRow | undefined;
  if (!household) return null;

  if (!household.crypto_salt) {
    const salt = randomSaltHex();
    db.prepare(`UPDATE households SET crypto_salt = ? WHERE code = ?`).run(
      salt,
      household.code,
    );
    household = { ...household, crypto_salt: salt };
  }

  const rows = db
    .prepare(
      `SELECT ${ITEM_COLUMNS}
       FROM items WHERE household_code = ?`,
    )
    .all(normalized) as ItemRow[];

  return withAisles({
    code: household.code,
    createdAt: household.created_at,
    cryptoSalt: household.crypto_salt,
    items: sortItems(rows.map(mapItem)),
  });
}

export function addItem(
  code: string,
  name: string,
  aisle: string,
): Item | null {
  const db = getDb();
  const household = getHousehold(code);
  if (!household) return null;

  const now = new Date().toISOString();
  const id = makeId();
  // Name may be plaintext (legacy) or an opaque ciphertext envelope from the client.
  // Never log this value — it may be sensitive plaintext during migration.
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Varenavn mangler");
  if (trimmed.length > 2000) throw new Error("Varenavn er for langt");

  const sortOrder = nextSortOrder(household.code, aisle);

  // Dagens køb is the checked items. A new category item starts on that
  // list. No purchase row here: a purchase is recorded only when an
  // unchecked item is marked bought in setItemChecked.
  db.prepare(
    `INSERT INTO items (id, household_code, name, note, aisle, checked, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, '', ?, 1, ?, ?, ?)`,
  ).run(id, household.code, trimmed, aisle, sortOrder, now, now);

  const row = getItemRow(id, household.code);
  return row ? mapItem(row) : null;
}

type ChoreRow = {
  id: string;
  name: string;
  /** "" or an enc1 ciphertext envelope. Never plaintext. */
  note: string;
  color: string;
  interval_days: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  included_from: string | null;
};

function householdSalt(code: string): { code: string; cryptoSalt: string } | null {
  const db = getDb();
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const row = db
    .prepare(`SELECT code, crypto_salt FROM households WHERE code = ?`)
    .get(normalized) as { code: string; crypto_salt: string } | undefined;
  if (!row) return null;
  if (!row.crypto_salt) {
    const salt = randomSaltHex();
    db.prepare(`UPDATE households SET crypto_salt = ? WHERE code = ?`).run(
      salt,
      row.code,
    );
    return { code: row.code, cryptoSalt: salt };
  }
  return { code: row.code, cryptoSalt: row.crypto_salt };
}

function readChores(householdCode: string): Chore[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, note, color, interval_days, sort_order, created_at, updated_at, included_from
       FROM chores WHERE household_code = ?
       ORDER BY sort_order ASC, created_at ASC`,
    )
    .all(householdCode) as ChoreRow[];
  const completions = db
    .prepare(
      `SELECT chore_completions.chore_id, chore_completions.completed_at
       FROM chore_completions
       JOIN chores ON chores.id = chore_completions.chore_id
       WHERE chores.household_code = ?
       ORDER BY chore_completions.completed_at ASC`,
    )
    .all(householdCode) as { chore_id: string; completed_at: string }[];
  const byChore = new Map<string, string[]>();
  for (const completion of completions) {
    const list = byChore.get(completion.chore_id) ?? [];
    list.push(completion.completed_at);
    byChore.set(completion.chore_id, list);
  }
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    note: row.note ?? "",
    color: normalizeChoreColor(row.color) ?? "default",
    intervalDays: row.interval_days,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completions: byChore.get(row.id) ?? [],
    includedFrom: row.included_from,
  }));
}

export function getChores(code: string): ChoreList | null {
  const household = householdSalt(code);
  if (!household) return null;
  return {
    cryptoSalt: household.cryptoSalt,
    chores: readChores(household.code),
  };
}

function assertChoreName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Pligtnavn mangler");
  if (trimmed.length > 2000) throw new Error("Pligtnavn er for langt");
  return trimmed;
}

export function addChore(
  code: string,
  input: {
    name: string;
    color: string;
    intervalDays: number;
    lastCompletedAt?: string | null;
  },
): ChoreList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  const name = assertChoreName(input.name);
  const color = normalizeChoreColor(input.color);
  const intervalDays = normalizeIntervalDays(input.intervalDays);
  if (!color || intervalDays == null) {
    throw new Error("Ugyldig pligt");
  }
  const lastCompletedAt =
    input.lastCompletedAt == null || input.lastCompletedAt === ""
      ? null
      : parseCompletedAt(input.lastCompletedAt);
  if (input.lastCompletedAt && !lastCompletedAt) {
    throw new Error("Ugyldig dato");
  }

  const now = new Date().toISOString();
  const id = makeId();
  const sortRow = db
    .prepare(
      `SELECT COALESCE(MAX(sort_order), -1) AS max_order
       FROM chores WHERE household_code = ?`,
    )
    .get(household.code) as { max_order: number };

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO chores (
         id, household_code, name, note, color, interval_days, sort_order, created_at, updated_at
       ) VALUES (?, ?, ?, '', ?, ?, ?, ?, ?)`,
    ).run(
      id,
      household.code,
      name,
      color,
      intervalDays,
      sortRow.max_order + 1,
      now,
      now,
    );
    if (lastCompletedAt) {
      db.prepare(
        `INSERT INTO chore_completions (id, chore_id, completed_at) VALUES (?, ?, ?)`,
      ).run(makeId(), id, lastCompletedAt);
    }
  });
  tx();

  return {
    cryptoSalt: household.cryptoSalt,
    chores: readChores(household.code),
  };
}

export function updateChoreDetails(
  code: string,
  choreId: string,
  details: {
    name?: string;
    color?: string;
    intervalDays?: number;
    lastCompletedAt?: string | null;
    note?: string;
  },
): ChoreList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  const existing = db
    .prepare(`SELECT id FROM chores WHERE id = ? AND household_code = ?`)
    .get(choreId, household.code) as { id: string } | undefined;
  if (!existing) return null;

  const name =
    details.name !== undefined ? assertChoreName(details.name) : undefined;
  const color =
    details.color !== undefined
      ? normalizeChoreColor(details.color, "default")
      : undefined;
  if (details.color !== undefined && !color) throw new Error("Ugyldig farve");
  const intervalDays =
    details.intervalDays !== undefined
      ? normalizeIntervalDays(details.intervalDays)
      : undefined;
  if (details.intervalDays !== undefined && intervalDays == null) {
    throw new Error("Ugyldigt interval");
  }

  const nextNote =
    details.note !== undefined ? normalizeStoredItemNote(details.note) : undefined;

  let lastCompletedAt: string | null | undefined;
  if (details.lastCompletedAt !== undefined) {
    if (details.lastCompletedAt === null || details.lastCompletedAt === "") {
      lastCompletedAt = null;
    } else {
      lastCompletedAt = parseCompletedAt(details.lastCompletedAt);
      if (!lastCompletedAt) throw new Error("Ugyldig dato");
    }
  }

  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    if (
      name !== undefined ||
      color !== undefined ||
      intervalDays !== undefined ||
      nextNote !== undefined
    ) {
      const current = db
        .prepare(
          `SELECT name, color, interval_days, note FROM chores WHERE id = ?`,
        )
        .get(choreId) as {
        name: string;
        color: string;
        interval_days: number;
        note: string;
      };
      db.prepare(
        `UPDATE chores
         SET name = ?, note = ?, color = ?, interval_days = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        name ?? current.name,
        nextNote ?? current.note ?? "",
        color ?? current.color,
        intervalDays ?? current.interval_days,
        now,
        choreId,
      );
    } else {
      db.prepare(`UPDATE chores SET updated_at = ? WHERE id = ?`).run(now, choreId);
    }

    if (lastCompletedAt !== undefined) {
      db.prepare(`DELETE FROM chore_completions WHERE chore_id = ?`).run(choreId);
      if (lastCompletedAt) {
        db.prepare(
          `INSERT INTO chore_completions (id, chore_id, completed_at) VALUES (?, ?, ?)`,
        ).run(makeId(), choreId, lastCompletedAt);
      }
    }
  });
  tx();

  return {
    cryptoSalt: household.cryptoSalt,
    chores: readChores(household.code),
  };
}

export function setChoreDoneThisWeek(
  code: string,
  choreId: string,
  done: boolean,
  window: { from: string; to: string },
): ChoreList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;
  const bounds = parseCompletionWindow(window.from, window.to);
  if (!bounds) throw new Error("Ugyldig uge");

  const existing = db
    .prepare(`SELECT id FROM chores WHERE id = ? AND household_code = ?`)
    .get(choreId, household.code) as { id: string } | undefined;
  if (!existing) return null;

  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    if (done) {
      const already = db
        .prepare(
          `SELECT COUNT(*) AS n FROM chore_completions
           WHERE chore_id = ? AND completed_at >= ? AND completed_at < ?`,
        )
        .get(choreId, bounds.from, bounds.to) as { n: number };
      if (already.n === 0) {
        db.prepare(
          `INSERT INTO chore_completions (id, chore_id, completed_at) VALUES (?, ?, ?)`,
        ).run(makeId(), choreId, now);
      }
    } else {
      db.prepare(
        `DELETE FROM chore_completions
         WHERE chore_id = ? AND completed_at >= ? AND completed_at < ?`,
      ).run(choreId, bounds.from, bounds.to);
    }
    db.prepare(`UPDATE chores SET updated_at = ? WHERE id = ?`).run(now, choreId);
  });
  tx();

  return {
    cryptoSalt: household.cryptoSalt,
    chores: readChores(household.code),
  };
}

export function includeChoreThisWeek(
  code: string,
  choreId: string,
  window: { from: string; to: string },
): ChoreList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;
  const bounds = parseCompletionWindow(window.from, window.to);
  if (!bounds) throw new Error("Ugyldig uge");

  const existing = db
    .prepare(`SELECT id FROM chores WHERE id = ? AND household_code = ?`)
    .get(choreId, household.code) as { id: string } | undefined;
  if (!existing) return null;

  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    db.prepare(
      `DELETE FROM chore_completions
       WHERE chore_id = ? AND completed_at >= ? AND completed_at < ?`,
    ).run(choreId, bounds.from, bounds.to);
    db.prepare(
      `UPDATE chores SET included_from = ?, updated_at = ? WHERE id = ?`,
    ).run(bounds.from, now, choreId);
  });
  tx();

  return {
    cryptoSalt: household.cryptoSalt,
    chores: readChores(household.code),
  };
}

export function deleteChore(code: string, choreId: string): ChoreList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;
  const result = db
    .prepare(`DELETE FROM chores WHERE id = ? AND household_code = ?`)
    .run(choreId, household.code);
  if (result.changes === 0) return null;
  return {
    cryptoSalt: household.cryptoSalt,
    chores: readChores(household.code),
  };
}

export function setItemChecked(
  code: string,
  itemId: string,
  checked: boolean,
): Item | null {
  const db = getDb();
  const household = getHousehold(code);
  if (!household) return null;

  const existing = getItemRow(itemId, household.code);
  if (!existing) return null;

  const now = new Date().toISOString();
  const wasChecked = existing.checked === 1;

  db.prepare(
    `UPDATE items SET checked = ?, updated_at = ? WHERE id = ?`,
  ).run(checked ? 1 : 0, now, itemId);

  if (checked && !wasChecked) {
    db.prepare(
      `INSERT INTO purchases (id, item_id, purchased_at) VALUES (?, ?, ?)`,
    ).run(makeId(), itemId, now);
  }

  const row = getItemRow(itemId, household.code);
  return row ? mapItem(row) : null;
}

export function deleteItem(code: string, itemId: string): boolean {
  const db = getDb();
  const household = getHousehold(code);
  if (!household) return false;

  const result = db
    .prepare(`DELETE FROM items WHERE id = ? AND household_code = ?`)
    .run(itemId, household.code);

  return result.changes > 0;
}

export function moveItemWithinAisle(
  code: string,
  itemId: string,
  direction: "up" | "down",
): Household | null {
  const db = getDb();
  const household = getHousehold(code);
  if (!household) return null;

  const existing = getItemRow(itemId, household.code);
  if (!existing) return null;

  const siblings = db
    .prepare(
      `SELECT ${ITEM_COLUMNS}
       FROM items WHERE household_code = ? AND aisle = ?
       ORDER BY sort_order ASC, created_at ASC`,
    )
    .all(household.code, existing.aisle) as ItemRow[];

  const index = siblings.findIndex((row) => row.id === itemId);
  if (index < 0) return null;

  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= siblings.length) {
    return getHousehold(household.code);
  }

  const a = siblings[index]!;
  const b = siblings[swapWith]!;
  const now = new Date().toISOString();

  const update = db.prepare(
    `UPDATE items SET sort_order = ?, updated_at = ? WHERE id = ?`,
  );
  const tx = db.transaction(() => {
    update.run(b.sort_order, now, a.id);
    update.run(a.sort_order, now, b.id);
  });
  tx();

  return getHousehold(household.code);
}

export function reorderAisleItems(
  code: string,
  aisle: string,
  orderedIds: string[],
): Household | null {
  const db = getDb();
  const household = getHousehold(code);
  if (!household) return null;

  const siblings = db
    .prepare(
      `SELECT id FROM items WHERE household_code = ? AND aisle = ?`,
    )
    .all(household.code, aisle) as { id: string }[];

  const siblingIds = new Set(siblings.map((s) => s.id));
  if (
    orderedIds.length !== siblingIds.size ||
    orderedIds.some((id) => !siblingIds.has(id))
  ) {
    throw new Error("Ugyldig rækkefølge for afdelingen.");
  }

  const now = new Date().toISOString();
  const update = db.prepare(
    `UPDATE items SET sort_order = ?, updated_at = ? WHERE id = ? AND household_code = ?`,
  );
  const tx = db.transaction(() => {
    orderedIds.forEach((id, index) => {
      update.run(index, now, id, household.code);
    });
  });
  tx();

  return getHousehold(household.code);
}

export function setItemAisle(
  code: string,
  itemId: string,
  aisle: string,
): Item | null {
  const db = getDb();
  const household = getHousehold(code);
  if (!household) return null;

  const existing = getItemRow(itemId, household.code);
  if (!existing) return null;
  if (existing.aisle === aisle) return mapItem(existing);

  const now = new Date().toISOString();
  const sortOrder = nextSortOrder(household.code, aisle);
  db.prepare(
    `UPDATE items SET aisle = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
  ).run(aisle, sortOrder, now, itemId);

  const row = getItemRow(itemId, household.code);
  return row ? mapItem(row) : null;
}

export function updateItemDetails(
  code: string,
  itemId: string,
  details: { name?: string; aisle?: string; note?: string },
): Item | null {
  const db = getDb();
  const household = getHousehold(code);
  if (!household) return null;

  const existing = getItemRow(itemId, household.code);
  if (!existing) return null;

  const now = new Date().toISOString();
  // Opaque name (ciphertext or legacy plaintext). Do not log.
  const nextName =
    details.name !== undefined ? details.name.trim() : existing.name;
  if (!nextName) throw new Error("Varenavn mangler");
  if (nextName.length > 2000) throw new Error("Varenavn er for langt");

  // Note is "" or an enc1 envelope. Reject plaintext before it can be written.
  const nextNote =
    details.note !== undefined
      ? normalizeStoredItemNote(details.note)
      : (existing.note ?? "");

  const currentAisle =
    normalizeAisle(existing.aisle) ?? defaultAisle();
  const nextAisle = details.aisle ?? currentAisle;
  const aisleChanged = nextAisle !== currentAisle;
  const sortOrder = aisleChanged
    ? nextSortOrder(household.code, nextAisle)
    : existing.sort_order;

  db.prepare(
    `UPDATE items SET name = ?, note = ?, aisle = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
  ).run(nextName, nextNote, nextAisle, sortOrder, now, itemId);

  const row = getItemRow(itemId, household.code);
  return row ? mapItem(row) : null;
}

type PlaceCategoryRow = {
  id: string;
  name: string;
  color: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

type PlaceRow = {
  id: string;
  category_id: string;
  name: string;
  note: string;
  location: string;
  weeks: string;
  located_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

function readPlaceCategories(householdCode: string): PlaceCategory[] {
  const rows = getDb()
    .prepare(
      `SELECT id, name, color, sort_order, created_at, updated_at
       FROM place_categories
       WHERE household_code = ?
       ORDER BY sort_order ASC, created_at ASC`,
    )
    .all(householdCode) as PlaceCategoryRow[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    color: normalizePlaceColor(row.color, "default") ?? "default",
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

function readPlaces(householdCode: string): Place[] {
  const rows = getDb()
    .prepare(
      `SELECT id, category_id, name, note, location, weeks, located_at, sort_order, created_at, updated_at
       FROM places
       WHERE household_code = ?
       ORDER BY sort_order ASC, created_at DESC`,
    )
    .all(householdCode) as PlaceRow[];
  return rows.map((row) => ({
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    note: row.note ?? "",
    location: row.location ?? "",
    weeks: row.weeks ?? "",
    locatedAt: row.located_at,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

function buildPlaceList(household: {
  code: string;
  cryptoSalt: string;
}): PlaceList {
  return {
    cryptoSalt: household.cryptoSalt,
    categories: readPlaceCategories(household.code),
    places: readPlaces(household.code),
  };
}

export function getPlaces(code: string): PlaceList | null {
  const household = householdSalt(code);
  if (!household) return null;
  return buildPlaceList(household);
}

export function createPlaceCategory(
  code: string,
  input: { name: string; color?: string },
): PlaceList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  const name = normalizeRequiredPlaceEnvelope(
    input.name,
    "Kategorinavn er ugyldigt",
  );
  const color = normalizePlaceColor(input.color ?? "gront");
  if (!color) throw new Error("Ugyldig farve");

  const max = db
    .prepare(
      `SELECT COALESCE(MAX(sort_order), -1) AS max_order
       FROM place_categories WHERE household_code = ?`,
    )
    .get(household.code) as { max_order: number };

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO place_categories (id, household_code, name, color, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(makeId(), household.code, name, color, max.max_order + 1, now, now);

  return buildPlaceList(household);
}

export function updatePlaceCategory(
  code: string,
  categoryId: string,
  details: { name?: string; color?: string },
): PlaceList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  const existing = db
    .prepare(
      `SELECT id, name, color FROM place_categories
       WHERE id = ? AND household_code = ?`,
    )
    .get(categoryId, household.code) as
    | { id: string; name: string; color: string }
    | undefined;
  if (!existing) return null;

  const nextName =
    details.name !== undefined
      ? normalizeRequiredPlaceEnvelope(details.name, "Kategorinavn er ugyldigt")
      : existing.name;
  const nextColor =
    details.color !== undefined
      ? normalizePlaceColor(details.color)
      : (normalizePlaceColor(existing.color, "default") ?? "default");
  if (!nextColor) throw new Error("Ugyldig farve");

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE place_categories
     SET name = ?, color = ?, updated_at = ?
     WHERE id = ? AND household_code = ?`,
  ).run(nextName, nextColor, now, categoryId, household.code);

  return buildPlaceList(household);
}

export function deletePlaceCategory(
  code: string,
  categoryId: string,
): PlaceList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  const result = db
    .prepare(
      `DELETE FROM place_categories WHERE id = ? AND household_code = ?`,
    )
    .run(categoryId, household.code);
  if (result.changes === 0) return null;

  return buildPlaceList(household);
}

export function reorderPlaceCategories(
  code: string,
  orderedIds: string[],
): PlaceList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  const current = db
    .prepare(`SELECT id FROM place_categories WHERE household_code = ?`)
    .all(household.code) as { id: string }[];
  const currentIds = new Set(current.map((row) => row.id));
  if (
    orderedIds.length !== currentIds.size ||
    new Set(orderedIds).size !== currentIds.size ||
    orderedIds.some((id) => !currentIds.has(id))
  ) {
    throw new Error("Ugyldig rækkefølge for kategorier.");
  }

  const now = new Date().toISOString();
  const update = db.prepare(
    `UPDATE place_categories
     SET sort_order = ?, updated_at = ?
     WHERE id = ? AND household_code = ?`,
  );
  const tx = db.transaction(() => {
    orderedIds.forEach((id, index) => {
      update.run(index, now, id, household.code);
    });
  });
  tx();

  return buildPlaceList(household);
}

export function addPlace(
  code: string,
  input: {
    categoryId: string;
    name: string;
    note?: string;
    location?: string;
    weeks?: string;
  },
): PlaceList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  const category = db
    .prepare(
      `SELECT id FROM place_categories WHERE id = ? AND household_code = ?`,
    )
    .get(input.categoryId, household.code) as { id: string } | undefined;
  if (!category) throw new Error("Kategorien findes ikke");

  const name = normalizeRequiredPlaceEnvelope(
    input.name,
    "Stednavn er ugyldigt",
  );
  const note =
    input.note !== undefined
      ? normalizeOptionalPlaceEnvelope(input.note, "Noten er ugyldig")
      : "";
  const location =
    input.location !== undefined
      ? normalizeOptionalPlaceEnvelope(input.location, "Placeringen er ugyldig")
      : "";
  const weeks =
    input.weeks !== undefined
      ? normalizeOptionalPlaceEnvelope(input.weeks, "Ugerne er ugyldige")
      : "";

  const sortRow = db
    .prepare(
      `SELECT COALESCE(MAX(sort_order), -1) AS max_order
       FROM places WHERE household_code = ? AND category_id = ?`,
    )
    .get(household.code, category.id) as { max_order: number };

  const now = new Date().toISOString();
  const locatedAt = location ? now : null;
  db.prepare(
    `INSERT INTO places (
       id, household_code, category_id, name, note, location, weeks, located_at, sort_order, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    makeId(),
    household.code,
    category.id,
    name,
    note,
    location,
    weeks,
    locatedAt,
    sortRow.max_order + 1,
    now,
    now,
  );

  return buildPlaceList(household);
}

export function updatePlace(
  code: string,
  placeId: string,
  details: {
    categoryId?: string;
    name?: string;
    note?: string;
    location?: string;
    weeks?: string;
  },
): PlaceList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  const existing = db
    .prepare(
      `SELECT id, category_id, name, note, location, weeks, located_at, sort_order
       FROM places WHERE id = ? AND household_code = ?`,
    )
    .get(placeId, household.code) as
    | {
        id: string;
        category_id: string;
        name: string;
        note: string;
        location: string;
        weeks: string;
        located_at: string | null;
        sort_order: number;
      }
    | undefined;
  if (!existing) return null;

  let nextCategoryId = existing.category_id;
  let nextSortOrder = existing.sort_order;
  if (
    details.categoryId !== undefined &&
    details.categoryId !== existing.category_id
  ) {
    const category = db
      .prepare(
        `SELECT id FROM place_categories WHERE id = ? AND household_code = ?`,
      )
      .get(details.categoryId, household.code) as { id: string } | undefined;
    if (!category) throw new Error("Kategorien findes ikke");
    nextCategoryId = category.id;
    const sortRow = db
      .prepare(
        `SELECT COALESCE(MAX(sort_order), -1) AS max_order
         FROM places WHERE household_code = ? AND category_id = ?`,
      )
      .get(household.code, nextCategoryId) as { max_order: number };
    nextSortOrder = sortRow.max_order + 1;
  }

  const nextName =
    details.name !== undefined
      ? normalizeRequiredPlaceEnvelope(details.name, "Stednavn er ugyldigt")
      : existing.name;
  const nextNote =
    details.note !== undefined
      ? normalizeOptionalPlaceEnvelope(details.note, "Noten er ugyldig")
      : (existing.note ?? "");

  const nextWeeks =
    details.weeks !== undefined
      ? normalizeOptionalPlaceEnvelope(details.weeks, "Ugerne er ugyldige")
      : (existing.weeks ?? "");

  const now = new Date().toISOString();
  let nextLocation = existing.location ?? "";
  let nextLocatedAt = existing.located_at;
  if (details.location !== undefined) {
    nextLocation = normalizeOptionalPlaceEnvelope(
      details.location,
      "Placeringen er ugyldig",
    );
    nextLocatedAt = nextLocation ? now : null;
  }

  db.prepare(
    `UPDATE places
     SET category_id = ?, name = ?, note = ?, location = ?, weeks = ?, located_at = ?, sort_order = ?, updated_at = ?
     WHERE id = ? AND household_code = ?`,
  ).run(
    nextCategoryId,
    nextName,
    nextNote,
    nextLocation,
    nextWeeks,
    nextLocatedAt,
    nextSortOrder,
    now,
    placeId,
    household.code,
  );

  return buildPlaceList(household);
}

export function deletePlace(code: string, placeId: string): PlaceList | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  const result = db
    .prepare(`DELETE FROM places WHERE id = ? AND household_code = ?`)
    .run(placeId, household.code);
  if (result.changes === 0) return null;

  return buildPlaceList(household);
}

function requireString(value: unknown): string {
  if (typeof value !== "string") throw new Error("Ugyldig import");
  return value;
}

function optionalString(value: unknown): string {
  if (value == null) return "";
  return requireString(value);
}

function requireEnvelope(value: unknown): string {
  return normalizeRequiredPlaceEnvelope(requireString(value), "Ugyldig import");
}

/**
 * Insert many encrypted rows in one transaction.
 * Never updates or deletes existing rows, purchases or completions.
 */
export function importRows(code: string, payload: ImportPayload): number | null {
  const db = getDb();
  const household = householdSalt(code);
  if (!household) return null;

  if (!payload || !Array.isArray(payload.rows)) throw new Error("Ugyldig import");
  if (payload.rows.length === 0 || payload.rows.length > IMPORT_MAX_ROWS) {
    throw new Error("Ugyldig import");
  }
  if (payload.rows.some((row) => !row || typeof row !== "object")) {
    throw new Error("Ugyldig import");
  }
  const now = new Date().toISOString();

  if (payload.kind === "items") {
    const rows = payload.rows.map((row) => {
      const aisle = normalizeAisle(requireString(row.aisle));
      if (!aisle) throw new Error("Ugyldig import");
      return {
        name: requireEnvelope(row.name),
        note: normalizeStoredItemNote(optionalString(row.note)),
        aisle,
      };
    });
    const insert = db.prepare(
      `INSERT INTO items (id, household_code, name, note, aisle, checked, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    );
    db.transaction(() => {
      for (const row of rows) {
        insert.run(
          makeId(),
          household.code,
          row.name,
          row.note,
          row.aisle,
          nextSortOrder(household.code, row.aisle),
          now,
          now,
        );
      }
    })();
    return rows.length;
  }

  if (payload.kind === "chores") {
    const rows = payload.rows.map((row) => {
      const color = normalizeChoreColor(row.color);
      const intervalDays = normalizeIntervalDays(row.intervalDays);
      if (!color || intervalDays == null) throw new Error("Ugyldig import");
      const lastCompletedAt = row.lastCompletedAt
        ? parseCompletedAt(row.lastCompletedAt)
        : null;
      if (row.lastCompletedAt && !lastCompletedAt) throw new Error("Ugyldig import");
      return {
        name: requireEnvelope(row.name),
        note: normalizeStoredItemNote(optionalString(row.note)),
        color,
        intervalDays,
        lastCompletedAt,
      };
    });
    const insert = db.prepare(
      `INSERT INTO chores (id, household_code, name, note, color, interval_days, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const completion = db.prepare(
      `INSERT INTO chore_completions (id, chore_id, completed_at) VALUES (?, ?, ?)`,
    );
    db.transaction(() => {
      const { max_order } = db
        .prepare(
          `SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM chores WHERE household_code = ?`,
        )
        .get(household.code) as { max_order: number };
      if (payload.onlyIfEmpty === true && max_order >= 0) {
        throw new Error("Listen er ikke tom");
      }
      rows.forEach((row, index) => {
        const id = makeId();
        insert.run(
          id,
          household.code,
          row.name,
          row.note,
          row.color,
          row.intervalDays,
          max_order + 1 + index,
          now,
          now,
        );
        if (row.lastCompletedAt) completion.run(makeId(), id, row.lastCompletedAt);
      });
    })();
    return rows.length;
  }

  if (payload.kind === "places") {
    const newCategories = payload.newCategories ?? [];
    if (!Array.isArray(newCategories) || newCategories.length > IMPORT_MAX_ROWS) {
      throw new Error("Ugyldig import");
    }
    const categoryIds = new Map<string, string>(
      readPlaceCategories(household.code).map((category) => [category.id, category.id]),
    );
    const categories = newCategories.map((category) => {
      if (!category || typeof category !== "object") throw new Error("Ugyldig import");
      const ref = requireString(category.ref);
      const color = normalizePlaceColor(category.color);
      if (!ref || categoryIds.has(ref) || !color) throw new Error("Ugyldig import");
      const id = makeId();
      categoryIds.set(ref, id);
      return { id, name: requireEnvelope(category.name), color };
    });
    const rows = payload.rows.map((row) => {
      const categoryId = categoryIds.get(requireString(row.categoryRef));
      if (!categoryId) throw new Error("Ugyldig import");
      return {
        categoryId,
        name: requireEnvelope(row.name),
        note: normalizeOptionalPlaceEnvelope(optionalString(row.note), "Ugyldig import"),
        location: normalizeOptionalPlaceEnvelope(optionalString(row.location), "Ugyldig import"),
        weeks: normalizeOptionalPlaceEnvelope(optionalString(row.weeks), "Ugyldig import"),
      };
    });
    const insertCategory = db.prepare(
      `INSERT INTO place_categories (id, household_code, name, color, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertPlace = db.prepare(
      `INSERT INTO places (id, household_code, category_id, name, note, location, weeks, located_at, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const maxPlace = db.prepare(
      `SELECT COALESCE(MAX(sort_order), -1) AS max_order
       FROM places WHERE household_code = ? AND category_id = ?`,
    );
    db.transaction(() => {
      const { max_order } = db
        .prepare(
          `SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM place_categories WHERE household_code = ?`,
        )
        .get(household.code) as { max_order: number };
      categories.forEach((category, index) => {
        insertCategory.run(
          category.id,
          household.code,
          category.name,
          category.color,
          max_order + 1 + index,
          now,
          now,
        );
      });
      for (const row of rows) {
        const order = (maxPlace.get(household.code, row.categoryId) as { max_order: number })
          .max_order + 1;
        insertPlace.run(
          makeId(),
          household.code,
          row.categoryId,
          row.name,
          row.note,
          row.location,
          row.weeks,
          row.location ? now : null,
          order,
          now,
          now,
        );
      }
    })();
    return rows.length;
  }

  throw new Error("Ugyldig import");
}
