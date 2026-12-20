<script setup lang="ts">
import ContentThumb from "@/domains/console/components/ContentThumb.vue";
import { useContentItems } from "@/domains/console/composables/useContentItems";
import { getAttentionPoints } from "@/domains/console/utils/contentAttention";
import {
  CONTENT_TYPES,
  getEditRoute,
  getNewRoute,
} from "@/domains/console/utils/contentTypes";
import type { ContentItem, ContentStatus } from "@/types/Content";
import { formatEdited, formatEditedInText } from "@/utils/date.util";

/** Where you left off, what you edited lately and what needs a look */

useHead({
  title: "Console",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const RECENT_COUNT = 5;
const ATTENTION_COUNT = 5;

const { items, isLoaded, loadError, load } = useContentItems();
onMounted(load);

const byDate = computed(() =>
  [...items.value].sort((a, b) => b.editedAt.localeCompare(a.editedAt)),
);
const isUnfinished = (item: ContentItem) =>
  item.hasChanges || item.status === "draft";
/** The last thing that isn't published yet, or else the last edit */
const resume = computed(
  () => byDate.value.find(isUnfinished) ?? byDate.value[0],
);
const recent = computed(() =>
  byDate.value
    .filter((item) => item.id !== resume.value?.id)
    .slice(0, RECENT_COUNT),
);
const attention = computed(() => getAttentionPoints(items.value));

const STATUS: Record<ContentStatus, string> = {
  draft: "draft",
  scheduled: "scheduled",
  coming_soon: "coming soon",
  live: "live",
};

const describe = (item: ContentItem) => {
  const state =
    item.hasChanges && item.status !== "draft"
      ? "unpublished changes"
      : STATUS[item.status];
  return `${CONTENT_TYPES[item.type].name}, ${state}`;
};
</script>

<template>
  <div class="console-page home">
    <header class="console-header">
      <h1>
        {{
          resume && isUnfinished(resume) ? "Pick up where you left off" : "Home"
        }}
      </h1>
      <div class="console-actions">
        <v-btn variant="outlined" size="large" :to="getNewRoute('project')">
          New project
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          size="large"
          :to="getNewRoute('blog_post')"
        >
          New post
        </v-btn>
      </div>
    </header>

    <v-alert v-if="loadError" type="error" variant="tonal" role="alert">
      {{ loadError }}
      <template #append>
        <v-btn variant="text" @click="load">Try again</v-btn>
      </template>
    </v-alert>

    <v-progress-linear
      v-if="!isLoaded && !loadError"
      indeterminate
      color="primary"
      aria-label="Loading"
    />
    <p v-else-if="isLoaded && !resume">
      Nothing here yet. Write your first post, or add a project.
    </p>

    <template v-else-if="isLoaded && resume">
      <NuxtLink :to="getEditRoute(resume)" class="resume">
        <span class="resume-text">
          <span class="resume-state">
            {{ describe(resume) }}. Edited
            {{ formatEditedInText(resume.editedAt) }}
          </span>
          <span class="resume-title">{{ resume.title }}</span>
          <span v-if="resume.detail" class="resume-detail">
            {{ resume.detail }}
          </span>
          <span class="resume-action">
            {{ isUnfinished(resume) ? "Continue editing" : "Edit" }}
          </span>
        </span>
        <img
          v-if="resume.image && resume.type !== 'work_experience'"
          :src="resume.image"
          alt=""
          class="resume-image"
        />
      </NuxtLink>

      <div class="columns">
        <section v-if="recent.length">
          <h2>Recently edited</h2>
          <ul role="list">
            <li v-for="item in recent" :key="item.id">
              <NuxtLink :to="getEditRoute(item)" class="line">
                <ContentThumb :item="item" />
                <span class="line-text">
                  <span class="line-title">{{ item.title }}</span>
                  <span class="line-note">{{ describe(item) }}</span>
                </span>
                <span class="line-note line-end">
                  {{ formatEdited(item.editedAt) }}
                </span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <section>
          <h2>Needs attention</h2>
          <p v-if="!attention.length" class="line-note">
            Nothing. Everything on the site looks complete.
          </p>
          <ul v-else role="list">
            <li
              v-for="point in attention.slice(0, ATTENTION_COUNT)"
              :key="point.item.id"
            >
              <NuxtLink
                :to="getEditRoute(point.item, point.field)"
                class="line"
              >
                <span class="line-text">
                  <span class="line-title">{{ point.item.title }}</span>
                  <span class="line-note">{{ point.reason }}</span>
                </span>
                <span class="line-action line-end">{{ point.action }}</span>
              </NuxtLink>
            </li>
          </ul>
          <p v-if="attention.length > ATTENTION_COUNT" class="line-note">
            And {{ attention.length - ATTENTION_COUNT }} more
          </p>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.home {
  gap: 32px;
}

.resume {
  display: flex;
  flex-wrap: wrap;
  overflow: hidden;
  border-radius: 10px;
  background: #123a40;
  color: #ffffff;
  text-decoration: none;
}

.resume-text {
  display: flex;
  flex: 3 1 380px;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
  padding: 32px;
}

.resume-state {
  font-size: 0.875rem;
  color: #9fe3db;
}

.resume-title {
  max-width: 100%;
  font-size: 1.875rem;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.02em;
  overflow-wrap: break-word;
}

.resume-detail {
  color: #d4e4e4;
}

.resume-action {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-top: 14px;
  padding: 0 18px;
  border-radius: 6px;
  background: #ffffff;
  color: #111418;
  font-weight: 600;
}

.resume:hover .resume-action {
  background: #dff0ee;
}

.resume-image {
  flex: 2 1 280px;
  width: 0;
  max-height: 300px;
  object-fit: cover;
}

.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr));
  gap: 32px 40px;
}

.columns section {
  min-width: 0;
}

.columns h2 {
  margin-bottom: 8px;
  font-size: 1.125rem;
  font-weight: 600;
}

.columns ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.line {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 60px;
  margin: 0 -12px;
  padding: 8px 12px;
  border-radius: 6px;
  color: var(--rr-text);
  text-decoration: none;
}

.line:hover {
  background: var(--rr-raised);
}

.line-text {
  flex: 1;
  min-width: 0;
}

.line-title,
.line-text .line-note {
  display: block;
}

.line-title {
  font-weight: 500;
}

.line-note {
  font-size: 0.875rem;
  color: var(--rr-muted);
}

.line-end {
  flex: none;
}

.line-action {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--rr-accent);
}

@media (max-width: 600px) {
  .resume-text {
    padding: 24px 20px;
  }

  .resume-title {
    font-size: 1.5rem;
  }

  /* Short, and above the text of a narrow card there's no room for it */
  .resume-image {
    width: 100%;
    max-height: 160px;
  }
}
</style>
