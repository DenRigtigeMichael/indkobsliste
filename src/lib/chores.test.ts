import assert from "node:assert/strict";
import {
  addLocalDays,
  calendarDaysUntil,
  completionWindow,
  dateInputToIso,
  isoWeekNumber,
  normalizeIntervalDays,
  parseCompletedAt,
  parseCompletionWindow,
  scheduleChore,
  toDateInputValue,
  weekRange,
} from "./chores";

function local(year: number, month: number, day: number, hour = 12): Date {
  return new Date(year, month - 1, day, hour, 0, 0, 0);
}

assert.equal(normalizeIntervalDays(14), 14);
assert.equal(normalizeIntervalDays(0), 0);
assert.equal(normalizeIntervalDays("7"), 7);
assert.equal(normalizeIntervalDays(367), null);
assert.equal(normalizeIntervalDays(-1), null);
assert.equal(normalizeIntervalDays(1.5), null);
assert.equal(normalizeIntervalDays("14 dage"), null);

const sunday = local(2026, 12, 13, 15);
assert.equal(sunday.getDay(), 0);
const sundayWeek = weekRange(sunday);
assert.equal(sundayWeek.start.getFullYear(), 2026);
assert.equal(sundayWeek.start.getMonth(), 11);
assert.equal(sundayWeek.start.getDate(), 7);
assert.equal(sundayWeek.start.getHours(), 0);
assert.equal(sundayWeek.end.getDate(), 14);
assert.equal(sundayWeek.end.getHours(), 0);

assert.equal(isoWeekNumber(new Date(2020, 0, 1)), 1);
assert.equal(isoWeekNumber(new Date(2021, 0, 1)), 53);

const created = local(2026, 1, 1).toISOString();

// Sengetøj every 14 days, last done Wednesday 4 Mar 2026.
const sheets = local(2026, 3, 4).toISOString();
const dueWeek = scheduleChore(
  { intervalDays: 14, completions: [sheets], createdAt: created },
  local(2026, 3, 18),
);
assert.equal(dueWeek.onThisWeek, true);
assert.equal(dueWeek.doneThisWeek, false);
assert.equal(dueWeek.daysUntilDue, 0);

const offWeek = scheduleChore(
  { intervalDays: 14, completions: [sheets], createdAt: created },
  local(2026, 3, 11),
);
assert.equal(offWeek.onThisWeek, false);
assert.equal(offWeek.doneThisWeek, false);
assert.equal(offWeek.daysUntilDue, 7);

const addedByHand = scheduleChore(
  {
    intervalDays: 14,
    completions: [sheets],
    createdAt: created,
    includedFrom: weekRange(local(2026, 3, 11)).start.toISOString(),
  },
  local(2026, 3, 11),
);
assert.equal(addedByHand.onThisWeek, true);
assert.equal(addedByHand.doneThisWeek, false);
assert.equal(addedByHand.daysUntilDue, 7);

const staleAdd = scheduleChore(
  {
    intervalDays: 14,
    completions: [local(2026, 3, 18, 19).toISOString()],
    createdAt: created,
    includedFrom: weekRange(local(2026, 3, 11)).start.toISOString(),
  },
  local(2026, 3, 25),
);
assert.equal(staleAdd.onThisWeek, false);
assert.equal(staleAdd.doneThisWeek, false);

const extraAgain = scheduleChore(
  {
    intervalDays: 0,
    completions: [local(2026, 3, 4, 9).toISOString()],
    createdAt: created,
    includedFrom: weekRange(local(2026, 3, 18)).start.toISOString(),
  },
  local(2026, 3, 18),
);
assert.equal(extraAgain.onThisWeek, true);
assert.equal(extraAgain.doneThisWeek, false);

const earlyInDueWeek = scheduleChore(
  { intervalDays: 14, completions: [sheets], createdAt: created },
  local(2026, 3, 17),
);
assert.equal(earlyInDueWeek.onThisWeek, true);
assert.equal(earlyInDueWeek.daysUntilDue, 1);

