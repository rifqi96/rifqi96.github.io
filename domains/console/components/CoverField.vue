<script setup lang="ts">
import MediaPicker from "@/domains/console/components/MediaPicker.vue";
import { useReturnFocus } from "@/domains/console/composables/useReturnFocus";
import { mediaService } from "@/domains/console/services/media.service";
import type { MediaById } from "@/types/Content";
import type { Media } from "@/types/Media";

/**
 * The cover (or logo) where it stands on the page: drop, pick or link an
 * image. Replacing or removing one can be undone until it's published; files
 * that end up unused are deleted then, by the database.
 */
const props = withDefaults(
  defineProps<{
    /** Files the draft may refer to */
    media: MediaById;
    /** Storage folder for uploads */
    folder: string;
    label?: string;
    /** Show the whole image, small (logos) */
    contain?: boolean;
  }>(),
  { label: "Cover image" },
);

const mediaId = defineModel<string | null>("mediaId", { required: true });
const imageUrl = defineModel<string | null>("imageUrl", { required: true });
const emit = defineEmits<{
  /** Uploaded, or picked from the library: the draft refers to it now */
  (event: "uploaded", media: Media): void;
}>();

const uploading = ref(false);
const error = ref<string | null>(null);
const dragOver = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

const source = computed(() => {
  if (!mediaId.value) return imageUrl.value || "";
  const item = props.media[mediaId.value];
  return item ? mediaService.getPublicUrl(item) : "";
});

const previous = ref<{ mediaId: string | null; imageUrl: string | null }>();

function set(nextMediaId: string | null, nextUrl: string | null) {
  previous.value = source.value
    ? { mediaId: mediaId.value, imageUrl: imageUrl.value }
    : undefined;
  mediaId.value = nextMediaId;
  imageUrl.value = nextUrl;
}

/** Until it's published or discarded: the file may be deleted then */
const canUndo = computed(() => {
  if (!previous.value) return false;
  const { mediaId: id, imageUrl: url } = previous.value;
  if (id === mediaId.value && url === imageUrl.value) return false;
  return !id || !!props.media[id];
});

function undo() {
  if (!previous.value) return;
  mediaId.value = previous.value.mediaId;
  imageUrl.value = previous.value.imageUrl;
  previous.value = undefined;
}

async function upload(files?: FileList | null) {
  const file = [...(files ?? [])].find((item) =>
    item.type.startsWith("image/"),
  );
  if (!file) {
    if (files?.length) error.value = "That isn't an image.";
    return;
  }
  uploading.value = true;
  error.value = null;
  try {
    const media = await mediaService.upload({ file, folder: props.folder });
    emit("uploaded", media);
    set(media.id, null);
  } catch (err) {
    console.error("Error uploading an image:", err);
    error.value = "Couldn't upload the image. Try again.";
  } finally {
    uploading.value = false;
  }
}

function onPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  upload(input.files).finally(() => (input.value = ""));
}

function onDrop(event: DragEvent) {
  dragOver.value = false;
  upload(event.dataTransfer?.files);
}

const picking = ref(false);
useReturnFocus(picking);
function onLibraryPick(media: Media) {
  error.value = null;
  emit("uploaded", media);
  set(media.id, null);
}

// An image that's already somewhere on the web

const linking = ref(false);
const link = ref("");
function applyLink() {
  const url = link.value.trim();
  if (!/^https?:\/\/\S+$/i.test(url)) {
    error.value = "An image address starts with https://";
    return;
  }
  error.value = null;
  set(null, url);
  linking.value = false;
  link.value = "";
}
</script>

<template>
  <div
    class="cover"
    :class="{ 'is-over': dragOver, 'is-contain': contain }"
    role="group"
    :aria-label="label"
    @dragover.prevent="dragOver = true"
    @dragleave="dragOver = false"
    @drop.prevent="onDrop"
  >
    <img v-if="source" :src="source" alt="" class="cover-image" />

    <div id="field-cover" class="cover-actions" :class="{ 'on-image': source }">
      <v-btn
        variant="flat"
        :color="source ? 'surface' : undefined"
        prepend-icon="mdi-image-plus"
        :loading="uploading"
        @click="fileInput?.click()"
      >
        {{ source ? "Replace" : `Add a ${label.toLowerCase()}` }}
      </v-btn>
      <v-btn
        :variant="source ? 'flat' : 'text'"
        :color="source ? 'surface' : undefined"
        :disabled="uploading"
        @click="picking = true"
      >
        Choose from media
      </v-btn>
      <v-btn
        v-if="source"
        variant="flat"
        color="surface"
        :disabled="uploading"
        @click="set(null, null)"
      >
        Remove
      </v-btn>
      <v-btn
        v-else
        variant="text"
        :disabled="uploading"
        :aria-expanded="linking"
        @click="linking = !linking"
      >
        Use an address
      </v-btn>
      <v-btn
        v-if="canUndo"
        :variant="source ? 'flat' : 'text'"
        :color="source ? 'surface' : undefined"
        prepend-icon="mdi-undo"
        :disabled="uploading"
        @click="undo"
      >
        Undo
      </v-btn>
    </div>

    <form
      v-if="linking && !source"
      class="cover-link"
      @submit.prevent="applyLink"
    >
      <v-text-field
        v-model="link"
        label="Image address"
        placeholder="https://"
        density="compact"
        hide-details
        autofocus
      />
      <v-btn type="submit" variant="tonal" height="40">Use</v-btn>
    </form>
    <p v-if="error" class="cover-error" role="alert">{{ error }}</p>

    <input
      ref="fileInput"
      type="file"
      accept="image/*"
      hidden
      @change="onPicked"
    />
    <MediaPicker v-model="picking" @pick="onLibraryPick" />
  </div>
</template>

<style scoped>
.cover {
  position: relative;
  border: 1px dashed transparent;
  border-radius: 4px;
}

.cover.is-over {
  border-color: var(--rr-accent, #0b7a72);
  background: var(--rr-accent-soft, rgba(11, 122, 114, 0.06));
}

.cover-image {
  display: block;
  width: 100%;
  max-height: 380px;
  object-fit: cover;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.is-contain .cover-image {
  width: auto;
  max-width: 200px;
  max-height: 96px;
  object-fit: contain;
}

.cover-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cover:not(.is-contain) .on-image {
  position: absolute;
  right: 12px;
  bottom: 12px;
}

.is-contain .on-image {
  margin-top: 8px;
}

.cover-link {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.cover-error {
  margin-top: 8px;
  font-size: 0.875rem;
  color: rgb(var(--v-theme-error));
}

.cover:not(.is-contain) .cover-image ~ .cover-error {
  padding-bottom: 4px;
}
</style>
