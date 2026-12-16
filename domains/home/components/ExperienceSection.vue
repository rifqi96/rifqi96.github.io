<script setup lang="ts">
import { useWorkExperience } from "@/domains/home/composables/useWorkExperience";
import { mediaService } from "@/services/media.service";
import type { WorkExperience } from "@/types/WorkExperience";
import SectionHeader from "./SectionHeader.vue";
import ExperienceTimeline from "./charts/ExperienceTimeline.vue";
import StackOverTime from "./charts/StackOverTime.vue";
import type { SiteStats } from "@/types/SiteStats";

const { workExperience, status } = useWorkExperience();

const isLoading = computed(
  () => status.value === "pending" || status.value === "idle",
);

const jobs = computed(() => workExperience.value ?? []);
const activeIndex = ref<number | null>(null);
const { highlight, clear, isActive, isFaded } = useTechHighlight();

// Same colour per technology as the other charts (order of most used)
const { data: stats } = useFetch<SiteStats>("/api/stats", {
  key: "site-stats",
});
const rankedKeys = computed(
  () => stats.value?.usage.map((entry) => entry.key) ?? [],
);

const getLogoUrl = (job: WorkExperience) => {
  // Handle media being an array
  const mediaItem = Array.isArray(job.media) ? job.media[0] : job.media;

  if (mediaItem && mediaService.isValidMedia(mediaItem)) {
    return mediaService.getPublicUrl(mediaItem);
  }
  return job.company_logo_url || null;
};

const formatDate = (date: string | null | undefined) => {
  if (!date) return "Present";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
};
</script>

<template>
  <section class="rr-section experience-section" data-spotlight="scan">
    <div class="rr-container">
      <SectionHeader
        index="04"
        title="Work Experience"
        description="My professional journey and contributions"
      />

      <!-- Loading state -->
      <div v-if="isLoading" class="text-center py-12">
        <v-progress-circular
          indeterminate
          color="primary"
          size="48"
          width="2"
        ></v-progress-circular>
        <p class="mt-4 rr-mono loading-text">Loading experience data...</p>
      </div>

      <template v-else-if="jobs.length">
        <StackOverTime :jobs="jobs" :ranked-keys="rankedKeys" />
        <ExperienceTimeline
          v-model:active="activeIndex"
          :jobs="jobs"
          :ranked-keys="rankedKeys"
        />

        <ol class="experience-list" role="list">
          <li
            v-for="(job, index) in jobs"
            :id="`experience-${index}`"
            :key="job.id ?? index"
            class="experience-item"
            :class="{
              'is-active': activeIndex === index,
              'is-faded': isFaded(job.technologies),
            }"
            @mouseenter="activeIndex = index"
            @mouseleave="activeIndex = null"
          >
            <div class="experience-meta rr-mono">
              <span class="experience-dates">
                {{ formatDate(job.start_date) }} –
                {{ formatDate(job.end_date) }}
              </span>
              <span v-if="job.location" class="experience-location">{{
                job.location
              }}</span>
            </div>

            <div class="experience-body">
              <div class="experience-heading">
                <div class="company-logo">
                  <v-img
                    v-if="getLogoUrl(job)"
                    :src="getLogoUrl(job) as string"
                    :alt="`${job.company} logo`"
                    width="40"
                    height="40"
                    cover
                  />
                  <div v-else class="company-logo-placeholder rr-mono">
                    {{ job.company.charAt(0) }}
                  </div>
                </div>
                <div>
                  <h3 class="experience-title">{{ job.position }}</h3>
                  <h4 class="experience-company">
                    <a
                      v-if="job.company_url"
                      :href="job.company_url"
                      target="_blank"
                      rel="noopener"
                      class="company-link"
                    >
                      {{ job.company }}
                    </a>
                    <span v-else>{{ job.company }}</span>
                  </h4>
                </div>
              </div>

              <p class="experience-description">
                {{ job.description }}
              </p>

              <ul
                v-if="job.technologies?.length"
                class="experience-tech"
                role="list"
              >
                <li
                  v-for="tech in job.technologies"
                  :key="tech"
                  class="rr-tag rr-mono"
                  :class="{ 'is-active': isActive(tech) }"
                  @mouseenter="highlight(tech)"
                  @mouseleave="clear()"
                >
                  {{ cleanTechnology(tech) }}
                </li>
              </ul>
            </div>
          </li>
        </ol>
      </template>
    </div>
  </section>
</template>

<style scoped>
.loading-text {
  font-size: 0.8125rem;
  color: var(--rr-muted);
}

.experience-list {
  list-style: none;
  padding: 0;
  margin: var(--rr-space-8) 0 0;
}

.experience-item {
  display: grid;
  grid-template-columns: minmax(180px, 3fr) 9fr;
  gap: var(--rr-space-3);
  padding: var(--rr-space-4) 0;
  border-top: 1px solid var(--rr-rule);
  scroll-margin-top: 96px;
  transition:
    border-color var(--rr-duration) var(--rr-ease),
    opacity 300ms var(--rr-ease);
}

.experience-item.is-faded {
  opacity: 0.35;
}

.experience-item.is-active,
.experience-item:target {
  border-top-color: var(--rr-accent);
}

.experience-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.75rem;
  color: var(--rr-muted);
}

.experience-dates {
  color: var(--rr-text);
}

.experience-heading {
  display: flex;
  align-items: center;
  gap: var(--rr-space-2);
  margin-bottom: var(--rr-space-2);
}

.company-logo {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 4px;
  overflow: hidden;
  border: 1px solid var(--rr-rule);
}

.company-logo-placeholder {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  background: var(--rr-raised);
  color: var(--rr-accent);
  font-size: 1rem;
}

.experience-title {
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--rr-text);
}

.experience-company {
  font-size: 0.9375rem;
  font-weight: 400;
  color: var(--rr-muted);
}

.company-link {
  color: inherit;
  transition: color var(--rr-duration) var(--rr-ease);
}

.company-link:hover {
  color: var(--rr-accent);
}

.experience-description {
  max-width: 68ch;
  line-height: 1.7;
  color: var(--rr-muted);
  margin-bottom: var(--rr-space-2);
  white-space: pre-line;
}

.experience-tech {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  list-style: none;
  padding: 0;
  margin: 0;
}

@media (max-width: 760px) {
  .experience-item {
    grid-template-columns: 1fr;
    gap: var(--rr-space-2);
  }

  .experience-meta {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 4px 12px;
  }
}
</style>
