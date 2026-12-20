<script setup lang="ts">
import { mediaService } from "@/services/media.service";
import type { ProjectSummary } from "@/types/Project";

interface Props {
  project: ProjectSummary;
  /** Position in the list, shown as a mono label ("01") */
  index?: number;
  /** "horizontal": large featured card; "vertical": grid card */
  layout?: "horizontal" | "vertical";
}

const props = withDefaults(defineProps<Props>(), {
  index: undefined,
  layout: "vertical",
});
const router = useRouter();

const imageUrl = computed(() => {
  // Handle media being an array
  const mediaItem = Array.isArray(props.project.media)
    ? props.project.media[0]
    : props.project.media;

  if (mediaItem && mediaService.isValidMedia(mediaItem)) {
    return mediaService.getPublicUrl(mediaItem);
  }

  return props.project.image_url || "";
});

const technologies = computed(() =>
  (props.project.technologies ?? []).map(cleanTechnology).filter(Boolean),
);

const label = computed(() =>
  props.index === undefined ? "" : String(props.index + 1).padStart(2, "0"),
);

// Shared technology highlight: hovering a tag highlights every card, chart
// row and role that uses the same technology
const { active, highlight, clear, isActive, isFaded } = useTechHighlight();
const isFadedCard = computed(() => isFaded(props.project.technologies));
const isMatch = computed(() => active.value !== null && !isFadedCard.value);

// The image shifts a little against the pointer, as if under glass
const imageShift = ref({ x: 0, y: 0 });
const onImageMove = (event: PointerEvent) => {
  if (event.pointerType === "touch") return;
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  imageShift.value = {
    x: ((event.clientX - box.left) / box.width - 0.5) * 2,
    y: ((event.clientY - box.top) / box.height - 0.5) * 2,
  };
};
const resetImageShift = () => {
  imageShift.value = { x: 0, y: 0 };
};

// Projects with a detail page link to it; the external link stays secondary
const detailPath = computed(() =>
  props.project.has_detail_page && props.project.slug
    ? `/projects/${props.project.slug}`
    : null,
);

const hasLink = computed(
  () => !!props.project.link && props.project.is_available,
);
</script>

<template>
  <article
    :id="`project-${project.id}`"
    class="project-card"
    :class="[
      `project-card--${layout}`,
      { 'is-faded': isFadedCard, 'is-match': isMatch },
    ]"
  >
    <div
      class="project-image"
      :style="{
        '--shift-x': imageShift.x.toFixed(3),
        '--shift-y': imageShift.y.toFixed(3),
      }"
      @pointermove="onImageMove"
      @pointerleave="resetImageShift"
    >
      <v-img
        v-if="imageUrl"
        :src="imageUrl"
        :alt="project.title"
        cover
        class="project-img"
      ></v-img>
      <div v-else class="project-image-placeholder rr-mono" aria-hidden="true">
        {{ project.title.charAt(0) }}
      </div>
    </div>

    <div class="project-content">
      <div v-if="label" class="project-index rr-mono" aria-hidden="true">
        {{ label }}
      </div>
      <h3 class="project-title">
        <NuxtLink v-if="detailPath" :to="detailPath" class="project-title-link">
          {{ project.title }}
        </NuxtLink>
        <template v-else>{{ project.title }}</template>
      </h3>
      <p class="project-description">{{ project.description }}</p>

      <ul v-if="technologies.length" class="project-tags" role="list">
        <li
          v-for="tech in technologies"
          :key="tech"
          class="rr-tag rr-mono"
          :class="{ 'is-active': isActive(tech) }"
          @mouseenter="highlight(tech)"
          @mouseleave="clear()"
        >
          {{ tech }}
        </li>
      </ul>

      <div class="project-actions">
        <v-btn
          v-if="detailPath"
          :to="detailPath"
          color="primary"
          variant="flat"
          append-icon="mdi-arrow-right"
          class="project-cta"
        >
          Read more
        </v-btn>
        <v-btn
          v-if="hasLink && detailPath"
          :href="project.link ?? undefined"
          target="_blank"
          rel="noopener"
          variant="outlined"
          icon="mdi-arrow-top-right"
          size="small"
          class="project-repo"
          :aria-label="`Visit ${project.title}`"
        />
        <v-btn
          v-else-if="hasLink"
          :href="project.link ?? undefined"
          @click="(e: Event) => handleLinkNavigation(project.link!, e, router)"
          color="primary"
          variant="flat"
          append-icon="mdi-arrow-top-right"
          class="project-cta"
        >
          View Project
        </v-btn>
        <v-btn
          v-else-if="project.is_coming_soon"
          disabled
          variant="outlined"
          class="project-cta"
        >
          Coming Soon
        </v-btn>
        <v-btn
          v-if="project.repo_url"
          :href="project.repo_url"
          target="_blank"
          rel="noopener"
          variant="outlined"
          icon="mdi-github"
          size="small"
          class="project-repo"
          :aria-label="`${project.title} on GitHub`"
        />
      </div>
    </div>
  </article>
