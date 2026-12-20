<script setup lang="ts">
/** A period shown as text on the page; a click opens its two dates */
defineProps<{
  /** As the page shows it; empty without a start date */
  text: string;
}>();

const start = defineModel<string>("start", { required: true });
const end = defineModel<string>("end", { required: true });
</script>

<template>
  <v-menu :close-on-content-click="false" location="bottom start" offset="8">
    <template #activator="{ props: activator }">
      <button
        v-bind="activator"
        type="button"
        class="dates live-box"
        :aria-label="text ? `Dates: ${text}. Change them` : 'Add dates'"
      >
        {{ text || "Add dates" }}
      </button>
    </template>
    <v-card width="280" class="pa-4">
      <v-text-field
        id="field-start_date"
        v-model="start"
        label="Start date"
        type="date"
      />
      <v-text-field
        id="field-end_date"
        v-model="end"
        label="End date"
        type="date"
        hint="Empty for ongoing"
        persistent-hint
      />
    </v-card>
  </v-menu>
</template>

<style scoped>
.dates {
  font: inherit;
  color: inherit;
  text-align: left;
}

.dates:focus-visible {
  outline: 2px solid var(--rr-accent);
  outline-offset: 2px;
}
</style>
