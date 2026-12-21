<script setup lang="ts">
import { useTheme } from "vuetify";
import type { ContentStatus } from "@/types/Content";

/** What visitors see of an item, and whether it has unpublished changes */
const props = defineProps<{
  status: ContentStatus;
  hasChanges?: boolean;
}>();

// On light: darker than the theme's status colours, too pale for small text.
// On dark: the dark theme's own, which are light enough.
const STATUSES: Record<
  ContentStatus,
  { label: string; light: string; dark: string }
> = {
  draft: { label: "Draft", light: "#8A4B08", dark: "#F6AD55" },
  scheduled: { label: "Scheduled", light: "#1D4ED8", dark: "#63B3ED" },
  coming_soon: { label: "Coming soon", light: "#1D4ED8", dark: "#63B3ED" },
  live: { label: "Live", light: "#00664E", dark: "#4FD1C5" },
};

const theme = useTheme();
const color = computed(() => {
  const status = STATUSES[props.status];
  return theme.current.value.dark ? status.dark : status.light;
});

// A draft is all unpublished changes: no need to say it twice
const label = computed(() => {
  const { label: name } = STATUSES[props.status];
  return props.hasChanges && props.status !== "draft"
    ? `${name}, unpublished changes`
    : name;
});
</script>

<template>
  <v-chip :color="color" size="small">{{ label }}</v-chip>
</template>
