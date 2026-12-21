/** Keyboard movement in a vertical list of rows (one tab stop, arrows inside). */

/**
 * The row to focus after a key: ArrowDown / ArrowUp step and stop at the ends,
 * Home / End jump. `at` is -1 when focus is outside the list (ArrowDown then
 * enters at the first row). `null` means the key is not a list key.
 */
export const nextRowIndex = (
  key: string,
  at: number,
  count: number,
): number | null => {
  if (count < 1) return null;
  const last = count - 1;
  if (key === "ArrowDown") return Math.min(at + 1, last);
  if (key === "ArrowUp") return Math.max(at - 1, 0);
  if (key === "Home") return 0;
  if (key === "End") return last;
  return null;
};

/**
 * The row that holds the list's single tab stop: the remembered one while it
 * is still shown, else the first (search or a filter may have hidden it).
 */
export const tabStopId = (
  ids: readonly string[],
  active: string | null,
): string | null =>
  active !== null && ids.includes(active) ? active : (ids[0] ?? null);
