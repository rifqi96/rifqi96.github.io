<script setup lang="ts">
import type { ContentStatus } from "@/types/Content";

/** What visitors see of an item, and whether it has unpublished changes */
const props = defineProps<{
  status: ContentStatus;
  hasChanges?: boolean;
}>();

const STATUSES: Record<ContentStatus, { label: string; color: string }> = {
  draft: { label: "Draft", color: "warning" },
  scheduled: { label: "Scheduled", color: "info" },
  coming_soon: { label: "Coming soon", color: "info" },
  live: { label: "Live", color: "success" },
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
