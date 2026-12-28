import { isAisleColorId, type AisleColorId } from "./aisle-colors";

/** Plaintext limits (counted in UTF-16 code units, matching <input maxLength>). */
export const PLACE_CATEGORY_NAME_MAX_LENGTH = 50;
export const PLACE_NAME_MAX_LENGTH = 100;
export const PLACE_NOTE_MAX_LENGTH = 200;

/**
 * Stored envelope limit for encrypted place fields (name, category name, note, location JSON).
 * AES-GCM of 200 UTF-8 chars plus IV and enc1 prefix fits well within this bound.
 */
export const PLACE_ENVELOPE_MAX_LENGTH = 2000;

const ENC_PREFIX = "enc1.";

export type PlaceCoordinates = {
  lat: number;
  lng: number;
  accuracy: number | null;
};

export type PlaceCategory = {
  id: string;
  /** On the wire / in SQLite: an enc1 ciphertext envelope. Decrypted on the client. */
  name: string;
  color: AisleColorId;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type Place = {
  id: string;
  categoryId: string;
  /** On the wire / in SQLite: an enc1 ciphertext envelope. Decrypted on the client. */
  name: string;
  /** On the wire / in SQLite: "" or an enc1 ciphertext envelope. Decrypted on the client. */
  note: string;
  /** On the wire / in SQLite: "" or an enc1 ciphertext envelope of PlaceCoordinates JSON. */
  location: string;
  /** Decrypted coordinates populated on the client. Never sent to or stored on the server. */
  coords?: PlaceCoordinates | null;
  /** On the wire / in SQLite: "" or an enc1 ciphertext envelope of the available weeks. */
  weeks: string;
  /** Decrypted weeks of the year (1–53) populated on the client. */
  availableWeeks?: number[];
  /** ISO timestamp when coordinates were saved or updated, or null when no coordinates are stored. */
  locatedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type PlaceList = {
  cryptoSalt: string;
  categories: PlaceCategory[];
  places: Place[];
};

/** True when `value` has the enc1.<iv>.<ciphertext> shape. Does not decrypt. */
export function isPlaceEnvelope(value: string): boolean {
  if (!value.startsWith(ENC_PREFIX)) return false;
  const rest = value.slice(ENC_PREFIX.length);
  const dot = rest.indexOf(".");
  return dot > 0 && dot < rest.length - 1;
}

/**
 * Accept a non-empty enc1 ciphertext envelope.
 * Rejects plaintext and oversized payloads so place data cannot be stored in the clear.
 */
export function normalizeRequiredPlaceEnvelope(
  value: string,
  errorMessage: string,
): string {
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.length > PLACE_ENVELOPE_MAX_LENGTH ||
    !isPlaceEnvelope(trimmed)
  ) {
    throw new Error(errorMessage);
  }
  return trimmed;
}

/**
 * Accept "" or an enc1 ciphertext envelope.
 * Rejects plaintext and oversized payloads.
 */
export function normalizeOptionalPlaceEnvelope(
  value: string,
  errorMessage: string,
): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (
    trimmed.length > PLACE_ENVELOPE_MAX_LENGTH ||
    !isPlaceEnvelope(trimmed)
  ) {
    throw new Error(errorMessage);
  }
  return trimmed;
}

export function normalizePlaceColor(
  value: unknown,
  fallback?: AisleColorId,
): AisleColorId | null {
  if (typeof value === "string" && isAisleColorId(value)) return value;
  return fallback ?? null;
}

