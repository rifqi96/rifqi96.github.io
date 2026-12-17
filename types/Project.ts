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
  /** Answers given to the AI writer, kept to regenerate later */
  ai_brief?: ProjectBrief | null;
  created_at: string;
  updated_at: string;
  gallery?: ProjectMedia[];
}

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
