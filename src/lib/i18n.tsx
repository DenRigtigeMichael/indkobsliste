"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  LARGE_TEXT_KEY,
  type Handedness,
  type Locale,
  applyLargeText,
  readStoredHandedness,
  readStoredLargeText,
  readStoredLocale,
  resolveLocale,
  writeStoredHandedness,
  writeStoredLargeText,
  writeStoredLocale,
} from "./preferences";

export type Messages = {
  brand: string;
  homeTagline: string;
  installTitle: string;
  installIphone: string;
  installAndroid: string;
  loadingHome: string;
  openingList: string;
  switchHouseholdHint: string;
  createList: string;
  creating: string;
  orJoinWithCode: string;
  householdCode: string;
  codePlaceholder: string;
  openList: string;
  opening: string;
  joinCodeTooShort: string;
  createFailed: string;
  joinFailed: string;
  householdMissing: string;

  sharedHousehold: string;
  listTagline: string;
  loadingList: string;
  loadFailed: string;
  tryAgain: string;
  toHome: string;
  emptyTitle: string;
  emptyBody: string;
  noItems: string;
  expandCategory: (name: string) => string;
  collapseCategory: (name: string) => string;
  categoryItemCount: (count: number) => string;
  categoryOnToday: (count: number) => string;
  addToCategory: (name: string) => string;
  todaysBuys: string;
  addItem: string;
  itemPlaceholder: string;
  aisle: string;
  addToList: string;
  adding: string;
  needItemName: string;
  alreadyOnToday: string;
  addFailed: string;
  updateFailed: string;
  deleteFailed: string;
  reorderFailed: string;
  saveFailed: string;
  copyFailed: string;

  household: string;
  share: string;
  shareTitle: string;
  shareBody: string;
  code: string;
  link: string;
  copyLink: string;
  copied: string;
  switchHousehold: string;

  editItem: string;
  editItemBody: string;
  name: string;
  note: string;
  notePlaceholder: string;
  noteHint: string;
  noteTooLong: (max: number) => string;
  clearNote: string;
  cancel: string;
  save: string;
  saving: string;
  removeItem: string;
  removeItemBody: string;
  removeItemBodyNamed: (name: string) => string;
  remove: string;

  bought: string;
  markBought: (name: string) => string;
  unmarkBought: (name: string) => string;
  dragItem: (name: string) => string;
  removeItemAria: (name: string) => string;
  dueSoon: string;
  buyNow: string;

  categories: string;
  categoriesBody: string;
  newCategory: string;
  categoryPlaceholder: string;
  add: string;
  editCategory: string;
  editCategoryBody: string;
  color: string;
  createCategoryFailed: string;
  saveCategoryFailed: string;
  reorderCategoriesFailed: string;
  moveCategoryUp: (name: string) => string;
  moveCategoryDown: (name: string) => string;
  editColorFor: (name: string) => string;

  settings: string;
  settingsTitle: string;
  settingsBody: string;
  handedness: string;
  handednessHint: string;
  openHousehold: string;
  openGroceries: string;
  householdBrand: string;
  householdTagline: string;
  householdCardTitle: string;
  householdCardBody: string;
  householdJoinBody: string;
  householdNeedList: string;
  openHouseholdPlan: string;
  loadingChores: string;
  weekCleaning: string;
  weekNumber: (week: number) => string;
  weekEmpty: string;
  weekEmptyHint: string;
  weekAllDone: string;
  weekRemaining: (count: number) => string;
  choresTitle: string;
  choresEmptyTitle: string;
  choresEmptyBody: string;
  addChore: string;
  chorePlaceholder: string;
  howOften: string;
  intervalWeekly: string;
  intervalFortnight: string;
  interval3Weeks: string;
  interval4Weeks: string;
  interval6Weeks: string;
  interval8Weeks: string;
  intervalOnce: string;
  intervalCustom: string;
  intervalEveryNDays: (days: number) => string;
  customDays: string;
  customDaysPlaceholder: string;
  lastDone: string;
  lastDoneHint: string;
  needChoreName: string;
  invalidInterval: string;
  choreAddFailed: string;
  choreUpdateFailed: string;
  choreDeleteFailed: string;
  done: string;
  markDone: (name: string) => string;
  addToWeek: string;
  addToWeekAria: (name: string) => string;
  statusThisWeek: string;
  statusDueAgain: string;
  statusInDays: (days: number) => string;
  statusTomorrow: string;
  statusExtra: string;
  statusFinished: string;
  editChore: string;
  editChoreBody: string;
  choreNotePlaceholder: string;
  choreNoteHint: string;
  removeChore: string;
  removeChoreBody: string;
  removeChoreBodyNamed: (name: string) => string;
  removeChoreAria: (name: string) => string;
  editChoreAria: (name: string) => string;
  shareBodyHousehold: string;
  leftHanded: string;
  rightHanded: string;
  language: string;
  languageHint: string;
  danish: string;
  english: string;
  largeText: string;
  largeTextHint: string;
  largeTextNormal: string;
  largeTextLarge: string;
  largeTextOn: string;
  largeTextOff: string;
  cadenceTitle: string;
  cadenceBody: string;
  privacyTitle: string;
  privacyBody: string;
  disclaimerTitle: string;
  disclaimerBody: string;
  householdSection: string;
  householdSectionHint: string;
  close: string;

  adminTitle: string;
  adminTagline: string;
  adminDisabledTitle: string;
  adminDisabledBody: string;
  adminPassword: string;
  adminSignIn: string;
  adminSigningIn: string;
  adminSignOut: string;
  adminSigningOut: string;
  adminBadPassword: string;
  adminSignInFailed: string;
  adminRefresh: string;
  adminLoadFailed: string;
  adminTotal: string;
  adminTotalHint: string;
  adminActive7: string;
  adminActive7Hint: string;
  adminActiveWeek: string;
  adminActiveWeekHint: (weekStart: string) => string;
  adminCreatedWeek: string;
  adminCreatedWeekHint: string;
  adminHistoryTitle: string;
  adminHistoryHint: string;
  adminWeek: string;
  adminHouseholds: string;
  adminThisWeek: string;
  adminThrottleNote: string;
  adminUpdated: string;
};

