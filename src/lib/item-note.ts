/**
 * Short notes on grocery items and household chores.
 * The client encrypts them with the same AES-GCM envelope as item names.
 * SQLite and the API only ever store "" or an enc1 envelope — never plaintext.
 */

/** Plaintext limit, counted in UTF-16 code units (matches <input maxLength>). */
export const ITEM_NOTE_MAX_LENGTH = 120;

/**
 * Stored envelope limit. AES-GCM of 120 UTF-8 chars (worst case 4 bytes each)
 * plus IV and the enc1 prefix fits under this with room to spare.
 */
export const ITEM_NOTE_STORED_MAX_LENGTH = 800;

const ENC_PREFIX = "enc1.";

/** True when `value` has the enc1.<iv>.<ciphertext> shape. Does not decrypt. */
export function isStoredItemNote(value: string): boolean {
  if (!value.startsWith(ENC_PREFIX)) return false;
  const rest = value.slice(ENC_PREFIX.length);
  const dot = rest.indexOf(".");
  return dot > 0 && dot < rest.length - 1;
}

/**
 * Accept an empty note or a ciphertext envelope.
 * Rejects plaintext and oversized payloads so a note cannot be stored in the clear.
 */
export function normalizeStoredItemNote(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (
    trimmed.length > ITEM_NOTE_STORED_MAX_LENGTH ||
    !isStoredItemNote(trimmed)
  ) {
    throw new Error("Noten er ugyldig");
  }
  return trimmed;
}

/** True when a name sent to the API is an enc1 envelope of acceptable size. */
export function isSealedName(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.length <= 2000 && isStoredItemNote(trimmed);
}
