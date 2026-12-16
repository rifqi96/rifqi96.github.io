import type { Media } from "@/types/Media";
import type { Project, ProjectMedia } from "@/types/Project";

/** Fields the console can write (not the id, timestamps or joins) */
export type ProjectInput = Omit<
  Project,
  "id" | "created_at" | "updated_at" | "media" | "gallery"
>;

// Project services
export const projectService = {
  // Get all projects
  async getAllProjects() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .select("*, media(*)")
      .order("order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data as (Project & { media: Media | null })[];
  },

  // Get a single project
  async getProject(id: string) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .select("*, media(*)")
      .eq("id", id)
      .single();

    if (error) throw error;
    return data as Project & { media: Media | null };
  },

  // Create a new project
  async createProject(project: ProjectInput) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .insert(project)
      .select()
      .single();

    if (error) throw error;
    return data as Project;
  },

  // Update a project
  async updateProject(id: string, project: Partial<ProjectInput>) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .update(project)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as Project;
  },

  // Delete a project
  async deleteProject(id: string) {
    const supabase = useSupabaseClient();
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) throw error;
  },

  // Import projects from CSV
  async importFromCSV(projects: ProjectInput[]) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .insert(projects)
      .select();

    if (error) throw error;
    return data as Project[];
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
