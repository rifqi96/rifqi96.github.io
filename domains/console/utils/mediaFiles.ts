import type { MediaUsage } from "@/types/Content";
import type { Media } from "@/types/Media";

/** Larger images make the site slow */
export const MAX_IMAGE_SIZE = 8 * 1024 * 1024;

export const isImage = (file: { type: string }) =>
  file.type.startsWith("image/");

/**
 * A file name Storage accepts and an address can hold. Screenshots on a Mac
 * have a special space in their name, which Storage refuses.
 */
export function toStorageName(name: string) {
  const dot = name.lastIndexOf(".");
  const clean = (text: string) =>
    text
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const base = clean(dot > 0 ? name.slice(0, dot) : name) || "file";
  const extension = dot > 0 ? clean(name.slice(dot + 1)).toLowerCase() : "";
  return extension ? `${base}.${extension}` : base;
}

/** "240 KB" */
export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const PLACES: MediaUsage["place"][] = ["item", "draft", "history"];

/**
 * Where each file is used, by file id: every item once, at the place that
 * matters most (on the item itself before its draft or history).
 */
export function groupUsage(usage: MediaUsage[]) {
  const sorted = [...usage].sort(
    (a, b) => PLACES.indexOf(a.place) - PLACES.indexOf(b.place),
  );
  const grouped = new Map<string, MediaUsage[]>();
  for (const entry of sorted) {
    const entries = grouped.get(entry.media_id) ?? [];
    if (entries.some(({ entity_id: id }) => id === entry.entity_id)) continue;
    grouped.set(entry.media_id, [...entries, entry]);
  }
  return grouped;
}

export type MediaFilter = "all" | "used" | "unused";

export const filterMedia = (
  files: Media[],
  usage: Map<string, MediaUsage[]>,
  query: string,
  filter: MediaFilter,
) => {
  const search = query.trim().toLowerCase();
  return files.filter(
    (file) =>
      file.file_name.toLowerCase().includes(search) &&
      (filter === "all" || usage.has(file.id) === (filter === "used")),
  );
};