const da: Messages = {
  brand: "Indkøbsliste",
  homeTagline:
    "Én fælles liste til jer to. Afkryds i butikken — den anden ser det med det samme.",
  installTitle: "Tilføj til hjemmeskærm",
  installIphone:
    "iPhone: Åbn i Safari → Del → Se Mere → Føj til hjemmeskærm",
  installAndroid:
    "Android: Chrome-menu → Tilføj til startskærm / Installér app",
  loadingHome: "Henter…",
  openingList: "Åbner jeres liste…",
  switchHouseholdHint: "Vælg en anden husstand — eller opret en ny fælles liste.",
  createList: "Opret fælles liste",
  creating: "Opretter…",
  orJoinWithCode: "eller join med kode",
  householdCode: "Husstandskode",
  codePlaceholder: "Fx 7K2M9P",
  openList: "Åbn listen",
  opening: "Åbner…",
  joinCodeTooShort: "Indtast husstandskoden fra jeres link.",
  createFailed: "Kunne ikke oprette husstand. Prøv igen.",
  joinFailed: "Kunne ikke åbne husstanden. Prøv igen.",
  householdMissing: "Husstanden findes ikke.",

  sharedHousehold: "Fælles husstand",
  listTagline: "Træk for at sortere. Farve viser når det er tid at købe igen.",
  loadingList: "Henter jeres indkøbsliste…",
  loadFailed: "Kunne ikke hente listen. Prøv igen om et øjeblik.",
  tryAgain: "Prøv igen",
  toHome: "Til forsiden",
  emptyTitle: "Listen er tom",
  emptyBody:
    "Fold en afdeling ud og tilføj den første vare — I kan begge se den med det samme.",
  noItems: "Ingen varer",
  expandCategory: (name) => `Fold ${name} ud`,
  collapseCategory: (name) => `Fold ${name} sammen`,
  categoryItemCount: (count) => (count === 1 ? "1 vare" : `${count} varer`),
  categoryOnToday: (count) =>
    count === 1 ? "1 på dagens køb" : `${count} på dagens køb`,
  addToCategory: (name) => `Tilføj til ${name}`,
  todaysBuys: "Dagens køb",
  addItem: "Tilføj vare",
  itemPlaceholder: "Fx avocado, mælk, opvasketabs…",
  aisle: "Afdeling",
  addToList: "Tilføj til listen",
  adding: "Tilføjer…",
  needItemName: "Skriv et varenavn.",
  alreadyOnToday: "Varen er allerede på dagens køb.",
  addFailed: "Kunne ikke tilføje varen.",
  updateFailed: "Kunne ikke opdatere varen.",
  deleteFailed: "Kunne ikke slette varen.",
  reorderFailed: "Kunne ikke ændre rækkefølgen.",
  saveFailed: "Kunne ikke gemme ændringen.",
  copyFailed: "Kunne ikke kopiere linket. Kopiér adressen manuelt.",

  household: "Husstand",
  share: "Del",
  shareTitle: "Del med din partner",
  shareBody: "Send koden eller linket — begge åbner den samme liste.",
  code: "Kode",
  link: "Link",
  copyLink: "Kopiér link",
  copied: "Kopieret",
  switchHousehold: "Skift husstand",

  editItem: "Ret vare",
  editItemBody: "Ændr navn eller note, eller flyt varen til en anden afdeling.",
  name: "Navn",
  note: "Note",
  notePlaceholder: "Fx den økologiske",
  noteHint: "Vises i lille tekst under varen — også på dagens køb.",
  noteTooLong: (max) => `Noten må højst være ${max} tegn.`,
  clearNote: "Fjern note",
  cancel: "Annuller",
  save: "Gem",
  saving: "Gemmer…",
  removeItem: "Fjern vare?",
  removeItemBody: "Varen fjernes fra listen for jer begge.",
  removeItemBodyNamed: (name) =>
    `“${name}” fjernes fra listen for jer begge.`,
  remove: "Fjern",

  bought: "Købt",
  markBought: (name) => `Markér ${name} som købt`,
  unmarkBought: (name) => `Fjern afkrydsning for ${name}`,
  dragItem: (name) => `Træk for at flytte ${name}`,
  removeItemAria: (name) => `Fjern ${name}`,
  dueSoon: "Snart tid igen",
  buyNow: "Bør købes nu",

  categories: "Kategorier",
  categoriesBody:
    "Opret, omdøb, farvelæg og flyt afdelinger — begge telefoner ser det.",
  newCategory: "Ny kategori",
  categoryPlaceholder: "Fx Frost",
  add: "Tilføj",
  editCategory: "Ret kategori",
  editCategoryBody: "Omdøb eller skift farve. Varer følger det nye navn.",
  color: "Farve",
  createCategoryFailed: "Kunne ikke oprette kategori.",
  saveCategoryFailed: "Kunne ikke gemme kategorien.",
  reorderCategoriesFailed: "Kunne ikke ændre rækkefølgen.",
  moveCategoryUp: (name) => `Flyt ${name} op`,
  moveCategoryDown: (name) => `Flyt ${name} ned`,
  editColorFor: (name) => `Ret farve for ${name}`,

  settings: "Indstillinger",
  settingsTitle: "Indstillinger",
  settingsBody: "Sprog, tekststørrelse og layout på denne enhed.",
  handedness: "Hånd",
  handednessHint:
    "Placér «Købt» og «Gjort» til venstre eller højre.",
  openHousehold: "Husholdning",
  openGroceries: "Indkøbsliste",
  householdBrand: "Husholdning",
  householdTagline:
    "Ugens rengøring kommer frem, når det er tid igen. Næste gang regnes fra sidste afkrydsning.",
  householdCardTitle: "Rengøring",
  householdCardBody:
    "Tilbagevendende pligter — sengetøj, støv, gulvvask — samles i ugens rengøring. Samme husstandskode som listen.",
  householdJoinBody:
    "Brug den samme husstandskode som indkøbslisten. Pligterne er fælles.",
  householdNeedList:
    "Ingen kode endnu? Opret den fælles liste på forsiden — husholdningen bruger den samme.",
  openHouseholdPlan: "Åbn husholdningen",
  loadingChores: "Henter ugens rengøring…",
  weekCleaning: "Ugens rengøring",
  weekNumber: (week) => `Uge ${week}`,
  weekEmpty: "Intet er forfaldent denne uge.",
  weekEmptyHint: "Pligter dukker op her, når deres interval er gået.",
  weekAllDone: "Alt er gjort",
  weekRemaining: (count) => (count === 1 ? "1 tilbage" : `${count} tilbage`),
  choresTitle: "Pligter",
  choresEmptyTitle: "Ingen pligter endnu",
  choresEmptyBody:
    "Tilføj fx badeværelse hver uge, eller sengetøj hver 14. dag. Farven er bare til jer — der er ingen kategorier.",
  addChore: "Tilføj pligt",
  chorePlaceholder: "Fx støv, gulvvask, sengetøj…",
  howOften: "Hvor ofte",
  intervalWeekly: "Hver uge",
  intervalFortnight: "Hver 14. dag",
  interval3Weeks: "Hver 3. uge",
  interval4Weeks: "Hver 4. uge",
  interval6Weeks: "Hver 6. uge",
  interval8Weeks: "Hver 8. uge",
  intervalOnce: "Ekstra (én gang)",
  intervalCustom: "Antal dage",
  intervalEveryNDays: (days) => `Hver ${days}. dag`,
  customDays: "Dage mellem",
  customDaysPlaceholder: "Fx 10",
  lastDone: "Sidst gjort",
  lastDoneHint: "Valgfrit. Tom betyder, at den er tid nu.",
  needChoreName: "Skriv et navn på pligten.",
  invalidInterval: "Vælg et interval mellem 1 og 366 dage, eller ekstra opgave.",
  choreAddFailed: "Kunne ikke tilføje pligten.",
  choreUpdateFailed: "Kunne ikke opdatere pligten.",
  choreDeleteFailed: "Kunne ikke fjerne pligten.",
  done: "Gjort",
  markDone: (name) => `Markér ${name} som gjort`,
  addToWeek: "Til ugen",
  addToWeekAria: (name) => `Tilføj ${name} til ugens rengøring`,
  statusThisWeek: "Denne uge",
  statusDueAgain: "Tid igen",
  statusInDays: (days) => `Om ${days} dage`,
  statusTomorrow: "I morgen",
  statusExtra: "Ekstra",
  statusFinished: "Færdig",
  editChore: "Ret pligt",
  editChoreBody: "Ændr navn, note, farve, interval eller hvornår den sidst blev gjort.",
  choreNotePlaceholder: "Fx husk vinduerne",
  choreNoteHint: "Vises i lille tekst under pligten — også på ugens rengøring.",
  removeChore: "Fjern pligt?",
  removeChoreBody: "Pligten fjernes for jer begge.",
  removeChoreBodyNamed: (name) => `“${name}” fjernes for jer begge.`,
  removeChoreAria: (name) => `Fjern ${name}`,
  editChoreAria: (name) => `Ret ${name}`,
  shareBodyHousehold:
    "Send koden eller linket — begge åbner den samme rengøringsplan.",
  leftHanded: "Venstrehåndet",
  rightHanded: "Højrehåndet",
  language: "Sprog",
  languageHint:
    "Vælges pr. enhed. Uden valg følger standardsproget hostnavnet (householdlist.eu = engelsk).",
  danish: "Dansk",
  english: "English",
  largeText: "Stor tekst",
  largeTextHint:
    "Gør varenavne og pligtnavne større på denne telefon. Resten af skærmen bliver som den er.",
  largeTextNormal: "Normal",
  largeTextLarge: "Stor",
  largeTextOn: "Slå stor tekst fra",
  largeTextOff: "Slå stor tekst til",
  cadenceTitle: "Tid til at købe igen",
  cadenceBody:
    "Farverne bygger på tiden mellem jeres «købt»-afkrydsninger på samme vare. Når det typiske interval er gået igen, fremhæves varen: blød gul når det snart er tid, varmere farve når I bør købe nu. Der skal mindst to tidligere køb til, før farven kan læres.",
  privacyTitle: "Privatliv",
  privacyBody:
    "Varenavne, noter og rengøringspligter krypteres på din telefon før de gemmes. Serveren ser kun ciphertext. Alle med husstandskoden kan læse med — koden i linket er stadig hemmeligheden.",
  disclaimerTitle: "Brug på eget ansvar",
  disclaimerBody:
    "Privat værktøj til husstanden — ikke en professionel tjeneste. Brug på eget ansvar; ingen garanti.",
  householdSection: "Husstand",
  householdSectionHint: "Kode, deling og skift af husstand.",
  close: "Luk",

  adminTitle: "Admin",
  adminTagline: "Samlede tal for husstande.",
  adminDisabledTitle: "Admin er slået fra",
  adminDisabledBody:
    "Siden forbliver lukket, indtil den er slået til på serveren.",
  adminPassword: "Adgangskode",
  adminSignIn: "Log ind",
  adminSigningIn: "Logger ind…",
  adminSignOut: "Log ud",
  adminSigningOut: "Logger ud…",
  adminBadPassword: "Forkert adgangskode.",
  adminSignInFailed: "Kunne ikke logge ind. Prøv igen.",
  adminRefresh: "Opdater",
  adminLoadFailed: "Kunne ikke hente tallene.",
  adminTotal: "Husstande i alt",
  adminTotalHint: "Alle husstande der er oprettet i appen.",
  adminActive7: "Aktive seneste 7 dage",
  adminActive7Hint:
    "Husstande der har åbnet deres liste inden for de seneste 7 døgn (rullende vindue, UTC).",
  adminActiveWeek: "Aktive denne ISO-uge",
  adminActiveWeekHint: (weekStart) =>
    `Husstande der har åbnet deres liste i den aktuelle ISO-uge (mandag–søndag, UTC). Ugen startede ${weekStart}.`,
  adminCreatedWeek: "Nye denne ISO-uge",
  adminCreatedWeekHint: "Husstande oprettet siden mandag kl. 00:00 UTC.",
  adminHistoryTitle: "Seneste uger",
  adminHistoryHint:
    "Antal forskellige husstande med aktivitet i hver ISO-uge (UTC). At åbne listen tæller. Uger fra før denne optælling er udfyldt ud fra hvornår husstanden blev oprettet, og ud fra varernes og købenes tidspunkter.",
  adminWeek: "Uge fra",
  adminHouseholds: "Husstande",
  adminThisWeek: "Denne uge",
  adminThrottleNote:
    "Et åbent liste-faneblad tæller, også uden ændringer. Tidspunktet gemmes højst hvert 15. minut.",
  adminUpdated: "Opdateret",
};

