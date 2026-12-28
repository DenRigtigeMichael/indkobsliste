"use client";

import { useState } from "react";
import { aisleColorStyle } from "@/lib/aisle-colors";
import { STARTER_LISTS, copyChoreRows, starterRows } from "@/lib/chore-starters";
import { usePrefs } from "@/lib/i18n";
import { IMPORT_MAX_ROWS } from "@/lib/import-payload";
import type { ChoreCsvRow } from "@/lib/list-csv";
import { loadChores } from "@/lib/list-transfer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ChoreStarter({
  code,
  intervalLabel,
  onApply,
  onEmpty,
}: {
  code: string;
  intervalLabel: (days: number) => string;
  /** Resolves with an error message, or null on success. */
  onApply: (rows: ChoreCsvRow[]) => Promise<string | null>;
  onEmpty: () => void;
}) {
  const { t, locale } = usePrefs();
  const [choice, setChoice] = useState<string>(STARTER_LISTS[0]!.id);
  const [sourceCode, setSourceCode] = useState("");
  const [copied, setCopied] = useState<ChoreCsvRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const starter = STARTER_LISTS.find((list) => list.id === choice);
  const rows = starter ? starterRows(starter, locale) : choice === "copy" ? copied : null;

  function choose(id: string) {
    setChoice(id);
    setError(null);
  }

  async function onLoad(event: React.FormEvent) {
    event.preventDefault();
    const source = sourceCode.trim().toUpperCase();
    setError(null);
    setCopied(null);
    if (source.length < 4) {
      setError(t.joinCodeTooShort);
      return;
    }
    if (source === code.toUpperCase()) {
      setError(t.starterCopySame);
      return;
    }
    setBusy(true);
    try {
      const { chores } = await loadChores(source);
      if (chores.length === 0) setError(t.starterCopyNone);
      else setCopied(copyChoreRows(chores.slice(0, IMPORT_MAX_ROWS)));
    } catch {
      setError(t.starterCopyFailed);
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!rows?.length) return;
    setBusy(true);
    setError(null);
    const failure = await onApply(rows);
    if (failure) {
      setError(failure);
      setBusy(false);
    }
  }

  const options = [
    ...STARTER_LISTS.map((list) => ({
      id: list.id,
      title: list.title[locale],
      hint: t.starterCount(list.chores.length),
    })),
    { id: "copy", title: t.starterCopy, hint: t.starterCopyHint },
  ];

  return (
    <section
      aria-labelledby="starter-heading"
      className="rise-in mb-8 space-y-4 rounded-2xl border border-border/70 bg-white/55 p-4"
    >
      <div>
        <h2 id="starter-heading" className="font-heading text-xl font-semibold text-pine">
          {t.starterTitle}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.starterBody}</p>
      </div>

      <div role="radiogroup" aria-labelledby="starter-heading" className="space-y-2">
        {options.map((option) => {
          const active = choice === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={busy}
              onClick={() => choose(option.id)}
              className={`block w-full rounded-xl border px-3 py-2.5 text-left transition-colors disabled:opacity-60 ${
                active ? "border-pine bg-secondary/70 ring-1 ring-pine" : "border-border/70 bg-white/80"
              }`}
            >
              <span className="block text-sm font-semibold text-pine">{option.title}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{option.hint}</span>
            </button>
          );
        })}
      </div>

      {choice === "copy" ? (
        <form onSubmit={(event) => void onLoad(event)} className="flex gap-2">
          <Input
            aria-label={t.householdCode}
            value={sourceCode}
            onChange={(event) => {
              setSourceCode(event.target.value.toUpperCase());
              setCopied(null);
              setError(null);
            }}
            placeholder={t.codePlaceholder}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="h-11 bg-white/85 tracking-[0.2em]"
            disabled={busy}
          />
          <Button type="submit" variant="secondary" className="h-11" disabled={busy}>
            {t.starterCopyLoad}
          </Button>
        </form>
      ) : null}

      {rows ? (
        <ul className="space-y-1">
          {rows.map((row, index) => (
            <li
              key={index}
              className="flex items-baseline justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-sm"
              style={aisleColorStyle(row.color)}
            >
              <span className="min-w-0 truncate font-medium">{row.name}</span>
              <span className="shrink-0 text-xs opacity-75">{intervalLabel(row.intervalDays)}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg">
          {error}
        </p>
      ) : null}

      <div className="space-y-2">
        <Button
          type="button"
          className="h-11 w-full"
          disabled={busy || !rows?.length}
          onClick={() => void apply()}
        >
          {busy ? t.saving : t.starterUse}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-11 w-full flex-col gap-0 whitespace-normal py-2"
          disabled={busy}
          onClick={onEmpty}
        >
          <span>{t.starterEmpty}</span>
          <span className="text-xs font-normal text-muted-foreground">{t.starterEmptyHint}</span>
        </Button>
      </div>
    </section>
  );
}
