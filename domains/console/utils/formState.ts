/** Object keys in a fixed order: the database returns JSON in its own */
const sortKeys = (value: object) =>
  Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );

/**
 * Comparable copy of form values: equal strings mean nothing changed. An
 * emptied field is "" or null depending on the input, which is the same here.
 */
export const snapshot = (value: unknown): string =>
  JSON.stringify(value, (_key, entry) => {
    if (entry === "") return null;
    return entry && typeof entry === "object" && !Array.isArray(entry)
      ? sortKeys(entry)
      : entry;
  }) ?? "";

/**
 * Form values after a save. Fields stay editable while saving, so a field
 * changed since it was submitted keeps what was typed; the others take the
 * saved value (trimmed text, the publish date that was filled in, …).
 */
export function mergeSaved<T extends object>(
  current: T,
  submitted: T,
  saved: T,
): T {
  const merged = { ...saved };
  for (const key of Object.keys(saved) as (keyof T)[]) {
    if (snapshot(current[key]) !== snapshot(submitted[key])) {
      merged[key] = current[key];
    }
  }
  return merged;
}
