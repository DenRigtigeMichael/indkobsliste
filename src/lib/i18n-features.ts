import type { CsvIssue } from "./list-csv";

const da = {
  weeksLabel: "Hvornår på året",
  weeksHint: "Tryk på en uge, eller træk hen over flere uger for at markere eller fjerne dem.",
  weeksNone: "Ingen uger markeret",
  weeksClear: "Ryd uger",
  weeksSummary: (ranges: string) => `Uge ${ranges}`,
  weeksCount: (count: number) => (count === 1 ? "1 uge" : `${count} uger`),
  weeksNow: "Nu",
  weeksCell: (week: number, month: string) => `Uge ${week}, ${month}`,

  currentTitle: "Aktuelt",
  currentEmpty: "Intet er aktuelt denne uge.",
  currentEmptyHint: "Steder dukker op her i de uger, I har markeret.",

  csvTitle: "CSV-eksport og import",
  csvHint:
    "Eksport gemmer listen som en læsbar fil på din enhed. Import tilføjer nye rækker og ændrer eller sletter aldrig det, I allerede har.",
  csvExport: "Eksportér",
  csvImport: "Importér",
  csvExportAria: (list: string) => `Eksportér ${list} som CSV`,
  csvImportAria: (list: string) => `Importér ${list} fra CSV`,
  csvWorking: "Arbejder…",
  csvExported: (count: number) =>
    count === 1 ? "1 række eksporteret." : `${count} rækker eksporteret.`,
  csvExportFailed: "Kunne ikke eksportere listen. Prøv igen.",
  csvImportFailed: "Kunne ikke importere. Intet blev tilføjet.",
  csvFileTooLarge: "Filen er for stor (højst 1 MB).",
  csvPreviewTitle: (file: string) => `Import fra ${file}`,
  csvPreviewAdd: (count: number) =>
    count === 1 ? "1 ny række bliver tilføjet." : `${count} nye rækker bliver tilføjet.`,
  csvPreviewSkip: (count: number) =>
    count === 1
      ? "1 række findes allerede og springes over."
      : `${count} rækker findes allerede og springes over.`,
  csvPreviewCategories: (names: string) => `Nye kategorier: ${names}`,
  csvNothingToAdd: "Alle rækker findes allerede. Intet at tilføje.",
  csvConfirm: "Tilføj rækker",
  csvImported: (count: number) =>
    count === 1 ? "1 række tilføjet." : `${count} rækker tilføjet.`,
  csvIssuesTitle: "Filen kan ikke importeres. Ret fejlene og prøv igen.",
  csvMoreIssues: (count: number) => `…og ${count} flere.`,
  csvValidCategories: (names: string) => `Gyldige kategorier: ${names}`,
  csvLine: (line: number) => `Linje ${line}: `,
  csvFallbackCategory: "Andet",
  csvFormatTitle: "Sådan skal CSV-filen se ud",
  csvFormatIntro:
    "Første linje er kolonnenavnene nedenfor. Kun name er påkrævet. Brug komma eller semikolon, og sæt tekst med komma i anførselstegn. Højst 500 rækker.",
  csvFormatPlaces:
    "category: ny kategori oprettes automatisk, tom = Andet. latitude og longitude: begge eller ingen, fx 55.6761 og 12.5683. weeks: uger 1–53, fx \"12-17,40\".",
  csvFormatItems:
    "category: en af jeres eksisterende afdelinger, tom = den første. Nye varer kommer ind uden flueben.",
  csvFormatChores:
    "interval_days: 1–366, 0 = én gang, tom = 7. color: et farvenavn fra listen nedenfor. last_done: dato som ÅÅÅÅ-MM-DD.",
  csvColors: "Farver",
  csvIssue: (issue: CsvIssue): string => {
    switch (issue.code) {
      case "unreadable": return "Filen kunne ikke læses som CSV. Tjek anførselstegnene.";
      case "empty": return "Filen har ingen rækker.";
      case "missingName": return "Kolonnen name mangler i første linje.";
      case "unknownColumn": return `Ukendt eller gentaget kolonne: ${issue.value}.`;
      case "tooManyRows": return `Filen har mere end ${issue.max} rækker.`;
      case "extraCells": return "For mange felter. Sæt tekst med komma i anførselstegn.";
      case "required": return `${issue.column} mangler.`;
      case "tooLong": return `${issue.column} er længere end ${issue.max} tegn.`;
      case "unknownCategory": return `Ukendt afdeling: ${issue.value}.`;
      case "coordinates": return "latitude og longitude skal begge være gyldige tal.";
      case "weeks": return `Ugyldige uger: ${issue.value}. Brug 1–53, fx 12-17.`;
      case "interval": return `Ugyldigt interval: ${issue.value}. Brug 0–366.`;
      case "color": return `Ukendt farve: ${issue.value}.`;
      case "date": return `Ugyldig dato: ${issue.value}. Brug ÅÅÅÅ-MM-DD.`;
    }
  },

  starterTitle: "Opret jeres rengøringsliste",
  starterBody: "Start med en færdig liste, eller begynd med en tom liste.",
  starterEmpty: "Start tom",
  starterEmptyHint: "Skriv selv jeres pligter ind.",
  starterCount: (count: number) => (count === 1 ? "1 pligt" : `${count} pligter`),
  starterUse: "Brug denne liste",
  starterCopy: "Kopiér fra en anden husstand",
  starterCopyHint: "Skriv koden på en husstand, I allerede bruger. Pligterne kopieres uden historik.",
  starterCopyLoad: "Hent liste",
  starterCopySame: "Det er denne husstands kode.",
  starterCopyNone: "Den husstand har ingen pligter.",
  starterCopyFailed: "Kunne ikke hente listen. Tjek koden.",
  starterFailed: "Kunne ikke oprette listen. Prøv igen.",
  starterNotEmpty: "Listen har allerede fået pligter.",
  starterReopen: "Vælg en startliste",
};

