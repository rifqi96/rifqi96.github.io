<script setup lang="ts">
import Draggable from "vuedraggable-es";
import ConfirmDialog from "@/domains/console/components/ConfirmDialog.vue";
import ContentThumb from "@/domains/console/components/ContentThumb.vue";
import CsvImportDialog from "@/domains/console/components/CsvImportDialog.vue";
import StatusChip from "@/domains/console/components/StatusChip.vue";
import { useContentList } from "@/domains/console/composables/useContentList";
import {
  CONTENT_TYPES,
  getEditRoute,
  getListRoute,
  getNewRoute,
} from "@/domains/console/utils/contentTypes";
import type { ContentItem, ContentType } from "@/types/Content";
import { formatDateTime, formatEditedInText } from "@/utils/date.util";

/** Posts, projects or work experience; the tabs lead to the other lists */
const props = defineProps<{ type: ContentType }>();

const info = CONTENT_TYPES[props.type];
useHead({
  title: `${info.plural} · Console`,
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const mainDomain = useRuntimeConfig().public.mainDomain;

const {
  items,
  all,
  visible,
  isLoaded,
  loadError,
  load,
  error,
  announcement,
  query,
  filter,
  filters,
  isFiltered,
  clearFilters,
  canReorder,
  setOrder,
  move,
  toggleFeatured,
  unpublish,
  remove,
} = useContentList(props.type);

const tabs = computed(() =>
  (Object.keys(CONTENT_TYPES) as ContentType[]).map((type) => ({
    type,
    label: CONTENT_TYPES[type].plural,
    count: items.value.filter((item) => item.type === type).length,
  })),
);

/** Only the whole list has an order to change */
const isSortable = computed(
  () => canReorder && !isFiltered.value && all.value.length > 1,
);
const positions = computed(
  () => new Map(all.value.map((item, index) => [item.id, index + 1])),
);

const csvType = computed(() =>
  props.type === "blog_post" ? null : props.type,
);
const importOpen = ref(false);

// Questions before an action

const asking = ref<{ action: "unpublish" | "delete"; item: ContentItem }>();
const askOpen = ref(false);
const running = ref(false);
function ask(action: "unpublish" | "delete", item: ContentItem) {
  asking.value = { action, item };
  askOpen.value = true;
}

const question = computed(() => {
  const title = asking.value?.item.title ?? "";
  return asking.value?.action === "unpublish"
    ? {
        title: `Take “${title}” off the site?`,
        text: "Visitors can't see it any more. It stays here as a draft.",
        action: "Unpublish",
      }
    : {
        title: `Delete “${title}”?`,
        text: "Its draft and history are deleted too, and images nothing else uses. This can't be undone.",
        action: "Delete",
      };
});

async function confirm() {
  if (!asking.value) return;
  const { action, item } = asking.value;
  running.value = true;
  await (action === "unpublish" ? unpublish(item) : remove(item));
  running.value = false;
  askOpen.value = false;
}
</script>

<template>
  <div class="console-page">
    <header class="console-header">
      <h1>{{ info.plural }}</h1>
      <div class="console-actions">
        <v-btn
          v-if="csvType"
          variant="text"
          size="large"
          @click="importOpen = true"
        >
          Import CSV
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          size="large"
          :to="getNewRoute(type)"
        >
          New {{ info.noun }}
        </v-btn>
      </div>
    </header>

    <nav class="tabs" aria-label="Content">
      <NuxtLink
        v-for="tab in tabs"
        :key="tab.type"
        :to="getListRoute(tab.type)"
        class="tab"
        :class="{ 'is-active': tab.type === type }"
        :aria-current="tab.type === type ? 'page' : undefined"
      >
        {{ tab.label }}
        <span v-if="isLoaded" class="tab-count">{{ tab.count }}</span>
      </NuxtLink>
    </nav>

    <v-alert v-if="loadError" type="error" variant="tonal" role="alert">
      {{ loadError }}
      <template #append>
        <v-btn variant="text" @click="load">Try again</v-btn>
      </template>
    </v-alert>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      role="alert"
      closable
      @click:close="error = null"
    >
      {{ error }}
    </v-alert>

    <v-progress-linear
      v-if="!isLoaded && !loadError"
      indeterminate
      color="primary"
      aria-label="Loading"
    />

    <div v-else-if="isLoaded && !all.length" class="empty">
      <p>Nothing here yet.</p>
      <v-btn
        color="primary"
        variant="flat"
        size="large"
        :to="getNewRoute(type)"
      >
        Add the first {{ info.noun }}
      </v-btn>
    </div>

    <template v-else-if="isLoaded">
      <div class="tools">
        <v-text-field
          v-model="query"
          :aria-label="`Search ${info.plural.toLowerCase()}`"
          placeholder="Search"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          bg-color="surface"
          hide-details
          clearable
          persistent-clear
          class="search"
          @click:clear="query = ''"
        />
        <div v-if="filters.length > 2 || filter !== 'all'" class="filters">
          <button
            v-for="option in filters"
            :key="option.value"
            type="button"
            class="filter"
            :aria-pressed="filter === option.value"
            @click="filter = option.value"
          >
            {{ option.label }}
          </button>
        </div>
        <p v-if="isSortable" class="tools-hint">
          Drag a row to change its place on the site
        </p>
      </div>

      <div v-if="!visible.length" class="empty">
        <p>Nothing matches.</p>
        <v-btn variant="tonal" size="large" @click="clearFilters">
          Show everything
        </v-btn>
      </div>

      <Draggable
        v-else
        :model-value="visible"
        item-key="id"
        tag="ul"
        class="rows"
        :class="`is-${type}`"
        role="list"
        handle=".row-handle"
        ghost-class="is-ghost"
        :animation="150"
        :disabled="!isSortable"
        @update:model-value="setOrder"
      >
        <template #item="{ element: item }: { element: ContentItem }">
          <li class="row">
            <span v-if="canReorder" class="row-order rr-mono">
              <v-icon
                v-if="isSortable"
                icon="mdi-drag"
                size="20"
                class="row-handle"
                aria-hidden="true"
              />
              {{ positions.get(item.id) }}
            </span>

            <div class="row-main">
              <ContentThumb :item="item" />
              <div class="row-text">
                <NuxtLink :to="getEditRoute(item)" class="row-title">
                  {{ item.title }}
                </NuxtLink>
                <p v-if="item.detail" class="row-detail">{{ item.detail }}</p>
              </div>
            </div>

            <div class="row-status">
              <StatusChip
                :status="item.status"
                :has-changes="item.hasChanges"
              />
            </div>

            <div v-if="type === 'project'" class="row-extra">
              <button
                type="button"
                class="feature"
                :aria-pressed="item.isFeatured"
                :aria-label="`Feature ${item.title} on the home page`"
                @click="toggleFeatured(item)"
              >
                <v-icon
                  :icon="item.isFeatured ? 'mdi-star' : 'mdi-star-outline'"
                  size="20"
                />
                <span>{{ item.isFeatured ? "Featured" : "Feature" }}</span>
              </button>
            </div>

            <p class="row-date">
              <template v-if="item.status === 'scheduled' && item.publishAt">
                Goes live {{ formatDateTime(item.publishAt) }}
              </template>
              <template v-else>
                Edited {{ formatEditedInText(item.editedAt) }}
              </template>
            </p>

            <v-menu location="bottom end">
              <template #activator="{ props: activator }">
                <v-btn
                  v-bind="activator"
                  icon="mdi-dots-vertical"
                  variant="text"
                  size="44"
                  class="row-menu"
                  :aria-label="`Actions for ${item.title}`"
                />
              </template>
              <v-list min-width="220">
                <v-list-item
                  title="Edit"
                  prepend-icon="mdi-pencil"
                  :to="getEditRoute(item)"
                />
                <v-list-item
                  v-if="item.path"
                  title="View on the site"
                  prepend-icon="mdi-open-in-new"
                  :href="buildDomainUrl(mainDomain, item.path)"
                  target="_blank"
                  rel="noopener"
                />
                <template v-if="isSortable">
                  <v-list-item
                    title="Move up"
                    prepend-icon="mdi-arrow-up"
                    :disabled="positions.get(item.id) === 1"
                    @click="move(item, -1)"
                  />
                  <v-list-item
                    title="Move down"
                    prepend-icon="mdi-arrow-down"
                    :disabled="positions.get(item.id) === all.length"
                    @click="move(item, 1)"
                  />
                </template>
                <v-list-item
                  v-if="item.status !== 'draft'"
                  title="Unpublish"
                  prepend-icon="mdi-eye-off"
                  @click="ask('unpublish', item)"
                />
                <v-list-item
                  title="Delete"
                  prepend-icon="mdi-delete"
                  base-color="error"
                  @click="ask('delete', item)"
                />
              </v-list>
            </v-menu>
          </li>
        </template>
      </Draggable>
    </template>

    <p class="rr-visually-hidden" role="status">{{ announcement }}</p>

    <ConfirmDialog
      v-model="askOpen"
      :title="question.title"
      :text="question.text"
      :action="question.action"
      :loading="running"
      @confirm="confirm"
    />
    <CsvImportDialog
      v-if="csvType"
      v-model="importOpen"
      :type="csvType"
      @imported="load"
    />
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 24px;
  overflow-x: auto;
  border-bottom: 1px solid var(--rr-rule);
}

.tab {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  border-bottom: 2px solid transparent;
  color: var(--rr-muted);
  text-decoration: none;
}

.tab:hover {
  color: var(--rr-text);
}

.tab.is-active {
  border-color: var(--rr-accent);
  color: var(--rr-text);
  font-weight: 600;
}

.tab-count {
  font-weight: 400;
  color: var(--rr-muted);
}

.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.search {
  flex: 1 1 240px;
  max-width: 340px;
}

.tools-hint {
  margin-left: auto;
  font-size: 0.875rem;
  color: var(--rr-muted);
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  padding: 24px 0;
}

.rows {
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--rr-rule);
  border-radius: 8px;
  background: var(--rr-surface);
}

