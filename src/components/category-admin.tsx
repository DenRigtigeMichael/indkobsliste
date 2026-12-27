"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import {
  AISLE_PALETTE,
  aisleColorStyle,
  normalizeAisleColor,
} from "@/lib/aisle-colors";
import type { AisleDef } from "@/lib/types";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  aisles: AisleDef[];
  itemCounts: Record<string, number>;
  busy: boolean;
  onCreate: (name: string, color: string) => Promise<void>;
  onUpdate: (
    id: string,
    details: { name?: string; color?: string },
  ) => Promise<void>;
  onReorder: (orderedIds: string[]) => Promise<void>;
  onDelete: (id: string, moveToAisleId?: string) => Promise<void>;
};

export function CategoryAdmin({
  aisles,
  itemCounts,
  busy,
  onCreate,
  onUpdate,
  onReorder,
  onDelete,
}: Props) {
  const t = useT();
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("default");
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AisleDef | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("default");
  const [confirmDelete, setConfirmDelete] = useState<AisleDef | null>(null);
  const [moveToId, setMoveToId] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const remainingForDelete = useMemo(
    () =>
      confirmDelete ? aisles.filter((a) => a.id !== confirmDelete.id) : [],
    [aisles, confirmDelete],
  );
  const remainingSelectItems = useMemo(
    () => remainingForDelete.map((a) => ({ value: a.id, label: a.name })),
    [remainingForDelete],
  );
  const effectiveMoveToId = remainingForDelete.some((a) => a.id === moveToId)
    ? moveToId
    : (remainingForDelete[0]?.id ?? "");
  const deleteItemCount = confirmDelete
    ? (itemCounts[confirmDelete.name] ?? 0)
    : 0;

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await onCreate(newName, newColor);
      setNewName("");
      setNewColor("default");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.createCategoryFailed,
      );
    }
  }

  async function handleSaveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setError(null);
    try {
      await onUpdate(editing.id, { name: editName, color: editColor });
      setEditing(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.saveCategoryFailed,
      );
    }
  }

  async function move(id: string, direction: "up" | "down") {
    const index = aisles.findIndex((a) => a.id === id);
    if (index < 0) return;
    const swap = direction === "up" ? index - 1 : index + 1;
    if (swap < 0 || swap >= aisles.length) return;
    const next = [...aisles];
    const tmp = next[index]!;
    next[index] = next[swap]!;
    next[swap] = tmp;
    setError(null);
    try {
      await onReorder(next.map((a) => a.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.reorderCategoriesFailed,
      );
    }
  }

  function openConfirmDelete(aisle: AisleDef) {
    const fallback = aisles.find((a) => a.id !== aisle.id);
    setConfirmDelete(aisle);
    setMoveToId(fallback?.id ?? "");
    setDeleteError(null);
  }

  async function handleConfirmDelete() {
    if (!confirmDelete || !effectiveMoveToId) return;
    setDeleteError(null);
    setError(null);
    try {
      await onDelete(confirmDelete.id, effectiveMoveToId);
      if (editing?.id === confirmDelete.id) setEditing(null);
      setConfirmDelete(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : t.deleteCategoryFailed,
      );
    }
  }

  return (
    <section
      className="mt-8 space-y-3 rounded-2xl border border-border/70 bg-white/45 p-4 backdrop-blur-sm"
      aria-labelledby="category-admin-heading"
    >
      <div>
        <h2
          id="category-admin-heading"
          className="font-heading text-lg font-semibold text-pine"
        >
          {t.categories}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.categoriesBody}</p>
      </div>

      <ul className="space-y-1.5">
        {aisles.map((aisle, index) => (
          <li key={aisle.id}>
            <div className="flex h-11 items-center gap-1.5 rounded-xl border border-border/60 bg-white/70 px-1.5">
              <button
                type="button"
                className="size-8 shrink-0 rounded-md border"
                style={aisleColorStyle(aisle.color)}
                aria-label={t.editColorFor(aisle.name)}
                disabled={busy}
                onClick={() => {
                  setEditing(aisle);
                  setEditName(aisle.name);
                  setEditColor(normalizeAisleColor(aisle.color));
                }}
              />
              <button
                type="button"
                className="min-w-0 flex-1 truncate px-1 text-left text-sm font-medium"
                disabled={busy}
                onClick={() => {
                  setEditing(aisle);
                  setEditName(aisle.name);
                  setEditColor(normalizeAisleColor(aisle.color));
                }}
              >
                {aisle.name}
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8 shrink-0"
                disabled={busy || index === 0}
                aria-label={t.moveCategoryUp(aisle.name)}
                onClick={() => void move(aisle.id, "up")}
              >
                <ChevronUp className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8 shrink-0"
                disabled={busy || index === aisles.length - 1}
                aria-label={t.moveCategoryDown(aisle.name)}
                onClick={() => void move(aisle.id, "down")}
              >
                <ChevronDown className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8 shrink-0 text-destructive hover:bg-overdue hover:text-overdue-fg"
                disabled={busy || aisles.length <= 1}
                aria-label={t.removeCategoryAria(aisle.name)}
                title={
                  aisles.length <= 1 ? t.cannotRemoveLastCategory : undefined
                }
                onClick={() => openConfirmDelete(aisle)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={handleCreate} className="space-y-2 border-t border-border/50 pt-3">
        <Label htmlFor="new-category">{t.newCategory}</Label>
        <div className="flex gap-2">
          <Input
            id="new-category"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t.categoryPlaceholder}
            className="h-10 bg-white/80"
            disabled={busy}
          />
          <Button type="submit" className="h-10 shrink-0" disabled={busy}>
            <Plus className="size-4" />
            {t.add}
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {AISLE_PALETTE.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              title={swatch.label}
              aria-label={swatch.label}
              aria-pressed={newColor === swatch.id}
              disabled={busy}
              className={`size-7 rounded-full border-2 ${
                newColor === swatch.id
                  ? "border-pine ring-2 ring-pine/30"
                  : "border-transparent"
              }`}
              style={aisleColorStyle(swatch.id)}
              onClick={() => setNewColor(swatch.id)}
            />
          ))}
        </div>
      </form>

      {error ? (
        <p
          role="alert"
          className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
        >
          {error}
        </p>
      ) : null}

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.editCategory}</DialogTitle>
            <DialogDescription>{t.editCategoryBody}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="edit-category-name">{t.name}</Label>
              <Input
                id="edit-category-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="h-11"
                disabled={busy}
              />
            </div>
            <div className="space-y-2">
              <Label>{t.color}</Label>
              <div className="flex flex-wrap gap-1.5">
                {AISLE_PALETTE.map((swatch) => (
                  <button
                    key={swatch.id}
                    type="button"
                    title={swatch.label}
                    aria-label={swatch.label}
                    aria-pressed={editColor === swatch.id}
                    disabled={busy}
                    className={`size-8 rounded-full border-2 ${
                      editColor === swatch.id
                        ? "border-pine ring-2 ring-pine/30"
                        : "border-transparent"
                    }`}
                    style={aisleColorStyle(swatch.id)}
                    onClick={() => setEditColor(swatch.id)}
                  />
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setEditing(null)}
                disabled={busy}
              >
                {t.cancel}
              </Button>
              <Button type="submit" className="flex-1" disabled={busy}>
                {t.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmDelete !== null}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setConfirmDelete(null);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.removeCategory}</DialogTitle>
            <DialogDescription>
              {confirmDelete
                ? t.removeCategoryBody(confirmDelete.name, deleteItemCount)
                : ""}
            </DialogDescription>
          </DialogHeader>

          {confirmDelete &&
          deleteItemCount > 0 &&
          remainingSelectItems.length > 0 ? (
            <div className="space-y-2">
              <Label htmlFor="delete-category-move-to">
                {t.moveItemsToCategory}
              </Label>
              <Select
                items={remainingSelectItems}
                value={effectiveMoveToId}
                disabled={busy}
                onValueChange={(value) => {
                  if (value) setMoveToId(value);
                }}
              >
                <SelectTrigger
                  id="delete-category-move-to"
                  className="h-11 w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {remainingSelectItems.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {deleteError ? (
            <p
              role="alert"
              className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
            >
              {deleteError}
            </p>
          ) : null}

          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              disabled={busy}
              onClick={() => {
                setConfirmDelete(null);
                setDeleteError(null);
              }}
            >
              {t.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="flex-1"
              disabled={busy || !effectiveMoveToId}
              onClick={() => void handleConfirmDelete()}
            >
              <Trash2 className="size-4" />
              {t.remove}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
