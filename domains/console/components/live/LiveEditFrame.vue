<script setup lang="ts">
import { useDisplay } from "vuetify";
import ConfirmDialog from "@/domains/console/components/ConfirmDialog.vue";
import ConflictAlert from "@/domains/console/components/ConflictAlert.vue";
import PublishMenu from "@/domains/console/components/PublishMenu.vue";
import type { ContentSession } from "@/domains/console/composables/useContentSession";
import {
  goToField,
  useEditorFrame,
} from "@/domains/console/composables/useEditorFrame";

/**
 * Editing on the live page: the bar on top with the state and the way out.
 * The page with its fields goes in the default slot; the page as visitors see
 * it (`published`) stays until the draft is there.
 */
const props = defineProps<{
  session: ContentSession;
  /** "post" or "project" */
  noun: string;
  /** Path of the same item in the console */
  consolePath: string;
  /** Path of its page on the site; null when it has none */
  livePath: string | null;
}>();

const emit = defineEmits<{
  /** Stop editing; whether there are changes visitors don't see yet */
  (event: "done", hasChanges: boolean): void;
  (event: "published", path: string | null): void;
}>();

const { smAndDown: isPhone } = useDisplay();
const { saveStatus, justPublished, leaveOpen, answerLeave, canLeave } =
  useEditorFrame(props.session);

const isReady = computed(
  () => !props.session.loading && !props.session.loadError,
);
watch(isReady, keepScrollPosition);

const status = computed(() => {
  const { loading, loadError, changes } = props.session;
  if (loading) return "Opening your draft…";
  if (loadError) return loadError;
  if (!saveStatus.value) {
    return isPhone.value
      ? "Editing"
      : "Changes are saved as a draft until you publish.";
  }
  return changes.length && !props.session.isDirty && !isPhone.value
    ? `${saveStatus.value}. Visitors still see the published version.`
    : saveStatus.value;
});

// The button that was clicked is gone: say where the focus went
const bar = ref<HTMLElement | null>(null);
onMounted(() => bar.value?.focus({ preventScroll: true }));

const isClosing = ref(false);
async function finish() {
  isClosing.value = true;
  try {
    if (!(await canLeave())) return;
    emit("done", props.session.changes.length > 0);
  } finally {
    isClosing.value = false;
  }
}

const { consoleDomain } = useRuntimeConfig().public;
const consoleUrl = computed(() =>
  buildDomainUrl(consoleDomain, props.consolePath),
);
/** Save first: the console opens the same draft */
async function openConsole(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  const url = consoleUrl.value;
  if (await canLeave()) window.location.assign(url);
}

/** Fields that aren't part of the page are in the console */
async function goTo(field: string) {
  if (!(await goToField(field))) window.open(consoleUrl.value, "_blank");
}

function onPublished() {
  justPublished.value = true;
  emit("published", props.livePath);
}
</script>

<template>
  <div class="live-page">
    <!-- Above the bar of the site, which moves down -->
    <v-app-bar :elevation="0" height="64" order="-1" class="live-bar">
      <div
        ref="bar"
        class="live-bar-inner"
        role="toolbar"
        aria-label="Page editing"
        tabindex="-1"
      >
        <span v-if="!isPhone" class="live-bar-title">Editing this page</span>
        <span class="live-bar-status" role="status">{{ status }}</span>

        <div class="live-bar-actions">
          <v-btn
            v-if="session.loadError"
            variant="text"
            size="large"
            @click="session.load()"
          >
            Try again
          </v-btn>
          <v-btn
            v-if="isPhone"
            :href="consoleUrl"
            icon="mdi-open-in-new"
            variant="text"
            size="44"
            aria-label="Open in console"
            @click="openConsole"
          />
          <v-btn
            v-else
            :href="consoleUrl"
            variant="text"
            size="large"
            @click="openConsole"
          >
            Open in console
          </v-btn>
          <v-btn
            variant="outlined"
            size="large"
            :loading="isClosing"
            @click="finish"
          >
            Done
          </v-btn>
          <PublishMenu
            v-if="isReady"
            :session="session"
            :noun="noun"
            :compact="isPhone"
            button-color="#0b0d10"
            @go-to="goTo"
            @published="onPublished"
          />
        </div>
      </div>
    </v-app-bar>

    <slot v-if="isReady" />
    <slot v-else name="published" />

    <div v-if="session.saveState === 'conflict'" class="live-alert">
      <ConflictAlert :session="session" />
    </div>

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
.live-bar {
  background: var(--rr-accent) !important;
  color: var(--rr-on-accent) !important;
}

.live-bar :deep(.v-toolbar__content) {
  padding: 0;
}

.live-bar-inner {
  display: flex;
  align-items: center;
  gap: 8px 16px;
  width: 100%;
  height: 100%;
  padding: 0 24px;
  outline: none;
}

.live-bar-title {
  flex: none;
  font-weight: 600;
}

.live-bar-status {
  min-width: 0;
  font-size: 0.875rem;
  line-height: 1.3;
}

.live-bar-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

/* Nothing to publish: readable on the accent colour, but clearly off */
.live-bar :deep(.v-btn--disabled.v-btn--variant-flat) {
  border: 1px solid currentcolor;
  background: transparent !important;
  color: inherit !important;
  opacity: 0.8;
}

.live-bar :deep(.v-btn--disabled .v-btn__overlay) {
  opacity: 0;
}

/* Wherever the page is scrolled to: nothing is saved until it's answered */
.live-alert {
  position: fixed;
  top: calc(var(--v-layout-top, 0px) + 12px);
  right: 16px;
  left: 16px;
  z-index: 6;
  max-width: 640px;
  margin: 0 auto;
  border-radius: var(--rr-radius);
  background: var(--rr-raised);
  box-shadow: 0 8px 24px rgb(0 0 0 / 24%);
}

@media (max-width: 960px) {
  .live-bar-inner {
    padding: 0 12px;
  }
}
</style>

<!-- The fields sit in the page's own markup: not scoped -->
<style>
.live-page {
  --live-line: color-mix(in srgb, var(--rr-text) 40%, transparent);
}

/* Dashed: can be edited. The text stays where it is on the page. */
.live-page .live-box {
  margin: -5px -9px;
  padding: 4px 8px;
  border: 1px dashed var(--live-line);
  border-radius: 4px;
}

/* Keep those margins inside, or they'd merge with the page's own */
:where(.live-page :has(> .inline-field, > .live-box)) {
  display: flow-root;
}

.live-page .live-box:focus-within {
  border: 1px solid var(--rr-accent);
}

.live-page .live-note {
  margin-top: 8px;
  font-size: 0.875rem;
  color: var(--rr-muted);
}

.live-page .cover .cover-image {
  max-height: 620px;
  border: 0;
}

.live-page .cover .cover-actions:not(.on-image) {
  padding: 24px;
}
</style>
