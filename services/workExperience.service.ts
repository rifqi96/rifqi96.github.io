import type { WorkExperience } from "@/types/WorkExperience";

// Public work experience services. Always filter on `is_published`: when the
// owner is signed in, RLS would otherwise also return drafts.
export const experienceService = {
  // Get all work experiences
  async getAllExperiences() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("work_experiences")
      .select(
        `
        *,
        media!company_logo_media_id(
          id,
          bucket_name,
          storage_path,
          file_name,
          mime_type,
          size_bytes
        )
      `,
      )
      .eq("is_published", true)
      .order("start_date", { ascending: false });

    if (error) throw error;
    return data as WorkExperience[];
  },
};
