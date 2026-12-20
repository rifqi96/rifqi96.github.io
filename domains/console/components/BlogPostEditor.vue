<script setup lang="ts">
import { blogPostAdapter } from "@/domains/console/adapters/blogPost.adapter";
import AiRewriteDialog from "@/domains/console/components/AiRewriteDialog.vue";
import AiWriterPanel from "@/domains/console/components/AiWriterPanel.vue";
import ContentEditor from "@/domains/console/components/ContentEditor.vue";
import CoverField from "@/domains/console/components/CoverField.vue";
import EditorShell from "@/domains/console/components/EditorShell.vue";
import InlineField from "@/domains/console/components/InlineField.vue";
import PreviewDialog from "@/domains/console/components/PreviewDialog.vue";
import UndoButtons from "@/domains/console/components/UndoButtons.vue";
import { useAutoSlug } from "@/domains/console/composables/useAutoSlug";
import { useContentSession } from "@/domains/console/composables/useContentSession";
import { useKnownTags } from "@/domains/console/composables/useKnownTags";
import { useTextRewrite } from "@/domains/console/composables/useTextRewrite";
import BlogPostArticle from "@/domains/home/components/BlogPostArticle.vue";
import type { DraftResult, WriterContext } from "@/types/Ai";

/** Writing a blog post: the text as readers get it, the rest at the side */
const props = defineProps<{ id: string | null }>();
const emit = defineEmits<{
  (event: "created", id: string): void;
}>();

const session = useContentSession(blogPostAdapter, {
  id: props.id,
  onCreated: (id) => emit("created", id),
});
const { form, data, media, row, addUpload } = session;
const state = reactive(session);

const knownTags = useKnownTags();
useAutoSlug(form, {
  isPublished: () =>
    state.isPublished || !!row.value?.published_at || !!state.versions.length,
});

const mainDomain = useRuntimeConfig().public.mainDomain;
const siteAddress = buildDomainUrl(mainDomain, "/blog/");
const liveUrl = computed(() =>
  row.value && state.status === "live"
    ? buildDomainUrl(mainDomain, `/blog/${row.value.slug}`)
    : undefined,
);
const slugHint = computed(() =>
  state.status === "live" && form.value.slug !== row.value?.slug
    ? "Links to the old address will stop working"
    : "",
);

const contentEditor = ref<InstanceType<typeof ContentEditor> | null>(null);
const focusDescription = () =>
  document.getElementById("field-description")?.focus();

// Preview

const previewOpen = ref(false);
const preview = computed(() => ({
  ...data.value,
  title: data.value.title || "Untitled",
  published_at: data.value.published_at ?? new Date().toISOString(),
  media: data.value.media_id ? media.value[data.value.media_id] : null,
}));

// AI writer

/** Facts from the form the AI may use */
const context = computed<WriterContext>(() => ({
  subject: "post",
  facts: {
    title: form.value.title,
    tags: form.value.tags,
    description: form.value.description || undefined,
  },
}));
const writerOpen = ref(false);

function insertDraft(result: DraftResult) {
  if (result.description) form.value.description = result.description;
  if (result.content) form.value.content = result.content;
}

const {
  descriptionRange,
  rewriteOpen,
  rewriteSelection,
  trackDescriptionSelection,
  rewriteDescription,
  rewriteContent,
  applyRewrite,
} = useTextRewrite(form, contentEditor);
</script>

<template>
  <EditorShell
    v-model:publish-at="form.published_at"
    :session="state"
    :back="{ label: 'blog posts', to: { name: 'console-blog' } }"
    noun="post"
    :title="form.title"
    :live-url="liveUrl"
    can-preview
    can-schedule
    @preview="previewOpen = true"
  >
    <template #tools>
      <UndoButtons :editor="contentEditor" />
    </template>

    <CoverField
      v-model:media-id="form.media_id"
      v-model:image-url="form.image_url"
      :media="media"
      folder="blog"
      class="mb-6"
      @uploaded="addUpload"
    />
    <InlineField
      id="field-title"
      v-model="form.title"
      label="Title"
      placeholder="Title"
      look="title"
      single-line
      :autofocus="!id"
      @enter="focusDescription"
    />
    <InlineField
      id="field-description"
      v-model="form.description"
      label="Description"
      placeholder="What the post is about, in a sentence or two"
      hint="Also shown in the blog list and in search results."
      :counter="160"
      single-line
      @enter="contentEditor?.focus()"
      @select="trackDescriptionSelection"
      @keyup="trackDescriptionSelection"
      @mouseup="trackDescriptionSelection"
    >
      <template #caption>
        <button
          v-if="descriptionRange"
          type="button"
          class="rewrite-button"
          @mousedown.prevent
          @click="rewriteDescription"
        >
          Rewrite with AI
        </button>
      </template>
    </InlineField>
    <hr class="editor-rule" />
    <ContentEditor
      ref="contentEditor"
      v-model="form.content"
      variant="post"
      label="Text of the post"
      @rewrite="rewriteContent"
      @write="writerOpen = true"
    />

    <template #details>
      <section>
        <v-btn
          block
          variant="tonal"
          size="large"
          prepend-icon="mdi-creation"
          class="mb-6"
          @click="writerOpen = true"
        >
          Draft with AI
        </v-btn>
        <v-text-field
          id="field-slug"
          v-model="form.slug"
          label="Page address"
          prefix="/blog/"
          :hint="slugHint"
          persistent-hint
          class="mb-3"
        />
        <v-text-field
          id="field-date"
          v-model="form.published_at"
          label="Publish date"
          type="datetime-local"
          hint="Empty: the moment you publish"
          persistent-hint
          clearable
          class="mb-3"
        />
        <v-combobox
          id="field-tags"
          v-model="form.tags"
          label="Tags"
          :items="knownTags"
          multiple
          chips
          closable-chips
          hint="Press Enter after each tag"
          persistent-hint
        />
      </section>
      <section>
        <h2 class="search-label">In search results</h2>
        <div class="search-result">
          <p class="search-address">{{ siteAddress }}{{ form.slug }}</p>
          <p class="search-title">{{ form.title || "Title" }}</p>
          <p class="search-description">
            {{ form.description || "Description" }}
          </p>
        </div>
      </section>
    </template>
  </EditorShell>

  <PreviewDialog v-model="previewOpen">
    <BlogPostArticle :post="preview" />
  </PreviewDialog>
  <AiWriterPanel
    v-model="writerOpen"
    v-model:brief="form.ai_brief"
    :context="context"
    :existing="{ description: form.description, content: form.content }"
    can-write-content
    @insert="insertDraft"
  />
  <AiRewriteDialog
    v-model="rewriteOpen"
    :selection="rewriteSelection"
    :context="context"
    @replace="applyRewrite"
  />
</template>

<style scoped>
.editor-rule {
  margin: 8px 0 28px;
  border: 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.rewrite-button {
  font-weight: 500;
  text-decoration: underline;
  text-underline-offset: 3px;
  color: #0b7a72;
}

.search-label {
  margin-bottom: 8px;
  font-size: 1rem;
  font-weight: 600;
}

.search-result {
  padding: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}

.search-address {
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.search-title {
  margin: 2px 0;
  font-size: 1.0625rem;
  color: #1a0dab;
}

.search-description {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
</style>
