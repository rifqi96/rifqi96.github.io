import { mediaService } from "@/domains/console/services/media.service";
import {
  groupUsage,
  isImage,
  MAX_IMAGE_SIZE,
} from "@/domains/console/utils/mediaFiles";
import type { MediaUsage } from "@/types/Content";
import type { Media } from "@/types/Media";

/** Every uploaded file, with where it's used */
export function useMediaLibrary() {
  const files = ref<Media[]>([]);
  const usage = ref(new Map<string, MediaUsage[]>());
  const loading = ref(true);
  const loadError = ref<string | null>(null);
  const error = ref<string | null>(null);
  /** Files still to upload */
  const uploading = ref(0);

  async function load() {
    loadError.value = null;
    try {
      const [all, used] = await Promise.all([
        mediaService.getAll(),
        mediaService.getUsage(),
      ]);
      files.value = all;
      usage.value = groupUsage(used);
    } catch (err) {
      console.error("Error loading the media library:", err);
      loadError.value = "Couldn't load your images. Check your connection.";
    } finally {
      loading.value = false;
    }
  }

  /** Upload images; returns the ones that made it */
  async function upload(selected: File[]) {
    error.value = null;
    const accepted = selected.filter(
      (file) => isImage(file) && file.size <= MAX_IMAGE_SIZE,
    );
    const skipped = selected.filter((file) => !accepted.includes(file));
    const failed: File[] = [];
    const added: Media[] = [];
    uploading.value += accepted.length;
    for (const file of accepted) {
      try {
        const media = await mediaService.upload({
          file,
          folder: "library",
          library: true,
        });
        files.value = [media, ...files.value];
        added.push(media);
      } catch (err) {
        console.error("Error uploading an image:", err);
        failed.push(file);
      } finally {
        uploading.value--;
      }
    }

    const names = (list: File[]) => list.map((file) => file.name).join(", ");
    const messages = [
      skipped.length &&
        `Skipped ${names(skipped)}: only images up to 8 MB can be added.`,
      failed.length && `Couldn't upload ${names(failed)}. Try again.`,
    ].filter(Boolean);
    error.value = messages.join(" ") || null;
    return added;
  }

  /** Delete a file nothing uses; tells whether it's gone */
  async function remove(media: Media) {
    error.value = null;
    try {
      if (await mediaService.deleteUnused(media.id)) {
        files.value = files.value.filter((file) => file.id !== media.id);
        return true;
      }
      error.value = "Something started using this image, so it was kept.";
      await load();
    } catch (err) {
      console.error("Error deleting a file:", err);
      error.value = "Couldn't delete the image. Try again.";
    }
    return false;
  }

  return {
    files,
    usage,
    loading,
    loadError,
    load,
    error,
    uploading,
    upload,
    remove,
  };
}
