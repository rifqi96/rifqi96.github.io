<script setup lang="ts">
import MediaGrid from "@/domains/console/components/MediaGrid.vue";
import { mediaService } from "@/domains/console/services/media.service";
import { isImage } from "@/domains/console/utils/mediaFiles";
import type { Media } from "@/types/Media";

/** Choose an image that was uploaded before */
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{
  (event: "pick", file: Media): void;
}>();

const files = ref<Media[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const query = ref("");

const matching = computed(() => {
  const search = (query.value ?? "").trim().toLowerCase();
  return files.value.filter((file) =>
    file.file_name.toLowerCase().includes(search),
  );
});

async function load() {
  loading.value = true;
  error.value = null;
  try {
    files.value = (await mediaService.getAll()).filter((file) =>
      isImage({ type: file.mime_type }),
    );
  } catch (err) {
    console.error("Error loading the media library:", err);
    error.value = "Couldn't load your images.";
  } finally {
    loading.value = false;
  }
}
watch(open, (isOpen) => {
  if (!isOpen) return;
  query.value = "";
  load();
});

function pick(file: Media) {
  // Without it the image could be deleted together with this draft
  mediaService
    .keepInLibrary(file)
    .catch((err) => console.error("Error keeping a picked image:", err));
  emit("pick", file);
  open.value = false;
}
</script>

<template>
  <v-dialog v-model="open" max-width="880" scrollable>
    <v-card>
      <v-card-title class="picker-header">
        <span>Choose an image</span>
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close"
          @click="open = false"
        />
      </v-card-title>
      <v-card-text class="picker-body">
        <v-text-field
          v-model="query"
          aria-label="Search images by name"
          placeholder="Search by name"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          hide-details
          autofocus
          class="mb-4"
        />
        <v-progress-linear
          v-if="loading && !files.length"
          indeterminate
          aria-label="Loading"
        />
        <v-alert v-else-if="error" type="error" variant="tonal" role="alert">
          {{ error }}
          <template #append>
            <v-btn variant="text" @click="load">Try again</v-btn>
          </template>
        </v-alert>
        <p v-else-if="!matching.length">
          {{ files.length ? "Nothing matches." : "No images yet." }}
        </p>
        <MediaGrid v-else :files="matching" @select="pick" />
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.picker-body {
  min-height: 320px;
}
</style>