export function isValidCoordinates(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function normalizeAccuracy(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.round(value);
}

/**
 * Parse a manual coordinate entry or pasted maps link into { lat, lng, accuracy: null }.
 * Supports formats like:
 * - "55.6761, 12.5683"
 * - "55.6761 12.5683"
 * - "55,6761; 12,5683" (Danish decimal comma with semicolon separator)
 * - Google / Apple Maps URLs containing @lat,lng, q=lat,lng, query=lat,lng, or ll=lat,lng
 */
export function parseCoordinatesInput(raw: string): PlaceCoordinates | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Try extracting coordinates from common Maps URLs first.
  const urlCoordMatch =
    trimmed.match(/[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i) ??
    trimmed.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (urlCoordMatch) {
    const lat = Number(urlCoordMatch[1]);
    const lng = Number(urlCoordMatch[2]);
    if (isValidCoordinates(lat, lng)) {
      return { lat: roundCoord(lat), lng: roundCoord(lng), accuracy: null };
    }
  }

  let latStr: string;
  let lngStr: string;

  if (trimmed.includes(";")) {
    const parts = trimmed.split(";").map((part) => part.trim());
    if (parts.length !== 2) return null;
    latStr = parts[0]!.replace(",", ".");
    lngStr = parts[1]!.replace(",", ".");
  } else if (trimmed.includes(",")) {
    const parts = trimmed.split(",").map((part) => part.trim());
    if (parts.length !== 2) return null;
    latStr = parts[0]!;
    lngStr = parts[1]!;
  } else {
    const parts = trimmed.split(/\s+/);
    if (parts.length !== 2) return null;
    latStr = parts[0]!.replace(",", ".");
    lngStr = parts[1]!.replace(",", ".");
  }

  if (!/^-?\d+(?:\.\d+)?$/.test(latStr) || !/^-?\d+(?:\.\d+)?$/.test(lngStr)) {
    return null;
  }

  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!isValidCoordinates(lat, lng)) return null;

  return { lat: roundCoord(lat), lng: roundCoord(lng), accuracy: null };
}

export function formatCoordinates(coords: PlaceCoordinates): string {
  return `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
}

export function serializeCoordinatesPayload(coords: PlaceCoordinates): string {
  if (!isValidCoordinates(coords.lat, coords.lng)) {
    throw new Error("Ugyldige koordinater");
  }
  const payload: { lat: number; lng: number; accuracy?: number } = {
    lat: roundCoord(coords.lat),
    lng: roundCoord(coords.lng),
  };
  const accuracy = normalizeAccuracy(coords.accuracy);
  if (accuracy != null) {
    payload.accuracy = accuracy;
  }
  return JSON.stringify(payload);
}

export function parseCoordinatesPayload(json: string): PlaceCoordinates | null {
  try {
    const parsed = JSON.parse(json) as {
      lat?: unknown;
      lng?: unknown;
      accuracy?: unknown;
    };
    if (typeof parsed.lat !== "number" || typeof parsed.lng !== "number") {
      return null;
    }
    if (!isValidCoordinates(parsed.lat, parsed.lng)) {
      return null;
    }
    return {
      lat: roundCoord(parsed.lat),
      lng: roundCoord(parsed.lng),
      accuracy: normalizeAccuracy(parsed.accuracy),
    };
  } catch {
    return null;
  }
}

export function googleMapsUrl(coords: PlaceCoordinates): string {
  const lat = coords.lat.toFixed(6);
  const lng = coords.lng.toFixed(6);
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function appleMapsUrl(coords: PlaceCoordinates): string {
  const lat = coords.lat.toFixed(6);
  const lng = coords.lng.toFixed(6);
  return `https://maps.apple.com/?q=${lat},${lng}&ll=${lat},${lng}`;
}

export function isAppleMobilePlatform(
  userAgent = typeof navigator !== "undefined" ? navigator.userAgent : "",
  platform = typeof navigator !== "undefined" ? navigator.platform : "",
  maxTouchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints : 0,
): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  if (platform === "MacIntel" && maxTouchPoints > 1) return true;
  return false;
}

export function preferredMapsUrl(
  coords: PlaceCoordinates,
  userAgent?: string,
  platform?: string,
  maxTouchPoints?: number,
): string {
  return isAppleMobilePlatform(userAgent, platform, maxTouchPoints)
    ? appleMapsUrl(coords)
    : googleMapsUrl(coords);
}

export function formatSavedDate(iso: string, locale: "da" | "en"): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(locale === "da" ? "da-DK" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(parsed);
  } catch {
    return iso.slice(0, 10);
  }
}
