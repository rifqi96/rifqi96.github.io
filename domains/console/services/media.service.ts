import type { Media } from "@/types/Media";
import { useSupabaseClient } from "@/composables/useSupabaseClient";
import { mediaService as globalMediaService } from "@/services/media.service";

export interface MediaUploadOptions {
  file: File;
  folder: string;
}

export const mediaService = {
  getPublicUrl(media: Media): string {
    return globalMediaService.getPublicUrl(media);
  },
  async upload({ file, folder }: MediaUploadOptions): Promise<Media> {
    const supabase = useSupabaseClient();

    // Upload file to storage
    const filePath = `${folder}/${Date.now()}-${file.name}`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("media")
      .upload(filePath, file);

    if (uploadError) {
      throw uploadError;
    }

    // Create media record
    const { data: media, error: insertError } = await supabase
      .from("media")
      .insert({
        bucket_name: "media",
        storage_path: filePath,
        file_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
      })
      .select()
      .single();

    if (insertError) {
      // Cleanup uploaded file if record creation fails
      await supabase.storage.from("media").remove([filePath]);
      throw insertError;
    }

    return media;
  },

  /**
   * The files with these ids. Files nothing refers to any more are deleted by
   * the database (see docs/SUPABASE.md), never from here.
   */
  async getByIds(ids: string[]): Promise<Media[]> {
    if (!ids.length) return [];
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("media")
      .select("*")
      .in("id", ids);
    if (error) throw error;
    return data as Media[];
  },
};
