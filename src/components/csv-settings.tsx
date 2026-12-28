"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { AISLE_PALETTE } from "@/lib/aisle-colors";
import { useT } from "@/lib/i18n";
import { CSV_COLUMNS, CSV_MAX_BYTES, LIST_KINDS, type ListKind } from "@/lib/list-csv";
import { applyImport, exportListCsv, planImport, type ImportPlan } from "@/lib/list-transfer";
import { Button } from "@/components/ui/button";

const MAX_SHOWN_ISSUES = 6;

function download(filename: string, csv: string) {
  // BOM so spreadsheet apps read æ, ø and å as UTF-8.
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function CsvSettings({ code }: { code: string }) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const kindRef = useRef<ListKind>("places");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<{ file: string; plan: ImportPlan } | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (plan || status || error) {
      feedbackRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [plan, status, error]);

  const labels: Record<ListKind, string> = {
    places: t.openWhereList,
    items: t.openGroceries,
    chores: t.openHousehold,
  };
  const formats: Record<ListKind, string> = {
    places: t.csvFormatPlaces,
    items: t.csvFormatItems,
    chores: t.csvFormatChores,
  };

  function reset() {
    setStatus(null);
    setError(null);
    setPlan(null);
  }

  async function onExport(kind: ListKind) {
    reset();
    setBusy(true);
    try {
      const { csv, count } = await exportListCsv(code, kind);
      const slug = labels[kind].toLowerCase().replace(/\s+/g, "-");
      download(`${slug}-${new Date().toISOString().slice(0, 10)}.csv`, csv);
      setStatus(t.csvExported(count));
    } catch {
      setError(t.csvExportFailed);
    } finally {
      setBusy(false);
    }
  }

  function pickFile(kind: ListKind) {
    reset();
    kindRef.current = kind;
    inputRef.current?.click();
  }

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > CSV_MAX_BYTES) {
      setError(t.csvFileTooLarge);
      return;
    }
    setBusy(true);
    try {
      const next = await planImport(code, kindRef.current, await file.text(), t.csvFallbackCategory);
      setPlan({ file: file.name, plan: next });
    } catch {
      setError(t.csvImportFailed);
    } finally {
      setBusy(false);
    }
  }

  async function onConfirm() {
    if (!plan?.plan.ok || !plan.plan.payload) return;
    setBusy(true);
    try {
      const added = await applyImport(code, plan.plan.payload);
      setPlan(null);
      setStatus(t.csvImported(added));
    } catch {
      setPlan(null);
      setError(t.csvImportFailed);
    } finally {
      setBusy(false);
    }
  }

  const current = plan?.plan;

  return (
    <fieldset className="min-w-0 space-y-3 border-t border-border/50 pt-4">
      <legend className="text-sm font-medium">{t.csvTitle}</legend>
      <p className="text-xs leading-relaxed text-muted-foreground">{t.csvHint}</p>

      <ul className="space-y-2">
        {LIST_KINDS.map((kind) => (
          <li key={kind} className="space-y-1.5 rounded-xl border border-border/60 bg-white/50 p-2.5">
            <p className="text-sm font-medium text-pine">{labels[kind]}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10"
                disabled={busy}
                aria-label={t.csvExportAria(labels[kind])}
                onClick={() => void onExport(kind)}
              >
                <Download className="size-4" aria-hidden />
                {t.csvExport}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-10"
                disabled={busy}
                aria-label={t.csvImportAria(labels[kind])}
                onClick={() => pickFile(kind)}
              >
                <Upload className="size-4" aria-hidden />
                {t.csvImport}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv,text/plain"
        className="hidden"
        data-csv-input
        onChange={(event) => void onFile(event)}
      />

      <div ref={feedbackRef} className="scroll-mb-4 space-y-3 empty:hidden">
        {busy ? (
          <p role="status" className="text-xs text-muted-foreground">
            {t.csvWorking}
          </p>
        ) : null}
        {status ? (
          <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-xs font-medium text-pine">
            {status}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-lg bg-overdue px-3 py-2 text-xs text-overdue-fg">
            {error}
          </p>
        ) : null}

        {plan && current?.ok ? (
          <div className="space-y-2 rounded-xl border border-pine/30 bg-white/80 p-3 text-xs">
            <p className="break-all text-sm font-medium text-pine">{t.csvPreviewTitle(plan.file)}</p>
            {current.added > 0 ? (
              <>
                <p>{t.csvPreviewAdd(current.added)}</p>
                {current.skipped > 0 ? <p>{t.csvPreviewSkip(current.skipped)}</p> : null}
                {current.newCategories.length > 0 ? (
                  <p>{t.csvPreviewCategories(current.newCategories.join(", "))}</p>
                ) : null}
              </>
            ) : (
              <p>{t.csvNothingToAdd}</p>
            )}
            <div className="flex gap-2">
              <Button type="button" variant="secondary" className="h-10 flex-1" disabled={busy} onClick={reset}>
                {t.cancel}
              </Button>
              {current.added > 0 ? (
                <Button type="button" className="h-10 flex-1" disabled={busy} onClick={() => void onConfirm()}>
                  {t.csvConfirm}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {current && !current.ok ? (
          <div role="alert" className="space-y-1 rounded-lg bg-overdue px-3 py-2 text-xs text-overdue-fg">
            <p className="font-medium">{t.csvIssuesTitle}</p>
            <ul className="list-disc space-y-0.5 pl-4">
              {current.issues.slice(0, MAX_SHOWN_ISSUES).map((issue, i) => (
                <li key={i} className="break-words">
                  {issue.line ? t.csvLine(issue.line) : ""}
                  {t.csvIssue(issue)}
                </li>
              ))}
            </ul>
            {current.issues.length > MAX_SHOWN_ISSUES ? (
              <p>{t.csvMoreIssues(current.issues.length - MAX_SHOWN_ISSUES)}</p>
            ) : null}
            {current.aisles && current.issues.some((i) => i.code === "unknownCategory") ? (
              <p>{t.csvValidCategories(current.aisles.join(", "))}</p>
            ) : null}
          </div>
        ) : null}
      </div>

      <details className="rounded-xl border border-border/60 bg-secondary/40 px-3 py-2 text-xs">
        <summary className="cursor-pointer py-1 font-medium text-pine">{t.csvFormatTitle}</summary>
        <div className="mt-2 space-y-3 leading-relaxed text-muted-foreground">
          <p>{t.csvFormatIntro}</p>
          {LIST_KINDS.map((kind) => (
            <div key={kind} className="space-y-1">
              <p className="font-medium text-pine">{labels[kind]}</p>
              <code className="block break-all rounded bg-white/80 px-2 py-1 font-mono text-[11px] text-foreground">
                {CSV_COLUMNS[kind].join(",")}
              </code>
              <p>{formats[kind]}</p>
            </div>
          ))}
          <p>
            {t.csvColors}:{" "}
            <span className="font-mono text-[11px]">{AISLE_PALETTE.map((c) => c.id).join(", ")}</span>
          </p>
        </div>
      </details>
    </fieldset>
  );
}
