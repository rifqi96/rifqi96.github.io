<script setup lang="ts">
import AiRewriteDialog from "@/domains/console/components/AiRewriteDialog.vue";
import AiWriterPanel from "@/domains/console/components/AiWriterPanel.vue";
import ChipsField from "@/domains/console/components/ChipsField.vue";
import ContentEditor from "@/domains/console/components/ContentEditor.vue";
import CoverField from "@/domains/console/components/CoverField.vue";
import InlineField from "@/domains/console/components/InlineField.vue";
import LiveEditFrame from "@/domains/console/components/live/LiveEditFrame.vue";
import { useBlogPostEditor } from "@/domains/console/composables/useBlogPostEditor";
import { goToField } from "@/domains/console/composables/useEditorFrame";
import { useKnownTags } from "@/domains/console/composables/useKnownTags";
import BlogPostArticle from "@/domains/home/components/BlogPostArticle.vue";

/** A post edited on its own page */
const props = defineProps<{ id: string }>();
const emit = defineEmits<{
  (event: "done", hasChanges: boolean): void;
  (event: "published", path: string | null): void;
}>();

const {
  session,
  state,
  contentEditor,
  preview,
  context,
  insertDraft,
  rewrite,
} = useBlogPostEditor({ id: props.id });
const { form, media, row, addUpload } = session;
const knownTags = useKnownTags();

const livePath = computed(() =>
  row.value && state.status === "live" ? `/blog/${row.value.slug}` : null,
);

const writerOpen = ref(false);
const {
  descriptionRange,
  rewriteOpen,
  rewriteSelection,
  trackDescriptionSelection,
  rewriteDescription,
  rewriteContent,
  applyRewrite,
} = rewrite;
</script>

<template>
  <LiveEditFrame
    :session="state"
    noun="post"
    :console-path="`/blog/${id}`"
    :live-path="livePath"
    @done="(hasChanges) => emit('done', hasChanges)"
    @published="(path) => emit('published', path)"
  >
    <template #published><slot /></template>

    <BlogPostArticle :post="preview">
      <template #title>
        <InlineField
          id="field-title"
          v-model="form.title"
          label="Title"
          placeholder="Title"
          look="page"
          single-line
          @enter="goToField('description')"
        />
      </template>
      <template #description>
        <InlineField
          id="field-description"
          v-model="form.description"
          label="Description"
          placeholder="What the post is about, in a sentence or two"
          hint="Also shown in the blog list and in search results."
          :counter="160"
          look="page"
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
      </template>
      <template #tags>
        <ChipsField
          id="field-tags"
          v-model="form.tags"
          label="Tags"
          noun="tag"
          :suggestions="knownTags"
        />
      </template>
      <template #cover>
        <CoverField
          v-model:media-id="form.media_id"
          v-model:image-url="form.image_url"
          :media="media"
          folder="blog"
          @uploaded="addUpload"
        />
      </template>
      <template #content>
        <div class="live-box">
          <ContentEditor
            ref="contentEditor"
            v-model="form.content"
            variant="post"
            label="Text of the post"
            @rewrite="rewriteContent"
            @write="writerOpen = true"
          />
        </div>
      </template>
    </BlogPostArticle>
  </LiveEditFrame>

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
.rewrite-button {
  font-weight: 500;
  text-decoration: underline;
  text-underline-offset: 3px;
  color: var(--rr-accent);
}
</style>
