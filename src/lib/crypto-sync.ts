import {
  decryptHouseholdItems,
  decryptItemName,
  encryptItemName,
  isEncryptedName,
} from "./crypto-client";
import { ITEM_NOTE_MAX_LENGTH } from "./item-note";
import type { Chore } from "./chores";
import type { Household, Item } from "./types";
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
