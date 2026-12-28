"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Loader2, Plus, Trash2 } from "lucide-react";
import {
  addChoreApi,
  deleteChoreApi,
  fetchChores,
  includeChoreThisWeekApi,
  setChoreDoneApi,
  updateChoreApi,
} from "@/lib/api-client";
import { AISLE_PALETTE, aisleColorStyle, normalizeAisleColor } from "@/lib/aisle-colors";
import {
  CHORE_INTERVAL_PRESETS,
  completionWindow,
  dateInputToIso,
  isoWeekNumber,
  latestCompletionIso,
  normalizeIntervalDays,
  scheduleChore,
  toDateInputValue,
  type Chore,
  type ChoreList,
  type ChoreSchedule,
} from "@/lib/chores";
import { deriveHouseholdKey } from "@/lib/crypto-client";
import { hydrateChores, sealItemName, sealItemNote } from "@/lib/crypto-sync";
import { ITEM_NOTE_MAX_LENGTH } from "@/lib/item-note";
import { usePrefs, useT, type Messages } from "@/lib/i18n";
import { clearLastHousehold, setLastHousehold } from "@/lib/last-household";
import { householdPlanUrl } from "@/lib/site-url";
import type { ChoreCsvRow } from "@/lib/list-csv";
import { applyImport, sealChoreRows } from "@/lib/list-transfer";
import { ChoreStarter } from "@/components/chore-starter";
import { SettingsGear } from "@/components/settings-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const POLL_MS = 2000;

let nowCache = 0;

function subscribeClock(onStore: () => void) {
  const id = window.setInterval(() => {
    nowCache = Date.now();
    onStore();
  }, 60_000);
  return () => window.clearInterval(id);
}

function readNow() {
  if (typeof window === "undefined") return 0;
  if (nowCache === 0) nowCache = Date.now();
  return nowCache;
}

function intervalChoices(t: Messages): { value: string; label: string }[] {
  return [
    { value: "7", label: t.intervalWeekly },
    { value: "14", label: t.intervalFortnight },
    { value: "21", label: t.interval3Weeks },
    { value: "28", label: t.interval4Weeks },
    { value: "42", label: t.interval6Weeks },
    { value: "56", label: t.interval8Weeks },
    { value: "0", label: t.intervalOnce },
    { value: "custom", label: t.intervalCustom },
  ];
}

function intervalSelectValue(days: number): string {
  return (CHORE_INTERVAL_PRESETS as readonly number[]).includes(days)
    ? String(days)
    : "custom";
}

function intervalLabel(t: Messages, days: number): string {
  switch (days) {
    case 0:
      return t.intervalOnce;
    case 7:
      return t.intervalWeekly;
    case 14:
      return t.intervalFortnight;
    case 21:
      return t.interval3Weeks;
    case 28:
      return t.interval4Weeks;
    case 42:
      return t.interval6Weeks;
    case 56:
      return t.interval8Weeks;
    default:
      return t.intervalEveryNDays(days);
  }
}

function statusLabel(t: Messages, chore: Chore, schedule: ChoreSchedule): string {
  if (chore.intervalDays <= 0) {
    if (schedule.doneThisWeek) return t.done;
    if (!schedule.nextDueAt) return t.statusFinished;
    return t.statusExtra;
  }
  if (schedule.doneThisWeek) return t.done;
  if (schedule.daysUntilDue != null && schedule.daysUntilDue < 0) {
    return t.statusDueAgain;
  }
  if (schedule.onThisWeek) return t.statusThisWeek;
  if (schedule.daysUntilDue === 1) return t.statusTomorrow;
  if (schedule.daysUntilDue != null && schedule.daysUntilDue > 1) {
    return t.statusInDays(schedule.daysUntilDue);
  }
  return t.statusThisWeek;
}

function chosenInterval(selectValue: string, customDays: string): number | null {
  if (selectValue === "custom") return normalizeIntervalDays(customDays);
  return normalizeIntervalDays(selectValue);
}

