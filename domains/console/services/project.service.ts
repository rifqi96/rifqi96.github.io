import type { ProjectBrief } from "@/types/Ai";
import type { Media } from "@/types/Media";
import type { Project, ProjectMedia } from "@/types/Project";

/** Fields the console can write (not the id, timestamps or joins) */
export type ProjectInput = Omit<
  Project,
  "id" | "created_at" | "updated_at" | "media" | "gallery"
>;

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

  // Create a new project
  async createProject(project: ProjectInput) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .insert(project)
      .select(COLUMNS)
      .single();

    if (error) throw error;
    return data as unknown as Project;
  },

  // Update a project
  async updateProject(id: string, project: Partial<ProjectInput>) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .update(project)
      .eq("id", id)
      .select(COLUMNS_WITH_MEDIA)
      .single();

    if (error) throw error;
    return data as unknown as Project & { media: Media | null };
  },

  // Delete a project
  async deleteProject(id: string) {
    const supabase = useSupabaseClient();
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) throw error;
  },

  /** Import projects from CSV: one insert, so either all rows or none */
  async importFromCSV(projects: ProjectInput[]) {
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

  // Gallery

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

  async addToGallery(projectId: string, mediaId: string, order: number) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("project_media")
      .insert({ project_id: projectId, media_id: mediaId, order })
      .select("*, media(*)")
      .single();

    if (error) throw error;
    return data as ProjectMedia;
  },

  async updateGalleryCaption(id: string, caption: string | null) {
    const supabase = useSupabaseClient();
    const { error } = await supabase
      .from("project_media")
      .update({ caption })
      .eq("id", id);
    if (error) throw error;
  },

  /** Save the gallery order: the position in `ids` becomes `order` */
  async reorderGallery(ids: string[]) {
    const supabase = useSupabaseClient();
    const results = await Promise.all(
      ids.map((id, order) =>
        supabase.from("project_media").update({ order }).eq("id", id),
      ),
    );
    const failed = results.find((result) => result.error);
    if (failed?.error) throw failed.error;
  },

  /** Remove an image from the gallery and delete the file */
  async removeFromGallery(item: Pick<ProjectMedia, "media_id">) {
    const supabase = useSupabaseClient();
    // Deleting the media row cascades to project_media and the storage file
    const { error } = await supabase
      .from("media")
      .delete()
      .eq("id", item.media_id);
    if (error) throw error;
  },
};
