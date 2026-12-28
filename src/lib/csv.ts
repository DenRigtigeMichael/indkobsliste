/** Minimal RFC 4180 CSV reading and writing. */

export type CsvRow = { line: number; cells: string[] };

function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === "\n" || char === "\r")) break;
    else if (!quoted && char in counts) counts[char]!++;
  }
  let best = ",";
  for (const delimiter of [";", "\t"]) {
    if (counts[delimiter]! > counts[best]!) best = delimiter;
  }
  return best;
}

/** Parse CSV text. Blank lines are skipped. Throws on an unclosed quote. */
export function parseCsv(input: string): CsvRow[] {
  const text = input.replace(/^\uFEFF/, "").replace(/^(?:[ \t]*\r?\n)+/, "");
  const delimiter = detectDelimiter(text);
  const rows: CsvRow[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let rowLine = 1;

  const endRow = () => {
    cells.push(cell);
    if (cells.some((value) => value.trim() !== "")) {
      rows.push({ line: rowLine, cells });
    }
    cells = [];
    cell = "";
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        if (char === "\n") line++;
        cell += char;
      }
      continue;
    }
    if (char === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (char === delimiter) {
      cells.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      endRow();
      line++;
      rowLine = line;
    } else {
      cell += char;
    }
  }
  if (quoted) throw new Error("Unclosed quote");
  if (cell !== "" || cells.length > 0) endRow();
  return rows;
}

function quoteCell(value: string): string {
  return /[",;\r\n]|^\s|\s$/.test(value)
    ? `"${value.replace(/"/g, '""')}"`
    : value;
}

export function writeCsv(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map(quoteCell).join(",")).join("\r\n") + "\r\n";
}

/** Keep spreadsheets from running a text cell as a formula. */
export function guardFormula(value: string): string {
  return /^'*[=+\-@]/.test(value) ? `'${value}` : value;
}

export function unguardFormula(value: string): string {
  return /^'+[=+\-@]/.test(value) ? value.slice(1) : value;
}