export type FeatureMessages = typeof da;

const en: FeatureMessages = {
  weeksLabel: "When in the year",
  weeksHint: "Tap a week, or drag across several weeks to mark or clear them.",
  weeksNone: "No weeks marked",
  weeksClear: "Clear weeks",
  weeksSummary: (ranges) => `Week ${ranges}`,
  weeksCount: (count) => (count === 1 ? "1 week" : `${count} weeks`),
  weeksNow: "Now",
  weeksCell: (week, month) => `Week ${week}, ${month}`,

  currentTitle: "This week",
  currentEmpty: "Nothing is in season this week.",
  currentEmptyHint: "Spots show up here in the weeks you have marked.",

  csvTitle: "CSV export and import",
  csvHint:
    "Export saves the list as a readable file on your device. Import adds new rows and never changes or deletes what you already have.",
  csvExport: "Export",
  csvImport: "Import",
  csvExportAria: (list) => `Export ${list} as CSV`,
  csvImportAria: (list) => `Import ${list} from CSV`,
  csvWorking: "Working…",
  csvExported: (count) => (count === 1 ? "1 row exported." : `${count} rows exported.`),
  csvExportFailed: "Could not export the list. Try again.",
  csvImportFailed: "Could not import. Nothing was added.",
  csvFileTooLarge: "The file is too large (1 MB at most).",
  csvPreviewTitle: (file) => `Import from ${file}`,
  csvPreviewAdd: (count) =>
    count === 1 ? "1 new row will be added." : `${count} new rows will be added.`,
  csvPreviewSkip: (count) =>
    count === 1
      ? "1 row already exists and will be skipped."
      : `${count} rows already exist and will be skipped.`,
  csvPreviewCategories: (names) => `New categories: ${names}`,
  csvNothingToAdd: "Every row already exists. Nothing to add.",
  csvConfirm: "Add rows",
  csvImported: (count) => (count === 1 ? "1 row added." : `${count} rows added.`),
  csvIssuesTitle: "This file can't be imported. Fix the errors and try again.",
  csvMoreIssues: (count) => `…and ${count} more.`,
  csvValidCategories: (names) => `Valid categories: ${names}`,
  csvLine: (line) => `Line ${line}: `,
  csvFallbackCategory: "Other",
  csvFormatTitle: "How to write the CSV file",
  csvFormatIntro:
    "The first line holds the column names below. Only name is required. Use commas or semicolons, and quote text that contains a comma. Up to 500 rows.",
  csvFormatPlaces:
    "category: a new category is created automatically, empty = Other. latitude and longitude: both or neither, e.g. 55.6761 and 12.5683. weeks: weeks 1–53, e.g. \"12-17,40\".",
  csvFormatItems:
    "category: one of your existing categories, empty = the first. New items arrive unchecked.",
  csvFormatChores:
    "interval_days: 1–366, 0 = one-off, empty = 7. color: a color name from the list below. last_done: a date as YYYY-MM-DD.",
  csvColors: "Colors",
  csvIssue: (issue) => {
    switch (issue.code) {
      case "unreadable": return "The file could not be read as CSV. Check the quotes.";
      case "empty": return "The file has no rows.";
      case "missingName": return "The name column is missing from the first line.";
      case "unknownColumn": return `Unknown or repeated column: ${issue.value}.`;
      case "tooManyRows": return `The file has more than ${issue.max} rows.`;
      case "extraCells": return "Too many fields. Quote text that contains a comma.";
      case "required": return `${issue.column} is missing.`;
      case "tooLong": return `${issue.column} is longer than ${issue.max} characters.`;
      case "unknownCategory": return `Unknown category: ${issue.value}.`;
      case "coordinates": return "latitude and longitude must both be valid numbers.";
      case "weeks": return `Invalid weeks: ${issue.value}. Use 1–53, e.g. 12-17.`;
      case "interval": return `Invalid interval: ${issue.value}. Use 0–366.`;
      case "color": return `Unknown color: ${issue.value}.`;
      case "date": return `Invalid date: ${issue.value}. Use YYYY-MM-DD.`;
    }
  },

  starterTitle: "Create your cleaning list",
  starterBody: "Start from a ready-made list, or begin with an empty one.",
  starterEmpty: "Start empty",
  starterEmptyHint: "Type in your own chores.",
  starterCount: (count) => (count === 1 ? "1 chore" : `${count} chores`),
  starterUse: "Use this list",
  starterCopy: "Copy from another household",
  starterCopyHint: "Enter the code of a household you already use. Chores are copied without their history.",
  starterCopyLoad: "Load list",
  starterCopySame: "That is this household's code.",
  starterCopyNone: "That household has no chores.",
  starterCopyFailed: "Could not load the list. Check the code.",
  starterFailed: "Could not create the list. Try again.",
  starterNotEmpty: "This list already has chores.",
  starterReopen: "Choose a starter list",
};

export const FEATURE_MESSAGES = { da, en };
