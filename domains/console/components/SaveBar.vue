<script setup lang="ts">
/**
 * Bottom bar of an edit form: what state it's in and the save button, always
 * in view. Also saves on Cmd/Ctrl+S, and asks before leaving the page with
 * unsaved changes. Place it last in the `v-form`; the button submits it.
 */
const props = defineProps<{
  dirty: boolean;
  saving?: boolean;
  label: string;
  /** Not saved yet: there's nothing to call "saved" */
  isNew?: boolean;
  error?: string | null;
  /** What the last save did, shown until something changes */
  savedMessage?: string;
}>();

const emit = defineEmits<{
  (event: "save"): void;
}>();

const status = computed(() => {
  if (props.saving) return "Saving…";
  if (props.dirty) return "Unsaved changes";
  if (props.isNew) return "";
  return props.savedMessage || "All changes saved";
});

function onKeydown(event: KeyboardEvent) {
  const isSave =
    (event.metaKey || event.ctrlKey) &&
    !event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === "s";
  if (!isSave) return;
  // Also without changes: the browser would offer to save the page
  event.preventDefault();
  if (props.dirty && !props.saving) emit("save");
}

/** Closing or reloading the tab: the browser shows its own question */
function onBeforeUnload(event: BeforeUnloadEvent) {
  if (props.dirty) event.preventDefault();
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  window.addEventListener("beforeunload", onBeforeUnload);
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  window.removeEventListener("beforeunload", onBeforeUnload);
});

// Going to another page of the console
const leaveOpen = ref(false);
let resolveLeave: ((leave: boolean) => void) | null = null;

function answer(leave: boolean) {
  leaveOpen.value = false;
  resolveLeave?.(leave);
  resolveLeave = null;
}

onBeforeRouteLeave(() => {
  if (!props.dirty) return true;
  // Another navigation started while the question was open
  resolveLeave?.(false);
  leaveOpen.value = true;
  return new Promise<boolean>((resolve) => {
    resolveLeave = resolve;
  });
});
</script>

<template>
  <div class="save-bar">
    <p v-if="error" class="save-bar-status text-error" role="alert">
      {{ error }}
    </p>
    <p v-else class="save-bar-status text-medium-emphasis" role="status">
      {{ status }}
    </p>
    <v-btn
      color="primary"
      type="submit"
      size="large"
      :loading="saving"
      title="Save (⌘S or Ctrl+S)"
    >
      {{ label }}
    </v-btn>

    <v-dialog
      :model-value="leaveOpen"
      max-width="440"
      :close-on-back="false"
      @update:model-value="answer(false)"
    >
      <v-card>
        <v-card-title class="pt-4">Leave without saving?</v-card-title>
        <v-card-text>Your unsaved changes will be lost.</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="error" variant="text" @click="answer(true)">
            Discard changes
          </v-btn>
          <v-btn color="primary" variant="flat" @click="answer(false)">
            Keep editing
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.save-bar {
  position: sticky;
  bottom: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px 4px 0 0;
  background: rgb(var(--v-theme-surface));
}

.save-bar-status {
  min-width: 0;
  font-size: 0.875rem;
}
</style>
