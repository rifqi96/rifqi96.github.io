<script setup lang="ts">
import { projectAdapter } from "@/domains/console/adapters/project.adapter";
import AiRewriteDialog from "@/domains/console/components/AiRewriteDialog.vue";
import AiWriterPanel from "@/domains/console/components/AiWriterPanel.vue";
import ContentEditor from "@/domains/console/components/ContentEditor.vue";
import CoverField from "@/domains/console/components/CoverField.vue";
import EditorShell from "@/domains/console/components/EditorShell.vue";
import GalleryField from "@/domains/console/components/GalleryField.vue";
import InlineField from "@/domains/console/components/InlineField.vue";
import PreviewDialog from "@/domains/console/components/PreviewDialog.vue";
import UndoButtons from "@/domains/console/components/UndoButtons.vue";
import { useAutoSlug } from "@/domains/console/composables/useAutoSlug";
import { useContentSession } from "@/domains/console/composables/useContentSession";
import { useKnownTechnologies } from "@/domains/console/composables/useKnownTechnologies";
import { useTextRewrite } from "@/domains/console/composables/useTextRewrite";
import type { ProjectLinkState } from "@/domains/console/utils/projectForm";
import ProjectArticle from "@/domains/home/components/ProjectArticle.vue";
import ProjectCard from "@/domains/home/components/ProjectCard.vue";
import type { DraftResult, WriterContext } from "@/types/Ai";

/**
 * Writing a project: its card, and its own page with a write-up and gallery
 * when it has one. Facts and visibility are at the side.
 */
const props = defineProps<{ id: string | null }>();
const emit = defineEmits<{
  (event: "created", id: string): void;
}>();

const session = useContentSession(projectAdapter, {
  id: props.id,
  onCreated: (id) => emit("created", id),
});
const { form, data, media, row, addUpload } = session;
const state = reactive(session);

const knownTechnologies = useKnownTechnologies();
useAutoSlug(form, {
  isPublished: () => state.isPublished || !!state.versions.length,
  hasPage: () => form.value.has_detail_page,
});

const LINK_STATES: { value: ProjectLinkState; title: string }[] = [
  { value: "visible", title: "Show the link" },
  { value: "coming_soon", title: "Show “Coming soon”" },
  { value: "hidden", title: "Show neither" },
];

const mainDomain = useRuntimeConfig().public.mainDomain;
const liveUrl = computed(() => {
  if (!row.value?.is_published) return undefined;
  return buildDomainUrl(
    mainDomain,
    row.value.has_detail_page ? `/projects/${row.value.slug}` : "/projects",
  );
});
const slugHint = computed(() =>
  row.value?.is_published &&
  row.value.has_detail_page &&
  form.value.slug !== row.value.slug
    ? "Links to the old address will stop working"
    : "",
);

const contentEditor = ref<InstanceType<typeof ContentEditor> | null>(null);
const focusField = (field: string) =>
  document.getElementById(`field-${field}`)?.focus();

// Preview

const previewOpen = ref(false);
const preview = computed(() => ({
  ...data.value,
  id: "preview",
  title: data.value.title || "Untitled",
  media: data.value.media_id ? media.value[data.value.media_id] : null,
  gallery: data.value.gallery.map((item, order) => ({
    ...item,
    id: item.media_id,
    project_id: "preview",
    order,
    created_at: "",
    media: media.value[item.media_id],
  })),
}));

// AI writer

