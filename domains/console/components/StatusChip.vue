<script setup lang="ts">
import type { ContentStatus } from "@/types/Content";

/** What visitors see of an item, and whether it has unpublished changes */
const props = defineProps<{
  status: ContentStatus;
  hasChanges?: boolean;
}>();

// Darker than the theme's status colours, which are too pale for small text
const STATUSES: Record<ContentStatus, { label: string; color: string }> = {
  draft: { label: "Draft", color: "#8A4B08" },
  scheduled: { label: "Scheduled", color: "#1D4ED8" },
  coming_soon: { label: "Coming soon", color: "#1D4ED8" },
  live: { label: "Live", color: "#00664E" },
};

// A draft is all unpublished changes: no need to say it twice
const label = computed(() => {
  const { label: name } = STATUSES[props.status];
  return props.hasChanges && props.status !== "draft"
    ? `${name}, unpublished changes`
    : name;
});
</script>

<template>
  <v-chip :color="STATUSES[status].color" size="small">{{ label }}</v-chip>
</template>
