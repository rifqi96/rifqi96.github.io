<script setup lang="ts">
import ConfirmDialog from "@/domains/console/components/ConfirmDialog.vue";
import MediaGrid from "@/domains/console/components/MediaGrid.vue";
import { useContentItems } from "@/domains/console/composables/useContentItems";
import { useMediaLibrary } from "@/domains/console/composables/useMediaLibrary";
import { mediaService } from "@/domains/console/services/media.service";
import { getEditRoute } from "@/domains/console/utils/contentTypes";
import {
  filterMedia,
  formatSize,
  isImage,
  type MediaFilter,
} from "@/domains/console/utils/mediaFiles";
import type { MediaUsage } from "@/types/Content";
import type { Media } from "@/types/Media";
import { formatEditedInText } from "@/utils/date.util";

/** Every uploaded image, where it's used, and a place to upload more */

useHead({
  title: "Media · Console",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const {
  files,
  usage,
  loading,
  loadError,
  load,
  error,
  uploading,
  upload,
  remove,
} = useMediaLibrary();
// For the names of the items a file is used in
const { items, load: loadItems } = useContentItems();
onMounted(() => {
  load();
  loadItems();
});

const FILTERS: { value: MediaFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "used", label: "Used" },
  { value: "unused", label: "Not used" },
];
const query = ref("");
const filter = ref<MediaFilter>("all");
const visible = computed(() =>
  filterMedia(files.value, usage.value, query.value ?? "", filter.value),
);

/** "Used in 2 items"; a file only older versions use says so */
function describe(file: Media) {
  const places = usage.value.get(file.id) ?? [];
  const current = places.filter(({ place }) => place !== "history").length;
  if (current)
    return current === 1 ? "Used in 1 item" : `Used in ${current} items`;
  return places.length ? "Only in an older version" : "Not used";
}

// Adding

const fileInput = ref<HTMLInputElement | null>(null);
const dragOver = ref(false);
function add(list?: FileList | null) {
  if (list?.length) upload([...list]);
}
function onPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  add(input.files);
  input.value = "";
}
function onDrop(event: DragEvent) {
  dragOver.value = false;
  add(event.dataTransfer?.files);
}

// One file

const selected = ref<Media | null>(null);
const detailsOpen = ref(false);
const copied = ref(false);
const dimensions = ref("");
function select(file: Media) {
  selected.value = file;
  copied.value = false;
  dimensions.value = "";
  detailsOpen.value = true;
}

const PLACES: Record<MediaUsage["place"], string> = {
  item: "",
  draft: "in the draft",
  history: "in an older version",
};
const places = computed(() =>
  (usage.value.get(selected.value?.id ?? "") ?? []).map((entry) => ({
    ...entry,
    title:
      items.value.find(({ id }) => id === entry.entity_id)?.title ?? "An item",
    note: PLACES[entry.place],
    to: getEditRoute({ type: entry.entity_type, id: entry.entity_id }),
  })),
);

function onImageLoad(event: Event) {
  const { naturalWidth, naturalHeight } = event.target as HTMLImageElement;
  if (naturalWidth) dimensions.value = `${naturalWidth} × ${naturalHeight}`;
}

async function copyAddress() {
  if (!selected.value) return;
  try {
    await navigator.clipboard.writeText(
      mediaService.getPublicUrl(selected.value),
    );
    copied.value = true;
  } catch (err) {
    console.error("Error copying an address:", err);
    error.value = "Your browser didn't allow copying.";
  }
}

const deleteOpen = ref(false);
const deleting = ref(false);
async function confirmDelete() {
  if (!selected.value) return;
  deleting.value = true;
  await remove(selected.value);
  deleting.value = false;
  deleteOpen.value = false;
  detailsOpen.value = false;
}
</script>

