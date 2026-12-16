/**
 * Read the value of a string field from JSON that is still streaming in,
 * e.g. `{"description":"Built a dash` → "Built a dash". Returns null until
 * the field has started. Escapes are decoded; an escape cut off at the end
 * is left out until the rest arrives.
 */
export function readPartialJsonString(
  buffer: string,
  key: string,
): string | null {
  const match = new RegExp(`"${key}"\\s*:\\s*"`).exec(buffer);
  if (!match) return null;

  let text = "";
  for (
    let index = match.index + match[0].length;
    index < buffer.length;
    index++
  ) {
    const char = buffer[index];
    if (char === '"') return text;
    if (char !== "\\") {
      text += char;
      continue;
    }
    const next = buffer[index + 1];
    if (next === undefined) return text;
    if (next === "u") {
      const hex = buffer.slice(index + 2, index + 6);
      if (hex.length < 4) return text;
      text += String.fromCharCode(Number.parseInt(hex, 16));
      index += 5;
      continue;
    }
    const escapes: Record<string, string> = {
      n: "\n",
      t: "\t",
      r: "\r",
      b: "\b",
      f: "\f",
      '"': '"',
      "\\": "\\",
      "/": "/",
    };
    text += escapes[next] ?? next;
    index += 1;
  }
  return text;
}
