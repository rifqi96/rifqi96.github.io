import type { ProjectBrief } from "./Ai";
import type { Media } from "./Media";

export interface Project {
  id: string;
  title: string;
  description: string;
  link?: string | null;
  image_url?: string | null;
  media_id?: string | null;
  media?: Media | null;
  repo_url?: string | null;
  technologies?: string[];
  start_date?: string | null;
  end_date?: string | null;
  is_featured: boolean;
  is_available: boolean;
  is_coming_soon: boolean;
  is_published: boolean;
  order?: number;
  /** URL part of the detail page: /projects/<slug> */
  slug?: string | null;
  /** Show a detail page for this project (off by default) */
  has_detail_page?: boolean;
  /** Long-form HTML for the detail page */
  content?: string | null;
  /** My role on the project, e.g. "Lead frontend" */
  role?: string | null;
  /** One-line result */
  outcome?: string | null;
  /**
   * Answers given to the AI writer, kept to regenerate later. Superadmins
   * only: loaded apart from the row, for the edit form
   */
  ai_brief?: ProjectBrief | null;
  created_at: string;
  updated_at: string;
  gallery?: ProjectMedia[];
}

/** What the public project cards need of a project */
export type ProjectSummary = Pick<
  Project,
  | "id"
  | "title"
  | "slug"
  | "description"
  | "technologies"
  | "link"
  | "repo_url"
  | "image_url"
  | "media"
  | "is_available"
  | "is_coming_soon"
  | "has_detail_page"
>;

/** A project on its own page */
export type ProjectPage = ProjectSummary &
  Pick<
    Project,
    "content" | "role" | "outcome" | "start_date" | "end_date" | "gallery"
  >;

/** One gallery image of a project */
export interface ProjectMedia {
  id: string;
  project_id: string;
  media_id: string;
  caption?: string | null;
  order: number;
  created_at: string;
  media?: Media | null;
}
