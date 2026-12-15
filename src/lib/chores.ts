import { isAisleColorId, type AisleColorId } from "./aisle-colors";

/** One-off extra task. It stays on this week until it is checked off. */
export const ONE_OFF_INTERVAL_DAYS = 0;

export const MAX_INTERVAL_DAYS = 366;

export const DEFAULT_CHORE_COLOR: AisleColorId = "teal";

/** Preset intervals, in days. `0` is a one-off extra task. */
export const CHORE_INTERVAL_PRESETS = [7, 14, 21, 28, 42, 56, 0] as const;

export type Chore = {
  id: string;
  name: string;
  /**
   * Short note. Empty when unset.
   * On the wire and in SQLite this is "" or an enc1 ciphertext envelope, never plaintext.
   * The client decrypts it before render.
   */
  note: string;
  color: string;
  /** Days between completions. `0` is a one-off extra task. */
  intervalDays: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  /** ISO timestamps, oldest first. */
  completions: string[];
  /**
   * Week-start ISO when the chore was added to that week by hand.
   * Ignored once the week has passed.
   */
  includedFrom: string | null;
};

export type ChoreList = {
  cryptoSalt: string;
  chores: Chore[];
};

export type ChoreSchedule = {
  /** Shown under this week's cleaning. */
  onThisWeek: boolean;
  /** Checked off for the current week. */
  doneThisWeek: boolean;
  /** Next time it is due. Null when a one-off is finished. */
  nextDueAt: Date | null;
  /** Calendar days from today until `nextDueAt`. Negative when overdue. */
  daysUntilDue: number | null;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function normalizeIntervalDays(value: unknown): number | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^(0|[1-9]\d*)$/.test(value.trim())
        ? Number(value.trim())
        : Number.NaN;
  if (!Number.isInteger(numeric)) return null;
  if (numeric === ONE_OFF_INTERVAL_DAYS) return ONE_OFF_INTERVAL_DAYS;
  if (numeric >= 1 && numeric <= MAX_INTERVAL_DAYS) return numeric;
  return null;
}

export function normalizeChoreColor(
  value: unknown,
  fallback: AisleColorId = DEFAULT_CHORE_COLOR,
): AisleColorId | null {
  if (value == null || value === "") return fallback;
  if (typeof value !== "string" || !isAisleColorId(value)) return null;
  return value;
}

/** Local Monday 00:00 through the next Monday 00:00. */
export function weekRange(now: Date): { start: Date; end: Date } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekday = start.getDay() || 7;
  start.setDate(start.getDate() - weekday + 1);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  end.setDate(end.getDate() + 7);
  return { start, end };
}

export function addLocalDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

export function isoWeekNumber(date: Date): number {
  const thursday = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const weekday = thursday.getDay() || 7;
  thursday.setDate(thursday.getDate() + 4 - weekday);
  const yearStart = new Date(thursday.getFullYear(), 0, 1);
  return Math.ceil(
    ((thursday.getTime() - yearStart.getTime()) / MS_PER_DAY + 1) / 7,
  );
}

export function calendarDaysUntil(now: Date, due: Date): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  return Math.round((dueDay.getTime() - today.getTime()) / MS_PER_DAY);
}

export function latestCompletionIso(
  completions: readonly string[],
): string | null {
  let bestMs = Number.NEGATIVE_INFINITY;
  let best: string | null = null;
  for (const iso of completions) {
    const ms = Date.parse(iso);
    if (Number.isNaN(ms) || ms < bestMs) continue;
    bestMs = ms;
    best = iso;
  }
  return best;
}

function latestCompletion(completions: readonly string[]): Date | null {
  const iso = latestCompletionIso(completions);
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : new Date(ms);
}

function includedThisWeek(
  includedFrom: string | null | undefined,
  start: Date,
  end: Date,
): boolean {
  if (!includedFrom) return false;
  const ms = Date.parse(includedFrom);
  if (Number.isNaN(ms)) return false;
  return ms >= start.getTime() && ms < end.getTime();
}

/**
 * A recurring chore is due this week when its next due moment falls before
 * the week ends (including overdue), or when it was added by hand for this
 * week. The next due moment is the last completion plus the interval —
 * never done means it is due now.
 * doneThisWeek means it was checked off during this week. The week list
 * hides that row until the interval has passed. A one-off leaves once done,
 * unless it is added by hand again.
 */
export function scheduleChore(
  chore: {
    intervalDays: number;
    completions: readonly string[];
    createdAt: string;
    includedFrom?: string | null;
  },
  now: Date,
): ChoreSchedule {
  const { start, end } = weekRange(now);
  const last = latestCompletion(chore.completions);
  const lastThisWeek =
    last != null && last.getTime() >= start.getTime() && last.getTime() < end.getTime();
  const included = includedThisWeek(chore.includedFrom, start, end);

  if (chore.intervalDays <= 0) {
    if (last == null) {
      return {
        onThisWeek: true,
        doneThisWeek: false,
        nextDueAt: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
        daysUntilDue: 0,
      };
    }
    return {
      onThisWeek: lastThisWeek || included,
      doneThisWeek: lastThisWeek,
      nextDueAt: null,
      daysUntilDue: null,
    };
  }

  const createdMs = Date.parse(chore.createdAt);
  const nextDueAt = last
    ? addLocalDays(last, chore.intervalDays)
    : new Date(
        Math.min(
          Number.isNaN(createdMs) ? now.getTime() : createdMs,
          now.getTime(),
        ),
      );
  const stillCovered = last != null && now.getTime() < nextDueAt.getTime();
  const dueByWeekEnd = nextDueAt.getTime() < end.getTime();
  const doneThisWeek = lastThisWeek && stillCovered;

  return {
    onThisWeek: dueByWeekEnd || doneThisWeek || included,
    doneThisWeek,
    nextDueAt,
    daysUntilDue: calendarDaysUntil(now, nextDueAt),
  };
}

/** Week window sent when marking a chore done or undoing it. */
export function completionWindow(now: Date): { from: string; to: string } {
  const { start, end } = weekRange(now);
  return { from: start.toISOString(), to: end.toISOString() };
}

/**
 * Accept a client week window. The span must be one local week (1–8 days)
 * so a request cannot wipe an open-ended history.
 */
export function parseCompletionWindow(
  from: unknown,
  to: unknown,
): { from: string; to: string } | null {
  if (typeof from !== "string" || typeof to !== "string") return null;
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  const span = end - start;
  if (span < MS_PER_DAY || span > 8 * MS_PER_DAY) return null;
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}

/** A backdated "last done" timestamp. Null when the value is unusable. */
export function parseCompletedAt(value: unknown, now = Date.now()): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return null;
  if (ms > now + 36 * 60 * 60 * 1000) return null;
  if (ms < Date.parse("2000-01-01T00:00:00.000Z")) return null;
  return new Date(ms).toISOString();
}

/** `YYYY-MM-DD` in local time for `<input type="date">`. */
export function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Local noon for a `YYYY-MM-DD` date input, as an ISO timestamp. */
export function dateInputToIso(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date.toISOString();
}
