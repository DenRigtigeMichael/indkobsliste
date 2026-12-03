/**
 * Today's list (Dagens køb) is the household's checked items — the same
 * rows as the category list, not a second copy. Name comparison happens
 * on plaintext, which only the client has after decryption.
 */
export function normalizeItemName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("da");
}

export function isAlreadyOnTodaysList(
  items: readonly { name: string; checked: boolean }[],
  name: string,
): boolean {
  const needle = normalizeItemName(name);
  if (!needle) return false;
  return items.some(
    (item) => item.checked && normalizeItemName(item.name) === needle,
  );
}
