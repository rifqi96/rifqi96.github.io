<script setup lang="ts">
import { useAiWriter } from "@/domains/console/composables/useAiWriter";
import type { RewriteSelection, WriterContext } from "@/types/Ai";

/**
 * Rewrite the selected part of the description or the long text. Shows the
 * selection and the rewrite side by side; only "Replace" changes the text.
 */
const props = defineProps<{
  selection: RewriteSelection | null;
  /** The form the text belongs to */
  context: WriterContext;
}>();

const open = defineModel<boolean>({ required: true });

const emit = defineEmits<{
  (event: "replace", value: string): void;
}>();

const instruction = ref("");
const suggestions = computed(() => [
  "Shorter",
  "More concrete",
  "More technical",
  props.context.subject === "project" ? "Emphasise my role" : "Add an example",
  "Simpler words",
]);

const writer = useAiWriter();

watch(open, (isOpen) => {
  if (isOpen) {
    writer.reset();
    instruction.value = "";
  } else {
    writer.stop();
  }
});

function rewrite() {
  if (!props.selection) return;
  writer.run({
    ...props.context,
    kind: "rewrite",
    field: props.selection.field,
    text: props.selection.text,
    before: props.selection.before,
    after: props.selection.after,
    instruction: instruction.value.trim() || undefined,
  });
}

/** Streaming text is raw model output: plain text only until it's done */
const plain = (html?: string) => (html ?? "").replace(/<[^>]*>?/g, "");

function replace() {
  const replacement = writer.result.value?.replacement;
  if (!replacement) return;
  emit("replace", replacement);
  open.value = false;
}
</script>

<template>
  <v-dialog v-model="open" max-width="640">
    <v-card v-if="selection">
      <v-card-title class="d-flex align-center pt-4">
        <v-icon icon="mdi-creation" class="mr-2" />
        Rewrite selection
      </v-card-title>
      <v-card-text>
        <p class="rewrite-label">Selected</p>
        <p class="rewrite-text">{{ selection.text }}</p>

        <v-text-field
          v-model="instruction"
          label="How should it change? (optional)"
          density="comfortable"
          class="mt-4"
          :disabled="writer.running.value"
          @keydown.enter.prevent="rewrite"
        />
        <div class="d-flex flex-wrap ga-1 mb-2">
          <v-chip
            v-for="suggestion in suggestions"
            :key="suggestion"
            size="small"
            variant="outlined"
            :disabled="writer.running.value"
            @click="instruction = suggestion"
          >
            {{ suggestion }}
          </v-chip>
        </div>

        <v-alert
          v-if="writer.error.value"
          type="error"
          variant="tonal"
          density="compact"
          class="mt-2"
        >
          {{ writer.error.value }}
        </v-alert>

        <template v-if="writer.result.value || writer.running.value">
          <p class="rewrite-label mt-4">
            Rewrite
            <span v-if="writer.model.value" class="text-medium-emphasis">
              · {{ writer.model.value }}
            </span>
          </p>
          <!-- Final result is sanitised on the server -->
          <div
            v-if="
              writer.result.value?.replacement && selection.field === 'content'
            "
            class="rewrite-text rr-prose"
            v-html="writer.result.value.replacement"
          ></div>
          <p v-else-if="writer.result.value?.replacement" class="rewrite-text">
            {{ writer.result.value.replacement }}
          </p>
          <p v-else class="rewrite-text">
            {{ plain(writer.preview.value.replacement) || "…" }}
          </p>
        </template>
      </v-card-text>
      <v-card-actions class="px-6 pb-4">
        <v-spacer />
        <v-btn variant="text" @click="open = false">Cancel</v-btn>
        <v-btn
          v-if="!writer.result.value"
          color="primary"
          :loading="writer.running.value"
          @click="rewrite"
        >
          Rewrite
        </v-btn>
        <template v-else>
          <v-btn variant="text" @click="rewrite">Try again</v-btn>
          <v-btn color="primary" @click="replace">Replace</v-btn>
        </template>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.rewrite-label {
  margin-bottom: 4px;
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.rewrite-text {
  max-height: 220px;
  overflow-y: auto;
  padding: 10px 12px;
  font-size: 0.9375rem;
  line-height: 1.6;
  white-space: pre-wrap;
  color: rgb(var(--v-theme-on-surface));
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
}
</style>