</template>

<style scoped>
.project-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border: 1px solid var(--rr-rule);
  border-radius: var(--rr-radius);
  background: var(--rr-surface);
  overflow: hidden;
  scroll-margin-top: 96px;
  transition:
    border-color var(--rr-duration) var(--rr-ease),
    opacity 300ms var(--rr-ease);
}

.project-card.is-faded {
  opacity: 0.35;
}

.project-card.is-match {
  border-color: var(--rr-accent);
}

.project-card:hover {
  border-color: var(--rr-rule-strong);
}

.project-title-link {
  color: inherit;
  text-decoration: none;
}

.project-title-link:hover,
.project-title-link:focus-visible {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.project-image {
  position: relative;
  aspect-ratio: 16 / 10;
  background: var(--rr-raised);
  border-bottom: 1px solid var(--rr-rule);
  overflow: hidden;
}

.project-img {
  width: 100%;
  height: 100%;
  transition: transform 400ms var(--rr-ease);
}

.project-card:hover .project-img {
  transform: scale(1.02);
}

@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .project-card:hover .project-img {
    transform: scale(1.07)
      translate(
        calc(var(--shift-x, 0) * -10px),
        calc(var(--shift-y, 0) * -10px)
      );
  }
}

.project-image-placeholder {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  font-size: 3rem;
  color: var(--rr-faint);
}

.project-content {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: var(--rr-space-3);
}

.project-index {
  font-size: 0.75rem;
  color: var(--rr-accent);
  margin-bottom: var(--rr-space-1);
}

.project-title {
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1.25;
  color: var(--rr-text);
  margin-bottom: var(--rr-space-1);
}

.project-description {
  color: var(--rr-muted);
  line-height: 1.6;
  margin-bottom: var(--rr-space-2);
}

.project-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  list-style: none;
  padding: 0;
  margin: 0 0 var(--rr-space-3);
}

.project-actions {
  display: flex;
  align-items: center;
  gap: var(--rr-space-1);
  margin-top: auto;
}

.project-cta {
  border-radius: var(--rr-radius);
}

.project-repo {
  border-color: var(--rr-rule-strong);
  color: var(--rr-muted);
}

.project-repo:hover {
  color: var(--rr-text);
}

/* Large horizontal card (featured) */
.project-card--horizontal {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
}

.project-card--horizontal .project-image {
  aspect-ratio: auto;
  min-height: 280px;
  border-bottom: 0;
  border-right: 1px solid var(--rr-rule);
}

.project-card--horizontal .project-content {
  padding: var(--rr-space-4);
}

.project-card--horizontal .project-title {
  font-size: clamp(1.375rem, 2.2vw, 1.75rem);
  letter-spacing: -0.015em;
}

.project-card--horizontal .project-description {
  max-width: 60ch;
  font-size: 1.0625rem;
}

@media (max-width: 760px) {
  .project-card--horizontal {
    display: flex;
  }

  .project-card--horizontal .project-image {
    aspect-ratio: 16 / 10;
    min-height: 0;
    border-right: 0;
    border-bottom: 1px solid var(--rr-rule);
  }

  .project-card--horizontal .project-content {
    padding: var(--rr-space-3);
  }
}
</style>
