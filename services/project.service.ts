import { mediaService } from "@/services/media.service";
import type { ProjectPage, ProjectSummary } from "@/types/Project";

// Columns are listed instead of `*`: the AI brief must not reach the public
// site (the database refuses `*` on this table for that reason).
const SUMMARY_COLUMNS =
  "id, title, slug, description, technologies, link, repo_url, image_url, is_available, is_coming_soon, has_detail_page, media(*)";
const PAGE_COLUMNS = `${SUMMARY_COLUMNS}, content, role, outcome, start_date, end_date, gallery:project_media(*, media(*))`;

// Public project services. Always filter on `is_published`: when the owner is
// signed in, RLS would otherwise also return drafts on the public site.
export const projectService = {
  // Get all projects
  async getAllProjects() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .select(SUMMARY_COLUMNS)
      .eq("is_published", true)
      .order("order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data as unknown as ProjectSummary[];
  },

  // Get all featured projects
  async getAllFeaturedProjects() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .select(SUMMARY_COLUMNS)
      .eq("is_published", true)
      .eq("is_featured", true)
      .order("order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data as unknown as ProjectSummary[];
  },

  /**
   * A project's detail page data, with its gallery in order. Null when the
   * project doesn't exist, isn't published or has no detail page.
   */
  async getProjectBySlug(slug: string) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .select(PAGE_COLUMNS)
      .eq("slug", slug)
      .eq("is_published", true)
      .eq("has_detail_page", true)
      .order("order", { referencedTable: "project_media", ascending: true })
      .maybeSingle();

    if (error) throw error;
    return data as unknown as ProjectPage | null;
  },
};

/** The uploaded cover, else the cover URL, else "" */
export function getProjectCoverUrl(
  project: Pick<ProjectSummary, "media" | "image_url">,
): string {
  if (project.media && mediaService.isValidMedia(project.media)) {
    return mediaService.getPublicUrl(project.media);
  }
  return project.image_url || "";
}
