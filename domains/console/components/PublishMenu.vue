<script setup lang="ts">
import type { ContentSession } from "@/domains/console/composables/useContentSession";
import type { PublishCheck } from "@/domains/console/utils/publishChecks";
import { formatDateTime } from "@/utils/date.util";

/**
 * The main button of the editor. Nothing reaches the site before the second
 * click: the menu first shows what changes, what is missing and when.
 */
const props = defineProps<{
  session: ContentSession;
  /** "post", "project", "work experience" */
  noun: string;
  canSchedule?: boolean;
  /** Short label, where there's little room */
  compact?: boolean;
  /** Default: the theme's main colour */
  buttonColor?: string;
}>();

const emit = defineEmits<{
  (event: "go-to", field: string): void;
  (event: "published"): void;
}>();

/** Value of a `datetime-local` input; "" publishes now */
const publishAt = defineModel<string>("publishAt", { default: "" });

const open = ref(false);
const isEditingDate = ref(false);
watch(open, () => (isEditingDate.value = false));

const changeCount = computed(() => props.session.changes.length);
const isUpToDate = computed(
  () => props.session.isPublished && !changeCount.value,
);
const isFuture = computed(
  () =>
    !!props.canSchedule &&
    !!publishAt.value &&
    new Date(publishAt.value).getTime() > Date.now(),
);
/** Going live is only a choice while visitors can't see it */
const canChooseDate = computed(
  () => props.canSchedule && props.session.status !== "live",
);

const label = computed(() => {
  if (isUpToDate.value) {
    return props.session.status === "scheduled" ? "Scheduled" : "Published";
  }
  return props.session.isPublished && !props.compact
    ? "Publish changes"
    : "Publish";
});
const title = computed(() => {
  if (!props.session.isPublished) return `Publish this ${props.noun}`;
  return changeCount.value === 1
    ? "Publish 1 change"
    : `Publish ${changeCount.value} changes`;
});

const advice = computed(() =>
  props.session.checks.filter(
    (check: PublishCheck) => !check.ok && !check.required,
  ),
);

function goTo(check: PublishCheck) {
  open.value = false;
  if (check.field) emit("go-to", check.field);
}

async function publish() {
  if (await props.session.publish()) {
    open.value = false;
    emit("published");
  }
}

async function publishNow() {
  publishAt.value = "";
  await nextTick();
  await publish();
}
</script>

<template>
  <v-menu
    v-model="open"
    :close-on-content-click="false"
    :persistent="session.publishing"
    location="bottom end"
    offset="8"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        :color="buttonColor ?? 'primary'"
        variant="flat"
        size="large"
        :disabled="isUpToDate"
        :loading="session.publishing"
        :prepend-icon="isUpToDate ? 'mdi-check' : undefined"
      >
        {{ label }}
      </v-btn>
    </template>

    <v-card width="380" max-width="calc(100vw - 24px)" class="publish-card">
      <h2 class="publish-title">{{ title }}</h2>

      <v-alert
        v-if="session.publishError"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-3"
        role="alert"
      >
        {{ session.publishError }}
      </v-alert>

      <template v-if="session.blockers.length">
        <p class="publish-label">Needed first</p>
        <ul class="publish-list" role="list">
          <li v-for="check in session.blockers" :key="check.label">
            <button type="button" class="publish-fix" @click="goTo(check)">
              <v-icon icon="mdi-alert-circle-outline" color="error" size="20" />
              {{ check.label }}
            </button>
          </li>
        </ul>
      </template>

      <template v-if="session.changes.length">
        <p class="publish-label">What changes on the site</p>
        <ul class="publish-list publish-changes">
          <li v-for="change in session.changes" :key="change.key">
            <strong>{{ change.label }}</strong>
            <span v-if="change.to !== undefined" class="publish-values">
              {{ change.from }} → {{ change.to }}
            </span>
          </li>
        </ul>
      </template>

      <template v-if="advice.length && !session.blockers.length">
        <p class="publish-label">Worth a look</p>
        <ul class="publish-list" role="list">
          <li v-for="check in advice" :key="check.label">
            <button type="button" class="publish-fix" @click="goTo(check)">
              <v-icon
                icon="mdi-alert-circle-outline"
                color="warning"
                size="20"
              />
              {{ check.missing ?? check.label }}
            </button>
          </li>
        </ul>
      </template>

      <v-text-field
        v-if="canChooseDate && (isEditingDate || isFuture)"
        v-model="publishAt"
        label="Goes live on"
        type="datetime-local"
        hint="In your time zone"
        persistent-hint
        class="mb-3"
      />

      <p class="publish-note">
        <template v-if="isFuture">
          Visitors see it from {{ formatDateTime(publishAt) }}.
        </template>
        <template v-else-if="session.isPublished">
          Visitors see the current version until you publish.
        </template>
        <template v-else>It's on the site right after you publish.</template>
      </p>

      <div class="publish-actions">
        <v-btn
          color="primary"
          variant="flat"
          size="large"
          :disabled="!!session.blockers.length"
          :loading="session.publishing"
          @click="publish"
        >
          {{ isFuture ? "Schedule" : "Publish now" }}
        </v-btn>
        <v-btn
          v-if="canChooseDate && isFuture"
          variant="text"
          size="large"
          :disabled="!!session.blockers.length || session.publishing"
          @click="publishNow"
        >
          Publish now
        </v-btn>
        <v-btn
          v-else-if="canChooseDate && !isEditingDate"
          variant="text"
          size="large"
          :disabled="session.publishing"
          @click="isEditingDate = true"
        >
          Schedule…
        </v-btn>
        <v-btn
          variant="text"
          size="large"
          :disabled="session.publishing"
          @click="open = false"
        >
          Keep editing
        </v-btn>
      </div>
    </v-card>
  </v-menu>
</template>

<style scoped>
.publish-card {
  padding: 20px;
  overflow-y: auto;
}

.publish-title {
  margin-bottom: 12px;
  font-size: 1.125rem;
  font-weight: 600;
}

.publish-label {
  margin-bottom: 4px;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.publish-list {
  margin: 0 0 12px;
  padding: 0;
  list-style: none;
}

.publish-changes {
  max-height: 240px;
  overflow-y: auto;
}

.publish-changes li {
  padding: 6px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  font-size: 0.9375rem;
}

.publish-changes strong {
  font-weight: 500;
}

.publish-values {
  display: block;
  overflow-wrap: anywhere;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.publish-fix {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 4px 8px;
  margin: 0 -8px;
  border-radius: 4px;
  text-align: left;
  font-size: 0.9375rem;
}

.publish-fix:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}

.publish-note {
  margin-bottom: 16px;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.publish-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