.row {
  position: relative;
  display: grid;
  grid-template-columns:
    52px minmax(0, 1fr) minmax(0, 220px) minmax(0, 200px)
    44px;
  align-items: center;
  gap: 4px 16px;
  min-height: 68px;
  padding: 12px 12px 12px 16px;
}

.is-project .row {
  grid-template-columns:
    52px minmax(0, 1fr) minmax(0, 220px) 112px minmax(0, 170px)
    44px;
}

.is-work_experience .row {
  grid-template-columns: minmax(0, 1fr) minmax(0, 220px) minmax(0, 200px) 44px;
}

.row + .row {
  border-top: 1px solid var(--rr-rule);
}

.row:first-child {
  border-radius: 8px 8px 0 0;
}

.row:last-child {
  border-radius: 0 0 8px 8px;
}

.row:hover {
  background: var(--rr-bg);
}

.row.is-ghost {
  background: var(--rr-accent-soft);
}

.row-order {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8125rem;
  color: var(--rr-muted);
}

/* Above the link that covers the row */
.row-handle,
.row-extra,
.row-menu {
  position: relative;
  z-index: 1;
}

.row-handle {
  box-sizing: content-box;
  margin: -12px -8px -12px -12px;
  padding: 12px 8px 12px 12px;
  cursor: grab;
  touch-action: none;
}

