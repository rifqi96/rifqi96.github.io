/**
 * Add what was typed to a list of tags or technologies: several at once when
 * they're separated by commas, and none that's already there.
 */
export function addToList(items: string[], text: string): string[] {
  const next = [...items];
  for (const part of text.split(",")) {
    const item = part.trim();
    const isKnown = next.some(
      (other) => other.toLowerCase() === item.toLowerCase(),
    );
    if (item && !isKnown) next.push(item);
  }
  return next;
}
