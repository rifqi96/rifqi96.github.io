<script setup lang="ts">
import { useAiWriter } from "@/domains/console/composables/useAiWriter";
import type {
  DraftMode,
  DraftResult,
  DraftTarget,
  PostBrief,
  ProjectBrief,
  WriterBrief,
  WriterContext,
} from "@/types/Ai";

/**
 * "Write with AI": a short interview, then a streamed draft of the
 * short description and/or the long text (write-up or post). Nothing changes in the form
 * until "Insert" is clicked.
 */
const props = defineProps<{
  /** What is being written about, with the facts from its form */
  context: WriterContext;
  existing: { description: string; content: string };
  /** Whether there is a long text: a project may have no detail page */
  canWriteContent: boolean;
}>();

const open = defineModel<boolean>({ required: true });
const brief = defineModel<WriterBrief>("brief", { required: true });

const emit = defineEmits<{
  (event: "insert", value: DraftResult): void;
}>();

interface Question {
  key: keyof ProjectBrief | keyof PostBrief;
  label: string;
  hint: string;
}

const projectQuestions: Question[] = [
  {
    key: "summary",
    label: "What is it, and who is it for?",
    hint: "One or two sentences",
  },
  {
    key: "problem",
    label: "What problem did it solve?",
    hint: "Why did it need to exist?",
  },
  {
    key: "role",
    label: "What was your role?",
    hint: "Team size, what you owned, what you built yourself",
  },
  {
    key: "decisions",
    label: "Key technical decisions or challenges",
    hint: "Trade-offs, hard parts, what you chose and why",
  },
  {
    key: "results",
    label: "Results",
    hint: "Numbers, users, impact. Only what's true.",
  },
  {
    key: "notes",
    label: "Anything else",
    hint: "Audience, links, what you'd do differently",
  },
];

const postQuestions: Question[] = [
  {
    key: "topic",
    label: "What is the post about?",
    hint: "The one thing it explains or argues",
  },
  {
    key: "audience",
    label: "Who is it for?",
    hint: "What they already know, what they're stuck on",
  },
  {
    key: "points",
    label: "Points to make",
    hint: "Rough notes or an outline, in any order",
  },
  {
    key: "experience",
    label: "Your own experience or examples",
    hint: "What you tried, what broke, code, numbers. Only what's true.",
  },
  {
    key: "takeaway",
    label: "What should the reader take away?",
    hint: "What they can do or decide after reading",
  },
  {
    key: "notes",
    label: "Anything else",
    hint: "Links, tone, what to leave out",
  },
];

const isPost = computed(() => props.context.subject === "post");
const questions = computed(() =>
  isPost.value ? postQuestions : projectQuestions,
);
const contentLabel = computed(() => (isPost.value ? "Post" : "Write-up"));

/** The brief of either subject, read by question key */
const answers = computed(
  () => brief.value as Partial<Record<Question["key"], string>>,
);

const target = ref<DraftTarget>(props.canWriteContent ? "both" : "description");
const targetItems = computed<Array<{ value: DraftTarget; title: string }>>(
  () => [
    { value: "description", title: "Description" },
    { value: "content", title: contentLabel.value },
    { value: "both", title: "Both" },
  ],
);
watch(
  () => props.canWriteContent,
  (has) => {
    if (!has) target.value = "description";
  },
);

const hasExisting = computed(() => {
  const description = !!props.existing.description.trim();
  const content = !!props.existing.content.trim();
  if (target.value === "description") return description;
  if (target.value === "content") return content;
  return description || content;
});
const mode = ref<DraftMode>("fill");

const writer = useAiWriter();

const answered = computed(() =>
  Object.values(brief.value).some((value) => value?.trim()),
);

function generate() {
  writer.run({
    ...props.context,
    kind: "draft",
    brief: brief.value,
    target: target.value,
    mode: hasExisting.value ? mode.value : "fill",
    existing:
      hasExisting.value && mode.value === "rewrite"
        ? {
            description: props.existing.description,
            content: props.existing.content,
          }
        : undefined,
  });
}

