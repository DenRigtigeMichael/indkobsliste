"use client";

import { ChevronRight, Plus } from "lucide-react";
import { aisleItemCounts } from "@/lib/aisle-collapse";
import { aisleColorStyle, normalizeAisleColor } from "@/lib/aisle-colors";
import { useT } from "@/lib/i18n";
import type { Item } from "@/lib/types";
import { AisleSortableList } from "@/components/aisle-sortable-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function domId(aisle: string, part: string) {
  return `aisle-${part}-${encodeURIComponent(aisle)}`;
}

type Props = {
  aisle: string;
  color: string;
  items: Item[];
  open: boolean;
  dragging: boolean;
  draft: string;
  adding: boolean;
  error: string | null;
  pendingIds: Set<string>;
  onToggleOpen: () => void;
  onDraftChange: (value: string) => void;
  onAdd: (event: React.FormEvent) => void;
  onReorder: (aisle: string, orderedIds: string[]) => Promise<void>;
  onToggleItem: (item: Item, checked: boolean) => void;
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
  onDraggingChange: (dragging: boolean) => void;
};

export function AisleSection({
  aisle,
  color,
  items,
  open,
  dragging,
  draft,
  adding,
  error,
  pendingIds,
  onToggleOpen,
  onDraftChange,
  onAdd,
  onReorder,
  onToggleItem,
  onEdit,
  onDelete,
  onDraggingChange,
}: Props) {
  const t = useT();
  const counts = aisleItemCounts(items);
  const headingId = domId(aisle, "heading");
  const panelId = domId(aisle, "panel");
  const inputId = domId(aisle, "add");
  const colorId = normalizeAisleColor(color);
  const summary = [
    open ? t.collapseCategory(aisle) : t.expandCategory(aisle),
    t.categoryItemCount(counts.total),
    counts.onToday > 0 ? t.categoryOnToday(counts.onToday) : null,
  ]
    .filter((part): part is string => Boolean(part))
    .join(", ");

  return (
    <section>
      <h2 id={headingId} className="font-heading text-lg font-semibold">
        <button
          type="button"
          className="flex min-h-12 w-full touch-manipulation items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-[filter] duration-150 hover:brightness-[0.98] active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
          style={aisleColorStyle(color)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={summary}
          onClick={() => {
            if (!dragging) onToggleOpen();
          }}
        >
          <ChevronRight
            aria-hidden
            className={`size-5 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${
              open ? "rotate-90" : ""
            }`}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate leading-tight">{aisle}</span>
            {counts.onToday > 0 ? (
              <span className="mt-0.5 block text-xs font-medium leading-none opacity-80">
                {t.categoryOnToday(counts.onToday)}
              </span>
            ) : null}
          </span>
          <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-xs font-semibold tabular-nums">
            {t.categoryItemCount(counts.total)}
          </span>
        </button>
      </h2>

      {open ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={headingId}
          className="aisle-reveal mt-1.5 space-y-2 border-l-2 py-1 pl-3"
          style={{ borderColor: `var(--aisle-${colorId}-border)` }}
        >
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground/80">{t.noItems}</p>
          ) : (
            <AisleSortableList
              aisle={aisle}
              items={items}
              pendingIds={pendingIds}
              onReorder={onReorder}
              onToggle={onToggleItem}
              onEdit={onEdit}
              onDelete={onDelete}
              onDraggingChange={onDraggingChange}
            />
          )}

          <form onSubmit={onAdd} className="flex items-center gap-2">
            <Label htmlFor={inputId} className="sr-only">
              {t.addToCategory(aisle)}
            </Label>
            <Input
              id={inputId}
              placeholder={t.itemPlaceholder}
              value={draft}
              onChange={(event) => onDraftChange(event.target.value)}
              className="h-11 flex-1 bg-white/80"
              disabled={adding}
              autoComplete="off"
            />
            <Button
              type="submit"
              className="h-11 shrink-0 px-3"
              disabled={adding}
              aria-label={t.addToCategory(aisle)}
            >
              <Plus className="size-4" />
              {adding ? t.adding : t.add}
            </Button>
          </form>

          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
            >
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
