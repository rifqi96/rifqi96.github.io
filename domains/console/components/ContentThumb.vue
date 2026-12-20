<script setup lang="ts">
import { CONTENT_TYPES } from "@/domains/console/utils/contentTypes";
import type { ContentItem } from "@/types/Content";

/** The cover or logo of an item, small; its type's icon without one */
const props = defineProps<{ item: ContentItem }>();

const hasFailed = ref(false);
watch(
  () => props.item.image,
  () => (hasFailed.value = false),
);
</script>

<template>
  <span
    class="thumb"
    :class="{ 'is-logo': item.type === 'work_experience' }"
    aria-hidden="true"
  >
    <img
      v-if="item.image && !hasFailed"
      :src="item.image"
      alt=""
      loading="lazy"
      @error="hasFailed = true"
    />
    <v-icon v-else :icon="CONTENT_TYPES[item.type].icon" size="20" />
  </span>
</template>

<style scoped>
.thumb {
  display: grid;
  flex: none;
  place-items: center;
  width: 64px;
  height: 42px;
  overflow: hidden;
  border-radius: 4px;
  background: var(--rr-raised);
  color: var(--rr-muted);
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.is-logo img {
  padding: 4px;
  object-fit: contain;
}
</style>
