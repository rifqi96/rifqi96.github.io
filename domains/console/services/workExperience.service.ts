import { useSupabaseClient } from "@/composables/useSupabaseClient";
import type { WorkExperience } from "@/types/WorkExperience";

/** Columns a draft holds and publishing writes */
export type WorkExperienceInput = Omit<
  WorkExperience,
  "id" | "is_published" | "start_date" | "created_at" | "updated_at" | "media"
> & { start_date: string | null };

const COLUMNS_WITH_LOGO = "*, media!company_logo_media_id(*)";

// Work experience services
export const experienceService = {
  // Get all work experiences
  async getAllExperiences() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("work_experiences")
      .select("*")
      .order("start_date", { ascending: false });

    if (error) throw error;
    return data as WorkExperience[];
  },

  // Get a single work experience
  async getExperience(id: string) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("work_experiences")
      .select(COLUMNS_WITH_LOGO)
      .eq("id", id)
      .single();

    if (error) throw error;
    return data as WorkExperience;
  },

  /** Add an empty, unpublished entry for a draft to belong to */
  async createExperience() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("work_experiences")
      .insert({
        company: "Untitled",
        position: "",
        location: "",
        description: "",
        start_date: new Date().toISOString().slice(0, 10),
        is_published: false,
      })
      .select("id")
      .single();

    if (error) throw error;
    return data.id as string;
  },

  /** Import from CSV: one insert, so either all rows or none */
  async importFromCSV(experiences: Partial<WorkExperience>[]) {
    const supabase = useSupabaseClient();
    const { error } = await supabase
      .from("work_experiences")
      .insert(experiences);
    if (error) throw error;
  },

  // Delete a work experience
  async deleteExperience(id: string) {
    const supabase = useSupabaseClient();
    const { error } = await supabase
      .from("work_experiences")
      .delete()
      .eq("id", id);

    if (error) throw error;
    return true;
  },
};
