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

/** A post, project or work experience as the console lists it */
export interface ContentItem {
  type: ContentType;
  id: string;
  title: string;
  /** Tags, technologies or the period */
  detail: string;
  status: ContentStatus;
  /** A draft differs from what is on the site */
  hasChanges: boolean;
  /** Last change to the item or its draft */
  editedAt: string;
  mediaId: string | null;
  /** Address of the cover or logo; "" without one */
  image: string;
  /** Path of its page on the site, when visitors can open it */
  path: string | null;
  /** Posts: when it goes or went live */
  publishAt: string | null;
  isFeatured: boolean;
  /** Open points of "Before you publish" */
  problems: PublishCheck[];
  /** Everything the search looks at */
  keywords: string;
}

/** Where a file is used */
export interface MediaUsage {
  media_id: string;
  entity_type: ContentType;
  entity_id: string;
  place: "item" | "draft" | "history";
}

/** One line of "Before you publish" */
export interface PublishCheck {
  label: string;
  /** Says it when the label alone doesn't: "No cover image" */
  missing?: string;
  ok: boolean;
  /** Has to be fixed first; the others are only advice */
  required?: boolean;
  /** Id of the field to go to */
  field?: string;
}
