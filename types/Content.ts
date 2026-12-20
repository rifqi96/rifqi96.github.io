import type { Media } from "./Media";

/** What the console edits with drafts and a history */
export type ContentType = "blog_post" | "project" | "work_experience";

/** What visitors see of an item, whatever its type */
export type ContentStatus = "draft" | "scheduled" | "coming_soon" | "live";

/** What every editable item has */
export interface ContentRow {
  id: string;
  is_published: boolean;
  updated_at: string;
}

/** Unpublished changes of an item. `data` has the columns of its row. */
export interface ContentDraft<Data = Record<string, unknown>> {
  entity_id: string;
  data: Data;
  /** Goes up with every save, to notice a save from another tab */
  revision: number;
  updated_at: string;
}

/** An item as it was published at some point */
export interface ContentVersion<Data = Record<string, unknown>> {
  id: string;
  data: Data;
  created_at: string;
}

/** A gallery image as a project's draft keeps it */
export interface GalleryEntry {
  media_id: string;
  caption: string;
}

/** Uploaded files by id, to show what a draft refers to */
export type MediaById = Record<string, Media>;
