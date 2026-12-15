export type CadenceStatus = "ok" | "due" | "overdue" | "unknown";

export type AisleDef = {
  id: string;
  name: string;
  /** Palette color id (see aisle-colors / CSS vars). */
  color: string;
  sortOrder: number;
};

export type Item = {
  id: string;
  householdId: string;
  name: string;
  /**
   * Short shopping note. Empty when unset.
   * On the wire and in SQLite this is "" or an enc1 ciphertext envelope, never plaintext.
   * The client decrypts it before render.
   */
  note: string;
  aisle: string;
  checked: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  lastPurchasedAt: string | null;
  estimatedIntervalDays: number | null;
  purchaseCount: number;
  cadenceStatus: CadenceStatus;
  daysUntilDue: number | null;
};

export type Household = {
  code: string;
  createdAt: string;
  /** Hex salt for client-side key derivation (PBKDF2). */
  cryptoSalt: string;
  items: Item[];
  aisles: AisleDef[];
};

export function aisleNames(aisles: AisleDef[]): string[] {
  return aisles.map((a) => a.name);
}
