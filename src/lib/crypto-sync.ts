import {
  decryptHouseholdItems,
  decryptItemName,
  encryptItemName,
  isEncryptedName,
} from "./crypto-client";
import { ITEM_NOTE_MAX_LENGTH } from "./item-note";
import type { Chore } from "./chores";
import {
  PLACE_CATEGORY_NAME_MAX_LENGTH,
  PLACE_NAME_MAX_LENGTH,
  PLACE_NOTE_MAX_LENGTH,
  parseCoordinatesPayload,
  serializeCoordinatesPayload,
  type Place,
  type PlaceCategory,
  type PlaceCoordinates,
  type PlaceList,
} from "./places";
import type { Household, Item } from "./types";
import { parseWeeks, serializeWeeks } from "./weeks";
import { updateChoreApi, updateItem } from "./api-client";

/** Decrypt item names and notes for UI; queue rewrite of legacy plaintext names. */
export async function hydrateHousehold(
  household: Household,
  key: CryptoKey,
  opts?: {
    code: string;
    /** Ids already queued/migrated this session — mutated in place. */
    migratingIds: Set<string>;
  },
): Promise<Household> {
  const decrypted = await decryptHouseholdItems(household.items, key);

  if (opts) {
    for (let i = 0; i < household.items.length; i++) {
      const raw = household.items[i]!;
      const plain = decrypted[i]!;
      if (isEncryptedName(raw.name)) continue;
      if (opts.migratingIds.has(raw.id)) continue;
      opts.migratingIds.add(raw.id);
      const plaintext = raw.name;
      void (async () => {
        try {
          const envelope = await encryptItemName(plaintext, key);
          await updateItem(opts.code, raw.id, { name: envelope });
        } catch {
          opts.migratingIds.delete(raw.id);
        }
      })();
      // Use plaintext for display immediately
      void plain;
    }
  }

  return { ...household, items: decrypted };
}

/** Decrypt chore names for UI; queue rewrite of legacy plaintext names. */
export async function hydrateChores(
  chores: Chore[],
  key: CryptoKey,
  opts?: {
    code: string;
    migratingIds: Set<string>;
  },
): Promise<Chore[]> {
  const decrypted = await decryptHouseholdItems(chores, key);

  if (opts) {
    for (let i = 0; i < chores.length; i++) {
      const raw = chores[i]!;
      if (isEncryptedName(raw.name)) continue;
      if (opts.migratingIds.has(raw.id)) continue;
      opts.migratingIds.add(raw.id);
      const plaintext = raw.name;
      void (async () => {
        try {
          const envelope = await encryptItemName(plaintext, key);
          await updateChoreApi(opts.code, raw.id, { name: envelope });
        } catch {
          opts.migratingIds.delete(raw.id);
        }
      })();
    }
  }

  return decrypted;
}

export async function sealItemName(
  plaintext: string,
  key: CryptoKey,
): Promise<string> {
  return encryptItemName(plaintext.trim(), key);
}

/** Encrypt a note. An empty note stays "" so the server never stores a ciphertext of nothing. */
export async function sealItemNote(
  plaintext: string,
  key: CryptoKey,
): Promise<string> {
  const trimmed = plaintext.trim();
  if (!trimmed) return "";
  if (trimmed.length > ITEM_NOTE_MAX_LENGTH) {
    throw new Error("Noten er for lang");
  }
  return encryptItemName(trimmed, key);
}

export async function openItemName(
  stored: string,
  key: CryptoKey,
): Promise<string> {
  if (!isEncryptedName(stored)) return stored;
  return decryptItemName(stored, key);
}

export async function openItem(item: Item, key: CryptoKey): Promise<Item> {
  const [opened] = await decryptHouseholdItems([item], key);
  return opened ?? item;
}

export async function sealPlaceCategoryName(
  plaintext: string,
  key: CryptoKey,
): Promise<string> {
  const trimmed = plaintext.trim();
  if (!trimmed) throw new Error("Kategorinavn mangler");
  if (trimmed.length > PLACE_CATEGORY_NAME_MAX_LENGTH) {
    throw new Error("Kategorinavn er for langt");
  }
  return encryptItemName(trimmed, key);
}

export async function sealPlaceName(
  plaintext: string,
  key: CryptoKey,
): Promise<string> {
  const trimmed = plaintext.trim();
  if (!trimmed) throw new Error("Stednavn mangler");
  if (trimmed.length > PLACE_NAME_MAX_LENGTH) {
    throw new Error("Stednavn er for langt");
  }
  return encryptItemName(trimmed, key);
}

export async function sealPlaceNote(
  plaintext: string,
  key: CryptoKey,
): Promise<string> {
  const trimmed = plaintext.trim();
  if (!trimmed) return "";
  if (trimmed.length > PLACE_NOTE_MAX_LENGTH) {
    throw new Error("Noten er for lang");
  }
  return encryptItemName(trimmed, key);
}

export async function sealPlaceLocation(
  coords: PlaceCoordinates | null,
  key: CryptoKey,
): Promise<string> {
  if (!coords) return "";
  const serialized = serializeCoordinatesPayload(coords);
  return encryptItemName(serialized, key);
}

export async function sealPlaceWeeks(
  weeks: readonly number[],
  key: CryptoKey,
): Promise<string> {
  const serialized = serializeWeeks(weeks);
  if (!serialized) return "";
  return encryptItemName(serialized, key);
}

async function openPlaceCategory(
  category: PlaceCategory,
  key: CryptoKey,
): Promise<PlaceCategory> {
  if (!isEncryptedName(category.name)) return category;
  try {
    const name = await decryptItemName(category.name, key);
    return { ...category, name };
  } catch {
    return { ...category, name: "…" };
  }
}

async function openPlace(place: Place, key: CryptoKey): Promise<Place> {
  let name = place.name;
  if (isEncryptedName(place.name)) {
    try {
      name = await decryptItemName(place.name, key);
    } catch {
      name = "…";
    }
  }

  let note = place.note;
  if (note && isEncryptedName(note)) {
    try {
      note = await decryptItemName(note, key);
    } catch {
      note = "…";
    }
  }

  let coords: PlaceCoordinates | null = null;
  if (place.location && isEncryptedName(place.location)) {
    try {
      const json = await decryptItemName(place.location, key);
      coords = parseCoordinatesPayload(json);
    } catch {
      coords = null;
    }
  }

  let availableWeeks: number[] = [];
  if (place.weeks && isEncryptedName(place.weeks)) {
    try {
      availableWeeks = parseWeeks(await decryptItemName(place.weeks, key)) ?? [];
    } catch {
      availableWeeks = [];
    }
  }

  return { ...place, name, note, coords, availableWeeks };
}

/** Decrypt place categories, place names, notes, and GPS coordinates for UI. */
export async function hydratePlaces(
  list: PlaceList,
  key: CryptoKey,
): Promise<PlaceList> {
  const [categories, places] = await Promise.all([
    Promise.all(list.categories.map((category) => openPlaceCategory(category, key))),
    Promise.all(list.places.map((place) => openPlace(place, key))),
  ]);
  return { ...list, categories, places };
}
