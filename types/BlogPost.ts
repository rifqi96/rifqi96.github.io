import type { PostBrief } from "./Ai";
import type { Media } from "./Media";
import type { UserProfile } from "./User";

/** Block of the first blog editor (removed) */
export interface ContentBlock {
  id: string;
  type: string;
  content: any;
  attrs?: Record<string, any>;
}

export interface BlogPost {
  id: string;
  title: string;
  /** URL part of the post: /blog/<slug> */
  slug: string;
  /** Shown in the list, in search results and link previews */
  description: string;
  /** HTML from the console editor */
  content: string;
  /** Only written by the first blog editor; the site renders `content` */
  content_blocks?: ContentBlock[];
  is_published: boolean;
  /** With `is_published`: the post is live from this moment */
  published_at?: string | null;
  image_url?: string | null;
  media_id?: string | null;
  media?: Media | null;
  tags: string[];
  order: number;
  /**
   * Answers given to the AI writer, kept to regenerate later. Superadmins
   * only: loaded apart from the row, for the edit form
   */
  ai_brief?: PostBrief | null;
  created_at: string;
  updated_at: string;
  author_id: string;
  author?: UserProfile;
}

/** What the public blog list needs of a post */
export type BlogPostSummary = Pick<
  BlogPost,
  | "id"
  | "title"
  | "slug"
  | "description"
  | "tags"
  | "image_url"
  | "media"
  | "published_at"
>;

/** A post on its own page */
export type BlogPostPage = BlogPostSummary &
  Pick<BlogPost, "content" | "updated_at">;
