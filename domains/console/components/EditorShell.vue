<script setup lang="ts">
import type { RouteLocationRaw } from "vue-router";
import { useDisplay } from "vuetify";
import ConfirmDialog from "@/domains/console/components/ConfirmDialog.vue";
import ConflictAlert from "@/domains/console/components/ConflictAlert.vue";
import PublishMenu from "@/domains/console/components/PublishMenu.vue";
import StatusChip from "@/domains/console/components/StatusChip.vue";
import type { ContentSession } from "@/domains/console/composables/useContentSession";
import {
  goToField,
  useEditorFrame,
} from "@/domains/console/composables/useEditorFrame";
import type { ContentVersion } from "@/types/Content";
import { formatDateTime } from "@/utils/date.util";

/**
 * Frame of every editor: the bar with the state, the publish button and the
 * other actions, the side panel (the `details` slot, checks and history), and
 * the questions before leaving or deleting. The text goes in the main slot.
 */
const props = defineProps<{
  session: ContentSession;
  /** The list this came from */
  back: { label: string; to: RouteLocationRaw };
  /** "post", "project", "work experience" */
  noun: string;
  title: string;
  /** Where it is on the site, once it's live */
  liveUrl?: string;
  canPreview?: boolean;
  canSchedule?: boolean;
}>();

const emit = defineEmits<{
  (event: "preview"): void;
}>();

const publishAt = defineModel<string>("publishAt", { default: "" });

const { smAndDown: isPhone, lgAndUp: isWide } = useDisplay();

