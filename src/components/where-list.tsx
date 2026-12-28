"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  AISLE_PALETTE,
  aisleColorStyle,
  normalizeAisleColor,
} from "@/lib/aisle-colors";
import {
  addPlaceApi,
  createPlaceCategoryApi,
  deletePlaceApi,
  deletePlaceCategoryApi,
  fetchPlaces,
  reorderPlaceCategoriesApi,
  updatePlaceApi,
  updatePlaceCategoryApi,
} from "@/lib/api-client";
import { isoWeekNumber } from "@/lib/chores";
import { deriveHouseholdKey } from "@/lib/crypto-client";
import {
  hydratePlaces,
  sealPlaceCategoryName,
  sealPlaceLocation,
  sealPlaceName,
  sealPlaceNote,
  sealPlaceWeeks,
} from "@/lib/crypto-sync";
import { usePrefs, useT, type Messages } from "@/lib/i18n";
import { clearLastHousehold, setLastHousehold } from "@/lib/last-household";
import {
  PLACE_CATEGORY_NAME_MAX_LENGTH,
  PLACE_NAME_MAX_LENGTH,
  PLACE_NOTE_MAX_LENGTH,
  appleMapsUrl,
  formatCoordinates,
  formatSavedDate,
  googleMapsUrl,
  parseCoordinatesInput,
  preferredMapsUrl,
  type Place,
  type PlaceCategory,
  type PlaceCoordinates,
  type PlaceList,
} from "@/lib/places";
import { whereListUrl } from "@/lib/site-url";
import { placesForWeek } from "@/lib/weeks";
import { SettingsGear } from "@/components/settings-dialog";
import { WeekMatrix, WeekSummary } from "@/components/week-matrix";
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

function geolocationErrorMessage(code: number, t: Messages): string {
  switch (code) {
    case 1:
      return t.whereGeoDenied;
    case 2:
      return t.whereGeoUnavailable;
    case 3:
      return t.whereGeoTimeout;
    default:
      return t.whereGeoUnavailable;
  }
}

type LocationFieldProps = {
  idPrefix: string;
  coords: PlaceCoordinates | null;
  manualInput: string;
  manualOpen: boolean;
  locating: boolean;
  geoError: string | null;
  disabled?: boolean;
  onLocate: () => void;
  onClearCoords: () => void;
  onManualToggle: () => void;
  onManualInputChange: (value: string) => void;
  onApplyManual: () => void;
};

