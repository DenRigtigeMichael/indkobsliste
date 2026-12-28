"use client";

import { useMemo, useRef } from "react";
import { CalendarDays, X } from "lucide-react";
import { isoWeekNumber } from "@/lib/chores";
import { usePrefs } from "@/lib/i18n";
import { ALL_WEEKS, formatWeeks, monthOfWeek, setWeekRange, toggleWeek } from "@/lib/weeks";
import { Label } from "@/components/ui/label";

type Drag = {
  pointerId: number;
  start: number;
  current: number;
  marked: boolean;
  base: number[];
};

function weekAt(x: number, y: number, root: HTMLElement): number | null {
  const target = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-week]");
  if (!target || !root.contains(target)) return null;
  return Number(target.dataset.week);
}

export function WeekMatrix({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: number[];
  onChange: (weeks: number[]) => void;
  disabled?: boolean;
}) {
  const { t, locale } = usePrefs();
  const dragRef = useRef<Drag | null>(null);
  const selected = useMemo(() => new Set(value), [value]);

  const { months, currentWeek } = useMemo(() => {
    const now = new Date();
    const format = new Intl.DateTimeFormat(locale === "da" ? "da-DK" : "en-GB", {
      month: "long",
    });
    const names = Array.from({ length: 12 }, (_, m) => format.format(new Date(2026, m, 1)));
    return {
      months: ALL_WEEKS.map((week) => names[monthOfWeek(week, now.getFullYear())]!),
      currentWeek: isoWeekNumber(now),
    };
  }, [locale]);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-week]");
    if (!target) return;
    const week = Number(target.dataset.week);
    event.preventDefault();
    target.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    const marked = !selected.has(week);
    dragRef.current = { pointerId: event.pointerId, start: week, current: week, marked, base: value };
    onChange(setWeekRange(value, week, week, marked));
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const week = weekAt(event.clientX, event.clientY, event.currentTarget);
    if (week == null || week === drag.current) return;
    drag.current = week;
    onChange(setWeekRange(drag.base, drag.start, week, drag.marked));
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }

  return (
    <div className="space-y-2 rounded-xl border border-border/60 bg-secondary/25 p-3">
      <div className="flex items-center justify-between gap-2">
        <Label id={`${id}-label`}>{t.weeksLabel}</Label>
        {value.length > 0 ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground disabled:opacity-60"
            onClick={() => onChange([])}
            disabled={disabled}
          >
            <X className="size-3.5" />
            {t.weeksClear}
          </button>
        ) : null}
      </div>
      <p className="text-xs leading-snug text-muted-foreground">{t.weeksHint}</p>

      <div
        role="group"
        aria-labelledby={`${id}-label`}
        data-week-matrix
        className="grid touch-none select-none grid-cols-9 gap-1"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        {ALL_WEEKS.map((week) => {
          const on = selected.has(week);
          const label = t.weeksCell(week, months[week - 1]!);
          return (
            <button
              key={week}
              type="button"
              data-week={week}
              aria-pressed={on}
              aria-label={label}
              title={label}
              disabled={disabled}
              onClick={(event) => {
                // Pointer input is handled above; detail 0 is keyboard or assistive tech.
                if (event.detail === 0) onChange(toggleWeek(value, week));
              }}
              className={`h-8 rounded-md border text-xs font-medium tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-1 disabled:opacity-60 ${
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border/70 bg-white/85 text-foreground"
              } ${week === currentWeek ? "underline decoration-2 underline-offset-2" : ""}`}
            >
              {week}
            </button>
          );
        })}
      </div>

      <p className="text-xs font-medium text-pine" aria-live="polite">
        {value.length > 0
          ? `${t.weeksSummary(formatWeeks(value))} · ${t.weeksCount(value.length)}`
          : t.weeksNone}
      </p>
    </div>
  );
}

export function WeekSummary({ weeks }: { weeks: number[] }) {
  const { t } = usePrefs();
  if (weeks.length === 0) return null;
  const selected = new Set(weeks);
  const now = selected.has(isoWeekNumber(new Date()));
  return (
    <span className="mt-1 block text-[11px] font-medium leading-tight">
      <span className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
        <CalendarDays className="size-3 shrink-0" aria-hidden />
        <span>{t.weeksSummary(formatWeeks(weeks))}</span>
        {now ? (
          <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
            {t.weeksNow}
          </span>
        ) : null}
      </span>
      <span aria-hidden className="relative mt-1 block h-1.5 overflow-hidden rounded-full bg-white/70">
        {weeks.map((week) => (
          <span
            key={week}
            className="absolute inset-y-0 bg-primary"
            style={{ left: `${((week - 1) / 53) * 100}%`, width: `${100 / 53 + 0.2}%` }}
          />
        ))}
      </span>
    </span>
  );
}
