<script setup lang="ts">
import type { ContentSession } from "@/domains/console/composables/useContentSession";

/** The draft changed in another tab: nothing is saved until one is chosen */
defineProps<{ session: ContentSession }>();
</script>

<template>
  <v-alert
    v-if="session.saveState === 'conflict'"
    type="warning"
    variant="tonal"
    role="alert"
  >
    This draft was changed in another tab or on another device. Which one do you
    want to keep?
    <div class="d-flex flex-wrap ga-2 mt-3">
      <v-btn variant="flat" color="primary" @click="session.keepMine()">
        Keep what's here
      </v-btn>
      <v-btn variant="outlined" @click="session.load()">
        Load the other one
      </v-btn>
    </div>
  </v-alert>
</template>