function LocationField({
  idPrefix,
  coords,
  manualInput,
  manualOpen,
  locating,
  geoError,
  disabled,
  onLocate,
  onClearCoords,
  onManualToggle,
  onManualInputChange,
  onApplyManual,
}: LocationFieldProps) {
  const t = useT();
  const manualId = `${idPrefix}-manual-coords`;

  return (
    <div className="space-y-2 rounded-xl border border-border/60 bg-secondary/25 p-3">
      <div className="flex items-center justify-between gap-2">
        <Label>{t.whereLocationLabel}</Label>
        {coords ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground disabled:opacity-60"
            onClick={onClearCoords}
            disabled={disabled || locating}
          >
            <X className="size-3.5" />
            {t.whereClearLocation}
          </button>
        ) : null}
      </div>

      {coords ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-pine/25 bg-white/80 px-2.5 py-2 text-xs text-pine">
          <MapPin className="size-4 shrink-0" aria-hidden />
          <span className="font-mono font-medium">
            {formatCoordinates(coords)}
          </span>
          {coords.accuracy != null ? (
            <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-secondary-foreground">
              {t.whereAccuracy(coords.accuracy)}
            </span>
          ) : null}
        </div>
      ) : null}

      <Button
        type="button"
        variant={coords ? "outline" : "default"}
        className="h-11 w-full"
        disabled={disabled || locating}
        onClick={onLocate}
      >
        {locating ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t.whereLocating}
          </>
        ) : (
          <>
            <LocateFixed className="size-4" aria-hidden />
            {coords ? t.whereUpdateLocation : t.whereUseMyLocation}
          </>
        )}
      </Button>

      {geoError ? (
        <p
          role="alert"
          className="rounded-lg bg-overdue px-3 py-2 text-xs leading-relaxed text-overdue-fg"
        >
          {geoError}
        </p>
      ) : null}

      <div>
        <button
          type="button"
          className="text-xs font-medium text-pine underline decoration-pine/30 underline-offset-4"
          onClick={onManualToggle}
          disabled={disabled}
        >
          {manualOpen ? t.whereManualHide : t.whereManualToggle}
        </button>

        {manualOpen ? (
          <div className="mt-2 space-y-2">
            <Label htmlFor={manualId} className="text-xs text-muted-foreground">
              {t.whereManualLabel}
            </Label>
            <div className="flex gap-2">
              <Input
                id={manualId}
                value={manualInput}
                onChange={(event) => onManualInputChange(event.target.value)}
                placeholder={t.whereManualPlaceholder}
                className="h-10 bg-white/85 font-mono text-xs"
                disabled={disabled}
                autoComplete="off"
              />
              <Button
                type="button"
                variant="secondary"
                className="h-10 shrink-0 px-3 text-xs"
                disabled={disabled || !manualInput.trim()}
                onClick={onApplyManual}
              >
                {t.whereApplyCoords}
              </Button>
            </div>
            <p className="text-[11px] leading-snug text-muted-foreground">
              {t.whereManualHint}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function WhereList({ code }: { code: string }) {
  const t = useT();
  const { locale, handedness } = usePrefs();
  const actionOnLeft = handedness === "left";

  const [categories, setCategories] = useState<PlaceCategory[] | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(
    () => new Set(),
  );

  // New category form state
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryColor, setNewCategoryColor] = useState("gront");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Edit / delete category dialogs
  const [editingCategory, setEditingCategory] = useState<PlaceCategory | null>(
    null,
  );
  const [editCategoryName, setEditCategoryName] = useState("");
  const [editCategoryColor, setEditCategoryColor] = useState("gront");
  const [editCategoryError, setEditCategoryError] = useState<string | null>(
    null,
  );
  const [confirmDeleteCategory, setConfirmDeleteCategory] =
    useState<PlaceCategory | null>(null);

  // Add place dialog state
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftCategoryId, setDraftCategoryId] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const [draftWeeks, setDraftWeeks] = useState<number[]>([]);
  const [draftCoords, setDraftCoords] = useState<PlaceCoordinates | null>(null);
  const [draftManualInput, setDraftManualInput] = useState("");
  const [draftManualOpen, setDraftManualOpen] = useState(false);
  const [draftLocating, setDraftLocating] = useState(false);
  const [draftGeoError, setDraftGeoError] = useState<string | null>(null);
  const [draftFormError, setDraftFormError] = useState<string | null>(null);
  const [addingPlace, setAddingPlace] = useState(false);

  // Edit place dialog state
  const [editingPlace, setEditingPlace] = useState<Place | null>(null);
  const [editPlaceName, setEditPlaceName] = useState("");
  const [editPlaceCategoryId, setEditPlaceCategoryId] = useState("");
  const [editPlaceNote, setEditPlaceNote] = useState("");
  const [editPlaceWeeks, setEditPlaceWeeks] = useState<number[]>([]);
  const [editPlaceWeeksDirty, setEditPlaceWeeksDirty] = useState(false);
  const [editPlaceCoords, setEditPlaceCoords] =
    useState<PlaceCoordinates | null>(null);
  const [editPlaceCoordsDirty, setEditPlaceCoordsDirty] = useState(false);
  const [editManualInput, setEditManualInput] = useState("");
  const [editManualOpen, setEditManualOpen] = useState(false);
  const [editLocating, setEditLocating] = useState(false);
  const [editGeoError, setEditGeoError] = useState<string | null>(null);
  const [editFormError, setEditFormError] = useState<string | null>(null);
  const [savingPlace, setSavingPlace] = useState(false);
  const [coordsCopied, setCoordsCopied] = useState(false);

  // Delete place confirmation
  const [confirmDeletePlace, setConfirmDeletePlace] = useState<Place | null>(
    null,
  );

  const cryptoKeyRef = useRef<CryptoKey | null>(null);
  const pausePollRef = useRef(false);

  const applyList = useCallback(
    async (list: PlaceList) => {
      const key =
        cryptoKeyRef.current ??
        (await deriveHouseholdKey(code, list.cryptoSalt));
      cryptoKeyRef.current = key;
      const opened = await hydratePlaces(list, key);
      setCategories(opened.categories);
      setPlaces(opened.places);
    },
    [code],
  );

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      try {
        const list = await fetchPlaces(code);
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
          const list = await fetchPlaces(code);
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
          const list = await fetchPlaces(code);
          if (!alive || pausePollRef.current) return;
          await applyList(list);
        } catch {
          // Keep current state on transient network hiccups.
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

  const categoryList = useMemo(() => categories ?? [], [categories]);

  const placesByCategory = useMemo(() => {
    const map = new Map<string, Place[]>();
    for (const category of categoryList) {
      map.set(category.id, []);
    }
    for (const place of places) {
      const bucket = map.get(place.categoryId);
      if (bucket) {
        bucket.push(place);
      }
    }
    return map;
  }, [categoryList, places]);

  const categorySelectItems = useMemo(
    () => categoryList.map((cat) => ({ value: cat.id, label: cat.name })),
    [categoryList],
  );

  function markPending(id: string, on: boolean) {
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleCategory(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function requestGpsLocation(mode: "add" | "edit") {
    const setLocating = mode === "add" ? setDraftLocating : setEditLocating;
    const setGeoError = mode === "add" ? setDraftGeoError : setEditGeoError;
    const setCoords = mode === "add" ? setDraftCoords : setEditPlaceCoords;
    const setManualOpen =
      mode === "add" ? setDraftManualOpen : setEditManualOpen;
    const setManualInput =
      mode === "add" ? setDraftManualInput : setEditManualInput;

    setGeoError(null);

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoError(t.whereGeoUnsupported);
      setManualOpen(true);
      return;
    }

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setGeoError(t.whereGeoInsecure);
      setManualOpen(true);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextCoords: PlaceCoordinates = {
          lat: Math.round(position.coords.latitude * 1_000_000) / 1_000_000,
          lng: Math.round(position.coords.longitude * 1_000_000) / 1_000_000,
          accuracy: Number.isFinite(position.coords.accuracy)
            ? Math.round(position.coords.accuracy)
            : null,
        };
        setCoords(nextCoords);
        setManualInput(formatCoordinates(nextCoords));
        if (mode === "edit") setEditPlaceCoordsDirty(true);
        setLocating(false);
      },
      (geoErr) => {
        setGeoError(geolocationErrorMessage(geoErr.code, t));
        setManualOpen(true);
        setLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15_000,
        maximumAge: 0,
      },
    );
  }

  function openAddPlace(preselectedCategoryId?: string) {
    const fallbackId = preselectedCategoryId ?? categoryList[0]?.id ?? "";
    setDraftName("");
    setDraftCategoryId(fallbackId);
    setDraftNote("");
    setDraftWeeks([]);
    setDraftCoords(null);
    setDraftManualInput("");
    setDraftManualOpen(false);
    setDraftLocating(false);
    setDraftGeoError(null);
    setDraftFormError(null);
    setAddDialogOpen(true);
  }

  function applyDraftManualCoords() {
    setDraftGeoError(null);
    const parsed = parseCoordinatesInput(draftManualInput);
    if (!parsed) {
      setDraftGeoError(t.whereInvalidCoords);
      return;
    }
    setDraftCoords(parsed);
    setDraftManualInput(formatCoordinates(parsed));
  }

  async function onCreatePlace(event: React.FormEvent) {
    event.preventDefault();
    if (addingPlace) return;
    setDraftFormError(null);
    setDraftGeoError(null);

    const name = draftName.trim();
    if (!name) {
      setDraftFormError(t.whereNeedPlaceName);
      return;
    }
    if (name.length > PLACE_NAME_MAX_LENGTH) {
      setDraftFormError(t.whereNameTooLong(PLACE_NAME_MAX_LENGTH));
      return;
    }
    if (!draftCategoryId) {
      setDraftFormError(t.whereNeedCategory);
      return;
    }
    if (draftNote.length > PLACE_NOTE_MAX_LENGTH) {
      setDraftFormError(t.noteTooLong(PLACE_NOTE_MAX_LENGTH));
      return;
    }

    let finalCoords = draftCoords;
    if (draftManualOpen && draftManualInput.trim()) {
      const parsed = parseCoordinatesInput(draftManualInput);
      if (!parsed) {
        setDraftGeoError(t.whereInvalidCoords);
        return;
      }
      // Keep GPS accuracy if the manual field still matches the GPS coordinates.
      if (
        !finalCoords ||
        formatCoordinates(finalCoords) !== formatCoordinates(parsed)
      ) {
        finalCoords = parsed;
      }
    }

    const key = cryptoKeyRef.current;
    if (!key) {
      setDraftFormError(t.wherePlaceAddFailed);
      return;
    }

    pausePollRef.current = true;
    setAddingPlace(true);
    try {
      const [sealedName, sealedNote, sealedLocation, sealedWeeks] = await Promise.all([
        sealPlaceName(name, key),
        sealPlaceNote(draftNote, key),
        sealPlaceLocation(finalCoords, key),
        sealPlaceWeeks(draftWeeks, key),
      ]);
      const list = await addPlaceApi(code, {
        categoryId: draftCategoryId,
        name: sealedName,
        note: sealedNote,
        location: sealedLocation,
        weeks: sealedWeeks,
      });
      await applyList(list);
      setCollapsedIds((prev) => {
        if (!prev.has(draftCategoryId)) return prev;
        const next = new Set(prev);
        next.delete(draftCategoryId);
        return next;
      });
      setAddDialogOpen(false);
    } catch (err) {
      setDraftFormError(
        err instanceof Error ? err.message : t.wherePlaceAddFailed,
      );
    } finally {
      setAddingPlace(false);
      pausePollRef.current = false;
    }
  }

  function openEditPlace(place: Place) {
    setEditingPlace(place);
    setEditPlaceName(place.name);
    setEditPlaceCategoryId(place.categoryId);
    setEditPlaceNote(place.note);
    setEditPlaceWeeks(place.availableWeeks ?? []);
    setEditPlaceWeeksDirty(false);
    setEditPlaceCoords(place.coords ?? null);
    setEditPlaceCoordsDirty(false);
    setEditManualInput(place.coords ? formatCoordinates(place.coords) : "");
    setEditManualOpen(false);
    setEditLocating(false);
    setEditGeoError(null);
    setEditFormError(null);
    setCoordsCopied(false);
  }

  function applyEditManualCoords() {
    setEditGeoError(null);
    const parsed = parseCoordinatesInput(editManualInput);
    if (!parsed) {
      setEditGeoError(t.whereInvalidCoords);
      return;
    }
    setEditPlaceCoords(parsed);
    setEditManualInput(formatCoordinates(parsed));
    setEditPlaceCoordsDirty(true);
  }

  async function onSaveEditPlace(event: React.FormEvent) {
    event.preventDefault();
    if (!editingPlace || savingPlace) return;
    setEditFormError(null);
    setEditGeoError(null);

    const name = editPlaceName.trim();
    if (!name) {
      setEditFormError(t.whereNeedPlaceName);
      return;
    }
    if (name.length > PLACE_NAME_MAX_LENGTH) {
      setEditFormError(t.whereNameTooLong(PLACE_NAME_MAX_LENGTH));
      return;
    }
    if (!editPlaceCategoryId) {
      setEditFormError(t.whereNeedCategory);
      return;
    }
    if (editPlaceNote.length > PLACE_NOTE_MAX_LENGTH) {
      setEditFormError(t.noteTooLong(PLACE_NOTE_MAX_LENGTH));
      return;
    }

    let finalCoords = editPlaceCoords;
    let locationChanged = editPlaceCoordsDirty;
    if (editManualOpen && editManualInput.trim()) {
      const parsed = parseCoordinatesInput(editManualInput);
      if (!parsed) {
        setEditGeoError(t.whereInvalidCoords);
        return;
      }
      if (
        !finalCoords ||
        formatCoordinates(finalCoords) !== formatCoordinates(parsed)
      ) {
        finalCoords = parsed;
        locationChanged = true;
      }
    }

    const key = cryptoKeyRef.current;
    if (!key) {
      setEditFormError(t.wherePlaceUpdateFailed);
      return;
    }

    pausePollRef.current = true;
    setSavingPlace(true);
    try {
      const [sealedName, sealedNote, sealedLocation, sealedWeeks] = await Promise.all([
        sealPlaceName(name, key),
        sealPlaceNote(editPlaceNote, key),
        locationChanged
          ? sealPlaceLocation(finalCoords, key)
          : Promise.resolve(undefined),
        editPlaceWeeksDirty
          ? sealPlaceWeeks(editPlaceWeeks, key)
          : Promise.resolve(undefined),
      ]);
      const list = await updatePlaceApi(code, editingPlace.id, {
        categoryId: editPlaceCategoryId,
        name: sealedName,
        note: sealedNote,
        ...(sealedLocation !== undefined ? { location: sealedLocation } : {}),
        ...(sealedWeeks !== undefined ? { weeks: sealedWeeks } : {}),
      });
      await applyList(list);
      setEditingPlace(null);
    } catch (err) {
      setEditFormError(
        err instanceof Error ? err.message : t.wherePlaceUpdateFailed,
      );
    } finally {
      setSavingPlace(false);
      pausePollRef.current = false;
    }
  }

  async function onDeletePlace(place: Place) {
    setActionError(null);
    pausePollRef.current = true;
    markPending(place.id, true);
    try {
      const list = await deletePlaceApi(code, place.id);
      await applyList(list);
      setConfirmDeletePlace(null);
      if (editingPlace?.id === place.id) setEditingPlace(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : t.wherePlaceDeleteFailed,
      );
    } finally {
      markPending(place.id, false);
      pausePollRef.current = false;
    }
  }

  async function onCreateCategory(event: React.FormEvent) {
    event.preventDefault();
    if (categoryBusy) return;
    setCategoryError(null);
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryError(t.whereNeedCategoryName);
      return;
    }
    if (trimmed.length > PLACE_CATEGORY_NAME_MAX_LENGTH) {
      setCategoryError(t.whereCategoryTooLong(PLACE_CATEGORY_NAME_MAX_LENGTH));
      return;
    }
    if (
      categoryList.some(
        (cat) => cat.name.toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      setCategoryError(t.whereDuplicateCategory);
      return;
    }
    const key = cryptoKeyRef.current;
    if (!key) {
      setCategoryError(t.whereCategoryCreateFailed);
      return;
    }

    pausePollRef.current = true;
    setCategoryBusy(true);
    try {
      const sealedName = await sealPlaceCategoryName(trimmed, key);
      const list = await createPlaceCategoryApi(code, {
        name: sealedName,
        color: newCategoryColor,
      });
      await applyList(list);
      setNewCategoryName("");
      setNewCategoryColor("gront");
    } catch (err) {
      setCategoryError(
        err instanceof Error ? err.message : t.whereCategoryCreateFailed,
      );
    } finally {
      setCategoryBusy(false);
      pausePollRef.current = false;
    }
  }

  function openEditCategory(category: PlaceCategory) {
    setEditingCategory(category);
    setEditCategoryName(category.name);
    setEditCategoryColor(normalizeAisleColor(category.color));
    setEditCategoryError(null);
  }

  async function onSaveEditCategory(event: React.FormEvent) {
    event.preventDefault();
    if (!editingCategory || categoryBusy) return;
    setEditCategoryError(null);
    const trimmed = editCategoryName.trim();
    if (!trimmed) {
      setEditCategoryError(t.whereNeedCategoryName);
      return;
    }
    if (trimmed.length > PLACE_CATEGORY_NAME_MAX_LENGTH) {
      setEditCategoryError(
        t.whereCategoryTooLong(PLACE_CATEGORY_NAME_MAX_LENGTH),
      );
      return;
    }
    if (
      categoryList.some(
        (cat) =>
          cat.id !== editingCategory.id &&
          cat.name.toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      setEditCategoryError(t.whereDuplicateCategory);
      return;
    }
    const key = cryptoKeyRef.current;
    if (!key) {
      setEditCategoryError(t.whereCategoryUpdateFailed);
      return;
    }

    pausePollRef.current = true;
    setCategoryBusy(true);
    try {
      const sealedName = await sealPlaceCategoryName(trimmed, key);
      const list = await updatePlaceCategoryApi(code, editingCategory.id, {
        name: sealedName,
        color: editCategoryColor,
      });
      await applyList(list);
      setEditingCategory(null);
    } catch (err) {
      setEditCategoryError(
        err instanceof Error ? err.message : t.whereCategoryUpdateFailed,
      );
    } finally {
      setCategoryBusy(false);
      pausePollRef.current = false;
    }
  }

  async function onMoveCategory(id: string, direction: "up" | "down") {
    const index = categoryList.findIndex((cat) => cat.id === id);
    if (index < 0) return;
    const swap = direction === "up" ? index - 1 : index + 1;
    if (swap < 0 || swap >= categoryList.length) return;
    const next = [...categoryList];
    const tmp = next[index]!;
    next[index] = next[swap]!;
    next[swap] = tmp;

    setCategoryError(null);
    pausePollRef.current = true;
    setCategoryBusy(true);
    try {
      const list = await reorderPlaceCategoriesApi(
        code,
        next.map((cat) => cat.id),
      );
      await applyList(list);
    } catch (err) {
      setCategoryError(
        err instanceof Error ? err.message : t.whereCategoryReorderFailed,
      );
    } finally {
      setCategoryBusy(false);
      pausePollRef.current = false;
    }
  }

  async function onDeleteCategory(category: PlaceCategory) {
    setCategoryError(null);
    pausePollRef.current = true;
    setCategoryBusy(true);
    try {
      const list = await deletePlaceCategoryApi(code, category.id);
      await applyList(list);
      setConfirmDeleteCategory(null);
      if (editingCategory?.id === category.id) setEditingCategory(null);
    } catch (err) {
      setCategoryError(
        err instanceof Error ? err.message : t.whereCategoryDeleteFailed,
      );
    } finally {
      setCategoryBusy(false);
      pausePollRef.current = false;
    }
  }

  async function copyCoords(coords: PlaceCoordinates) {
    try {
      await navigator.clipboard.writeText(
        `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`,
      );
      setCoordsCopied(true);
      window.setTimeout(() => setCoordsCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable; coordinates remain selectable.
    }
  }

  const currentWeek = isoWeekNumber(new Date());
  const currentPlaces = placesForWeek(categoryList, places, currentWeek);

  const shareUrl =
    typeof window !== "undefined"
      ? whereListUrl(window.location.origin, code)
      : `/hvor/${code}`;

  if (loading && categories === null) {
    return (
      <div className="relative z-10 flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-muted-foreground">
        <Loader2 className="size-7 animate-spin text-pine" aria-hidden />
        <p>{t.loadingWhereList}</p>
      </div>
    );
  }

  if (error && categories === null) {
    return (
      <div className="relative z-10 mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="rounded-lg bg-overdue px-4 py-3 text-overdue-fg">
          {error}
        </p>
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

  return (
    <div className="relative z-10 mx-auto w-full max-w-lg px-4 pb-12 pt-6">
      <header className="brand-in relative mb-6 pr-12">
        <div className="absolute right-0 top-0">
          <SettingsGear
            household={{
              code,
              shareUrl,
              shareBody: t.shareBodyWhere,
            }}
          />
        </div>
        <p className="text-sm font-medium tracking-wide text-pine/80">
          {t.sharedHousehold}
        </p>
        <h1 className="font-heading text-4xl font-bold tracking-tight text-pine sm:text-5xl">
          {t.whereBrand}
        </h1>
        <p className="mt-2 max-w-sm text-base text-muted-foreground">
          {t.whereTagline}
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
            href={`/husholdning/${code}`}
            className="text-sm font-medium text-pine underline decoration-pine/30 underline-offset-4"
          >
            {t.openHousehold}
          </Link>
        </nav>
      </header>

      {actionError ? (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
        >
          {actionError}
        </p>
      ) : null}

      {categoryList.length === 0 ? (
        <section className="rise-in mb-8 space-y-4 rounded-2xl border border-dashed border-border bg-white/50 p-5">
          <div className="text-center">
            <p className="font-heading text-xl text-pine">{t.whereEmptyTitle}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {t.whereEmptyBody}
            </p>
          </div>
          <form onSubmit={(event) => void onCreateCategory(event)} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="first-place-category">{t.whereFirstCategory}</Label>
              <Input
                id="first-place-category"
                value={newCategoryName}
                onChange={(event) => {
                  setNewCategoryName(event.target.value);
                  setCategoryError(null);
                }}
                placeholder={t.whereCategoryPlaceholder}
                maxLength={PLACE_CATEGORY_NAME_MAX_LENGTH}
                className="h-11 bg-white/85"
                disabled={categoryBusy}
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label>{t.color}</Label>
              <ColorSwatches
                value={newCategoryColor}
                onChange={setNewCategoryColor}
                disabled={categoryBusy}
              />
            </div>
            <Button type="submit" className="h-11 w-full" disabled={categoryBusy}>
              <Plus className="size-4" />
              {categoryBusy ? t.adding : t.whereFirstCategory}
            </Button>
            {categoryError ? (
              <p
                role="alert"
                className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
              >
                {categoryError}
              </p>
            ) : null}
          </form>
        </section>
      ) : (
        <>
          <section className="rise-in mb-8" aria-labelledby="current-places-heading">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h2
                id="current-places-heading"
                className="font-heading text-lg font-semibold text-pine"
              >
                {t.currentTitle}
              </h2>
              <p className="text-sm text-muted-foreground">{t.weekNumber(currentWeek)}</p>
            </div>
            {currentPlaces.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-white/40 px-5 py-6 text-center">
                <p className="font-medium text-pine">{t.currentEmpty}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t.currentEmptyHint}</p>
              </div>
            ) : (
              <ul className="space-y-1.5">
                {currentPlaces.map(({ category, place }) => {
                  const coords = place.coords ?? null;
                  const mapLink = coords ? (
                    <a
                      href={preferredMapsUrl(coords)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t.whereOpenMapsAria(place.name)}
                      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-pine/30 bg-white/85 px-3 text-sm font-semibold text-pine transition-colors hover:bg-white"
                    >
                      <MapPin className="size-4 shrink-0" aria-hidden />
                      {t.whereOpenMaps}
                    </a>
                  ) : null;
                  return (
                    <li key={place.id}>
                      <div
                        className="list-entry-row flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-1.5"
                        style={aisleColorStyle(category.color)}
                      >
                        {actionOnLeft ? mapLink : null}
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left"
                          disabled={pendingIds.has(place.id)}
                          onClick={() => openEditPlace(place)}
                          aria-label={t.whereEditPlaceAria(place.name)}
                        >
                          <span className="list-entry-name block truncate text-sm font-medium">
                            {place.name}
                          </span>
                          {place.note ? (
                            <span className="list-entry-note mt-0.5 line-clamp-2 block text-xs font-normal leading-snug opacity-85">
                              {place.note}
                            </span>
                          ) : null}
                          <span className="block truncate text-[11px] font-medium opacity-70">
                            {category.name}
                          </span>
                        </button>
                        {!actionOnLeft ? mapLink : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="rise-in mb-5">
            <Button
              type="button"
              size="lg"
              className="h-12 w-full text-base font-medium"
              onClick={() => openAddPlace()}
            >
              <MapPin className="size-4" aria-hidden />
              {t.whereAddPlace}
            </Button>
          </div>

          <div className="rise-in mb-8 space-y-3">
            {categoryList.map((category) => {
              const items = placesByCategory.get(category.id) ?? [];
              const open = !collapsedIds.has(category.id);
              const colorId = normalizeAisleColor(category.color);
              const headingId = `place-cat-heading-${category.id}`;
              const panelId = `place-cat-panel-${category.id}`;

              return (
                <section key={category.id}>
                  <h2 id={headingId} className="font-heading text-lg font-semibold">
                    <button
                      type="button"
                      className="flex min-h-12 w-full touch-manipulation items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-[filter] duration-150 hover:brightness-[0.98] active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
                      style={aisleColorStyle(category.color)}
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => toggleCategory(category.id)}
                    >
                      <ChevronRight
                        aria-hidden
                        className={`size-5 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                          open ? "rotate-90" : ""
                        }`}
                      />
                      <span className="min-w-0 flex-1 truncate leading-tight">
                        {category.name}
                      </span>
                      <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-xs font-semibold tabular-nums">
                        {t.whereCategoryCount(items.length)}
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
                        <p className="text-sm text-muted-foreground/80">
                          {t.whereNoPlacesInCategory}
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {items.map((place) => {
                            const busy = pendingIds.has(place.id);
                            const coords = place.coords ?? null;
                            const savedDate = formatSavedDate(
                              place.locatedAt ?? place.createdAt,
                              locale,
                            );

                            const mapAction = coords ? (
                              <a
                                href={preferredMapsUrl(coords)}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={t.whereOpenMapsAria(place.name)}
                                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-pine/30 bg-white/85 px-3 text-sm font-semibold text-pine transition-colors hover:bg-white"
                              >
                                <MapPin className="size-4 shrink-0" aria-hidden />
                                {t.whereOpenMaps}
                              </a>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => openEditPlace(place)}
                                className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-dashed border-pine/35 bg-white/70 px-2.5 text-xs font-semibold text-pine transition-colors hover:bg-white disabled:opacity-60"
                              >
                                <LocateFixed className="size-3.5" aria-hidden />
                                {t.whereAddGps}
                              </button>
                            );

                            return (
                              <li key={place.id}>
                                <div
                                  className="list-entry-row flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-2"
                                  style={aisleColorStyle(category.color)}
                                >
                                  {actionOnLeft ? mapAction : null}
                                  <button
                                    type="button"
                                    className="min-w-0 flex-1 text-left"
                                    disabled={busy}
                                    onClick={() => openEditPlace(place)}
                                    aria-label={t.whereEditPlaceAria(place.name)}
                                  >
                                    <span className="list-entry-name block truncate text-sm font-medium">
                                      {place.name}
                                    </span>
                                    {place.note ? (
                                      <span className="list-entry-note mt-0.5 line-clamp-2 block text-xs font-normal leading-snug opacity-85">
                                        {place.note}
                                      </span>
                                    ) : null}
                                    <WeekSummary weeks={place.availableWeeks ?? []} />
                                    <span className="mt-1 block space-y-0.5 text-[11px] font-medium leading-tight opacity-75">
                                      <span className="block">
                                        {coords ? (
                                          <>
                                            <span className="font-mono">
                                              {formatCoordinates(coords)}
                                            </span>
                                            {coords.accuracy != null
                                              ? ` · ${t.whereAccuracy(coords.accuracy)}`
                                              : ""}
                                          </>
                                        ) : (
                                          t.whereNoCoords
                                        )}
                                      </span>
                                      {savedDate ? (
                                        <span className="block">
                                          {t.whereSavedDate(savedDate)}
                                        </span>
                                      ) : null}
                                    </span>
                                  </button>
                                  {!actionOnLeft ? mapAction : null}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="size-9 shrink-0 text-destructive hover:bg-overdue hover:text-overdue-fg"
                                    disabled={busy}
                                    aria-label={t.whereRemovePlaceAria(place.name)}
                                    onClick={() => setConfirmDeletePlace(place)}
                                  >
                                    <Trash2 className="size-4" />
                                  </Button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-10 bg-white/75"
                        onClick={() => openAddPlace(category.id)}
                      >
                        <Plus className="size-4" />
                        {t.whereAddPlaceTo(category.name)}
                      </Button>
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>

          <section
            className="mt-8 space-y-3 rounded-2xl border border-border/70 bg-white/45 p-4 backdrop-blur-sm"
            aria-labelledby="where-categories-heading"
          >
            <div>
              <h2
                id="where-categories-heading"
                className="font-heading text-lg font-semibold text-pine"
              >
                {t.whereCategoriesTitle}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t.whereCategoriesBody}
              </p>
            </div>

            <ul className="space-y-1.5">
              {categoryList.map((category, index) => (
                <li key={category.id}>
                  <div className="flex h-11 items-center gap-1.5 rounded-xl border border-border/60 bg-white/70 px-1.5">
                    <button
                      type="button"
                      className="size-8 shrink-0 rounded-md border"
                      style={aisleColorStyle(category.color)}
                      aria-label={t.editColorFor(category.name)}
                      disabled={categoryBusy}
                      onClick={() => openEditCategory(category)}
                    />
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate px-1 text-left text-sm font-medium"
                      disabled={categoryBusy}
                      onClick={() => openEditCategory(category)}
                    >
                      {category.name}
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-8 shrink-0"
                      disabled={categoryBusy || index === 0}
                      aria-label={t.moveCategoryUp(category.name)}
                      onClick={() => void onMoveCategory(category.id, "up")}
                    >
                      <ChevronUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-8 shrink-0"
                      disabled={categoryBusy || index === categoryList.length - 1}
                      aria-label={t.moveCategoryDown(category.name)}
                      onClick={() => void onMoveCategory(category.id, "down")}
                    >
                      <ChevronDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-8 shrink-0 text-destructive hover:bg-overdue hover:text-overdue-fg"
                      disabled={categoryBusy}
                      aria-label={t.whereRemoveCategoryAria(category.name)}
                      onClick={() => setConfirmDeleteCategory(category)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            <form
              onSubmit={(event) => void onCreateCategory(event)}
              className="space-y-2 border-t border-border/50 pt-3"
            >
              <Label htmlFor="new-where-category">{t.newCategory}</Label>
              <div className="flex gap-2">
                <Input
                  id="new-where-category"
                  value={newCategoryName}
                  onChange={(event) => {
                    setNewCategoryName(event.target.value);
                    setCategoryError(null);
                  }}
                  placeholder={t.whereCategoryPlaceholder}
                  maxLength={PLACE_CATEGORY_NAME_MAX_LENGTH}
                  className="h-10 bg-white/80"
                  disabled={categoryBusy}
                  autoComplete="off"
                />
                <Button
                  type="submit"
                  className="h-10 shrink-0"
                  disabled={categoryBusy}
                >
                  <Plus className="size-4" />
                  {t.add}
                </Button>
              </div>
              <ColorSwatches
                value={newCategoryColor}
                onChange={setNewCategoryColor}
                disabled={categoryBusy}
              />
            </form>

            {categoryError ? (
              <p
                role="alert"
                className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
              >
                {categoryError}
              </p>
            ) : null}
          </section>
        </>
      )}

      {/* Add Place Dialog */}
      <Dialog
        open={addDialogOpen}
        onOpenChange={(open) => {
          if (!open) setAddDialogOpen(false);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.whereAddPlace}</DialogTitle>
            <DialogDescription>{t.whereAddPlaceBody}</DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void onCreatePlace(event)} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="add-place-name">{t.name}</Label>
              <Input
                id="add-place-name"
                value={draftName}
                onChange={(event) => {
                  setDraftName(event.target.value);
                  setDraftFormError(null);
                }}
                placeholder={t.wherePlacePlaceholder}
                maxLength={PLACE_NAME_MAX_LENGTH}
                className="h-11"
                disabled={addingPlace}
                autoComplete="off"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="add-place-category">{t.whereCategoryLabel}</Label>
              <Select
                items={categorySelectItems}
                value={draftCategoryId}
                disabled={addingPlace}
                onValueChange={(value) => {
                  if (value) setDraftCategoryId(value);
                }}
              >
                <SelectTrigger id="add-place-category" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categorySelectItems.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <LocationField
              idPrefix="add-place"
              coords={draftCoords}
              manualInput={draftManualInput}
              manualOpen={draftManualOpen}
              locating={draftLocating}
              geoError={draftGeoError}
              disabled={addingPlace}
              onLocate={() => requestGpsLocation("add")}
              onClearCoords={() => {
                setDraftCoords(null);
                setDraftManualInput("");
                setDraftGeoError(null);
              }}
              onManualToggle={() => {
                setDraftManualOpen((prev) => !prev);
                setDraftGeoError(null);
              }}
              onManualInputChange={(value) => {
                setDraftManualInput(value);
                setDraftGeoError(null);
              }}
              onApplyManual={applyDraftManualCoords}
            />

            <WeekMatrix
              id="add-place-weeks"
              value={draftWeeks}
              onChange={setDraftWeeks}
              disabled={addingPlace}
            />

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor="add-place-note">{t.note}</Label>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {draftNote.length}/{PLACE_NOTE_MAX_LENGTH}
                </span>
              </div>
              <Input
                id="add-place-note"
                value={draftNote}
                onChange={(event) => {
                  setDraftNote(event.target.value);
                  setDraftFormError(null);
                }}
                placeholder={t.whereNotePlaceholder}
                maxLength={PLACE_NOTE_MAX_LENGTH}
                className="h-11"
                disabled={addingPlace}
                autoComplete="off"
              />
              <p className="text-xs leading-snug text-muted-foreground">
                {t.whereNoteHint}
              </p>
            </div>

            {draftFormError ? (
              <p
                role="alert"
                className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
              >
                {draftFormError}
              </p>
            ) : null}

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setAddDialogOpen(false)}
                disabled={addingPlace}
              >
                {t.cancel}
              </Button>
              <Button type="submit" className="flex-1" disabled={addingPlace}>
                {addingPlace ? t.saving : t.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit / Details Place Dialog */}
      <Dialog
        open={editingPlace !== null}
        onOpenChange={(open) => {
          if (!open) setEditingPlace(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.whereEditPlace}</DialogTitle>
            <DialogDescription>{t.whereEditPlaceBody}</DialogDescription>
          </DialogHeader>

          {editingPlace && editPlaceCoords ? (
            <div className="space-y-2 rounded-xl border border-border/60 bg-secondary/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-pine">
                <span className="font-mono font-medium">
                  {formatCoordinates(editPlaceCoords)}
                </span>
                {editPlaceCoords.accuracy != null ? (
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-medium">
                    {t.whereAccuracy(editPlaceCoords.accuracy)}
                  </span>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={appleMapsUrl(editPlaceCoords)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-pine/30 bg-white/85 px-2.5 text-xs font-semibold text-pine hover:bg-white"
                >
                  <ExternalLink className="size-3.5" aria-hidden />
                  {t.whereAppleMaps}
                </a>
                <a
                  href={googleMapsUrl(editPlaceCoords)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-pine/30 bg-white/85 px-2.5 text-xs font-semibold text-pine hover:bg-white"
                >
                  <ExternalLink className="size-3.5" aria-hidden />
                  {t.whereGoogleMaps}
                </a>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 w-full bg-white/80 text-xs"
                onClick={() => void copyCoords(editPlaceCoords)}
              >
                {coordsCopied ? (
                  <>
                    <Check className="size-3.5" aria-hidden />
                    {t.whereCoordsCopied}
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden />
                    {t.whereCopyCoords}
                  </>
                )}
              </Button>
            </div>
          ) : null}

          <form onSubmit={(event) => void onSaveEditPlace(event)} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="edit-place-name">{t.name}</Label>
              <Input
                id="edit-place-name"
                value={editPlaceName}
                onChange={(event) => {
                  setEditPlaceName(event.target.value);
                  setEditFormError(null);
                }}
                maxLength={PLACE_NAME_MAX_LENGTH}
                className="h-11"
                disabled={savingPlace}
                autoComplete="off"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-place-category">{t.whereCategoryLabel}</Label>
              <Select
                items={categorySelectItems}
                value={editPlaceCategoryId}
                disabled={savingPlace}
                onValueChange={(value) => {
                  if (value) setEditPlaceCategoryId(value);
                }}
              >
                <SelectTrigger id="edit-place-category" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categorySelectItems.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <LocationField
              idPrefix="edit-place"
              coords={editPlaceCoords}
              manualInput={editManualInput}
              manualOpen={editManualOpen}
              locating={editLocating}
              geoError={editGeoError}
              disabled={savingPlace}
              onLocate={() => requestGpsLocation("edit")}
              onClearCoords={() => {
                setEditPlaceCoords(null);
                setEditPlaceCoordsDirty(true);
                setEditManualInput("");
                setEditGeoError(null);
              }}
              onManualToggle={() => {
                setEditManualOpen((prev) => !prev);
                setEditGeoError(null);
              }}
              onManualInputChange={(value) => {
                setEditManualInput(value);
                setEditGeoError(null);
              }}
              onApplyManual={applyEditManualCoords}
            />

            <WeekMatrix
              id="edit-place-weeks"
              value={editPlaceWeeks}
              onChange={(weeks) => {
                setEditPlaceWeeks(weeks);
                setEditPlaceWeeksDirty(true);
              }}
              disabled={savingPlace}
            />

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor="edit-place-note">{t.note}</Label>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {editPlaceNote.length}/{PLACE_NOTE_MAX_LENGTH}
                </span>
              </div>
              <Input
                id="edit-place-note"
                value={editPlaceNote}
                onChange={(event) => {
                  setEditPlaceNote(event.target.value);
                  setEditFormError(null);
                }}
                placeholder={t.whereNotePlaceholder}
                maxLength={PLACE_NOTE_MAX_LENGTH}
                className="h-11"
                disabled={savingPlace}
                autoComplete="off"
              />
              {editPlaceNote.trim() ? (
                <button
                  type="button"
                  className="text-xs font-medium text-pine underline decoration-pine/30 underline-offset-4 disabled:opacity-60"
                  onClick={() => {
                    setEditPlaceNote("");
                    setEditFormError(null);
                  }}
                  disabled={savingPlace}
                >
                  {t.clearNote}
                </button>
              ) : null}
            </div>

            {editFormError ? (
              <p
                role="alert"
                className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
              >
                {editFormError}
              </p>
            ) : null}

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setEditingPlace(null)}
                disabled={savingPlace}
              >
                {t.cancel}
              </Button>
              <Button type="submit" className="flex-1" disabled={savingPlace}>
                {savingPlace ? t.saving : t.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Category Dialog */}
      <Dialog
        open={editingCategory !== null}
        onOpenChange={(open) => {
          if (!open) setEditingCategory(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.editCategory}</DialogTitle>
            <DialogDescription>{t.whereEditCategoryBody}</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => void onSaveEditCategory(event)}
            className="space-y-3"
          >
            <div className="space-y-2">
              <Label htmlFor="edit-where-category-name">{t.name}</Label>
              <Input
                id="edit-where-category-name"
                value={editCategoryName}
                onChange={(event) => {
                  setEditCategoryName(event.target.value);
                  setEditCategoryError(null);
                }}
                maxLength={PLACE_CATEGORY_NAME_MAX_LENGTH}
                className="h-11"
                disabled={categoryBusy}
              />
            </div>
            <div className="space-y-2">
              <Label>{t.color}</Label>
              <ColorSwatches
                value={editCategoryColor}
                onChange={setEditCategoryColor}
                disabled={categoryBusy}
              />
            </div>
            {editCategoryError ? (
              <p
                role="alert"
                className="rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
              >
                {editCategoryError}
              </p>
            ) : null}
            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setEditingCategory(null)}
                disabled={categoryBusy}
              >
                {t.cancel}
              </Button>
              <Button type="submit" className="flex-1" disabled={categoryBusy}>
                {categoryBusy ? t.saving : t.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Place Dialog */}
      <Dialog
        open={confirmDeletePlace !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeletePlace(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.whereRemovePlace}</DialogTitle>
            <DialogDescription>
              {confirmDeletePlace
                ? t.whereRemovePlaceBodyNamed(confirmDeletePlace.name)
                : t.whereRemovePlaceBody}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setConfirmDeletePlace(null)}
            >
              {t.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="flex-1"
              onClick={() => {
                if (confirmDeletePlace) void onDeletePlace(confirmDeletePlace);
              }}
            >
              <Trash2 className="size-4" />
              {t.remove}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Category Dialog */}
      <Dialog
        open={confirmDeleteCategory !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteCategory(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.whereRemoveCategory}</DialogTitle>
            <DialogDescription>
              {confirmDeleteCategory
                ? t.whereRemoveCategoryBody(
                    confirmDeleteCategory.name,
                    (placesByCategory.get(confirmDeleteCategory.id) ?? [])
                      .length,
                  )
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setConfirmDeleteCategory(null)}
            >
              {t.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="flex-1"
              disabled={categoryBusy}
              onClick={() => {
                if (confirmDeleteCategory) {
                  void onDeleteCategory(confirmDeleteCategory);
                }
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
