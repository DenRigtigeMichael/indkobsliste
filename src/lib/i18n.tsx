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
import { FEATURE_MESSAGES, type FeatureMessages } from "./i18n-features";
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

export type Messages = FeatureMessages & {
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
  deleteCategoryFailed: string;
  reorderCategoriesFailed: string;
  moveCategoryUp: (name: string) => string;
  moveCategoryDown: (name: string) => string;
  editColorFor: (name: string) => string;
  removeCategory: string;
  removeCategoryBody: (name: string, count: number) => string;
  removeCategoryAria: (name: string) => string;
  moveItemsToCategory: string;
  cannotRemoveLastCategory: string;

  settings: string;
  settingsTitle: string;
  settingsBody: string;
  handedness: string;
  handednessHint: string;
  openHousehold: string;
  openGroceries: string;
  openWhereList: string;
  householdBrand: string;
  householdTagline: string;
  householdCardTitle: string;
  householdCardBody: string;
  householdJoinBody: string;
  householdNeedList: string;
  openHouseholdPlan: string;
  whereBrand: string;
  whereTagline: string;
  whereCardTitle: string;
  whereCardBody: string;
  whereJoinBody: string;
  whereNeedList: string;
  openWherePlan: string;
  loadingWhereList: string;
  shareBodyWhere: string;
  whereEmptyTitle: string;
  whereEmptyBody: string;
  whereFirstCategory: string;
  whereCategoryPlaceholder: string;
  whereCategoryCount: (count: number) => string;
  whereNoPlacesInCategory: string;
  whereAddPlace: string;
  whereAddPlaceBody: string;
  whereAddPlaceTo: (category: string) => string;
  wherePlacePlaceholder: string;
  whereNotePlaceholder: string;
  whereNoteHint: string;
  whereCategoryLabel: string;
  whereLocationLabel: string;
  whereUseMyLocation: string;
  whereLocating: string;
  whereUpdateLocation: string;
  whereClearLocation: string;
  whereManualToggle: string;
  whereManualHide: string;
  whereManualLabel: string;
  whereManualPlaceholder: string;
  whereManualHint: string;
  whereApplyCoords: string;
  whereInvalidCoords: string;
  whereAccuracy: (meters: number) => string;
  whereNoCoords: string;
  whereAddGps: string;
  whereSavedDate: (date: string) => string;
  whereOpenMaps: string;
  whereOpenMapsAria: (name: string) => string;
  whereAppleMaps: string;
  whereGoogleMaps: string;
  whereCopyCoords: string;
  whereCoordsCopied: string;
  whereGeoUnsupported: string;
  whereGeoInsecure: string;
  whereGeoDenied: string;
  whereGeoUnavailable: string;
  whereGeoTimeout: string;
  whereNeedPlaceName: string;
  whereNeedCategory: string;
  whereNeedCategoryName: string;
  whereDuplicateCategory: string;
  whereNameTooLong: (max: number) => string;
  whereCategoryTooLong: (max: number) => string;
  wherePlaceAddFailed: string;
  wherePlaceUpdateFailed: string;
  wherePlaceDeleteFailed: string;
  whereCategoryCreateFailed: string;
  whereCategoryUpdateFailed: string;
  whereCategoryDeleteFailed: string;
  whereCategoryReorderFailed: string;
  whereEditPlace: string;
  whereEditPlaceBody: string;
  whereEditPlaceAria: (name: string) => string;
  whereRemovePlace: string;
  whereRemovePlaceBody: string;
  whereRemovePlaceBodyNamed: (name: string) => string;
  whereRemovePlaceAria: (name: string) => string;
  whereCategoriesTitle: string;
  whereCategoriesBody: string;
  whereEditCategoryBody: string;
  whereRemoveCategory: string;
  whereRemoveCategoryBody: (name: string, count: number) => string;
  whereRemoveCategoryAria: (name: string) => string;
  locationHelpTitle: string;
  locationHelpIntro: string;
  locationHelpIphone: string;
  locationHelpAndroid: string;
  locationHelpPwa: string;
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
  ...FEATURE_MESSAGES.da,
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
    "Opret, omdøb, farvelæg, flyt og fjern afdelinger — begge telefoner ser det.",
  newCategory: "Ny kategori",
  categoryPlaceholder: "Fx Frost",
  add: "Tilføj",
  editCategory: "Ret kategori",
  editCategoryBody: "Omdøb eller skift farve. Varer følger det nye navn.",
  color: "Farve",
  createCategoryFailed: "Kunne ikke oprette kategori.",
  saveCategoryFailed: "Kunne ikke gemme kategorien.",
  deleteCategoryFailed: "Kunne ikke fjerne kategorien.",
  reorderCategoriesFailed: "Kunne ikke ændre rækkefølgen.",
  moveCategoryUp: (name) => `Flyt ${name} op`,
  moveCategoryDown: (name) => `Flyt ${name} ned`,
  editColorFor: (name) => `Ret farve for ${name}`,
  removeCategory: "Fjern kategori?",
  removeCategoryBody: (name, count) =>
    count > 0
      ? `“${name}” fjernes for jer begge. ${count === 1 ? "1 vare" : `${count} varer`} flyttes til den valgte kategori — ingen varer slettes.`
      : `Kategorien “${name}” fjernes for jer begge. Ingen varer slettes.`,
  removeCategoryAria: (name) => `Fjern kategorien ${name}`,
  moveItemsToCategory: "Flyt varer til",
  cannotRemoveLastCategory: "Der skal være mindst én kategori tilbage.",

  settings: "Indstillinger",
  settingsTitle: "Indstillinger",
  settingsBody: "Sprog, tekststørrelse og layout på denne enhed.",
  handedness: "Hånd",
  handednessHint:
    "Placér «Købt», «Gjort» og «Kort» til venstre eller højre.",
  openHousehold: "Husholdning",
  openGroceries: "Indkøbsliste",
  openWhereList: "Hvor-liste",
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
  whereBrand: "Hvor-liste",
  whereTagline:
    "Gem GPS-steder i jeres egne kategorier — kamille, brombær, kogler og mos — så I nemt finder tilbage måneder senere.",
  whereCardTitle: "Hvor-liste",
  whereCardBody:
    "Opret egne kategorier og markér GPS-koordinater på gåturen, så I begge kan finde tilbage til kamille, brombær, kogler og mos.",
  whereJoinBody:
    "Brug den samme husstandskode som indkøbslisten. Kategorier og steder er fælles.",
  whereNeedList:
    "Ingen kode endnu? Opret den fælles liste på forsiden — Hvor-listen bruger den samme.",
  openWherePlan: "Åbn Hvor-listen",
  loadingWhereList: "Henter jeres Hvor-liste…",
  shareBodyWhere:
    "Send koden eller linket — begge åbner den samme Hvor-liste.",
  whereEmptyTitle: "Ingen kategorier endnu",
  whereEmptyBody:
    "Start med en kategori — fx Urter, Bær eller Julepynt — og gem steder med GPS direkte på gåturen.",
  whereFirstCategory: "Opret første kategori",
  whereCategoryPlaceholder: "Fx Urter, Julepynt…",
  whereCategoryCount: (count) => (count === 1 ? "1 sted" : `${count} steder`),
  whereNoPlacesInCategory: "Ingen steder i denne kategori endnu.",
  whereAddPlace: "Gem nyt sted",
  whereAddPlaceBody:
    "Gem navn, kategori og GPS-placering, så I begge kan finde stedet igen.",
  whereAddPlaceTo: (category) => `Gem sted i ${category}`,
  wherePlacePlaceholder: "Fx kamille, brombær, kogler, mos…",
  whereNotePlaceholder: "Fx ved stien til højre for egetræet",
  whereNoteHint: "Valgfri huskeregel — vises under stedet.",
  whereCategoryLabel: "Kategori",
  whereLocationLabel: "GPS-placering",
  whereUseMyLocation: "Brug min placering",
  whereLocating: "Finder GPS-placering…",
  whereUpdateLocation: "Opdater med min placering",
  whereClearLocation: "Fjern GPS",
  whereManualToggle: "Indtast koordinater manuelt",
  whereManualHide: "Skjul manuel indtastning",
  whereManualLabel: "Koordinater (bredde, længde)",
  whereManualPlaceholder: "Fx 55.6761, 12.5683",
  whereManualHint:
    "Du kan skrive breddegrad og længdegrad eller indsætte et kort-link.",
  whereApplyCoords: "Brug koordinater",
  whereInvalidCoords:
    "Kunne ikke læse koordinaterne. Skriv fx 55.6761, 12.5683.",
  whereAccuracy: (meters) => `±${meters} m`,
  whereNoCoords: "Ingen GPS gemt",
  whereAddGps: "Tilføj GPS",
  whereSavedDate: (date) => `Gemt ${date}`,
  whereOpenMaps: "Kort",
  whereOpenMapsAria: (name) => `Åbn ${name} i kort`,
  whereAppleMaps: "Apple Kort",
  whereGoogleMaps: "Google Maps",
  whereCopyCoords: "Kopiér koordinater",
  whereCoordsCopied: "Koordinater kopieret",
  whereGeoUnsupported:
    "Denne browser understøtter ikke GPS. Indtast koordinater manuelt i stedet.",
  whereGeoInsecure:
    "GPS kræver en sikker forbindelse (HTTPS). Indtast koordinater manuelt i stedet.",
  whereGeoDenied:
    "Adgang til placering blev afvist. Se hjælp under Indstillinger (tandhjulet øverst), eller indtast koordinater manuelt.",
  whereGeoUnavailable:
    "Kunne ikke finde GPS-signal lige nu. Prøv igen udenfor, eller indtast koordinater manuelt.",
  whereGeoTimeout:
    "Det tog for lang tid at finde GPS-placering. Prøv igen, eller indtast koordinater manuelt.",
  whereNeedPlaceName: "Skriv et navn på stedet.",
  whereNeedCategory: "Vælg en kategori.",
  whereNeedCategoryName: "Skriv et kategorinavn.",
  whereDuplicateCategory: "Kategorien findes allerede.",
  whereNameTooLong: (max) => `Navnet må højst være ${max} tegn.`,
  whereCategoryTooLong: (max) => `Kategorinavnet må højst være ${max} tegn.`,
  wherePlaceAddFailed: "Kunne ikke gemme stedet.",
  wherePlaceUpdateFailed: "Kunne ikke opdatere stedet.",
  wherePlaceDeleteFailed: "Kunne ikke fjerne stedet.",
  whereCategoryCreateFailed: "Kunne ikke oprette kategorien.",
  whereCategoryUpdateFailed: "Kunne ikke gemme kategorien.",
  whereCategoryDeleteFailed: "Kunne ikke fjerne kategorien.",
  whereCategoryReorderFailed: "Kunne ikke ændre rækkefølgen.",
  whereEditPlace: "Ret sted",
  whereEditPlaceBody:
    "Ændr navn, kategori, note eller opdater GPS-koordinaterne.",
  whereEditPlaceAria: (name) => `Ret ${name}`,
  whereRemovePlace: "Fjern sted?",
  whereRemovePlaceBody: "Stedet fjernes fra Hvor-listen for jer begge.",
  whereRemovePlaceBodyNamed: (name) =>
    `“${name}” fjernes fra Hvor-listen for jer begge.`,
  whereRemovePlaceAria: (name) => `Fjern ${name}`,
  whereCategoriesTitle: "Kategorier",
  whereCategoriesBody:
    "Opret, omdøb, farvelæg og flyt jeres egne kategorier på Hvor-listen.",
  whereEditCategoryBody:
    "Omdøb eller skift farve. Alle steder i kategorien følger med.",
  whereRemoveCategory: "Fjern kategori?",
  whereRemoveCategoryBody: (name, count) =>
    count > 0
      ? `“${name}” og ${count === 1 ? "1 gemt sted" : `${count} gemte steder`} fjernes for jer begge.`
      : `Kategorien “${name}” fjernes for jer begge.`,
  whereRemoveCategoryAria: (name) => `Fjern kategorien ${name}`,
  locationHelpTitle: "GPS og placering (Hvor-liste)",
  locationHelpIntro:
    "Hvor-listen bruger telefonens GPS, når du trykker «Brug min placering». Browseren spørger om lov første gang — også hvis du åbner appen fra hjemmeskærmen.",
  locationHelpIphone:
    "iPhone (Safari): Åbn Indstillinger → Anonymitet og sikkerhed → Lokalitetstjenester (slå til) → Safari-websteder → «Mens appen bruges». Du kan også trykke på sideindstillinger ved adresselinjen i Safari → Webstedsindstillinger → Lokalitet → Tillad.",
  locationHelpAndroid:
    "Android (Chrome): Tryk på indstillingsikonet ved adresselinjen → Tilladelser → Placering → Tillad (eller Chrome-menu → Indstillinger → Indstillinger for websites → Placering).",
  locationHelpPwa:
    "Hjemmeskærms-app: Første gang du åbner fra hjemmeskærmen, kan telefonen spørge igen. Hvis GPS ikke virker, kan du altid indtaste koordinater manuelt.",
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
    "Gør varenavne, pligtnavne og stednavne større på denne telefon. Resten af skærmen bliver som den er.",
  largeTextNormal: "Normal",
  largeTextLarge: "Stor",
  cadenceTitle: "Tid til at købe igen",
  cadenceBody:
    "Farverne bygger på tiden mellem jeres «købt»-afkrydsninger på samme vare. Når det typiske interval er gået igen, fremhæves varen: blød gul når det snart er tid, varmere farve når I bør købe nu. Der skal mindst to tidligere køb til, før farven kan læres.",
  privacyTitle: "Privatliv",
  privacyBody:
    "Varenavne, noter, rengøringspligter samt kategorier, steder og GPS-koordinater på Hvor-listen krypteres på din telefon før de gemmes. Serveren ser kun ciphertext. Alle med husstandskoden kan læse med — koden i linket er stadig hemmeligheden.",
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
  ...FEATURE_MESSAGES.en,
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
    "Create, rename, recolor, reorder, and remove aisles — both phones see it.",
  newCategory: "New category",
  categoryPlaceholder: "E.g. Frozen",
  add: "Add",
  editCategory: "Edit category",
  editCategoryBody: "Rename or change color. Items follow the new name.",
  color: "Color",
  createCategoryFailed: "Could not create category.",
  saveCategoryFailed: "Could not save the category.",
  deleteCategoryFailed: "Could not remove the category.",
  reorderCategoriesFailed: "Could not change the order.",
  moveCategoryUp: (name) => `Move ${name} up`,
  moveCategoryDown: (name) => `Move ${name} down`,
  editColorFor: (name) => `Edit color for ${name}`,
  removeCategory: "Remove category?",
  removeCategoryBody: (name, count) =>
    count > 0
      ? `“${name}” will be removed for both of you. ${count === 1 ? "1 item" : `${count} items`} will be moved to the chosen category — no items are deleted.`
      : `The category “${name}” will be removed for both of you. No items are deleted.`,
  removeCategoryAria: (name) => `Remove category ${name}`,
  moveItemsToCategory: "Move items to",
  cannotRemoveLastCategory: "At least one category must remain.",

  settings: "Settings",
  settingsTitle: "Settings",
  settingsBody: "Language, text size, and layout on this device.",
  handedness: "Handedness",
  handednessHint: "Place «Bought», «Done», and «Maps» on the left or right.",
  openHousehold: "Housekeeping",
  openGroceries: "Grocery list",
  openWhereList: "Where-list",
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
  whereBrand: "Where-list",
  whereTagline:
    "Save GPS spots in your own categories — chamomile, blackberries, pine cones, and moss — so you can find your way back months later.",
  whereCardTitle: "Where-list",
  whereCardBody:
    "Create your own categories and mark GPS coordinates on walks so you can both find chamomile, blackberries, pine cones, and moss again.",
  whereJoinBody:
    "Use the same household code as the grocery list. Categories and spots are shared.",
  whereNeedList:
    "No code yet? Create the shared list on the home page — the Where-list uses the same one.",
  openWherePlan: "Open Where-list",
  loadingWhereList: "Loading your Where-list…",
  shareBodyWhere:
    "Send the code or link — you both open the same Where-list.",
  whereEmptyTitle: "No categories yet",
  whereEmptyBody:
    "Start with a category — e.g. Herbs, Berries, or Christmas decor — and save spots with GPS right from your walk.",
  whereFirstCategory: "Create first category",
  whereCategoryPlaceholder: "E.g. Herbs, Christmas decor…",
  whereCategoryCount: (count) => (count === 1 ? "1 spot" : `${count} spots`),
  whereNoPlacesInCategory: "No spots in this category yet.",
  whereAddPlace: "Save new spot",
  whereAddPlaceBody:
    "Save a name, category, and GPS spot so you can both find it again.",
  whereAddPlaceTo: (category) => `Save spot in ${category}`,
  wherePlacePlaceholder: "E.g. chamomile, blackberries, pine cones, moss…",
  whereNotePlaceholder: "E.g. by the path to the right of the oak tree",
  whereNoteHint: "Optional reminder — shown under the spot.",
  whereCategoryLabel: "Category",
  whereLocationLabel: "GPS location",
  whereUseMyLocation: "Use my location",
  whereLocating: "Finding GPS location…",
  whereUpdateLocation: "Update with my location",
  whereClearLocation: "Remove GPS",
  whereManualToggle: "Enter coordinates manually",
  whereManualHide: "Hide manual entry",
  whereManualLabel: "Coordinates (latitude, longitude)",
  whereManualPlaceholder: "E.g. 55.6761, 12.5683",
  whereManualHint:
    "Type latitude and longitude, or paste a maps link.",
  whereApplyCoords: "Use coordinates",
  whereInvalidCoords:
    "Could not read those coordinates. Try e.g. 55.6761, 12.5683.",
  whereAccuracy: (meters) => `±${meters} m`,
  whereNoCoords: "No GPS saved",
  whereAddGps: "Add GPS",
  whereSavedDate: (date) => `Saved ${date}`,
  whereOpenMaps: "Maps",
  whereOpenMapsAria: (name) => `Open ${name} in Maps`,
  whereAppleMaps: "Apple Maps",
  whereGoogleMaps: "Google Maps",
  whereCopyCoords: "Copy coordinates",
  whereCoordsCopied: "Coordinates copied",
  whereGeoUnsupported:
    "This browser does not support GPS. Enter coordinates manually instead.",
  whereGeoInsecure:
    "GPS requires a secure connection (HTTPS). Enter coordinates manually instead.",
  whereGeoDenied:
    "Location permission was denied. See the help card in Settings (the gear icon above), or enter coordinates manually.",
  whereGeoUnavailable:
    "Could not get a GPS signal right now. Try again outdoors, or enter coordinates manually.",
  whereGeoTimeout:
    "Finding your GPS location took too long. Try again, or enter coordinates manually.",
  whereNeedPlaceName: "Enter a name for the spot.",
  whereNeedCategory: "Choose a category.",
  whereNeedCategoryName: "Enter a category name.",
  whereDuplicateCategory: "That category already exists.",
  whereNameTooLong: (max) => `The name can be at most ${max} characters.`,
  whereCategoryTooLong: (max) =>
    `The category name can be at most ${max} characters.`,
  wherePlaceAddFailed: "Could not save the spot.",
  wherePlaceUpdateFailed: "Could not update the spot.",
  wherePlaceDeleteFailed: "Could not remove the spot.",
  whereCategoryCreateFailed: "Could not create the category.",
  whereCategoryUpdateFailed: "Could not save the category.",
  whereCategoryDeleteFailed: "Could not remove the category.",
  whereCategoryReorderFailed: "Could not change the order.",
  whereEditPlace: "Edit spot",
  whereEditPlaceBody:
    "Change the name, category, note, or update the GPS coordinates.",
  whereEditPlaceAria: (name) => `Edit ${name}`,
  whereRemovePlace: "Remove spot?",
  whereRemovePlaceBody: "The spot is removed from the Where-list for both of you.",
  whereRemovePlaceBodyNamed: (name) =>
    `“${name}” will be removed from the Where-list for both of you.`,
  whereRemovePlaceAria: (name) => `Remove ${name}`,
  whereCategoriesTitle: "Categories",
  whereCategoriesBody:
    "Create, rename, recolor, and reorder your own categories on the Where-list.",
  whereEditCategoryBody:
    "Rename or change color. All spots in the category stay with it.",
  whereRemoveCategory: "Remove category?",
  whereRemoveCategoryBody: (name, count) =>
    count > 0
      ? `“${name}” and ${count === 1 ? "1 saved spot" : `${count} saved spots`} will be removed for both of you.`
      : `The category “${name}” will be removed for both of you.`,
  whereRemoveCategoryAria: (name) => `Remove category ${name}`,
  locationHelpTitle: "GPS & location (Where-list)",
  locationHelpIntro:
    "The Where-list uses your phone’s GPS when you tap «Use my location». Your browser asks for permission the first time — including when opened from the home screen.",
  locationHelpIphone:
    "iPhone (Safari): Open Settings → Privacy & Security → Location Services (turn on) → Safari Websites → «While Using the App». You can also tap the site settings icon in Safari’s address bar → Website Settings → Location → Allow.",
  locationHelpAndroid:
    "Android (Chrome): Tap the site settings icon next to the address bar → Permissions → Location → Allow (or Chrome menu → Settings → Site settings → Location).",
  locationHelpPwa:
    "Home-screen app: Your phone may ask for permission again the first time you open it from the home screen. If GPS is unavailable, you can always enter coordinates manually.",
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
    "Makes item, chore, and spot names larger on this phone. The rest of the screen stays as it is.",
  largeTextNormal: "Normal",
  largeTextLarge: "Large",
  cadenceTitle: "Time to buy again",
  cadenceBody:
    "Colors are based on the time between your «bought» checkmarks on the same item. When that usual interval has elapsed again, the item is highlighted: soft yellow when due soon, a warmer tint when you should buy now. At least two past purchases are needed before a color can be learned.",
  privacyTitle: "Privacy",
  privacyBody:
    "Item names, notes, cleaning chores, and Where-list categories, spots, and GPS coordinates are encrypted on your phone before they are stored. The server only sees ciphertext. Anyone with the household code can read along — the code in the link is still the secret.",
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
