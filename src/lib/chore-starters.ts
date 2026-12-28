import { normalizeAisleColor, type AisleColorId } from "./aisle-colors";
import type { Chore } from "./chores";
import type { ChoreCsvRow } from "./list-csv";
import type { Locale } from "./preferences";

type StarterChore = {
  da: string;
  en: string;
  intervalDays: number;
  color: AisleColorId;
};

export type StarterList = {
  id: string;
  title: Record<Locale, string>;
  chores: readonly StarterChore[];
};

/**
 * Built-in starter lists. Households' own chores are encrypted, so these are
 * fixed templates drawn from the chores the app already uses as examples.
 */
export const STARTER_LISTS: readonly StarterList[] = [
  {
    id: "basic",
    title: { da: "Grundliste", en: "Basics" },
    chores: [
      { da: "Badeværelse", en: "Bathroom", intervalDays: 7, color: "husholdning" },
      { da: "Køkken", en: "Kitchen", intervalDays: 7, color: "orange" },
      { da: "Støvsugning", en: "Vacuuming", intervalDays: 7, color: "gront" },
      { da: "Gulvvask", en: "Mop the floors", intervalDays: 7, color: "maelke" },
      { da: "Støv", en: "Dusting", intervalDays: 14, color: "teal" },
      { da: "Sengetøj", en: "Bed linen", intervalDays: 14, color: "drikke" },
    ],
  },
  {
    id: "full",
    title: { da: "Hele hjemmet", en: "Whole home" },
    chores: [
      { da: "Badeværelse", en: "Bathroom", intervalDays: 7, color: "husholdning" },
      { da: "Køkken", en: "Kitchen", intervalDays: 7, color: "orange" },
      { da: "Støvsugning", en: "Vacuuming", intervalDays: 7, color: "gront" },
      { da: "Gulvvask", en: "Mop the floors", intervalDays: 7, color: "maelke" },
      { da: "Skrald og affaldssortering", en: "Bins and recycling", intervalDays: 7, color: "hygiejne" },
      { da: "Støv", en: "Dusting", intervalDays: 14, color: "teal" },
      { da: "Sengetøj", en: "Bed linen", intervalDays: 14, color: "drikke" },
      { da: "Køleskab", en: "Fridge", intervalDays: 28, color: "torvare" },
      { da: "Fodlister", en: "Skirting boards", intervalDays: 28, color: "lilla" },
      { da: "Ovn", en: "Oven", intervalDays: 42, color: "animal" },
      { da: "Vinduer", en: "Windows", intervalDays: 56, color: "husholdning" },
      { da: "Vaskemaskine", en: "Washing machine", intervalDays: 56, color: "teal" },
    ],
  },
  {
    id: "occasional",
    title: { da: "Sjældne opgaver", en: "Occasional tasks" },
    chores: [
      { da: "Køleskab", en: "Fridge", intervalDays: 28, color: "torvare" },
      { da: "Fodlister", en: "Skirting boards", intervalDays: 28, color: "lilla" },
      { da: "Ovn", en: "Oven", intervalDays: 42, color: "animal" },
      { da: "Vinduer", en: "Windows", intervalDays: 56, color: "husholdning" },
      { da: "Vaskemaskine", en: "Washing machine", intervalDays: 56, color: "teal" },
      { da: "Afkalkning", en: "Descaling", intervalDays: 56, color: "orange" },
    ],
  },
];

export function starterRows(list: StarterList, locale: Locale): ChoreCsvRow[] {
  return list.chores.map((chore) => ({
    name: chore[locale],
    note: "",
    color: chore.color,
    intervalDays: chore.intervalDays,
    lastCompletedAt: null,
  }));
}

/** Copy another household's chores without their completion history. */
export function copyChoreRows(chores: readonly Chore[]): ChoreCsvRow[] {
  return chores.map((chore) => ({
    name: chore.name,
    note: chore.note,
    color: normalizeAisleColor(chore.color),
    intervalDays: chore.intervalDays,
    lastCompletedAt: null,
  }));
}
