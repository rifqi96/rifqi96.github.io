<script setup lang="ts">
import DraggableList from "@/components/DraggableList.vue";
import MediaPicker from "@/domains/console/components/MediaPicker.vue";
import { useReturnFocus } from "@/domains/console/composables/useReturnFocus";
import { mediaService } from "@/domains/console/services/media.service";
import { isImage, MAX_IMAGE_SIZE } from "@/domains/console/utils/mediaFiles";
import type { GalleryEntry, MediaById } from "@/types/Content";
import type { Media } from "@/types/Media";

/**
 * Gallery images of a project: upload several at once, drag to reorder, write
 * captions, remove. Part of the draft like any other field.
 */
const props = defineProps<{
  /** Files the draft may refer to */
  media: MediaById;
}>();

const items = defineModel<GalleryEntry[]>({ required: true });
const emit = defineEmits<{
  (event: "uploaded", media: Media): void;
}>();

const uploading = ref(0);
const error = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);

const urlOf = (item: GalleryEntry) => {
  const file = props.media[item.media_id];
  return file ? mediaService.getPublicUrl(file) : "";
};

async function upload(files: File[]) {
  error.value = null;
  const images = files.filter(isImage);
  const tooLarge = images.filter((file) => file.size > MAX_IMAGE_SIZE);
  if (tooLarge.length) {
    error.value = `Skipped ${tooLarge
      .map((file) => file.name)
      .join(", ")}: larger than 8 MB`;
  }

  const accepted = images.filter((file) => file.size <= MAX_IMAGE_SIZE);
  uploading.value += accepted.length;
  for (const file of accepted) {
    try {
      const media = await mediaService.upload({ file, folder: "projects" });
      emit("uploaded", media);
      items.value = [...items.value, { media_id: media.id, caption: "" }];
      // The next one adds to the updated list
      await nextTick();
    } catch (err) {
      console.error("Error uploading gallery image:", err);
      error.value = `Couldn't upload ${file.name}`;
    } finally {
      uploading.value--;
    }
  }
}

function onPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = "";
  upload(files);
}

const picking = ref(false);
useReturnFocus(picking);
function onLibraryPick(media: Media) {
  if (items.value.some((item) => item.media_id === media.id)) {
    error.value = "That image is already in the gallery.";
    return;
  }
  error.value = null;
  emit("uploaded", media);
  items.value = [...items.value, { media_id: media.id, caption: "" }];
}

const dragOver = ref(false);
function onDrop(event: DragEvent) {
  dragOver.value = false;
  upload([...(event.dataTransfer?.files ?? [])]);
}

/** Move with the buttons (also works without a mouse) */
function move(index: number, delta: number) {
  const next = [...items.value];
  const [item] = next.splice(index, 1);
  next.splice(index + delta, 0, item);
  items.value = next;
}

function setCaption(index: number, caption: string) {
  items.value = items.value.map((item, position) =>
    position === index ? { ...item, caption: caption ?? "" } : item,
  );
}

const removed = ref<{ item: GalleryEntry; index: number } | null>(null);
function remove(index: number) {
  removed.value = { item: items.value[index], index };
  items.value = items.value.filter((_item, position) => position !== index);
}
/** Until it's published or discarded: the file may be deleted then */
const canUndo = computed(() => {
  const id = removed.value?.item.media_id;
  return (
    !!id &&
    !!props.media[id] &&
    !items.value.some((item) => item.media_id === id)
  );
});
function undoRemove() {
  if (!removed.value) return;
  const next = [...items.value];
  next.splice(removed.value.index, 0, removed.value.item);
  items.value = next;
  removed.value = null;
}
</script>

<template>
  <div
    class="gallery-field"
    :class="{ 'is-over': dragOver }"
    @dragover.prevent="dragOver = true"
    @dragleave="dragOver = false"
    @drop.prevent="onDrop"
  >
    <DraggableList
      v-if="items.length"
      v-model="items"
      item-key="media_id"
      handle=".gallery-handle"
    >
      <template #item="{ element, index }">
        <div class="gallery-row">
          <v-icon icon="mdi-drag" class="gallery-handle" aria-hidden="true" />
          <img
            :src="urlOf(element)"
            :alt="element.caption || `Gallery image ${index + 1}`"
            class="gallery-thumb"
          />
          <v-text-field
            :model-value="element.caption"
            label="Caption"
            density="compact"
            hide-details
            class="gallery-caption"
            @update:model-value="(value: string) => setCaption(index, value)"
            @keydown.enter.prevent
          />
          <div class="gallery-buttons">
            <v-btn
              icon="mdi-arrow-up"
              variant="text"
              size="44"
              :disabled="index === 0"
              :aria-label="`Move image ${index + 1} up`"
              @click="move(index, -1)"
            />
            <v-btn
              icon="mdi-arrow-down"
              variant="text"
              size="44"
              :disabled="index === items.length - 1"
              :aria-label="`Move image ${index + 1} down`"
              @click="move(index, 1)"
            />
            <v-btn
              icon="mdi-delete"
              variant="text"
              size="44"
              :aria-label="`Remove image ${index + 1}`"
              @click="remove(index)"
            />
          </div>
        </div>
      </template>
    </DraggableList>

    <div class="gallery-add">
      <v-btn
        variant="tonal"
        prepend-icon="mdi-image-plus"
        :loading="uploading > 0"
        @click="fileInput?.click()"
      >
        Add images
      </v-btn>
      <v-btn variant="text" @click="picking = true">Choose from media</v-btn>
      <span class="gallery-note">or drop them here, up to 8 MB each</span>
    </div>
    <p v-if="canUndo" class="gallery-note mt-2" role="status">
      Image removed.
      <v-btn variant="text" @click="undoRemove">Undo</v-btn>
    </p>
    <p v-if="error" class="gallery-error" role="alert">{{ error }}</p>

    <input
      ref="fileInput"
      type="file"
      accept="image/*"
      multiple
      hidden
      @change="onPicked"
    />
    <MediaPicker v-model="picking" @pick="onLibraryPick" />
  </div>
</template>

<style scoped>
.gallery-field {
  border: 1px dashed transparent;
  border-radius: 6px;
}

.gallery-field.is-over {
  border-color: var(--rr-accent, #0b7a72);
  background: var(--rr-accent-soft, rgba(11, 122, 114, 0.06));
}

.gallery-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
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
  flex: 1 1 160px;
}

.gallery-buttons {
  display: flex;
  margin-left: auto;
}

.gallery-add {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}

.gallery-note {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.gallery-error {
  margin-top: 8px;
  font-size: 0.875rem;
  color: rgb(var(--v-theme-error));
}
</style>
