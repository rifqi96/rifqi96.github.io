<script setup lang="ts">
import { mediaService } from "@/domains/console/services/media.service";
import { isImage } from "@/domains/console/utils/mediaFiles";
import type { Media } from "@/types/Media";

/** Images to choose from; `note` adds a line below a name */
defineProps<{
  files: Media[];
  note?: (file: Media) => string;
}>();
const emit = defineEmits<{
  (event: "select", file: Media): void;
}>();
</script>

<template>
  <ul class="grid" role="list">
    <li v-for="file in files" :key="file.id">
      <button type="button" class="tile" @click="emit('select', file)">
        <span class="tile-image">
          <img
            v-if="isImage({ type: file.mime_type })"
            :src="mediaService.getPublicUrl(file)"
            alt=""
            loading="lazy"
            decoding="async"
          />
          <v-icon v-else icon="mdi-file-document-outline" size="32" />
        </span>
        <span class="tile-name">{{ file.file_name }}</span>
        <span v-if="note" class="tile-note">{{ note(file) }}</span>
      </button>
    </li>
  </ul>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(168px, 45%), 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tile {
  display: block;
  width: 100%;
  text-align: left;
  border-radius: 6px;
}

.tile-image {
  display: grid;
  place-items: center;
  aspect-ratio: 3 / 2;
  margin-bottom: 8px;
  overflow: hidden;
  border: 1px solid var(--rr-rule, rgba(17, 20, 24, 0.1));
  border-radius: 6px;
  background: var(--rr-raised, #eef0f2);
}

.tile-image img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.tile:hover .tile-image {
  border-color: var(--rr-accent, #0b7a72);
}

.tile-name,
.tile-note {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile-name {
  font-size: 0.9375rem;
  font-weight: 500;
}

.tile-note {
  font-size: 0.875rem;
  color: var(--rr-muted, #50565c);
}
</style>
