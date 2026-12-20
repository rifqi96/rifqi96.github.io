<script setup lang="ts">
import ProjectGallery from "@/domains/home/components/ProjectGallery.vue";
import { getProjectCoverUrl } from "@/services/project.service";
import type { ProjectPage } from "@/types/Project";

/**
 * A project as visitors see it: on its page, and in the console's preview.
 * With slots for its parts, so they can be edited in the same place.
 */
const props = defineProps<{ project: Omit<ProjectPage, "id"> }>();

const coverUrl = computed(() => getProjectCoverUrl(props.project));

const technologies = computed(() =>
  (props.project.technologies ?? []).map(cleanTechnology).filter(Boolean),
);

const formatMonth = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));

const dates = computed(() => {
  const value = props.project;
  if (!value.start_date) return "";
  const end = value.end_date ? formatMonth(value.end_date) : "Present";
  return `${formatMonth(value.start_date)} – ${end}`;
});

const meta = computed(() =>
  [props.project.role, dates.value].filter(Boolean).join(" · "),
);

const hasLink = computed(
  () => !!props.project.link && props.project.is_available,
);
</script>

<template>
  <article class="project-page" data-spotlight="dots">
    <div class="rr-container">
      <NuxtLink to="/projects" class="project-back rr-mono">
        <v-icon icon="mdi-arrow-left" size="16" />
        All projects
      </NuxtLink>

      <header class="project-header">
        <div v-if="$slots.meta" class="project-meta rr-mono">
          <slot name="meta" :dates="dates" />
        </div>
        <p v-else-if="meta" class="project-meta rr-mono">{{ meta }}</p>
        <div v-if="$slots.title" class="project-title">
          <slot name="title" />
        </div>
        <h1 v-else class="project-title">{{ project.title }}</h1>
        <div v-if="$slots.lead" class="project-outcome">
          <slot name="lead" />
        </div>
        <p v-else-if="project.outcome" class="project-outcome">
          {{ project.outcome }}
        </p>
        <p v-else-if="project.description" class="project-outcome">
          {{ project.description }}
        </p>

        <div v-if="$slots.tags" class="project-tags"><slot name="tags" /></div>
        <ul v-else-if="technologies.length" class="project-tags" role="list">
          <li v-for="tech in technologies" :key="tech" class="rr-tag rr-mono">
            {{ tech }}
          </li>
        </ul>

        <div
          v-if="hasLink || project.repo_url || project.is_coming_soon"
          class="project-actions"
        >
          <v-btn
            v-if="hasLink"
            :href="project.link ?? undefined"
            target="_blank"
            rel="noopener"
            color="primary"
            variant="flat"
            append-icon="mdi-arrow-top-right"
          >
            Visit project
          </v-btn>
          <v-btn v-else-if="project.is_coming_soon" disabled variant="outlined">
            Coming soon
          </v-btn>
          <v-btn
            v-if="project.repo_url"
            :href="project.repo_url"
            target="_blank"
            rel="noopener"
            variant="outlined"
            prepend-icon="mdi-github"
          >
            Source
          </v-btn>
        </div>
      </header>

      <figure v-if="$slots.cover || coverUrl" class="project-cover">
        <slot name="cover"><img :src="coverUrl" :alt="project.title" /></slot>
      </figure>

      <!-- Written by the site owner in the console editor -->
      <div v-if="$slots.content" class="project-content">
        <slot name="content" />
      </div>
      <div
        v-else-if="project.content"
        class="project-content rr-prose"
        v-html="project.content"
      ></div>
      <p
        v-else-if="project.outcome && project.description"
        class="project-content rr-prose"
      >
        {{ project.description }}
      </p>

      <section
        v-if="$slots.gallery || project.gallery?.length"
        class="project-gallery"
        aria-labelledby="project-gallery-title"
      >
        <h2 id="project-gallery-title" class="project-gallery-title rr-mono">
          Gallery
        </h2>
        <slot name="gallery">
          <ProjectGallery
            :items="project.gallery ?? []"
            :title="project.title"
          />
        </slot>
      </section>
    </div>
  </article>
</template>

<style scoped>
.project-page {
  padding: var(--rr-space-8) 0 var(--rr-space-16);
}

.project-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: var(--rr-space-8);
  font-size: 0.8125rem;
  color: var(--rr-muted);
  text-decoration: none;
}

.project-back:hover,
.project-back:focus-visible {
  color: var(--rr-text);
}

.project-header {
  max-width: 820px;
  margin-bottom: var(--rr-space-8);
}

.project-meta {
  margin-bottom: var(--rr-space-3);
  font-size: 0.8125rem;
  color: var(--rr-accent);
}

.project-title {
  font-size: clamp(2.25rem, 6vw, 4rem);
  font-weight: 600;
  line-height: 1.02;
  letter-spacing: -0.03em;
  color: var(--rr-text);
}

.project-outcome {
  margin-top: var(--rr-space-4);
  font-size: clamp(1.125rem, 2vw, 1.375rem);
  line-height: 1.5;
  color: var(--rr-muted);
}

.project-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: var(--rr-space-6) 0 0;
  padding: 0;
  list-style: none;
}

.project-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--rr-space-3);
  margin-top: var(--rr-space-6);
}

.project-cover {
  margin: 0 0 var(--rr-space-12);
  border: 1px solid var(--rr-rule);
  background: var(--rr-raised);
  overflow: hidden;
}

.project-cover img {
  display: block;
  width: 100%;
  max-height: 620px;
  object-fit: cover;
}

.project-content {
  max-width: 72ch;
  margin-bottom: var(--rr-space-12);
}

.project-gallery {
  padding-top: var(--rr-space-8);
  border-top: 1px solid var(--rr-rule);
}

.project-gallery-title {
  margin-bottom: var(--rr-space-6);
  font-size: 0.8125rem;
  font-weight: 400;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--rr-muted);
}
</style>
