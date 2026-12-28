/**
 * Weeks of the year (ISO 1–53) when a where-list item is available.
 * The client encrypts the compact form ("12-17,40") before storage.
 */

export const MAX_WEEK = 53;

export const ALL_WEEKS: readonly number[] = Array.from(
  { length: MAX_WEEK },
  (_, index) => index + 1,
);

export function isValidWeek(week: number): boolean {
  return Number.isInteger(week) && week >= 1 && week <= MAX_WEEK;
}

/** Sorted, de-duplicated weeks inside 1–53. */
export function normalizeWeeks(weeks: Iterable<number>): number[] {
  const set = new Set<number>();
  for (const week of weeks) {
    if (isValidWeek(week)) set.add(week);
  }
  return [...set].sort((a, b) => a - b);
}

export function toggleWeek(weeks: readonly number[], week: number): number[] {
  if (!isValidWeek(week)) return normalizeWeeks(weeks);
  return weeks.includes(week)
    ? normalizeWeeks(weeks.filter((w) => w !== week))
    : normalizeWeeks([...weeks, week]);
}

/** Mark or unmark every week between `from` and `to`, inclusive, in either direction. */
export function setWeekRange(
  weeks: readonly number[],
  from: number,
  to: number,
  marked: boolean,
): number[] {
  const low = Math.max(1, Math.min(from, to));
  const high = Math.min(MAX_WEEK, Math.max(from, to));
  const set = new Set(normalizeWeeks(weeks));
  for (let week = low; week <= high; week++) {
    if (marked) set.add(week);
    else set.delete(week);
  }
  return normalizeWeeks(set);
}

/** Consecutive runs, e.g. [12,13,14,20] → [[12,14],[20,20]]. */
export function weekRanges(weeks: readonly number[]): [number, number][] {
  const ranges: [number, number][] = [];
  for (const week of normalizeWeeks(weeks)) {
    const last = ranges[ranges.length - 1];
    if (last && last[1] === week - 1) last[1] = week;
    else ranges.push([week, week]);
  }
  return ranges;
}

/** Compact machine form: "12-17,40". */
export function serializeWeeks(weeks: readonly number[]): string {
  return weekRanges(weeks)
    .map(([a, b]) => (a === b ? String(a) : `${a}-${b}`))
    .join(",");
}

/** Human form: "12–17, 40". */
export function formatWeeks(weeks: readonly number[]): string {
  return weekRanges(weeks)
    .map(([a, b]) => (a === b ? String(a) : `${a}–${b}`))
    .join(", ");
}

/**
 * Parse "12-17, 40" (also ; or | as separators, and en dashes).
 * A wrapping range such as "50-3" covers the turn of the year.
 * Returns null when any part is invalid.
 */
export function parseWeeks(raw: string): number[] | null {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const parts = trimmed
    .replace(/\s*[-–—]\s*/g, "-")
    .split(/[,;|\s]+/)
    .filter(Boolean);
  const set = new Set<number>();
  for (const part of parts) {
    const match = /^(\d{1,2})(?:-(\d{1,2}))?$/.exec(part);
    if (!match) return null;
    const from = Number(match[1]);
    const to = match[2] === undefined ? from : Number(match[2]);
    if (!isValidWeek(from) || !isValidWeek(to)) return null;
    if (from <= to) {
      for (let week = from; week <= to; week++) set.add(week);
    } else {
      for (let week = from; week <= MAX_WEEK; week++) set.add(week);
      for (let week = 1; week <= to; week++) set.add(week);
    }
  }
  return normalizeWeeks(set);
}

/** Month index (0–11) that ISO week `week` of `year` mostly falls in. */
export function monthOfWeek(week: number, year: number): number {
  const jan4 = new Date(year, 0, 4);
  const weekday = jan4.getDay() || 7;
  const thursday = new Date(year, 0, 4 - weekday + 4 + (week - 1) * 7);
  return thursday.getFullYear() > year ? 11 : thursday.getMonth();
}

/** Places marked for `week`, in category order. Places without weeks never match. */
export function placesForWeek<C extends { id: string }, P extends { categoryId: string; availableWeeks?: number[] }>(
  categories: readonly C[],
  places: readonly P[],
  week: number,
): { category: C; place: P }[] {
  return categories.flatMap((category) =>
    places
      .filter((place) => place.categoryId === category.id && place.availableWeeks?.includes(week))
      .map((place) => ({ category, place })),
  );
}