const en: Messages = {
  brand: "Grocery List",
  homeTagline:
    "One shared list for the two of you. Check items in the store — the other person sees it right away.",
  installTitle: "Add to Home Screen",
  installIphone:
    "iPhone: Open in Safari → Share → More → Add to Home Screen",
  installAndroid:
    "Android: Chrome menu → Add to Home screen / Install app",
  loadingHome: "Loading…",
  openingList: "Opening your list…",
  switchHouseholdHint: "Pick another household — or create a new shared list.",
  createList: "Create shared list",
  creating: "Creating…",
  orJoinWithCode: "or join with a code",
  householdCode: "Household code",
  codePlaceholder: "E.g. 7K2M9P",
  openList: "Open list",
  opening: "Opening…",
  joinCodeTooShort: "Enter the household code from your link.",
  createFailed: "Could not create household. Try again.",
  joinFailed: "Could not open the household. Try again.",
  householdMissing: "Household not found.",

  sharedHousehold: "Shared household",
  listTagline: "Drag to sort. Color shows when it is time to buy again.",
  loadingList: "Loading your grocery list…",
  loadFailed: "Could not load the list. Try again in a moment.",
  tryAgain: "Try again",
  toHome: "Back to home",
  emptyTitle: "The list is empty",
  emptyBody:
    "Expand an aisle and add the first item — you both see it right away.",
  noItems: "No items",
  expandCategory: (name) => `Expand ${name}`,
  collapseCategory: (name) => `Collapse ${name}`,
  categoryItemCount: (count) => (count === 1 ? "1 item" : `${count} items`),
  categoryOnToday: (count) =>
    count === 1 ? "1 on today’s list" : `${count} on today’s list`,
  addToCategory: (name) => `Add to ${name}`,
  todaysBuys: "Today’s buys",
  addItem: "Add item",
  itemPlaceholder: "E.g. avocado, milk, dishwasher tabs…",
  aisle: "Aisle",
  addToList: "Add to list",
  adding: "Adding…",
  needItemName: "Enter an item name.",
  alreadyOnToday: "That item is already on today’s list.",
  addFailed: "Could not add the item.",
  updateFailed: "Could not update the item.",
  deleteFailed: "Could not delete the item.",
  reorderFailed: "Could not change the order.",
  saveFailed: "Could not save the change.",
  copyFailed: "Could not copy the link. Copy the address manually.",

  household: "Household",
  share: "Share",
  shareTitle: "Share with your partner",
  shareBody: "Send the code or link — you both open the same list.",
  code: "Code",
  link: "Link",
  copyLink: "Copy link",
  copied: "Copied",
  switchHousehold: "Switch household",

  editItem: "Edit item",
  editItemBody: "Change the name or note, or move the item to another aisle.",
  name: "Name",
  note: "Note",
  notePlaceholder: "E.g. the organic one",
  noteHint: "Shown in small text under the item — including on today’s list.",
  noteTooLong: (max) => `A note can be at most ${max} characters.`,
  clearNote: "Remove note",
  cancel: "Cancel",
  save: "Save",
  saving: "Saving…",
  removeItem: "Remove item?",
  removeItemBody: "The item is removed from the list for both of you.",
  removeItemBodyNamed: (name) =>
    `“${name}” will be removed from the list for both of you.`,
  remove: "Remove",

  bought: "Bought",
  markBought: (name) => `Mark ${name} as bought`,
  unmarkBought: (name) => `Uncheck ${name}`,
  dragItem: (name) => `Drag to move ${name}`,
  removeItemAria: (name) => `Remove ${name}`,
  dueSoon: "Due soon",
  buyNow: "Should buy now",

  categories: "Categories",
  categoriesBody:
    "Create, rename, recolor, and reorder aisles — both phones see it.",
  newCategory: "New category",
  categoryPlaceholder: "E.g. Frozen",
  add: "Add",
  editCategory: "Edit category",
  editCategoryBody: "Rename or change color. Items follow the new name.",
  color: "Color",
  createCategoryFailed: "Could not create category.",
  saveCategoryFailed: "Could not save the category.",
  reorderCategoriesFailed: "Could not change the order.",
  moveCategoryUp: (name) => `Move ${name} up`,
  moveCategoryDown: (name) => `Move ${name} down`,
  editColorFor: (name) => `Edit color for ${name}`,

  settings: "Settings",
  settingsTitle: "Settings",
  settingsBody: "Language, text size, and layout on this device.",
  handedness: "Handedness",
  handednessHint: "Place «Bought» and «Done» on the left or right.",
  openHousehold: "Housekeeping",
  openGroceries: "Grocery list",
  householdBrand: "Housekeeping",
  householdTagline:
    "This week’s cleaning appears when it is time again. The next time is counted from the last check-off.",
  householdCardTitle: "Cleaning",
  householdCardBody:
    "Recurring chores — sheets, dusting, floors — collect in this week’s cleaning. Same household code as the list.",
  householdJoinBody:
    "Use the same household code as the grocery list. Chores are shared.",
  householdNeedList:
    "No code yet? Create the shared list on the home page — housekeeping uses the same one.",
  openHouseholdPlan: "Open housekeeping",
  loadingChores: "Loading this week’s cleaning…",
  weekCleaning: "This week’s cleaning",
  weekNumber: (week) => `Week ${week}`,
  weekEmpty: "Nothing is due this week.",
  weekEmptyHint: "Chores show up here once their interval has passed.",
  weekAllDone: "All done",
  weekRemaining: (count) => (count === 1 ? "1 left" : `${count} left`),
  choresTitle: "Chores",
  choresEmptyTitle: "No chores yet",
  choresEmptyBody:
    "Add something like the bathroom every week, or sheets every 14 days. Color is just for you — there are no categories.",
  addChore: "Add chore",
  chorePlaceholder: "E.g. dusting, floors, sheets…",
  howOften: "How often",
  intervalWeekly: "Every week",
  intervalFortnight: "Every 14 days",
  interval3Weeks: "Every 3 weeks",
  interval4Weeks: "Every 4 weeks",
  interval6Weeks: "Every 6 weeks",
  interval8Weeks: "Every 8 weeks",
  intervalOnce: "Extra (once)",
  intervalCustom: "Number of days",
  intervalEveryNDays: (days) => `Every ${days} days`,
  customDays: "Days between",
  customDaysPlaceholder: "E.g. 10",
  lastDone: "Last done",
  lastDoneHint: "Optional. Empty means it is due now.",
  needChoreName: "Enter a name for the chore.",
  invalidInterval: "Choose an interval from 1 to 366 days, or a one-off extra.",
  choreAddFailed: "Could not add the chore.",
  choreUpdateFailed: "Could not update the chore.",
  choreDeleteFailed: "Could not remove the chore.",
  done: "Done",
  markDone: (name) => `Mark ${name} as done`,
  addToWeek: "This week",
  addToWeekAria: (name) => `Add ${name} to this week's cleaning`,
  statusThisWeek: "This week",
  statusDueAgain: "Due again",
  statusInDays: (days) => `In ${days} days`,
  statusTomorrow: "Tomorrow",
  statusExtra: "Extra",
  statusFinished: "Finished",
  editChore: "Edit chore",
  editChoreBody: "Change the name, note, color, interval, or when it was last done.",
  choreNotePlaceholder: "E.g. remember the windows",
  choreNoteHint: "Shown in small text under the chore — including on this week’s cleaning.",
  removeChore: "Remove chore?",
  removeChoreBody: "The chore is removed for both of you.",
  removeChoreBodyNamed: (name) => `“${name}” will be removed for both of you.`,
  removeChoreAria: (name) => `Remove ${name}`,
  editChoreAria: (name) => `Edit ${name}`,
  shareBodyHousehold: "Send the code or link — you both open the same cleaning plan.",
  leftHanded: "Left-handed",
  rightHanded: "Right-handed",
  language: "Language",
  languageHint:
    "Per device. With no choice, the hostname sets the default (householdlist.eu = English).",
  danish: "Dansk",
  english: "English",
  largeText: "Large text",
  largeTextHint:
    "Makes item and chore names larger on this phone. The rest of the screen stays as it is.",
  largeTextNormal: "Normal",
  largeTextLarge: "Large",
  largeTextOn: "Turn large text off",
  largeTextOff: "Turn large text on",
  cadenceTitle: "Time to buy again",
  cadenceBody:
    "Colors are based on the time between your «bought» checkmarks on the same item. When that usual interval has elapsed again, the item is highlighted: soft yellow when due soon, a warmer tint when you should buy now. At least two past purchases are needed before a color can be learned.",
  privacyTitle: "Privacy",
  privacyBody:
    "Item names, notes, and cleaning chores are encrypted on your phone before they are stored. The server only sees ciphertext. Anyone with the household code can read along — the code in the link is still the secret.",
  disclaimerTitle: "Use at your own risk",
  disclaimerBody:
    "A private household tool — not a professional service. Use at your own risk; no warranty.",
  householdSection: "Household",
  householdSectionHint: "Code, sharing, and switching household.",
  close: "Close",

  adminTitle: "Admin",
  adminTagline: "Aggregate household figures.",
  adminDisabledTitle: "Admin is turned off",
  adminDisabledBody: "This page stays closed until it is turned on for the server.",
  adminPassword: "Password",
  adminSignIn: "Sign in",
  adminSigningIn: "Signing in…",
  adminSignOut: "Sign out",
  adminSigningOut: "Signing out…",
  adminBadPassword: "Wrong password.",
  adminSignInFailed: "Could not sign in. Try again.",
  adminRefresh: "Refresh",
  adminLoadFailed: "Could not load the figures.",
  adminTotal: "Households in total",
  adminTotalHint: "Every household created in the app.",
  adminActive7: "Active in the last 7 days",
  adminActive7Hint:
    "Households that opened their list within the last 7 days (rolling window, UTC).",
  adminActiveWeek: "Active this ISO week",
  adminActiveWeekHint: (weekStart) =>
    `Households that opened their list during the current ISO week (Monday–Sunday, UTC). The week started ${weekStart}.`,
  adminCreatedWeek: "New this ISO week",
  adminCreatedWeekHint: "Households created since Monday 00:00 UTC.",
  adminHistoryTitle: "Recent weeks",
  adminHistoryHint:
    "Distinct households with activity in each ISO week (UTC). Opening the list counts. Weeks from before this tracking started are filled in from when the household was created and from item and purchase times.",
  adminWeek: "Week of",
  adminHouseholds: "Households",
  adminThisWeek: "This week",
  adminThrottleNote:
    "An open list counts, even with no edits. The timestamp is saved at most every 15 minutes.",
  adminUpdated: "Updated",
};