useHead({
  title: () => `${props.title || `New ${props.noun}`} · Console`,
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

// Open next to the text on a wide screen, over it on a smaller one
const detailsOpen = ref<boolean | null>(null);

const { saveStatus, justPublished, leaveOpen, answerLeave } = useEditorFrame(
  props.session,
);

/** Go to the field a check is about, in the text or the side panel */
async function goTo(field: string) {
  const element = document.getElementById(`field-${field}`);
  if (element?.closest(".v-navigation-drawer")) detailsOpen.value = true;
  await goToField(field);
}

// A link to a field, from the home screen's "Needs attention"
const route = useRoute();
watch(
  () => props.session.loading,
  async (isLoading) => {
    const field = route.query.field;
    if (isLoading || typeof field !== "string" || !props.session.id) return;
    await nextTick();
    goTo(field);
  },
);

const router = useRouter();

// Other actions

type Action = "discard" | "unpublish" | "delete";
const action = ref<Action | null>(null);
const actionRunning = ref(false);
const actionError = ref<string | null>(null);

const ACTIONS = computed(() => ({
  discard: {
    title: "Discard your changes?",
    text: `The ${props.noun} goes back to what is on the site. This can't be undone.`,
    button: "Discard changes",
    error: "Couldn't discard the changes",
  },
  unpublish: {
    title: "Take it off the site?",
    text: `Visitors can't open the ${props.noun} any more. It stays here as a draft.`,
    button: "Unpublish",
    error: "Couldn't take it off the site",
  },
  delete: {
    title: `Delete this ${props.noun}?`,
    text: "Its draft, history and images are deleted too. This can't be undone.",
    button: "Delete",
    error: "Couldn't delete it",
  },
}));

const confirmOpen = computed({
  get: () => !!action.value,
  set: (isOpen) => {
    if (!isOpen && !actionRunning.value) action.value = null;
  },
});

async function runAction() {
  const name = action.value;
  if (!name) return;
  actionRunning.value = true;
  actionError.value = null;
  try {
    if (name === "discard") await props.session.discard();
    if (name === "unpublish") await props.session.unpublish();
    if (name === "delete") {
      await props.session.remove();
      await router.push(props.back.to);
    }
  } catch (err) {
    console.error(`Error (${name}):`, err);
    actionError.value = `${ACTIONS.value[name].error}. Try again.`;
  } finally {
    actionRunning.value = false;
    action.value = null;
  }
}

// History

const restored = ref<string | null>(null);
async function restore(version: ContentVersion) {
  actionError.value = null;
  try {
    await props.session.restore(version);
    restored.value = version.id;
  } catch (err) {
    console.error("Error restoring a version:", err);
    actionError.value = "Couldn't bring back that version. Try again.";
  }
}
</script>

<template>
  <div class="editor">
    <div v-if="session.loading" class="d-flex justify-center py-12">
      <v-progress-circular indeterminate color="primary" size="64" />
    </div>

    <v-alert
      v-else-if="session.loadError"
      type="error"
      variant="tonal"
      class="ma-4"
    >
      {{ session.loadError }}
      <template #append>
        <v-btn variant="text" @click="session.load()">Try again</v-btn>
      </template>
    </v-alert>

    <template v-else>
      <header class="editor-bar">
        <v-btn
          icon="mdi-arrow-left"
          variant="text"
          :to="back.to"
          :aria-label="`Back to ${back.label}`"
        />
        <div class="editor-state">
          <span v-if="!isPhone" class="editor-title">
            {{ title || `New ${noun}` }}
          </span>
          <StatusChip
            :status="session.status"
            :has-changes="!!session.changes.length"
          />
          <span class="editor-saved" role="status">{{ saveStatus }}</span>
        </div>

        <div class="editor-actions">
          <slot v-if="!isPhone" name="tools" />
          <v-btn
            v-if="canPreview && !isPhone"
            variant="text"
            size="large"
            @click="emit('preview')"
          >
            Preview
          </v-btn>
          <v-btn
            :variant="detailsOpen && isWide ? 'tonal' : 'text'"
            size="large"
            :aria-expanded="!!detailsOpen"
            @click="detailsOpen = !detailsOpen"
          >
            Details
          </v-btn>
          <PublishMenu
            v-model:publish-at="publishAt"
            :session="session"
            :noun="noun"
            :can-schedule="canSchedule"
            @go-to="goTo"
            @published="justPublished = true"
          />
          <v-menu location="bottom end">
            <template #activator="{ props: activator }">
              <v-btn
                v-bind="activator"
                icon="mdi-dots-vertical"
                variant="text"
                aria-label="More actions"
              />
            </template>
            <v-list min-width="220">
              <v-list-item
                v-if="canPreview && isPhone"
                title="Preview"
                prepend-icon="mdi-eye"
                @click="emit('preview')"
              />
              <v-list-item
                v-if="liveUrl"
                title="View on the site"
                prepend-icon="mdi-open-in-new"
                :href="liveUrl"
                target="_blank"
                rel="noopener"
              />
              <v-list-item
                v-if="session.isPublished"
                title="Discard changes"
                prepend-icon="mdi-undo"
                :disabled="!session.changes.length"
                @click="action = 'discard'"
              />
              <v-list-item
                v-if="session.isPublished"
                title="Unpublish"
                prepend-icon="mdi-eye-off"
                @click="action = 'unpublish'"
              />
              <v-list-item
                title="Delete"
                prepend-icon="mdi-delete"
                base-color="error"
                :disabled="!session.id"
                @click="action = 'delete'"
              />
            </v-list>
          </v-menu>
        </div>
      </header>

      <ConflictAlert :session="session" class="editor-alert" />
      <v-alert
        v-if="actionError"
        type="error"
        variant="tonal"
        class="editor-alert"
        role="alert"
        closable
        @click:close="actionError = null"
      >
        {{ actionError }}
      </v-alert>

      <div class="editor-main">
        <slot />
      </div>

      <v-navigation-drawer
        v-model="detailsOpen"
        location="right"
        width="340"
        mobile-breakpoint="lg"
        aria-label="Details"
      >
        <div class="details">
          <div v-if="!isWide" class="d-flex align-center">
            <h2 class="details-title">Details</h2>
            <v-spacer />
            <v-btn
              icon="mdi-close"
              variant="text"
              aria-label="Close the details"
              @click="detailsOpen = false"
            />
          </div>

          <slot name="details" />

          <section class="details-section">
            <h2 class="details-title">Before you publish</h2>
            <ul class="details-list" role="list">
              <li v-for="check in session.checks" :key="check.label">
                <component
                  :is="check.ok ? 'span' : 'button'"
                  :type="check.ok ? undefined : 'button'"
                  class="details-check"
                  @click="!check.ok && check.field && goTo(check.field)"
                >
                  <v-icon
                    :icon="
                      check.ok ? 'mdi-check-circle' : 'mdi-alert-circle-outline'
                    "
                    :color="
                      check.ok
                        ? 'success'
                        : check.required
                          ? 'error'
                          : 'warning'
                    "
                    size="20"
                  />
                  <span>
                    {{ check.label }}
                    <span v-if="!check.ok" class="text-medium-emphasis">
                      ({{ check.required ? "needed" : "optional" }})
                    </span>
                  </span>
                </component>
              </li>
            </ul>
          </section>

          <section v-if="session.versions.length" class="details-section">
            <h2 class="details-title">History</h2>
            <ul class="details-list" role="list">
              <li
                v-for="(version, index) in session.versions"
                :key="version.id"
                class="details-version"
              >
                <span>
                  {{ formatDateTime(version.created_at) }}
                  <span
                    v-if="index === 0 && session.isPublished"
                    class="text-medium-emphasis d-block"
                  >
                    Published now
                  </span>
                  <span
                    v-else-if="restored === version.id"
                    class="text-medium-emphasis d-block"
                    role="status"
                  >
                    Copied into your draft
                  </span>
                </span>
                <v-btn
                  v-if="index > 0 || !session.isPublished"
                  variant="text"
                  :aria-label="`Restore the version of ${formatDateTime(
                    version.created_at,
                  )}`"
                  @click="restore(version)"
                >
                  Restore
                </v-btn>
              </li>
            </ul>
            <p class="details-hint">
              Restoring fills your draft. The site changes when you publish.
            </p>
          </section>
        </div>
      </v-navigation-drawer>
    </template>

    <ConfirmDialog
      v-model="confirmOpen"
      :title="action ? ACTIONS[action].title : ''"
      :text="action ? ACTIONS[action].text : ''"
      :action="action ? ACTIONS[action].button : ''"
      :loading="actionRunning"
      @confirm="runAction"
    />
    <ConfirmDialog
      v-model="leaveOpen"
      title="Leave without saving?"
      text="Your last changes couldn't be saved and will be lost."
      action="Leave"
      cancel="Stay here"
      @confirm="answerLeave(true)"
    />
  </div>
</template>

<style scoped>
/* Edge to edge: cancels the padding of the console layout */
.editor {
  min-height: calc(100dvh - var(--v-layout-top, 0px));
  margin: -16px;
  background: rgb(var(--v-theme-surface));
}

.editor-bar {
  position: sticky;
  top: var(--v-layout-top, 0px);
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
}

.editor-state {
  display: flex;
  /* Too narrow for the state and the buttons: the buttons get their own row */
  flex: 1 1 340px;
  align-items: center;
  gap: 4px 12px;
  min-width: 0;
}

.editor-title {
  overflow: hidden;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editor-state :deep(.v-chip) {
  flex: none;
}

.editor-saved {
  font-size: 0.875rem;
  white-space: nowrap;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.editor-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.editor-alert {
  max-width: 752px;
  margin: 16px auto 0;
}

.editor-main {
  max-width: 752px;
  margin: 0 auto;
  padding: 32px 16px 160px;
}

.details {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 20px;
}

.details-title {
  margin-bottom: 8px;
  font-size: 1rem;
  font-weight: 600;
}

.details-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.details-check {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 6px 0;
  text-align: left;
  font-size: 0.9375rem;
}

button.details-check {
  min-height: 44px;
  align-items: center;
  text-decoration: underline;
  text-decoration-color: rgba(var(--v-theme-on-surface), 0.3);
  text-underline-offset: 3px;
}

.details-version {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 44px;
  font-size: 0.9375rem;
}

.details-hint {
  margin-top: 4px;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

@media (max-width: 960px) {
  .editor-bar {
    padding: 4px 8px;
  }

  .editor-state {
    flex: 1 1 200px;
    flex-wrap: wrap;
  }
}
</style>
