<script setup lang="ts">
import AiRewriteDialog from "@/domains/console/components/AiRewriteDialog.vue";
import AiWriterPanel from "@/domains/console/components/AiWriterPanel.vue";
import ContentEditor from "@/domains/console/components/ContentEditor.vue";
import CoverImageCard from "@/domains/console/components/CoverImageCard.vue";
import ProjectGalleryManager from "@/domains/console/components/ProjectGalleryManager.vue";
import SaveBar from "@/domains/console/components/SaveBar.vue";
import { useFormState } from "@/domains/console/composables/useFormState";
import { useFormSubmit } from "@/domains/console/composables/useFormSubmit";
import { useTextRewrite } from "@/domains/console/composables/useTextRewrite";
import {
  projectService,
  type ProjectInput,
} from "@/domains/console/services/project.service";
import type { DraftResult, WriterContext } from "@/types/Ai";
import type { Media } from "@/types/Media";
import type { Project } from "@/types/Project";
import {
  toProjectForm,
  toProjectInput,
} from "@/domains/console/utils/projectForm";
import { generateSlug } from "@/utils/input.util";

/**
 * The project form shared by "Add project" and "Edit project". Saving is left
 * to the page (`submit` event); uploads and the gallery save as they happen.
 */
const props = defineProps<{
  /** The project being edited; empty for a new one */
  project?: (Project & { media?: Media | null }) | null;
  saving?: boolean;
  submitLabel?: string;
  /** Why the page's last save failed */
  saveError?: string | null;
  /** What the page's last save did */
  savedMessage?: string;
}>();

const emit = defineEmits<{
  (event: "submit", value: ProjectInput): void;
}>();

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const { form, isDirty, markSubmitted, load, markSaved } = useFormState(
  toProjectForm(props.project),
);
/** A new project becomes another page once saved: don't type into this one */
const locked = computed(() => !!props.saving && !props.project);

watch(
  () => props.project,
  (project) => {
    load(toProjectForm(project));
    slugTouched.value = !!project?.slug;
  },
);

const slugError = ref<string | null>(null);

// Slug follows the title until it's edited by hand
const slugTouched = ref(!!props.project?.slug);
watch(
  () => form.value.title,
  (title) => {
    if (!slugTouched.value) form.value.slug = generateSlug(title);
  },
);
const onSlugInput = () => {
  slugTouched.value = true;
  slugError.value = null;
};

const slugRules = [
  (value: string) =>
    !form.value.has_detail_page || !!value || "Needed for the page address",
  (value: string) =>
    !value ||
    SLUG_PATTERN.test(value) ||
    "Lowercase letters, numbers and single dashes only",
];

const mainDomain = useRuntimeConfig().public.mainDomain;
const pageUrl = computed(() =>
  form.value.slug
    ? buildDomainUrl(mainDomain, `/projects/${form.value.slug}`)
    : "",
);

const uploading = ref(false);

const { formRef, error, submit } = useFormSubmit({
  form,
  isSaving: () => !!props.saving,
  save: checkAndSave,
});

async function checkAndSave() {
  if (uploading.value) {
    error.value = "Wait for the cover image to finish uploading.";
    return;
  }

  // Saved as submitted: text typed during the checks below stays unsaved
  const values = { ...form.value };
  markSubmitted();
  slugError.value = null;

  let slug = values.slug.trim() || null;
  if (slug) {
    try {
      const free = await projectService.isSlugAvailable(
        slug,
        props.project?.id,
      );
      if (!free && values.has_detail_page) {
        slugError.value = "Another project already uses this address";
        error.value = `${slugError.value}.`;
        return;
      }
      // Without a detail page the address isn't shown: make it unique quietly
      if (!free) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    } catch (err) {
      console.error("Error checking slug:", err);
    }
  }

  emit("submit", toProjectInput(values, slug));
}

const contentEditorRef = ref<InstanceType<typeof ContentEditor> | null>(null);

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

// "Rewrite selection" in the description textarea or the write-up editor
const {
  descriptionRange,
  contentHasSelection,
  rewriteOpen,
  rewriteSelection,
  trackDescriptionSelection,
  rewriteDescription,
  rewriteContent,
  applyRewrite,
} = useTextRewrite(form, contentEditorRef);

defineExpose({ markSaved });
</script>

