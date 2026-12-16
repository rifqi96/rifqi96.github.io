<script setup lang="ts">
import ProjectsList from "@/domains/home/components/ProjectsList.vue";

definePageMeta({
  layout: "default",
});

// SEO metadata
useHead({
  title: "Projects",
  meta: [
    {
      name: "description",
      content:
        "Software engineering projects by Rifqi Ruhyattamam, showcasing web development and application design skills.",
    },
  ],
});
</script>

<template>
  <div class="projects-page" data-spotlight="dots">
    <div class="rr-container">
      <header class="projects-header">
        <h1 class="projects-title">Projects</h1>
        <p class="projects-intro">
          Here are some of my recent projects. Click on any card to explore
          more.
        </p>
      </header>

      <ProjectsList />
    </div>
  </div>
</template>

<style scoped>
.projects-page {
  padding: var(--rr-space-12) 0 var(--rr-space-16);
}

.projects-header {
  padding-bottom: var(--rr-space-6);
  margin-bottom: var(--rr-space-6);
  border-bottom: 1px solid var(--rr-rule);
}

.projects-title {
  font-size: clamp(2.5rem, 6vw, 4rem);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--rr-text);
  margin-bottom: var(--rr-space-2);
}

.projects-intro {
  max-width: 52ch;
  font-size: 1.125rem;
  color: var(--rr-muted);
}

@media (max-width: 600px) {
  .projects-page {
    padding: var(--rr-space-8) 0 var(--rr-space-12);
  }
}
</style>
