<script setup lang="ts">
import { useProject } from "@/domains/home/composables/useProject";
import ProjectCard from "./ProjectCard.vue";

const { projects, status } = useProject();
const isLoading = computed(
  () => status.value === "pending" || status.value === "idle",
);
</script>

<template>
  <div class="projects-list">
    <!-- Loading state -->
    <div v-if="isLoading" class="text-center py-12">
      <v-progress-circular
        indeterminate
        color="primary"
        size="48"
        width="2"
      ></v-progress-circular>
      <p class="mt-4 rr-mono loading-text">Loading projects...</p>
    </div>

    <div v-else class="projects-grid">
      <ProjectCard
        v-for="(project, index) in projects || []"
        :key="project.id ?? project.title"
        :project="project"
        :index="index"
      />
    </div>
  </div>
</template>

<style scoped>
.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: var(--rr-space-3);
}

.loading-text {
  font-size: 0.8125rem;
  color: var(--rr-muted);
}
</style>
