<script setup lang="ts">
import type { Component } from "vue";
import { useAuth } from "@/domains/auth/composables/useAuth";

/**
 * A public page its owner can edit where it stands. Visitors get the page in
 * the default slot and nothing else: the editor is only downloaded when a
 * signed-in superadmin starts editing. The button is a convenience; what
 * protects the content are the database's policies.
 */
const props = defineProps<{
  /** The post or project */
  id: string;
  load: () => Promise<{ default: Component }>;
  /** Fetch what's on the page again */
  refresh: () => Promise<unknown>;
  /** Where to go if the page itself is gone after publishing */
  listPath: string;
}>();

const { isSuperAdmin } = useAuth();
// The server doesn't know who is signed in: same first render in the browser
const isMounted = ref(false);
onMounted(() => (isMounted.value = true));

const editor = shallowRef<Component | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
/** Left with changes that aren't on the site yet */
const hasDraft = ref(false);
const button = ref<HTMLButtonElement | null>(null);

async function start() {
  if (loading.value) return;
  loading.value = true;
  error.value = null;
  try {
    editor.value = (await props.load()).default;
  } catch (err) {
    console.error("Error loading the editor:", err);
    error.value = "Couldn't open the editor. Reload the page and try again.";
  } finally {
    loading.value = false;
  }
}

async function onDone(hasChanges: boolean) {
  hasDraft.value = hasChanges;
  keepScrollPosition();
  editor.value = null;
  await nextTick();
  button.value?.focus({ preventScroll: true });
}

const route = useRoute();
/** The page may have another address now, or none */
async function onPublished(path: string | null) {
  if (path === route.path.replace(/\/$/, "")) {
    await props.refresh();
  } else {
    await navigateTo(path ?? props.listPath, { replace: true });
  }
}
</script>

<template>
  <component
    :is="editor"
    v-if="editor"
    :id="id"
    @done="onDone"
    @published="onPublished"
  >
    <slot />
  </component>
  <slot v-else />

  <div v-if="isMounted && isSuperAdmin && !editor" class="edit-page">
    <p v-if="error" class="edit-page-note" role="alert">{{ error }}</p>
    <p v-else-if="hasDraft" class="edit-page-note" role="status">
      Your changes are saved as a draft. This is what visitors see.
    </p>
    <button
      ref="button"
      type="button"
      class="edit-page-button"
      :aria-busy="loading"
      @click="start"
    >
      <v-progress-circular v-if="loading" indeterminate size="20" width="2" />
      <v-icon v-else icon="mdi-pencil" size="20" />
      Edit page
    </button>
  </div>
</template>

<style scoped>
.edit-page {
  position: fixed;
  right: max(24px, env(safe-area-inset-right));
  bottom: max(24px, env(safe-area-inset-bottom));
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  max-width: calc(100vw - 48px);
  pointer-events: none;
}

.edit-page > * {
  pointer-events: auto;
}

.edit-page-note {
  max-width: 320px;
  padding: 10px 14px;
  border: 1px solid var(--rr-rule-strong);
  border-radius: var(--rr-radius);
  background: var(--rr-raised);
  font-size: 0.875rem;
  color: var(--rr-text);
}

.edit-page-button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 0 22px;
  border-radius: 99px;
  background: var(--rr-accent);
  color: var(--rr-on-accent);
  font-weight: 600;
  box-shadow: 0 4px 16px rgb(0 0 0 / 24%);
  transition: filter var(--rr-duration) var(--rr-ease);
}

.edit-page-button:hover {
  filter: brightness(1.08);
}

.edit-page-button:focus-visible {
  outline: 2px solid var(--rr-text);
  outline-offset: 3px;
}
</style>
