/**
 * Which category sections are expanded on the household list.
 *
 * A missing name means collapsed. The screen starts from an empty set, so
 * every aisle is collapsed on open. Several aisles may be open together:
 * opening one does not close the others, and adding an item only ensures
 * that aisle is open.
 */

export function isAisleOpen(open: ReadonlySet<string>, aisle: string): boolean {
  return open.has(aisle);
}

export function toggleAisle(
  open: ReadonlySet<string>,
  aisle: string,
): Set<string> {
  const next = new Set(open);
  if (next.has(aisle)) next.delete(aisle);
  else next.add(aisle);
  return next;
}

/** Open this aisle. Other open aisles stay open. */
export function expandAisle(
  open: ReadonlySet<string>,
  aisle: string,
): ReadonlySet<string> {
  if (open.has(aisle)) return open;
  const next = new Set(open);
  next.add(aisle);
  return next;
}

/** Keep a section open across a rename. */
export function renameOpenAisle(
  open: ReadonlySet<string>,
  from: string,
  to: string,
): ReadonlySet<string> {
  if (from === to || !open.has(from)) return open;
  const next = new Set(open);
  next.delete(from);
  if (to) next.add(to);
  return next;
}

/** Drop a removed category from the set of open sections. */
export function removeOpenAisle(
  open: ReadonlySet<string>,
  aisle: string,
): ReadonlySet<string> {
  if (!open.has(aisle)) return open;
  const next = new Set(open);
  next.delete(aisle);
  return next;
}

/** Total items in an aisle, and how many of them are on Dagens køb. */
export function aisleItemCounts(items: readonly { checked: boolean }[]): {
  total: number;
  onToday: number;
} {
  let onToday = 0;
  for (const item of items) {
    if (item.checked) onToday += 1;
  }
  return { total: items.length, onToday };
}
