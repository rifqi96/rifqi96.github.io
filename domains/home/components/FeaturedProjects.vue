<script setup lang="ts">
import { useProject } from "@/domains/home/composables/useProject";
import ProjectCard from "./ProjectCard.vue";
import SectionHeader from "./SectionHeader.vue";

const { projects: featuredProjects, status } = useProject(true);
const isLoading = computed(
  () => status.value === "pending" || status.value === "idle",
);
</script>

<template>
  <section class="rr-section projects-section" data-spotlight="dots">
    <div class="rr-container">
      <SectionHeader
        index="01"
        title="Featured Projects"
        description="A selection of my recent work and experiments"
      />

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

      <div v-else class="projects-stack">
        <ProjectCard
          v-for="(project, index) in featuredProjects"
          :key="project.id ?? index"
          :project="project"
          :index="index"
          layout="horizontal"
        />
      </div>

      <div class="projects-more">
        <v-btn
          to="/projects"
          variant="outlined"
          size="large"
          append-icon="mdi-arrow-right"
          class="projects-more-btn"
          >View All Projects</v-btn
        >
      </div>
    </div>
  </section>
</template>

<style scoped>
.projects-stack {
  display: flex;
  flex-direction: column;
  gap: var(--rr-space-3);
}

.projects-more {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--rr-space-6);
}

.projects-more-btn {
  border-radius: var(--rr-radius);
  border-color: var(--rr-rule-strong);
  color: var(--rr-text);
}

.projects-more-btn:hover {
  border-color: var(--rr-accent);
}

.loading-text {
  font-size: 0.8125rem;
  color: var(--rr-muted);
}
</style>
