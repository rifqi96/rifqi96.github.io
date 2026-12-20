import { draftService } from "@/domains/console/services/draft.service";
import type { ProjectBrief } from "@/types/Ai";
import type { Media } from "@/types/Media";
import type { Project, ProjectMedia } from "@/types/Project";

/** Columns a draft holds and publishing writes, with the gallery */
export type ProjectInput = Omit<
  Project,
  | "id"
  | "is_published"
  | "order"
  | "created_at"
  | "updated_at"
  | "media"
  | "gallery"
> & { gallery: { media_id: string; caption: string | null }[] };

// Columns are listed instead of `*`: browser clients may not read `ai_brief`
// with the row, as anyone who can see a project could then read it too. A new
// column has to be granted in a migration as well (see docs/SUPABASE.md).
const COLUMNS =
  "id, title, slug, description, content, role, outcome, technologies, link, repo_url, image_url, media_id, start_date, end_date, is_featured, is_available, is_coming_soon, is_published, has_detail_page, order, created_at, updated_at";
const COLUMNS_WITH_MEDIA = `${COLUMNS}, media(*)`;

// Project services. Only `getProject` loads the AI brief: don't save the brief
// of a project that came from another call, it would be cleared.
export const projectService = {
  // Get all projects
  async getAllProjects() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .select(COLUMNS_WITH_MEDIA)
      .order("order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data as unknown as (Project & { media: Media | null })[];
  },

  // Get a single project, with its AI brief
  async getProject(id: string) {
    const supabase = useSupabaseClient();
    const [project, brief] = await Promise.all([
      supabase
        .from("projects")
        .select(COLUMNS_WITH_MEDIA)
        .eq("id", id)
        .single(),
      supabase.rpc("get_project_ai_brief", { p_id: id }),
    ]);

    // Without the brief the form would open empty and clear it on save
    if (project.error) throw project.error;
    if (brief.error) throw brief.error;
    return {
      ...(project.data as unknown as Project & { media: Media | null }),
      ai_brief: brief.data as ProjectBrief | null,
    };
  },

  /** Add an empty, unpublished project for a draft to belong to */
  async createProject() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .insert({ title: "Untitled", description: "", is_published: false })
      .select("id")
      .single();

    if (error) throw error;
    return data.id as string;
  },

  /** Save the list order: the first id gets order 1 */
  async reorderProjects(ids: string[]) {
    const supabase = useSupabaseClient();
    const results = await Promise.all(
      ids.map((id, index) =>
        supabase
          .from("projects")
          .update({ order: index + 1 })
          .eq("id", id),
      ),
    );
    const failed = results.find((result) => result.error);
    if (failed?.error) throw failed.error;
  },

  /**
   * Show a project on the home page or not, at once. Its draft has this column
   * too and would undo it when it's published, so that changes first.
   */
  async setFeatured(id: string, isFeatured: boolean) {
    const draft = await draftService.getDraft("project", id);
    if (draft) {
      await draftService.saveDraft(
        "project",
        id,
        { ...draft.data, is_featured: isFeatured },
        draft.revision,
      );
    }
    const supabase = useSupabaseClient();
    const { error } = await supabase
      .from("projects")
      .update({ is_featured: isFeatured })
      .eq("id", id);
    if (error) throw error;
  },

  /** Import projects from CSV: one insert, so either all rows or none */
  async importFromCSV(projects: Partial<Project>[]) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .insert(projects)
      .select(COLUMNS);

    if (error) throw error;
    return data as unknown as Project[];
  },

  /** Whether a slug is free (ignoring the project being edited) */
  async isSlugAvailable(slug: string, exceptId?: string) {
    const supabase = useSupabaseClient();
    let query = supabase.from("projects").select("id").eq("slug", slug);
    if (exceptId) query = query.neq("id", exceptId);
    const { data, error } = await query.limit(1);
    if (error) throw error;
    return !data?.length;
  },

  async getGallery(projectId: string) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("project_media")
      .select("*, media(*)")
      .eq("project_id", projectId)
      .order("order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) throw error;
    return data as ProjectMedia[];
  },

  /** Every technology in use, in alphabetical order */
  async getTechnologies() {
    const supabase = useSupabaseClient();
    const [projects, experiences] = await Promise.all([
      supabase.from("projects").select("technologies"),
      supabase.from("work_experiences").select("technologies"),
    ]);
    if (projects.error) throw projects.error;
    if (experiences.error) throw experiences.error;
    const names = [...projects.data, ...experiences.data].flatMap(
      (row) => (row.technologies as string[] | null) ?? [],
    );
    return [...new Set(names)].sort((a, b) => a.localeCompare(b));
  },
};
