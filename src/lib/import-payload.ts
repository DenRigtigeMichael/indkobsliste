/**
 * Wire format for adding many rows at once (CSV import and starter lists).
 * Every name, note, location and week field must be an enc1 envelope.
 * The server only inserts rows; existing rows are never changed.
 */

export const IMPORT_MAX_ROWS = 500;

export type ImportItem = {
  name: string;
  note: string;
  aisle: string;
};

export type ImportChore = {
  name: string;
  note: string;
  color: string;
  intervalDays: number;
  lastCompletedAt?: string | null;
};

export type ImportPlaceCategory = {
  /** Client-chosen reference used by `ImportPlace.categoryRef`. */
  ref: string;
  name: string;
  color: string;
};

export type ImportPlace = {
  /** An existing category id, or a `ref` from `newCategories`. */
  categoryRef: string;
  name: string;
  note: string;
  location: string;
  weeks: string;
};

export type ImportPayload =
  | { kind: "items"; rows: ImportItem[] }
  | {
      kind: "chores";
      rows: ImportChore[];
      /** Refuse the whole batch when the household already has chores. */
      onlyIfEmpty?: boolean;
    }
  | {
      kind: "places";
      newCategories: ImportPlaceCategory[];
      rows: ImportPlace[];
    };

export type ImportResult = { added: number };
