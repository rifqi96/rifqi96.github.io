<script setup lang="ts">
import DraggableList from "@/components/DraggableList.vue";
import { mediaService } from "@/domains/console/services/media.service";
import { projectService } from "@/domains/console/services/project.service";
import type { ProjectMedia } from "@/types/Project";

/**
 * Gallery images of a saved project: upload several at once, drag to reorder,
 * edit captions, delete. Changes are saved straight away (not with the
 * project form).
 */
const props = defineProps<{ projectId: string }>();

const items = ref<ProjectMedia[]>([]);
const loading = ref(true);
const uploading = ref(0);
const error = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);

const MAX_SIZE = 8 * 1024 * 1024;

async function load() {
  loading.value = true;
  try {
    items.value = await projectService.getGallery(props.projectId);
  } catch (err) {
    console.error("Error loading gallery:", err);
    error.value = "Couldn't load the gallery";
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function upload(files: FileList | File[]) {
  error.value = null;
  const images = [...files].filter((file) => file.type.startsWith("image/"));
  const tooLarge = images.filter((file) => file.size > MAX_SIZE);
  if (tooLarge.length) {
    error.value = `Skipped ${tooLarge
      .map((file) => file.name)
      .join(", ")}: larger than 8 MB`;
  }

  for (const file of images.filter((image) => image.size <= MAX_SIZE)) {
    uploading.value++;
    try {
      const media = await mediaService.upload({
        file,
        folder: `projects/${props.projectId}`,
      });
      const item = await projectService.addToGallery(
        props.projectId,
        media.id,
        items.value.length,
      );
      items.value.push(item);
    } catch (err) {
      console.error("Error uploading gallery image:", err);
      error.value = `Couldn't upload ${file.name}`;
    } finally {
      uploading.value--;
    }
  }
}

function onFilesPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files?.length) upload(input.files);
  input.value = "";
}

const dragOver = ref(false);
function onDrop(event: DragEvent) {
  dragOver.value = false;
  if (event.dataTransfer?.files.length) upload(event.dataTransfer.files);
}

async function saveOrder() {
  try {
    await projectService.reorderGallery(items.value.map((item) => item.id));
  } catch (err) {
    console.error("Error reordering gallery:", err);
    error.value = "Couldn't save the new order";
    await load();
  }
}

/** Move with the buttons (also works without a mouse) */
async function move(index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= items.value.length) return;
  const next = [...items.value];
  [next[index], next[target]] = [next[target], next[index]];
  items.value = next;
  await saveOrder();
}

async function saveCaption(item: ProjectMedia) {
  try {
    await projectService.updateGalleryCaption(
      item.id,
      item.caption?.trim() || null,
    );
  } catch (err) {
    console.error("Error saving caption:", err);
    error.value = "Couldn't save the caption";
  }
}

const removing = ref<string | null>(null);
async function remove(item: ProjectMedia) {
  if (
    !window.confirm("Delete this image from the gallery? This can't be undone.")
  ) {
    return;
  }
  removing.value = item.id;
  try {
    await projectService.removeFromGallery(item);
    items.value = items.value.filter((entry) => entry.id !== item.id);
    await projectService.reorderGallery(items.value.map((entry) => entry.id));
  } catch (err) {
    console.error("Error deleting gallery image:", err);
    error.value = "Couldn't delete the image";
  } finally {
    removing.value = null;
  }
}
</script>

<template>
  <div class="gallery-manager">
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-3"
      closable
      @click:close="error = null"
    >
      {{ error }}
    </v-alert>

    <div
      class="gallery-drop"
      :class="{ 'is-over': dragOver }"
      @dragover.prevent="dragOver = true"
      @dragleave="dragOver = false"
      @drop.prevent="onDrop"
    >
      <v-icon icon="mdi-image-plus" size="28" class="mb-1" />
      <p class="text-body-2 mb-2">Drop images here, or</p>
      <v-btn
        variant="tonal"
        prepend-icon="mdi-upload"
        :loading="uploading > 0"
        @click="fileInput?.click()"
      >
        Choose images
      </v-btn>
      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        multiple
        hidden
        @change="onFilesPicked"
      />
      <p class="text-caption text-medium-emphasis mt-2">
        Up to 8 MB each. Drag the handles to reorder.
      </p>
    </div>

    <div v-if="loading" class="d-flex justify-center py-6">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <p v-else-if="!items.length" class="text-body-2 text-medium-emphasis mt-3">
      No images yet.
    </p>

    <DraggableList
      v-else
      v-model="items"
      item-key="id"
      handle=".gallery-handle"
      class="mt-3"
      @end="saveOrder"
    >
      <template #item="{ element, index }">
        <div class="gallery-row">
          <v-icon
            icon="mdi-drag"
            class="gallery-handle"
            :aria-label="`Drag to reorder image ${index + 1}`"
          />
          <img
            v-if="element.media"
            :src="mediaService.getPublicUrl(element.media)"
            :alt="element.caption || `Gallery image ${index + 1}`"
            class="gallery-thumb"
          />
          <v-text-field
            v-model="element.caption"
            label="Caption"
            density="compact"
            hide-details
            class="gallery-caption"
            @blur="saveCaption(element)"
            @keydown.enter.prevent="saveCaption(element)"
          />
          <v-btn
            icon="mdi-arrow-up"
            variant="text"
            size="small"
            :disabled="index === 0"
            :aria-label="`Move image ${index + 1} up`"
            @click="move(index, -1)"
          />
          <v-btn
            icon="mdi-arrow-down"
            variant="text"
            size="small"
            :disabled="index === items.length - 1"
            :aria-label="`Move image ${index + 1} down`"
            @click="move(index, 1)"
          />
          <v-btn
            icon="mdi-delete"
            variant="text"
            color="error"
            size="small"
            :loading="removing === element.id"
            :aria-label="`Delete image ${index + 1}`"
            @click="remove(element)"
          />
        </div>
      </template>
    </DraggableList>
  </div>
</template>

<style scoped>
.gallery-drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px;
  border: 1px dashed rgba(var(--v-border-color), 0.4);
  border-radius: 6px;
  text-align: center;
  transition:
    border-color 150ms,
    background-color 150ms;
}

.gallery-drop.is-over {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.06);
}

.gallery-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  margin-bottom: 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  background: rgb(var(--v-theme-surface));
}

.gallery-handle {
  cursor: grab;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.gallery-thumb {
  width: 96px;
  height: 64px;
  flex: none;
  object-fit: cover;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}

.gallery-caption {
  flex: 1;
  min-width: 0;
}
</style>
