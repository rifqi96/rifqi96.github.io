<script setup lang="ts">
import AiRewriteDialog from "@/domains/console/components/AiRewriteDialog.vue";
import AiWriterPanel from "@/domains/console/components/AiWriterPanel.vue";
import ChipsField from "@/domains/console/components/ChipsField.vue";
import ContentEditor from "@/domains/console/components/ContentEditor.vue";
import CoverField from "@/domains/console/components/CoverField.vue";
import DatesField from "@/domains/console/components/DatesField.vue";
import GalleryField from "@/domains/console/components/GalleryField.vue";
import InlineField from "@/domains/console/components/InlineField.vue";
import LiveEditFrame from "@/domains/console/components/live/LiveEditFrame.vue";
import { goToField } from "@/domains/console/composables/useEditorFrame";
import { useKnownTechnologies } from "@/domains/console/composables/useKnownTechnologies";
import { useProjectEditor } from "@/domains/console/composables/useProjectEditor";
import ProjectArticle from "@/domains/home/components/ProjectArticle.vue";

/** A project edited on its own page */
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
} = useProjectEditor({ id: props.id });
const { form, media, row, addUpload } = session;
const knownTechnologies = useKnownTechnologies();

const livePath = computed(() =>
  row.value?.is_published && row.value.has_detail_page
    ? `/projects/${row.value.slug}`
    : null,
);

/**
 * Below the title the page shows the outcome, or else the short description:
 * edit the one that's there. Chosen once, so it doesn't change while typing.
 */
const leadField = ref<"outcome" | "description">("outcome");
watch(
  () => state.loading,
  () => {
    const { outcome, description } = form.value;
    leadField.value = !outcome && description ? "description" : "outcome";
  },
);

const writerOpen = ref(false);
const { rewriteOpen, rewriteSelection, rewriteContent, applyRewrite } = rewrite;
</script>

<template>
  <LiveEditFrame
    :session="state"
    noun="project"
    :console-path="`/projects/${id}`"
    :live-path="livePath"
    @done="(hasChanges) => emit('done', hasChanges)"
    @published="(path) => emit('published', path)"
  >
    <template #published><slot /></template>

    <ProjectArticle :project="preview">
      <template #meta="{ dates }">
        <div class="live-meta">
          <InlineField
            id="field-role"
            v-model="form.role"
            label="My role"
            placeholder="My role"
            look="page"
            single-line
            class="live-role"
            @enter="goToField('title')"
          />
          <DatesField
            v-model:start="form.start_date"
            v-model:end="form.end_date"
            :text="dates"
          />
        </div>
      </template>
      <template #title>
        <InlineField
          id="field-title"
          v-model="form.title"
          label="Title"
          placeholder="Project name"
          look="page"
          single-line
          @enter="goToField(leadField)"
        />
      </template>
      <template #lead>
        <InlineField
          v-if="leadField === 'outcome'"
          id="field-outcome"
          v-model="form.outcome"
          label="Outcome"
          placeholder="What came of it, in one line"
          hint="Also used in search results."
          :counter="160"
          look="page"
          single-line
          @enter="contentEditor?.focus()"
        />
        <InlineField
          v-else
          id="field-description"
          v-model="form.description"
          label="Short description"
          placeholder="What it is, for the project card"
          hint="Also shown on the project card."
          look="page"
        />
      </template>
      <template #tags>
        <ChipsField
          id="field-technologies"
          v-model="form.technologies"
          label="Technologies"
          noun="technology"
          :suggestions="knownTechnologies"
          :format="cleanTechnology"
        />
      </template>
      <template #cover>
        <CoverField
          v-model:media-id="form.media_id"
          v-model:image-url="form.image_url"
          :media="media"
          folder="projects"
          @uploaded="addUpload"
        />
      </template>
      <template #content>
        <div class="live-box">
          <ContentEditor
            ref="contentEditor"
            v-model="form.content"
            label="Write-up"
            @rewrite="rewriteContent"
            @write="writerOpen = true"
          />
        </div>
        <p
          v-if="!form.content && form.outcome && form.description"
          class="live-note"
        >
          While this is empty, the page shows the short description here.
        </p>
      </template>
      <template #gallery>
        <GalleryField
          v-model="form.gallery"
          :media="media"
          @uploaded="addUpload"
        />
      </template>
    </ProjectArticle>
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
.live-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 18px 32px;
}

/* As wide as its text */
.live-meta :deep(.live-role textarea) {
  width: 0;
  min-width: 100%;
}
</style>
