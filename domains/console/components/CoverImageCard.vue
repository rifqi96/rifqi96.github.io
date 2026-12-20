<script setup lang="ts">
import { mediaService } from "@/domains/console/services/media.service";
import type { Media } from "@/types/Media";

/**
 * Cover image of a project or blog post: a URL or an uploaded file, not
 * both. Uploading and removing a file happen right away; the form saves the
 * reference.
 */
const props = defineProps<{
  /** The uploaded cover of the saved record */
  media?: Media | null;
  /** Storage folder for uploads */
  folder: string;
  disabled?: boolean;
}>();

const mediaId = defineModel<string | null>("mediaId", { required: true });
const imageUrl = defineModel<string | null>("imageUrl", { required: true });

const currentMedia = ref<Media | null>(props.media ?? null);
watch(
  () => props.media,
  (media) => {
    currentMedia.value = media ?? null;
  },
);

const file = ref<File | null>(null);
const uploading = ref(false);
const error = ref<string | null>(null);

async function onFilePicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const picked = input.files?.[0];
  if (!picked) return;
  uploading.value = true;
  error.value = null;
  try {
    const media = await mediaService.upload({
      file: picked,
      folder: props.folder,
    });
    currentMedia.value = media;
    mediaId.value = media.id;
    imageUrl.value = null;
  } catch (err) {
    console.error("Error uploading media:", err);
    error.value = "Failed to upload the image";
  } finally {
    uploading.value = false;
  }
}

async function clear() {
  uploading.value = true;
  error.value = null;
  try {
    if (mediaId.value) await mediaService.delete(mediaId.value);
    file.value = null;
    mediaId.value = null;
    imageUrl.value = null;
    currentMedia.value = null;
  } catch (err) {
    console.error("Error clearing media:", err);
    error.value = "Failed to remove the image";
  } finally {
    uploading.value = false;
  }
}

const preview = computed(() =>
  currentMedia.value
    ? mediaService.getPublicUrl(currentMedia.value)
    : imageUrl.value || "",
);
</script>

<template>
  <v-card class="mb-4">
    <v-card-title class="text-subtitle-1 pt-4 px-4">Cover image</v-card-title>
    <v-card-text class="pa-4">
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-4"
      >
        {{ error }}
      </v-alert>
      <v-row>
        <v-col cols="12" md="6">
          <v-text-field
            v-model="imageUrl"
            label="Image URL"
            hint="Or upload a file"
            persistent-hint
            :disabled="!!currentMedia || disabled"
          />
        </v-col>
        <v-col cols="12" md="6">
          <v-file-input
            v-model="file"
            label="Upload image"
            accept="image/*"
            :loading="uploading"
            :disabled="!!imageUrl || uploading || disabled"
            @change="onFilePicked"
          />
        </v-col>
        <v-col v-if="preview" cols="12">
          <div class="d-flex align-center">
            <v-img
              :src="preview"
              max-width="160"
              max-height="100"
              cover
              class="mr-4 rounded"
            />
            <v-btn
              color="error"
              variant="text"
              icon="mdi-close"
              aria-label="Remove image"
              :loading="uploading"
              @click="clear"
            />
          </div>
        </v-col>
      </v-row>
    </v-card-text>
  </v-card>
</template>