/** Facts from the form the AI may use */
const context = computed<WriterContext>(() => ({
  subject: "project",
  facts: {
    title: form.value.title,
    technologies: form.value.technologies,
    link: form.value.link || undefined,
    repoUrl: form.value.repo_url || undefined,
    startDate: form.value.start_date,
    endDate: form.value.end_date,
    role: form.value.has_detail_page ? form.value.role : undefined,
    outcome: form.value.has_detail_page ? form.value.outcome : undefined,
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
    :session="state"
    :back="{ label: 'projects', to: { name: 'console-projects' } }"
    noun="project"
    :title="form.title"
    :live-url="liveUrl"
    can-preview
    @preview="previewOpen = true"
  >
    <template v-if="form.has_detail_page" #tools>
      <UndoButtons :editor="contentEditor" />
    </template>

    <CoverField
      v-model:media-id="form.media_id"
      v-model:image-url="form.image_url"
      :media="media"
      folder="projects"
      class="mb-6"
      @uploaded="addUpload"
    />
    <InlineField
      id="field-title"
      v-model="form.title"
      label="Title"
      placeholder="Project name"
      look="title"
      single-line
      :autofocus="!id"
      @enter="focusField('description')"
    />
    <InlineField
      id="field-description"
      v-model="form.description"
      label="Short description"
      placeholder="What it is, for the project card"
      hint="Shown on the project card."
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

    <section class="own-page">
      <v-switch
        v-model="form.has_detail_page"
        color="primary"
        label="Give the project its own page"
        :hint="
          form.has_detail_page
            ? ''
            : 'With a write-up and a gallery. Off: there is only the card.'
        "
        persistent-hint
      />
    </section>

    <template v-if="form.has_detail_page">
      <InlineField
        id="field-role"
        v-model="form.role"
        label="My role"
        placeholder="My role, like “Lead engineer, team of 3”"
        hint="Shown above the title, with the dates."
        look="meta"
        single-line
        @enter="focusField('outcome')"
      />
      <InlineField
        id="field-outcome"
        v-model="form.outcome"
        label="Outcome"
        placeholder="What came of it, in one line"
        hint="Shown below the title and in search results."
        :counter="160"
        single-line
        class="mb-4"
        @enter="contentEditor?.focus()"
      />
      <ContentEditor
        ref="contentEditor"
        v-model="form.content"
        label="Write-up"
        @rewrite="rewriteContent"
        @write="writerOpen = true"
      />
      <section class="gallery-section">
        <h2 class="section-title">Gallery</h2>
        <GalleryField
          v-model="form.gallery"
          :media="media"
          @uploaded="addUpload"
        />
      </section>
    </template>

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
        <v-combobox
          id="field-technologies"
          v-model="form.technologies"
          label="Technologies"
          :items="knownTechnologies"
          multiple
          chips
          closable-chips
          hint="Press Enter after each one"
          persistent-hint
          class="mb-3"
        />
        <v-text-field
          id="field-link"
          v-model="form.link"
          label="Project link"
          type="url"
          placeholder="https://"
        />
        <v-select
          id="field-link-state"
          v-model="form.link_state"
          label="On the site"
          :items="LINK_STATES"
        />
        <v-text-field
          id="field-repository"
          v-model="form.repo_url"
          label="Repository"
          type="url"
          placeholder="https://"
        />
        <v-text-field
          id="field-start"
          v-model="form.start_date"
          label="Start date"
          type="date"
        />
        <v-text-field
          id="field-end"
          v-model="form.end_date"
          label="End date"
          type="date"
          hint="Empty for ongoing"
          persistent-hint
          class="mb-3"
        />
        <v-text-field
          v-if="form.has_detail_page"
          id="field-slug"
          v-model="form.slug"
          label="Page address"
          prefix="/projects/"
          :hint="slugHint"
          persistent-hint
          class="mb-3"
        />
        <v-switch
          v-model="form.is_featured"
          label="Featured on the home page"
          color="primary"
          hide-details
        />
      </section>
    </template>
  </EditorShell>

  <PreviewDialog v-model="previewOpen">
    <ProjectArticle v-if="form.has_detail_page" :project="preview" />
    <div v-else class="card-preview">
      <ProjectCard :project="preview" />
    </div>
  </PreviewDialog>
  <AiWriterPanel
    v-model="writerOpen"
    v-model:brief="form.ai_brief"
    :context="context"
    :existing="{ description: form.description, content: form.content }"
    :can-write-content="form.has_detail_page"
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
  margin: 8px 0 16px;
  border: 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.own-page {
  margin-bottom: 16px;
}

.gallery-section {
  margin-top: 40px;
  padding-top: 24px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.section-title {
  margin-bottom: 12px;
  font-size: 1.125rem;
  font-weight: 600;
}

.rewrite-button {
  font-weight: 500;
  text-decoration: underline;
  text-underline-offset: 3px;
  color: #0b7a72;
}

.card-preview {
  /* As wide as a card in the grid of the projects page */
  max-width: 440px;
  margin: 0 auto;
  padding: 64px 24px;
}
</style>