.row-main {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.row-text {
  min-width: 0;
}

.row-title {
  font-weight: 600;
  color: var(--rr-text);
  text-decoration: none;
  overflow-wrap: anywhere;
}

/* The whole row opens the item */
.row-title::after {
  content: "";
  position: absolute;
  inset: 0;
}

.row-title:focus-visible {
  outline: none;
}

.row-title:focus-visible::after {
  outline: 2px solid var(--rr-accent);
  outline-offset: -2px;
  border-radius: 8px;
}

.row-detail {
  overflow: hidden;
  font-size: 0.875rem;
  color: var(--rr-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-date {
  font-size: 0.875rem;
  color: var(--rr-muted);
}

.feature {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  margin-left: -8px;
  padding: 0 8px;
  border-radius: 6px;
  font-weight: 500;
  color: var(--rr-muted);
}

.feature:hover {
  background: var(--rr-raised);
}

.feature[aria-pressed="true"] {
  color: var(--rr-accent);
}

/* Narrow: the state and date go below the title */
@media (max-width: 1100px) {
  .row,
  .is-project .row {
    grid-template-columns: 52px minmax(0, 1fr) auto 44px;
  }

  .is-work_experience .row {
    grid-template-columns: minmax(0, 1fr) auto 44px;
  }

  .row-order,
  .row-menu {
    grid-row: 1 / 3;
  }

  .row-main {
    grid-column: 2;
  }

  .row-menu {
    grid-column: 4;
  }

  .row-status {
    grid-row: 2;
    grid-column: 2;
    padding-left: 78px;
  }

  .row-extra {
    grid-row: 1;
    grid-column: 3;
  }

  .row-date {
    grid-row: 2;
    grid-column: 3;
    text-align: right;
  }

  .is-work_experience .row-main,
  .is-work_experience .row-status {
    grid-column: 1;
  }

  .is-work_experience .row-date {
    grid-column: 2;
  }

  .is-work_experience .row-menu {
    grid-column: 3;
  }
}

@media (max-width: 600px) {
  .row,
  .is-project .row {
    grid-template-columns: 32px minmax(0, 1fr) auto 44px;
    gap: 4px 8px;
    padding: 12px 4px 12px 12px;
  }

  .is-work_experience .row {
    grid-template-columns: minmax(0, 1fr) auto 44px;
  }

  .row-order {
    flex-direction: column;
    gap: 0;
  }

  .row-handle {
    margin: -8px;
    padding: 8px;
  }

  .row :deep(.thumb),
  .feature span {
    display: none;
  }

  .row-status {
    padding-left: 0;
  }

  .row-date {
    display: none;
  }

  .tools-hint {
    margin-left: 0;
  }

  .search {
    max-width: none;
    flex-basis: 100%;
  }
}
</style>