function IntervalSelect({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const choices = intervalChoices(t);
  return (
    <Select
      items={choices}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <SelectTrigger id={id} className="h-11 w-full bg-white/80">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {choices.map((choice) => (
          <SelectItem key={choice.value} value={choice.value}>
            {choice.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ColorSwatches({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {AISLE_PALETTE.map((swatch) => (
        <button
          key={swatch.id}
          type="button"
          title={swatch.label}
          aria-label={swatch.label}
          aria-pressed={value === swatch.id}
          disabled={disabled}
          className={`size-7 rounded-full border-2 ${
            value === swatch.id
              ? "border-pine ring-2 ring-pine ring-offset-2"
              : "border-transparent"
          }`}
          style={aisleColorStyle(swatch.id)}
          onClick={() => onChange(swatch.id)}
        />
      ))}
    </div>
  );
}

export function HouseholdPlan({ code }: { code: string }) {
  const t = useT();
  const { handedness } = usePrefs();
  const doneOnLeft = handedness === "left";

  const [chores, setChores] = useState<Chore[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const nowMs = useSyncExternalStore(subscribeClock, readNow, () => 0);

  const [draftName, setDraftName] = useState("");
  const [draftInterval, setDraftInterval] = useState("7");
  const [draftCustomDays, setDraftCustomDays] = useState("");
  const [draftColor, setDraftColor] = useState("teal");
  const [draftDate, setDraftDate] = useState("");
  const [adding, setAdding] = useState(false);

  const [editing, setEditing] = useState<Chore | null>(null);
  const [editName, setEditName] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editInterval, setEditInterval] = useState("7");
  const [editCustomDays, setEditCustomDays] = useState("");
  const [editColor, setEditColor] = useState("teal");
  const [editDate, setEditDate] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Chore | null>(null);

  const [starterOpen, setStarterOpen] = useState(true);

  const cryptoKeyRef = useRef<CryptoKey | null>(null);
  const migratingIdsRef = useRef<Set<string>>(new Set());
  const pausePollRef = useRef(false);

  const applyList = useCallback(
    async (list: ChoreList) => {
      const key =
        cryptoKeyRef.current ??
        (await deriveHouseholdKey(code, list.cryptoSalt));
      cryptoKeyRef.current = key;
      const opened = await hydrateChores(list.chores, key, {
        code,
        migratingIds: migratingIdsRef.current,
      });
      setChores(opened);
    },
    [code],
  );

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      try {
        const list = await fetchChores(code);
        await applyList(list);
        setError(null);
      } catch (err) {
        const message = err instanceof Error ? err.message : t.loadFailed;
        if (message.includes("Husstanden findes ikke")) clearLastHousehold();
        setError(message);
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [applyList, code, t.loadFailed],
  );

  useEffect(() => {
    let alive = true;
    const boot = window.setTimeout(() => {
      void (async () => {
        try {
          const list = await fetchChores(code);
          if (!alive) return;
          await applyList(list);
          if (!alive) return;
          setError(null);
        } catch (err) {
          if (!alive) return;
          const message = err instanceof Error ? err.message : t.loadFailed;
          if (message.includes("Husstanden findes ikke")) clearLastHousehold();
          setError(message);
        } finally {
          if (alive) setLoading(false);
        }
      })();
    }, 0);

    const poll = window.setInterval(() => {
      if (pausePollRef.current) return;
      void (async () => {
        try {
          const list = await fetchChores(code);
          if (!alive || pausePollRef.current) return;
          await applyList(list);
        } catch {
          // Keep the list on screen; the next poll or a manual retry can recover.
        }
      })();
    }, POLL_MS);

    setLastHousehold(code);

    return () => {
      alive = false;
      window.clearTimeout(boot);
      window.clearInterval(poll);
    };
  }, [applyList, code, t.loadFailed]);

  function markPending(id: string, on: boolean) {
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function onToggle(chore: Chore, done: boolean) {
    if (!nowMs) return;
    setActionError(null);
    pausePollRef.current = true;
    markPending(chore.id, true);
    try {
      const list = await setChoreDoneApi(
        code,
        chore.id,
        done,
        completionWindow(new Date(nowMs)),
      );
      await applyList(list);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.choreUpdateFailed);
    } finally {
      markPending(chore.id, false);
      pausePollRef.current = false;
    }
  }

  async function onInclude(chore: Chore) {
    if (!nowMs) return;
    setActionError(null);
    pausePollRef.current = true;
    markPending(chore.id, true);
    try {
      const list = await includeChoreThisWeekApi(
        code,
        chore.id,
        completionWindow(new Date(nowMs)),
      );
      await applyList(list);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.choreUpdateFailed);
    } finally {
      markPending(chore.id, false);
      pausePollRef.current = false;
    }
  }

  async function onAdd(event: React.FormEvent) {
    event.preventDefault();
    if (adding) return;
    setFormError(null);
    const name = draftName.trim();
    if (!name) {
      setFormError(t.needChoreName);
      return;
    }
    const intervalDays = chosenInterval(draftInterval, draftCustomDays);
    if (intervalDays == null) {
      setFormError(t.invalidInterval);
      return;
    }
    let lastCompletedAt: string | null = null;
    if (draftDate) {
      lastCompletedAt = dateInputToIso(draftDate);
      if (!lastCompletedAt) {
        setFormError(t.saveFailed);
        return;
      }
    }
    const key = cryptoKeyRef.current;
    if (!key) {
      setFormError(t.choreAddFailed);
      return;
    }

    pausePollRef.current = true;
    setAdding(true);
    try {
      const sealed = await sealItemName(name, key);
      const list = await addChoreApi(code, {
        name: sealed,
        color: draftColor,
        intervalDays,
        lastCompletedAt,
      });
      await applyList(list);
      setDraftName("");
      setDraftDate("");
      setDraftCustomDays("");
      setDraftInterval("7");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.choreAddFailed);
    } finally {
      setAdding(false);
      pausePollRef.current = false;
    }
  }

  async function onApplyStarter(rows: ChoreCsvRow[]): Promise<string | null> {
    const key = cryptoKeyRef.current;
    if (!key) return t.starterFailed;
    pausePollRef.current = true;
    try {
      const sealed = await sealChoreRows(rows, key);
      await applyImport(code, { kind: "chores", rows: sealed, onlyIfEmpty: true });
      setStarterOpen(false);
      await applyList(await fetchChores(code));
      return null;
    } catch (err) {
      if (err instanceof Error && err.message === "Listen er ikke tom") {
        await load({ silent: true });
        return t.starterNotEmpty;
      }
      return t.starterFailed;
    } finally {
      pausePollRef.current = false;
    }
  }

  function openEdit(chore: Chore) {
    setEditing(chore);
    setEditName(chore.name);
    setEditNote(chore.note);
    setEditColor(normalizeAisleColor(chore.color));
    const preset = intervalSelectValue(chore.intervalDays);
    setEditInterval(preset);
    setEditCustomDays(preset === "custom" ? String(chore.intervalDays) : "");
    setEditDate(toDateInputValue(latestCompletionIso(chore.completions)));
    setFormError(null);
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing || savingEdit) return;
    setFormError(null);
    const name = editName.trim();
    if (!name) {
      setFormError(t.needChoreName);
      return;
    }
    const intervalDays = chosenInterval(editInterval, editCustomDays);
    if (intervalDays == null) {
      setFormError(t.invalidInterval);
      return;
    }
    const initialDate = toDateInputValue(latestCompletionIso(editing.completions));
    let lastCompletedAt: string | null | undefined;
    if (editDate !== initialDate) {
      if (!editDate) {
        lastCompletedAt = null;
      } else {
        const iso = dateInputToIso(editDate);
        if (!iso) {
          setFormError(t.saveFailed);
          return;
        }
        lastCompletedAt = iso;
      }
    }
    if (editNote.length > ITEM_NOTE_MAX_LENGTH) {
      setFormError(t.noteTooLong(ITEM_NOTE_MAX_LENGTH));
      return;
    }
    const key = cryptoKeyRef.current;
    if (!key) {
      setFormError(t.choreUpdateFailed);
      return;
    }

    pausePollRef.current = true;
    setSavingEdit(true);
    try {
      const sealed = await sealItemName(name, key);
      const sealedNote = await sealItemNote(editNote, key);
      const list = await updateChoreApi(code, editing.id, {
        name: sealed,
        note: sealedNote,
        color: editColor,
        intervalDays,
        ...(lastCompletedAt !== undefined ? { lastCompletedAt } : {}),
      });
      await applyList(list);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.choreUpdateFailed);
    } finally {
      setSavingEdit(false);
      pausePollRef.current = false;
    }
  }

  async function onDelete(chore: Chore) {
    setActionError(null);
    pausePollRef.current = true;
    markPending(chore.id, true);
    try {
      const list = await deleteChoreApi(code, chore.id);
      await applyList(list);
      setConfirmDelete(null);
      if (editing?.id === chore.id) setEditing(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.choreDeleteFailed);
    } finally {
      markPending(chore.id, false);
      pausePollRef.current = false;
    }
  }

  const shareUrl =
    typeof window !== "undefined" ? householdPlanUrl(window.location.origin, code) : `/husholdning/${code}`;
  const todayMax = nowMs ? toDateInputValue(new Date(nowMs).toISOString()) : undefined;
  const now = nowMs ? new Date(nowMs) : null;

  if ((loading && !chores) || now == null) {
    return (
      <div className="relative z-10 flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-muted-foreground">
        <Loader2 className="size-7 animate-spin text-pine" aria-hidden />
        <p>{t.loadingChores}</p>
      </div>
    );
  }

  if (error && !chores) {
    return (
      <div className="relative z-10 mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="rounded-lg bg-overdue px-4 py-3 text-overdue-fg">{error}</p>
        <div className="flex gap-2">
          <Button type="button" onClick={() => void load()}>
            {t.tryAgain}
          </Button>
          <Button type="button" variant="secondary" render={<Link href="/" />}>
            {t.toHome}
          </Button>
        </div>
      </div>
    );
  }

  const scheduled = (chores ?? []).map((chore) => ({
    chore,
    schedule: scheduleChore(chore, now),
  }));
  const weekItems = scheduled
    .filter((row) => row.schedule.onThisWeek && !row.schedule.doneThisWeek)
    .sort((a, b) => a.chore.sortOrder - b.chore.sortOrder);
  const finishedThisWeek = scheduled.some((row) => row.schedule.doneThisWeek);
  const showStarter = starterOpen && chores !== null && chores.length === 0;

  return (
    <div className="relative z-10 mx-auto w-full max-w-lg px-4 pb-12 pt-6">
      <header className="brand-in relative mb-6 pr-12">
        <div className="absolute right-0 top-0">
          <SettingsGear
            household={{
              code,
              shareUrl,
              shareBody: t.shareBodyHousehold,
            }}
          />
        </div>
        <p className="text-sm font-medium tracking-wide text-pine/80">
          {t.sharedHousehold}
        </p>
        <h1 className="font-heading text-4xl font-bold tracking-tight text-pine sm:text-5xl">
          {t.householdBrand}
        </h1>
        <p className="mt-2 max-w-sm text-base text-muted-foreground">
          {t.householdTagline}
        </p>
        <nav
          aria-label={t.sharedHousehold}
          className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1"
        >
          <Link
            href={`/h/${code}`}
            className="text-sm font-medium text-pine underline decoration-pine/30 underline-offset-4"
          >
            {t.openGroceries}
          </Link>
          <Link
            href={`/hvor/${code}`}
            className="text-sm font-medium text-pine underline decoration-pine/30 underline-offset-4"
          >
            {t.openWhereList}
          </Link>
        </nav>
      </header>

      {showStarter ? (
        <ChoreStarter
          code={code}
          intervalLabel={(days) => intervalLabel(t, days)}
          onApply={onApplyStarter}
          onEmpty={() => setStarterOpen(false)}
        />
      ) : null}

      <section
        className="rise-in mb-8"
        aria-labelledby="week-cleaning-heading"
        hidden={showStarter}
      >
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h2
            id="week-cleaning-heading"
            className="font-heading text-lg font-semibold text-pine"
          >
            {t.weekCleaning}
          </h2>
          <p className="text-sm text-muted-foreground">{t.weekNumber(isoWeekNumber(now))}</p>
        </div>
        {weekItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white/40 px-5 py-6 text-center">
            <p className="font-medium text-pine">
              {finishedThisWeek ? t.weekAllDone : t.weekEmpty}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{t.weekEmptyHint}</p>
          </div>
        ) : (
          <>
            <p className="mb-2 text-sm text-muted-foreground">
              {t.weekRemaining(weekItems.length)}
            </p>
            <ul className="space-y-1.5">
              {weekItems.map(({ chore, schedule }) => {
                const busy = pendingIds.has(chore.id);
                const doneButton = (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onToggle(chore, true)}
                    aria-pressed={false}
                    aria-label={t.markDone(chore.name)}
                    className="h-10 shrink-0 rounded-lg border border-pine/30 bg-white/80 px-3 text-sm font-semibold text-pine transition-colors disabled:opacity-60"
                  >
                    {t.done}
                  </button>
                );
                const detail =
                  schedule.daysUntilDue != null && schedule.daysUntilDue < 0
                    ? `${intervalLabel(t, chore.intervalDays)} · ${t.statusDueAgain}`
                    : intervalLabel(t, chore.intervalDays);
                return (
                  <li key={chore.id}>
                    <div
                      className="list-entry-row flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-1.5"
                      style={aisleColorStyle(chore.color)}
                    >
                      {doneOnLeft ? doneButton : null}
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => openEdit(chore)}
                        disabled={busy}
                      >
                        <span className="list-entry-name block truncate text-sm font-medium">
                          {chore.name}
                        </span>
                        {chore.note ? (
                          <span className="list-entry-note mt-0.5 line-clamp-2 block text-xs font-normal leading-snug text-muted-foreground">
                            {chore.note}
                          </span>
                        ) : null}
                        <span className="block truncate text-[11px] font-medium opacity-70">
                          {detail}
                        </span>
                      </button>
                      {!doneOnLeft ? doneButton : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {actionError ? (
        <p
          role="alert"
          className="mb-3 rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
        >
          {actionError}
        </p>
      ) : null}

      <section aria-labelledby="chores-heading" hidden={showStarter}>
        <h2
          id="chores-heading"
          className="font-heading mb-3 text-lg font-semibold text-pine"
        >
          {t.choresTitle}
        </h2>

        {(chores ?? []).length === 0 ? (
          <div className="mb-4 rounded-2xl border border-dashed border-border bg-white/40 px-5 py-6 text-center">
            <p className="font-heading text-xl text-pine">{t.choresEmptyTitle}</p>
            <p className="mt-2 text-sm text-muted-foreground">{t.choresEmptyBody}</p>
            <button
              type="button"
              className="mt-3 text-sm font-medium text-pine underline decoration-pine/30 underline-offset-4"
              onClick={() => setStarterOpen(true)}
            >
              {t.starterReopen}
            </button>
          </div>
        ) : null}

        <form
          onSubmit={(event) => void onAdd(event)}
          className="mb-4 space-y-3 rounded-2xl border border-border/70 bg-white/50 p-3"
        >
          <div className="space-y-2">
            <Label htmlFor="chore-name">{t.addChore}</Label>
            <Input
              id="chore-name"
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              placeholder={t.chorePlaceholder}
              className="h-11 bg-white/80"
              disabled={adding}
              autoComplete="off"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="chore-interval">{t.howOften}</Label>
            <IntervalSelect
              id="chore-interval"
              value={draftInterval}
              onChange={setDraftInterval}
              disabled={adding}
            />
            {draftInterval === "custom" ? (
              <Input
                inputMode="numeric"
                value={draftCustomDays}
                onChange={(event) => setDraftCustomDays(event.target.value)}
                placeholder={t.customDaysPlaceholder}
                aria-label={t.customDays}
                className="h-11 bg-white/80"
                disabled={adding}
              />
            ) : null}
          </div>
          <div className="space-y-2">
            <Label>{t.color}</Label>
            <ColorSwatches
              value={draftColor}
              onChange={setDraftColor}
              disabled={adding}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="chore-last-done">{t.lastDone}</Label>
            <Input
              id="chore-last-done"
              type="date"
              value={draftDate}
              max={todayMax}
              onChange={(event) => setDraftDate(event.target.value)}
              className="h-11 bg-white/80"
              disabled={adding}
            />
            <p className="text-xs text-muted-foreground">{t.lastDoneHint}</p>
          </div>
          <Button type="submit" className="h-11 w-full" disabled={adding}>
            <Plus className="size-4" />
            {adding ? t.adding : t.addChore}
          </Button>
          {formError && editing === null ? (
            <p role="alert" className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg">
              {formError}
            </p>
          ) : null}
        </form>

        <ul className="space-y-1.5">
          {(chores ?? []).map((chore) => {
            const schedule = scheduleChore(chore, now);
            const busy = pendingIds.has(chore.id);
            const canAddToWeek = !(schedule.onThisWeek && !schedule.doneThisWeek);
            return (
              <li key={chore.id}>
                <div
                  className="list-entry-row flex items-center gap-2 rounded-xl border px-2.5 py-2"
                  style={aisleColorStyle(chore.color)}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => openEdit(chore)}
                    disabled={busy}
                    aria-label={
                      chore.note
                        ? `${t.editChoreAria(chore.name)}, ${chore.note}`
                        : t.editChoreAria(chore.name)
                    }
                  >
                    <span className="list-entry-name block truncate text-sm font-medium">
                      {chore.name}
                    </span>
                    {chore.note ? (
                      <span className="list-entry-note mt-0.5 line-clamp-2 block text-xs font-normal leading-snug text-muted-foreground">
                        {chore.note}
                      </span>
                    ) : null}
                    <span className="block truncate text-[11px] font-medium opacity-70">
                      {intervalLabel(t, chore.intervalDays)} · {statusLabel(t, chore, schedule)}
                    </span>
                  </button>
                  {canAddToWeek ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onInclude(chore)}
                      aria-label={t.addToWeekAria(chore.name)}
                      className="h-9 shrink-0 whitespace-nowrap rounded-lg border border-pine/30 bg-white/80 px-2.5 text-xs font-semibold text-pine disabled:opacity-60"
                    >
                      {t.addToWeek}
                    </button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="size-9 shrink-0 text-destructive hover:bg-overdue hover:text-overdue-fg"
                    disabled={busy}
                    aria-label={t.removeChoreAria(chore.name)}
                    onClick={() => setConfirmDelete(chore)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            setFormError(null);
          }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.editChore}</DialogTitle>
            <DialogDescription>{t.editChoreBody}</DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void saveEdit(event)} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="edit-chore-name">{t.name}</Label>
              <Input
                id="edit-chore-name"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                className="h-11"
                disabled={savingEdit}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor="edit-chore-note">{t.note}</Label>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {editNote.length}/{ITEM_NOTE_MAX_LENGTH}
                </span>
              </div>
              <Input
                id="edit-chore-note"
                value={editNote}
                onChange={(event) => {
                  setEditNote(event.target.value);
                  setFormError(null);
                }}
                placeholder={t.choreNotePlaceholder}
                maxLength={ITEM_NOTE_MAX_LENGTH}
                className="h-11"
                disabled={savingEdit}
                autoComplete="off"
                enterKeyHint="done"
              />
              <p className="text-xs leading-snug text-muted-foreground">
                {t.choreNoteHint}
              </p>
              {editNote.trim() ? (
                <button
                  type="button"
                  className="text-xs font-medium text-pine underline decoration-pine/30 underline-offset-4 disabled:opacity-60"
                  onClick={() => {
                    setEditNote("");
                    setFormError(null);
                  }}
                  disabled={savingEdit}
                >
                  {t.clearNote}
                </button>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-chore-interval">{t.howOften}</Label>
              <IntervalSelect
                id="edit-chore-interval"
                value={editInterval}
                onChange={setEditInterval}
                disabled={savingEdit}
              />
              {editInterval === "custom" ? (
                <Input
                  inputMode="numeric"
                  value={editCustomDays}
                  onChange={(event) => setEditCustomDays(event.target.value)}
                  placeholder={t.customDaysPlaceholder}
                  aria-label={t.customDays}
                  className="h-11"
                  disabled={savingEdit}
                />
              ) : null}
            </div>
            <div className="space-y-2">
              <Label>{t.color}</Label>
              <ColorSwatches
                value={editColor}
                onChange={setEditColor}
                disabled={savingEdit}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-chore-last-done">{t.lastDone}</Label>
              <Input
                id="edit-chore-last-done"
                type="date"
                value={editDate}
                max={todayMax}
                onChange={(event) => setEditDate(event.target.value)}
                className="h-11"
                disabled={savingEdit}
              />
              <p className="text-xs text-muted-foreground">{t.lastDoneHint}</p>
            </div>
            {formError ? (
              <p role="alert" className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg">
                {formError}
              </p>
            ) : null}
            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setEditing(null)}
                disabled={savingEdit}
              >
                {t.cancel}
              </Button>
              <Button type="submit" className="flex-1" disabled={savingEdit}>
                {savingEdit ? t.saving : t.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmDelete !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDelete(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.removeChore}</DialogTitle>
            <DialogDescription>
              {confirmDelete
                ? t.removeChoreBodyNamed(confirmDelete.name)
                : t.removeChoreBody}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setConfirmDelete(null)}
            >
              {t.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="flex-1"
              onClick={() => {
                if (confirmDelete) void onDelete(confirmDelete);
              }}
            >
              <Trash2 className="size-4" />
              {t.remove}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