/** Streaming text is raw model output: shown as plain text only */
const plain = (html?: string) =>
  (html ?? "")
    .replace(/<\/(p|h2|h3|li|blockquote)>/g, "\n")
    .replace(/<[^>]*>?/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const result = computed(() => writer.result.value);
const showPreview = computed(
  () =>
    writer.running.value ||
    !!result.value ||
    Object.keys(writer.preview.value).length > 0,
);

/** Which fields would be replaced rather than filled */
const replaces = computed(() => ({
  description:
    !!result.value?.description && !!props.existing.description.trim(),
  content: !!result.value?.content && !!props.existing.content.trim(),
}));

function insert() {
  if (!result.value) return;
  emit("insert", result.value);
  writer.reset();
  open.value = false;
}

function discard() {
  writer.stop();
  writer.reset();
}

function updateAnswer(key: Question["key"], value: string) {
  brief.value = { ...brief.value, [key]: value };
}
</script>

<template>
  <v-navigation-drawer
    v-model="open"
    location="right"
    temporary
    width="520"
    class="ai-writer"
  >
    <div class="ai-writer-header">
      <v-icon icon="mdi-robot" class="mr-2" />
      <h2 class="text-h6">Write with AI</h2>
      <v-spacer />
      <v-btn
        icon="mdi-close"
        variant="text"
        size="small"
        aria-label="Close"
        @click="open = false"
      />
    </div>

    <div class="ai-writer-body">
      <p class="text-body-2 text-medium-emphasis mb-4">
        Answer what you can and skip the rest. The draft only uses what you
        write here and in the form; gaps are marked
        <code>[TODO: …]</code> instead of made up.
      </p>

      <v-textarea
        v-for="question in questions"
        :key="question.key"
        :model-value="answers[question.key] ?? ''"
        :label="question.label"
        :hint="question.hint"
        rows="2"
        auto-grow
        density="comfortable"
        class="mb-2"
        :disabled="writer.running.value"
        @update:model-value="
          (value: string) => updateAnswer(question.key, value)
        "
      />

      <template v-if="canWriteContent">
        <div class="text-body-2 text-medium-emphasis mb-1">Write</div>
        <v-btn-toggle
          v-model="target"
          mandatory
          divided
          variant="outlined"
          density="comfortable"
          color="primary"
          class="mb-3"
          :disabled="writer.running.value"
        >
          <v-btn
            v-for="item in targetItems"
            :key="item.value"
            :value="item.value"
            :text="item.title"
          />
        </v-btn-toggle>
      </template>
      <p v-else class="text-body-2 text-medium-emphasis mb-3">
        Writes the short description. Turn on the detail page to also draft its
        write-up.
      </p>

      <v-radio-group
        v-if="hasExisting"
        v-model="mode"
        inline
        density="compact"
        hide-details
        class="mb-2"
        :disabled="writer.running.value"
      >
        <v-radio value="fill" label="Write fresh" />
        <v-radio value="rewrite" label="Rewrite what's there" />
      </v-radio-group>

      <div class="d-flex ga-2 mt-2">
        <v-btn
          v-if="!writer.running.value"
          color="primary"
          prepend-icon="mdi-creation"
          :disabled="!answered && !hasExisting"
          @click="generate"
        >
          {{ result ? "Generate again" : "Generate" }}
        </v-btn>
        <v-btn
          v-else
          variant="tonal"
          prepend-icon="mdi-stop"
          @click="writer.stop()"
        >
          Stop
        </v-btn>
      </div>

      <v-alert
        v-if="writer.error.value"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-4"
      >
        {{ writer.error.value }}
      </v-alert>

      <section v-if="showPreview" class="ai-preview mt-6" aria-live="polite">
        <div class="d-flex align-center mb-2">
          <h3 class="text-subtitle-2">Draft</h3>
          <v-spacer />
          <v-chip
            v-if="writer.model.value"
            size="x-small"
            variant="tonal"
            prepend-icon="mdi-robot"
          >
            OpenRouter · {{ writer.model.value }}
          </v-chip>
        </div>

        <template v-if="result">
          <div v-if="result.description" class="ai-field">
            <p class="ai-field-label">
              Short description
              <span v-if="replaces.description">(replaces current)</span>
            </p>
            <p class="ai-description">{{ result.description }}</p>
          </div>
          <div v-if="result.content" class="ai-field">
            <p class="ai-field-label">
              {{ contentLabel }}
              <span v-if="replaces.content">(replaces current)</span>
            </p>
            <!-- Sanitised on the server: only the editor's tags remain -->
            <div class="ai-content rr-prose" v-html="result.content"></div>
          </div>
          <div class="d-flex ga-2 mt-4">
            <v-btn color="primary" prepend-icon="mdi-check" @click="insert">
              Insert
            </v-btn>
            <v-btn variant="text" @click="discard">Discard</v-btn>
          </div>
        </template>

        <template v-else>
          <div v-if="writer.preview.value.description" class="ai-field">
            <p class="ai-field-label">Short description</p>
            <p class="ai-streaming">{{ writer.preview.value.description }}</p>
          </div>
          <div v-if="writer.preview.value.content" class="ai-field">
            <p class="ai-field-label">{{ contentLabel }}</p>
            <p class="ai-streaming">
              {{ plain(writer.preview.value.content) }}
            </p>
          </div>
          <v-progress-linear
            v-if="writer.running.value"
            indeterminate
            color="primary"
            class="mt-2"
          />
        </template>
      </section>
    </div>
  </v-navigation-drawer>
</template>

<style scoped>
.ai-writer-header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
}

.ai-writer-body {
  padding: 16px;
}

.ai-preview {
  padding-top: 16px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.ai-field + .ai-field {
  margin-top: 16px;
}

.ai-field-label {
  margin-bottom: 4px;
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.ai-field-label span {
  text-transform: none;
  letter-spacing: 0;
}

.ai-description,
.ai-streaming {
  white-space: pre-wrap;
  font-size: 0.9375rem;
  line-height: 1.6;
}

.ai-content {
  max-height: 420px;
  overflow-y: auto;
  padding: 12px;
  font-size: 0.9375rem;
  color: rgb(var(--v-theme-on-surface));
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
}
</style>
