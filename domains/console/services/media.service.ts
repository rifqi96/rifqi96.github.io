import { toStorageName } from "@/domains/console/utils/mediaFiles";
import type { MediaUsage } from "@/types/Content";
import type { Media } from "@/types/Media";
import { useSupabaseClient } from "@/composables/useSupabaseClient";
import { mediaService as globalMediaService } from "@/services/media.service";

export interface MediaUploadOptions {
  file: File;
  folder: string;
  /** Keep it until it's deleted in the library, also while nothing uses it */
  library?: boolean;
}

export const mediaService = {
  getPublicUrl(media: Media): string {
    return globalMediaService.getPublicUrl(media);
  },
  async upload({ file, folder, library }: MediaUploadOptions): Promise<Media> {
    const supabase = useSupabaseClient();

    // Upload file to storage
    const filePath = `${folder}/${Date.now()}-${toStorageName(file.name)}`;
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
        ...(library && { metadata: { library: "true" } }),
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

  /** Every file, newest first */
  async getAll(): Promise<Media[]> {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("media")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data as Media[];
  },

  /** Which items, drafts and older versions use which file */
  async getUsage(): Promise<MediaUsage[]> {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase.rpc("get_media_usage");
    if (error) throw error;
    return data as MediaUsage[];
  },

  /** Keep a file that was picked in the library, whatever happens to a draft */
  async keepInLibrary(media: Media) {
    if (media.metadata?.library === "true") return;
    const supabase = useSupabaseClient();
    const { error } = await supabase
      .from("media")
      .update({ metadata: { ...media.metadata, library: "true" } })
      .eq("id", media.id);
    if (error) throw error;
  },

  /** Delete a file; false when something uses it after all */
  async deleteUnused(id: string): Promise<boolean> {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase.rpc("delete_unused_media", {
      p_media_id: id,
    });
    if (error) throw error;
    await this.removeDeletedFiles();
    return data as boolean;
  },

  /**
   * Take the files of deleted `media` rows out of the storage. The database
   * can only note them down: Storage doesn't let it delete files. Whatever
   * fails stays noted for the next time.
   */
  async removeDeletedFiles() {
    try {
      const supabase = useSupabaseClient();
      const { data, error } = await supabase
        .from("media_deletions")
        .select("bucket_name, storage_path")
        .eq("bucket_name", "media")
        .limit(100);
      if (error) throw error;
      const paths = data.map((entry) => entry.storage_path as string);
      if (!paths.length) return;

      const { error: removeError } = await supabase.storage
        .from("media")
        .remove(paths);
      if (removeError) throw removeError;
      const { error: doneError } = await supabase
        .from("media_deletions")
        .delete()
        .eq("bucket_name", "media")
        .in("storage_path", paths);
      if (doneError) throw doneError;
    } catch (err) {
      console.error("Error removing deleted files:", err);
    }
  },
};
