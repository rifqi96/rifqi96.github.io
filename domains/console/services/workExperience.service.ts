import { useSupabaseClient } from "@/composables/useSupabaseClient";
import type { WorkExperience } from "@/types/WorkExperience";

/** Fields the console can write */
export type WorkExperienceInput = Omit<
  WorkExperience,
  "id" | "created_at" | "updated_at" | "media"
>;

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

  // Create a new work experience
  async createExperience(experience: WorkExperienceInput) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("work_experiences")
      .insert([experience])
      .select()
      .single();

    if (error) throw error;
    return data as WorkExperience;
  },

  /** Import from CSV: one insert, so either all rows or none */
  async importFromCSV(experiences: Partial<WorkExperience>[]) {
    const supabase = useSupabaseClient();
    const { error } = await supabase
      .from("work_experiences")
      .insert(experiences);
    if (error) throw error;
  },

  // Update a work experience
  async updateExperience(id: string, experience: WorkExperienceInput) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("work_experiences")
      .update(experience)
      .eq("id", id)
      .select(COLUMNS_WITH_LOGO)
      .single();

    if (error) throw error;
    return data as WorkExperience;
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