const DICTS: Record<Locale, Messages> = { da, en };

type PrefsContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  handedness: Handedness;
  setHandedness: (hand: Handedness) => void;
  largeText: boolean;
  setLargeText: (enabled: boolean) => void;
  t: Messages;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

function subscribeStorage(onStore: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = (event: StorageEvent) => {
    if (
      event.key === "indkobsliste.locale" ||
      event.key === "indkobsliste.handedness" ||
      event.key === LARGE_TEXT_KEY ||
      event.key === null
    ) {
      onStore();
    }
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

function getLocaleSnapshot(): Locale {
  return resolveLocale();
}

function getHandSnapshot(): Handedness {
  return readStoredHandedness();
}

function getLargeTextSnapshot(): boolean {
  return readStoredLargeText();
}

function getServerSnapshotLocale(): Locale {
  return "da";
}

function getServerSnapshotHand(): Handedness {
  return "right";
}

function getServerSnapshotLargeText(): boolean {
  return false;
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const localeFromStore = useSyncExternalStore(
    subscribeStorage,
    getLocaleSnapshot,
    getServerSnapshotLocale,
  );
  const handFromStore = useSyncExternalStore(
    subscribeStorage,
    getHandSnapshot,
    getServerSnapshotHand,
  );
  const largeTextFromStore = useSyncExternalStore(
    subscribeStorage,
    getLargeTextSnapshot,
    getServerSnapshotLargeText,
  );

  // Local overrides so UI updates immediately on same-tab writes
  const [localeOverride, setLocaleOverride] = useState<Locale | null>(null);
  const [handOverride, setHandOverride] = useState<Handedness | null>(null);
  const [largeTextOverride, setLargeTextOverride] = useState<boolean | null>(
    null,
  );

  const locale = localeOverride ?? localeFromStore;
  const handedness = handOverride ?? handFromStore;
  const largeText = largeTextOverride ?? largeTextFromStore;

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Re-apply from storage so hydration (server snapshot is off) and Strict Mode
  // remounts do not wipe the attribute the boot script set before first paint.
  useLayoutEffect(() => {
    applyLargeText(largeTextOverride ?? readStoredLargeText());
  }, [largeText, largeTextOverride]);

  const setLocale = useCallback((next: Locale) => {
    writeStoredLocale(next);
    setLocaleOverride(next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
  }, []);

  const setHandedness = useCallback((next: Handedness) => {
    writeStoredHandedness(next);
    setHandOverride(next);
  }, []);

  const setLargeText = useCallback((next: boolean) => {
    writeStoredLargeText(next);
    applyLargeText(next);
    setLargeTextOverride(next);
  }, []);

  const value = useMemo<PrefsContextValue>(
    () => ({
      locale,
      setLocale,
      handedness,
      setHandedness,
      largeText,
      setLargeText,
      t: DICTS[locale],
    }),
    [handedness, largeText, locale, setHandedness, setLargeText, setLocale],
  );

  return (
    <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
  );
}

export function usePrefs(): PrefsContextValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) {
    throw new Error("usePrefs must be used within PrefsProvider");
  }
  return ctx;
}

export function useT(): Messages {
  return usePrefs().t;
}

/** Warm localStorage read so first paint can skip flicker when possible. */
export function peekStoredLocale(): Locale | null {
  return readStoredLocale();
}
