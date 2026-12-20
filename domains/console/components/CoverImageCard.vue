<script setup lang="ts">
import { mediaService } from "@/domains/console/services/media.service";
import type { Media } from "@/types/Media";

/**
 * Image of a project, blog post or work experience: a URL or an uploaded
 * file, not both. A file is uploaded as it's picked, but the saved image is
 * never deleted here: the page does that once the form is saved.
 */
const props = withDefaults(
  defineProps<{
    /** The uploaded image of the saved record */
    media?: Media | null;
    /** Storage folder for uploads */
    folder: string;
    title?: string;
    /** Show the whole image (logos) instead of cropping it */
    contain?: boolean;
    disabled?: boolean;
  }>(),
  { media: null, title: "Cover image" },
);

const mediaId = defineModel<string | null>("mediaId", { required: true });
const imageUrl = defineModel<string | null>("imageUrl", { required: true });
/** A picked file is still on its way: saving now would leave it out */
const uploading = defineModel<boolean>("uploading", { default: false });

/** The image in the form, saved or not */
const currentMedia = ref<Media | null>(props.media);
watch(
  () => props.media,
  (media) => {
    // Saved: unless the image was changed again in the meantime
    if ((media?.id ?? null) === mediaId.value) {
      currentMedia.value = media ?? null;
    }
  },
);

const file = ref<File | null>(null);
const error = ref<string | null>(null);

/** Delete an upload that was never saved, so it isn't left in storage */
async function deleteUnsaved(media: Media | null) {
  if (!media || media.id === props.media?.id) return;
  await mediaService.deleteUnused(media.id);
}

async function onFilePicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const picked = input.files?.[0];
  if (!picked) return;
  uploading.value = true;
  error.value = null;
  try {
    const replaced = currentMedia.value;
    const media = await mediaService.upload({
      file: picked,
      folder: props.folder,
    });
    currentMedia.value = media;
    mediaId.value = media.id;
    imageUrl.value = null;
    await deleteUnsaved(replaced);
  } catch (err) {
    console.error("Error uploading media:", err);
    error.value = "Failed to upload the image";
  } finally {
    file.value = null;
    uploading.value = false;
  }
}

async function clear() {
  const removed = currentMedia.value;
  mediaId.value = null;
  imageUrl.value = null;
  currentMedia.value = null;
  await deleteUnsaved(removed);
}

/** The saved image is gone from the form, but not deleted yet */
const isRemovalPending = computed(
  () => !!props.media && currentMedia.value?.id !== props.media.id,
);

async function restore() {
  const replaced = currentMedia.value;
  currentMedia.value = props.media;
  mediaId.value = props.media?.id ?? null;
  imageUrl.value = null;
  await deleteUnsaved(replaced);
}

const preview = computed(() =>
  currentMedia.value
    ? mediaService.getPublicUrl(currentMedia.value)
    : imageUrl.value || "",
);
</script>

<template>
  <v-card class="mb-4">
    <v-card-title class="text-subtitle-1 pt-4 px-4">{{ title }}</v-card-title>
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
            :label="currentMedia ? 'Replace image' : 'Upload image'"
            accept="image/*"
            :loading="uploading"
            :disabled="(!currentMedia && !!imageUrl) || uploading || disabled"
            @change="onFilePicked"
          />
        </v-col>
        <v-col v-if="preview" cols="12">
          <div class="d-flex align-center">
            <v-img
              :src="preview"
              max-width="160"
              max-height="100"
              :cover="!contain"
              class="mr-4 rounded"
            />
            <v-btn
              color="error"
              variant="text"
              :disabled="uploading || disabled"
              @click="clear"
            >
              Remove
            </v-btn>
          </div>
        </v-col>
        <v-col v-if="isRemovalPending" cols="12">
          <p class="text-body-2 text-medium-emphasis" role="status">
            The saved image is deleted when you save.
            <v-btn
              variant="text"
              size="small"
              :disabled="uploading || disabled"
              @click="restore"
            >
              Keep it
            </v-btn>
          </p>
        </v-col>
      </v-row>
    </v-card-text>
  </v-card>
</template>