<template>
  <div
    class="console-page media"
    :class="{ 'is-over': dragOver }"
    @dragover.prevent="dragOver = true"
    @dragleave.self="dragOver = false"
    @drop.prevent="onDrop"
  >
    <header class="console-header">
      <h1>Media</h1>
      <div class="console-actions">
        <v-btn
          color="primary"
          variant="flat"
          size="large"
          :loading="uploading > 0"
          @click="fileInput?.click()"
        >
          Upload images
        </v-btn>
        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          multiple
          hidden
          @change="onPicked"
        />
      </div>
    </header>

    <v-alert v-if="loadError" type="error" variant="tonal" role="alert">
      {{ loadError }}
      <template #append>
        <v-btn variant="text" @click="load">Try again</v-btn>
      </template>
    </v-alert>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      role="alert"
      closable
      @click:close="error = null"
    >
      {{ error }}
    </v-alert>

    <v-progress-linear
      v-if="loading"
      indeterminate
      color="primary"
      aria-label="Loading"
    />
    <p v-else-if="!files.length && !loadError">
      No images yet. Upload some, or drop them on this page.
    </p>

    <template v-else-if="files.length">
      <div class="tools">
        <v-text-field
          v-model="query"
          aria-label="Search images by name"
          placeholder="Search by name"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          bg-color="surface"
          hide-details
          class="search"
        />
        <div class="filters">
          <button
            v-for="option in FILTERS"
            :key="option.value"
            type="button"
            class="filter"
            :aria-pressed="filter === option.value"
            @click="filter = option.value"
          >
            {{ option.label }}
          </button>
        </div>
        <p class="tools-hint">Drop images anywhere on this page to add them</p>
      </div>
      <p v-if="!visible.length">
        {{
          filter === "unused" && !query
            ? "Every image is used somewhere."
            : "Nothing matches."
        }}
      </p>
      <MediaGrid v-else :files="visible" :note="describe" @select="select" />
    </template>

    <v-dialog v-model="detailsOpen" max-width="720" scrollable>
      <v-card v-if="selected">
        <v-card-title class="details-header">
          <span class="details-name">{{ selected.file_name }}</span>
          <v-btn
            icon="mdi-close"
            variant="text"
            aria-label="Close"
            @click="detailsOpen = false"
          />
        </v-card-title>
        <v-card-text>
          <img
            v-if="isImage({ type: selected.mime_type })"
            :src="mediaService.getPublicUrl(selected)"
            :alt="selected.file_name"
            class="details-image"
            @load="onImageLoad"
          />
          <p class="details-facts">
            Added {{ formatEditedInText(selected.created_at) }},
            {{ formatSize(selected.size_bytes)
            }}<template v-if="dimensions">, {{ dimensions }}</template>
          </p>

          <h2 class="details-title">Used in</h2>
          <ul v-if="places.length" class="details-places" role="list">
            <li v-for="place in places" :key="place.entity_id">
              <NuxtLink :to="place.to">{{ place.title }}</NuxtLink>
              <span v-if="place.note" class="text-medium-emphasis">
                {{ place.note }}
              </span>
            </li>
          </ul>
          <p v-else>Nothing. You can delete it.</p>
        </v-card-text>
        <v-card-actions class="details-actions">
          <v-btn
            variant="tonal"
            size="large"
            :prepend-icon="copied ? 'mdi-check' : 'mdi-content-copy'"
            @click="copyAddress"
          >
            {{ copied ? "Copied" : "Copy address" }}
          </v-btn>
          <v-spacer />
          <v-btn
            v-if="!places.length"
            color="error"
            variant="text"
            size="large"
            prepend-icon="mdi-delete"
            @click="deleteOpen = true"
          >
            Delete
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <ConfirmDialog
      v-model="deleteOpen"
      title="Delete this image?"
      text="Nothing on the site uses it. This can't be undone."
      action="Delete"
      :loading="deleting"
      @confirm="confirmDelete"
    />
  </div>
</template>

<style scoped>
.media {
  min-height: calc(100dvh - var(--v-layout-top, 0px) - 32px);
}

.media.is-over {
  outline: 2px dashed var(--rr-accent);
  outline-offset: 4px;
  border-radius: 8px;
}

.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.search {
  flex: 1 1 240px;
  max-width: 340px;
}

.tools-hint {
  margin-left: auto;
  font-size: 0.875rem;
  color: var(--rr-muted);
}

.details-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.details-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.details-image {
  display: block;
  max-width: 100%;
  max-height: 46vh;
  margin: 0 auto 16px;
  object-fit: contain;
  background: var(--rr-raised);
}

.details-facts {
  color: var(--rr-muted);
}

.details-title {
  margin: 20px 0 4px;
  font-size: 1rem;
  font-weight: 600;
}

.details-places {
  margin: 0;
  padding: 0;
  list-style: none;
}

.details-places li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 8px;
  min-height: 44px;
}

.details-places a {
  color: var(--rr-accent);
  text-underline-offset: 3px;
}

.details-actions {
  padding: 8px 16px 16px;
}

/* Nothing to drag from on a phone */
@media (max-width: 960px) {
  .tools-hint {
    display: none;
  }
}

@media (max-width: 600px) {
  .search {
    max-width: none;
    flex-basis: 100%;
  }
}
</style>