<template>
  <v-form ref="formRef" @submit.prevent="submit">
    <v-card class="mb-4">
      <v-card-title class="text-subtitle-1 pt-4 px-4 d-flex align-center">
        Project
        <v-spacer />
        <v-btn
          variant="tonal"
          color="primary"
          size="small"
          prepend-icon="mdi-creation"
          :disabled="locked"
          @click="writerOpen = true"
        >
          Write with AI
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-4">
        <v-row>
          <v-col cols="12">
            <v-text-field
              v-model="form.title"
              label="Title"
              :rules="[(value: string) => !!value.trim() || 'Required']"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12">
            <v-textarea
              v-model="form.description"
              label="Short description"
              hint="Shown on the project card. Select text to rewrite part of it."
              persistent-hint
              auto-grow
              rows="3"
              :disabled="locked"
              @select="trackDescriptionSelection"
              @keyup="trackDescriptionSelection"
              @mouseup="trackDescriptionSelection"
            >
              <template #append-inner>
                <v-btn
                  v-if="descriptionRange"
                  size="x-small"
                  variant="tonal"
                  color="primary"
                  prepend-icon="mdi-creation"
                  @mousedown.prevent
                  @click="rewriteDescription"
                >
                  Rewrite
                </v-btn>
              </template>
            </v-textarea>
          </v-col>
          <v-col cols="12">
            <v-combobox
              v-model="form.technologies"
              label="Technologies"
              multiple
              chips
              closable-chips
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.link"
              label="Project link"
              type="url"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.repo_url"
              label="Repository URL"
              type="url"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.start_date"
              label="Start date"
              type="date"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.end_date"
              label="End date"
              type="date"
              hint="Empty for ongoing"
              persistent-hint
              :disabled="locked"
            />
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <CoverImageCard
      v-model:media-id="form.media_id"
      v-model:image-url="form.image_url"
      v-model:uploading="uploading"
      :media="project?.media"
      folder="projects"
      :disabled="saving"
    />

    <v-card class="mb-4">
      <v-card-title class="text-subtitle-1 pt-4 px-4">Visibility</v-card-title>
      <v-card-text class="pa-4 pt-0">
        <v-switch
          v-model="form.is_published"
          label="Published"
          color="primary"
          hide-details
        />
        <v-switch
          v-model="form.is_featured"
          label="Featured on the home page"
          color="primary"
          hide-details
        />
        <v-switch
          v-model="form.is_available"
          label="Project link is live"
          color="primary"
          hide-details
        />
        <v-switch
          v-model="form.is_coming_soon"
          label="Coming soon"
          color="primary"
          hide-details
        />
      </v-card-text>
    </v-card>

    <v-card class="mb-4 editor-card">
      <v-card-title class="text-subtitle-1 pt-4 px-4 d-flex align-center">
        Detail page
        <v-spacer />
        <v-switch
          v-model="form.has_detail_page"
          color="primary"
          hide-details
          density="compact"
          :aria-label="
            form.has_detail_page ? 'Detail page on' : 'Detail page off'
          "
        />
      </v-card-title>
      <v-card-text class="pa-4 pt-0">
        <p
          v-if="!form.has_detail_page"
          class="text-body-2 text-medium-emphasis"
        >
          Off: the card links to the project itself. Turn on to give the project
          its own page with a write-up and a gallery.
        </p>
        <v-row v-else>
          <v-col cols="12">
            <v-text-field
              v-model="form.slug"
              label="Page address"
              prefix="/projects/"
              :rules="slugRules"
              :error-messages="slugError ?? undefined"
              :hint="pageUrl"
              persistent-hint
              :disabled="locked"
              @update:model-value="onSlugInput"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.role"
              label="My role"
              placeholder="Lead frontend engineer"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.outcome"
              label="Outcome"
              placeholder="One line on the result"
              counter="160"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12">
            <div class="d-flex align-center mb-2">
              <p class="text-subtitle-2">Write-up</p>
              <v-spacer />
              <v-btn
                size="small"
                variant="tonal"
                color="primary"
                prepend-icon="mdi-creation"
                :disabled="!contentHasSelection || locked"
                title="Select text in the write-up first"
                @mousedown.prevent
                @click="rewriteContent"
              >
                Rewrite selection
              </v-btn>
            </div>
            <ContentEditor
              ref="contentEditorRef"
              v-model="form.content"
              :disabled="locked"
              @selection-change="
                (value: boolean) => (contentHasSelection = value)
              "
            />
          </v-col>
          <v-col cols="12">
            <p class="text-subtitle-2 mb-2">Gallery</p>
            <ProjectGalleryManager
              v-if="project?.id"
              :project-id="project.id"
            />
            <p v-else class="text-body-2 text-medium-emphasis">
              Save the project first to add gallery images.
            </p>
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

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

    <SaveBar
      :dirty="isDirty"
      :saving="saving"
      :label="submitLabel ?? 'Save project'"
      :is-new="!project"
      :error="error ?? (isDirty ? saveError : null)"
      :saved-message="savedMessage"
      @save="submit"
    />
  </v-form>
</template>

<style scoped>
/* A card hides its overflow, which stops the editor's sticky toolbar */
.editor-card {
  overflow: visible;
}
</style>