const marked = local(2026, 3, 18, 19).toISOString();
const doneSheets = scheduleChore(
  { intervalDays: 14, completions: [sheets, marked], createdAt: created },
  local(2026, 3, 18, 20),
);
assert.equal(doneSheets.onThisWeek, true);
assert.equal(doneSheets.doneThisWeek, true);

const weekAfterSheets = scheduleChore(
  { intervalDays: 14, completions: [sheets, marked], createdAt: created },
  local(2026, 3, 25),
);
assert.equal(weekAfterSheets.onThisWeek, false);
assert.equal(weekAfterSheets.doneThisWeek, false);

// Gulvvask every week, done Monday, still checked on Sunday night.
const floor = local(2026, 12, 7, 8).toISOString();
const floorSunday = scheduleChore(
  { intervalDays: 7, completions: [floor], createdAt: created },
  local(2026, 12, 13, 23),
);
assert.equal(floorSunday.onThisWeek, true);
assert.equal(floorSunday.doneThisWeek, true);

const floorNextMonday = scheduleChore(
  { intervalDays: 7, completions: [floor], createdAt: created },
  local(2026, 12, 14, 9),
);
assert.equal(floorNextMonday.onThisWeek, true);
assert.equal(floorNextMonday.doneThisWeek, false);

// Never done → this week, so the first cycle can be recorded.
const fresh = scheduleChore(
  { intervalDays: 28, completions: [], createdAt: local(2026, 3, 18).toISOString() },
  local(2026, 3, 18, 15),
);
assert.equal(fresh.onThisWeek, true);
assert.equal(fresh.doneThisWeek, false);
assert.ok(fresh.daysUntilDue != null && fresh.daysUntilDue <= 0);

// Overdue dusting stays on the week until someone checks it.
const overdue = scheduleChore(
  { intervalDays: 14, completions: [local(2026, 2, 1).toISOString()], createdAt: created },
  local(2026, 3, 18),
);
assert.equal(overdue.onThisWeek, true);
assert.equal(overdue.doneThisWeek, false);
assert.ok((overdue.daysUntilDue ?? 0) < 0);

// One-off extra task.
const extra = scheduleChore(
  { intervalDays: 0, completions: [], createdAt: created },
  local(2026, 3, 18),
);
assert.equal(extra.onThisWeek, true);
assert.equal(extra.doneThisWeek, false);

const extraDone = scheduleChore(
  { intervalDays: 0, completions: [local(2026, 3, 18, 9).toISOString()], createdAt: created },
  local(2026, 3, 18, 18),
);
assert.equal(extraDone.onThisWeek, true);
assert.equal(extraDone.doneThisWeek, true);
assert.equal(extraDone.nextDueAt, null);

const extraLater = scheduleChore(
  { intervalDays: 0, completions: [local(2026, 3, 18, 9).toISOString()], createdAt: created },
  local(2026, 3, 25),
);
assert.equal(extraLater.onThisWeek, false);

// Undo is "remove this week's completion": the previous cycle shows again.
const undone = scheduleChore(
  { intervalDays: 14, completions: [sheets], createdAt: created },
  local(2026, 3, 18, 20),
);
assert.equal(undone.doneThisWeek, false);
assert.equal(undone.onThisWeek, true);

const window = completionWindow(local(2026, 3, 18));
const parsed = parseCompletionWindow(window.from, window.to);
assert.ok(parsed);
assert.equal(parsed.from, new Date(window.from).toISOString());
assert.equal(parseCompletionWindow("nope", window.to), null);
assert.equal(parseCompletionWindow(window.from, window.from), null);

const backdated = dateInputToIso("2026-03-04");
assert.ok(backdated);
assert.equal(toDateInputValue(backdated), "2026-03-04");
assert.equal(parseCompletedAt(backdated, local(2026, 3, 18).getTime()), backdated);
assert.equal(parseCompletedAt("1999-01-01T00:00:00.000Z"), null);
assert.equal(dateInputToIso("2026-02-31"), null);

const noon = local(2026, 3, 4, 12);
assert.equal(calendarDaysUntil(local(2026, 3, 18), addLocalDays(noon, 14)), 0);

console.log("chores tests ok");
