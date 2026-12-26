export type Locale = "da" | "en";
export type Handedness = "left" | "right";

const LOCALE_KEY = "indkobsliste.locale";
const HAND_KEY = "indkobsliste.handedness";
export const LARGE_TEXT_KEY = "indkobsliste.largeText";
export const LARGE_TEXT_ATTR = "data-large-text";

/** Runs in <head> before first paint so a stored large-text preference applies without a flash. */
export const LARGE_TEXT_BOOT_SCRIPT = `(function(){try{if(localStorage.getItem("${LARGE_TEXT_KEY}")==="1"){document.documentElement.setAttribute("${LARGE_TEXT_ATTR}","on")}}catch(e){}})();`;

/** Hostnames that should default to English (householdlist.eu). */
const ENGLISH_HOSTS = new Set([
  "householdlist.eu",
  "www.householdlist.eu",
]);

export function defaultLocaleFromHostname(hostname: string): Locale {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (ENGLISH_HOSTS.has(host)) {
    return "en";
  }
  // indkoebsliste.dk / www, railway.app, localhost → Danish
  return "da";
}

export function readStoredLocale(): Locale | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(LOCALE_KEY);
    if (value === "da" || value === "en") return value;
  } catch {
    // ignore
  }
  return null;
}

export function writeStoredLocale(locale: Locale): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    // ignore
  }
}

export function resolveLocale(): Locale {
  const stored = readStoredLocale();
  if (stored) return stored;
  if (typeof window === "undefined") return "da";
  return defaultLocaleFromHostname(window.location.hostname);
}

export function readStoredHandedness(): Handedness {
  if (typeof window === "undefined") return "right";
  try {
    const value = window.localStorage.getItem(HAND_KEY);
    if (value === "left" || value === "right") return value;
  } catch {
    // ignore
  }
  return "right";
}

export function writeStoredHandedness(hand: Handedness): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HAND_KEY, hand);
  } catch {
    // ignore
  }
}

export function parseStoredLargeText(value: string | null): boolean {
  return value === "1";
}

export function serializeLargeText(enabled: boolean): "1" | "0" {
  return enabled ? "1" : "0";
}

export function readStoredLargeText(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return parseStoredLargeText(window.localStorage.getItem(LARGE_TEXT_KEY));
  } catch {
    return false;
  }
}

export function writeStoredLargeText(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LARGE_TEXT_KEY, serializeLargeText(enabled));
  } catch {
    // ignore
  }
}

export function applyLargeText(enabled: boolean): void {
  if (typeof document === "undefined") return;
  if (enabled) {
    document.documentElement.setAttribute(LARGE_TEXT_ATTR, "on");
  } else {
    document.documentElement.removeAttribute(LARGE_TEXT_ATTR);
  }
}
