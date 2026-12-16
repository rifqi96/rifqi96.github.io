<script setup lang="ts">
import AiRewriteDialog from "@/domains/console/components/AiRewriteDialog.vue";
import AiWriterPanel from "@/domains/console/components/AiWriterPanel.vue";
import ProjectContentEditor from "@/domains/console/components/ProjectContentEditor.vue";
import ProjectGalleryManager from "@/domains/console/components/ProjectGalleryManager.vue";
import { mediaService } from "@/domains/console/services/media.service";
import {
  projectService,
  type ProjectInput,
} from "@/domains/console/services/project.service";
import type {
  DraftResult,
  ProjectBrief,
  ProjectFacts,
  RewriteSelection,
} from "@/types/Ai";
import type { Media } from "@/types/Media";
import type { Project } from "@/types/Project";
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
}>();

const emit = defineEmits<{
  (event: "submit", value: ProjectInput): void;
}>();

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const toForm = (project?: Project | null) => ({
  title: project?.title ?? "",
  description: project?.description ?? "",
  technologies: project?.technologies ?? [],
  link: project?.link ?? "",
  repo_url: project?.repo_url ?? "",
  start_date: project?.start_date ?? "",
  end_date: project?.end_date ?? "",
  is_available: project?.is_available ?? true,
  is_featured: project?.is_featured ?? false,
  is_coming_soon: project?.is_coming_soon ?? false,
  is_published: project?.is_published ?? false,
  media_id: project?.media_id ?? undefined,
  image_url: project?.image_url ?? undefined,
  slug: project?.slug ?? "",
  has_detail_page: project?.has_detail_page ?? false,
  role: project?.role ?? "",
  outcome: project?.outcome ?? "",
  content: project?.content ?? "",
  ai_brief: (project?.ai_brief ?? {}) as ProjectBrief,
});

const form = ref(toForm(props.project));
const currentMedia = ref<Media | null>(props.project?.media ?? null);

watch(
  () => props.project,
  (project) => {
    form.value = toForm(project);
    currentMedia.value = project?.media ?? null;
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

// Cover image: a URL or an uploaded file, not both
const coverFile = ref<File | null>(null);
const uploadingCover = ref(false);
const error = ref<string | null>(null);

async function onCoverPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  uploadingCover.value = true;
  try {
    const media = await mediaService.upload({ file, folder: "projects" });
    currentMedia.value = media;
    form.value.media_id = media.id;
    form.value.image_url = undefined;
  } catch (err) {
    console.error("Error uploading media:", err);
    error.value = "Failed to upload the image";
  } finally {
    uploadingCover.value = false;
  }
}

async function clearCover() {
  uploadingCover.value = true;
  try {
    if (form.value.media_id) await mediaService.delete(form.value.media_id);
    coverFile.value = null;
    form.value.media_id = undefined;
    form.value.image_url = undefined;
    currentMedia.value = null;
  } catch (err) {
    console.error("Error clearing media:", err);
    error.value = "Failed to remove the image";
  } finally {
    uploadingCover.value = false;
  }
}

const coverPreview = computed(() =>
  currentMedia.value
    ? mediaService.getPublicUrl(currentMedia.value)
    : form.value.image_url || "",
);

const formRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(
  null,
);

async function submit() {
  error.value = null;
  slugError.value = null;
  const { valid } = (await formRef.value?.validate()) ?? { valid: true };
  if (!valid) return;

  let slug = form.value.slug.trim() || null;
  if (slug) {
    try {
      const free = await projectService.isSlugAvailable(
        slug,
        props.project?.id,
      );
      if (!free && form.value.has_detail_page) {
        slugError.value = "Another project already uses this address";
        return;
      }
      // Without a detail page the address isn't shown: make it unique quietly
      if (!free) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    } catch (err) {
      console.error("Error checking slug:", err);
    }
  }

  const value = form.value;
  emit("submit", {
    title: value.title.trim(),
    description: value.description,
    technologies: value.technologies,
    link: value.link.trim() || undefined,
    repo_url: value.repo_url.trim() || undefined,
    start_date: value.start_date || undefined,
    end_date: value.end_date || undefined,
    is_available: value.is_available,
    is_featured: value.is_featured,
    is_coming_soon: value.is_coming_soon,
    is_published: value.is_published,
    media_id: value.media_id ?? undefined,
    image_url: value.image_url || undefined,
    slug,
    has_detail_page: value.has_detail_page,
    role: value.role.trim() || null,
    outcome: value.outcome.trim() || null,
    content: value.content || null,
    ai_brief: Object.values(value.ai_brief).some((answer) => answer?.trim())
      ? value.ai_brief
      : null,
  } as ProjectInput);
}

const contentEditorRef = ref<InstanceType<typeof ProjectContentEditor> | null>(
  null,
);

// AI writer

/** Facts from the form the AI may use */
const facts = computed<ProjectFacts>(() => ({
  title: form.value.title,
  technologies: form.value.technologies,
  link: form.value.link,
  repoUrl: form.value.repo_url,
  startDate: form.value.start_date,
  endDate: form.value.end_date,
  role: form.value.has_detail_page ? form.value.role : undefined,
  outcome: form.value.has_detail_page ? form.value.outcome : undefined,
}));

const writerOpen = ref(false);

function insertDraft(result: DraftResult) {
  if (result.description) form.value.description = result.description;
  if (result.content) form.value.content = result.content;
}

// "Rewrite selection" in the description textarea or the write-up editor
const descriptionRange = ref<{ start: number; end: number } | null>(null);
const contentHasSelection = ref(false);
const rewriteOpen = ref(false);
const rewriteSelection = ref<RewriteSelection | null>(null);
let contentRange: { from: number; to: number } | null = null;

function trackDescriptionSelection(event: Event) {
  // The listeners sit on the whole field: ignore events from its buttons
  if (!(event.target instanceof HTMLTextAreaElement)) return;
  const textarea = event.target;
  descriptionRange.value =
    textarea.selectionEnd > textarea.selectionStart
      ? { start: textarea.selectionStart, end: textarea.selectionEnd }
      : null;
}

function rewriteDescription() {
  const range = descriptionRange.value;
  if (!range) return;
  const text = form.value.description;
  rewriteSelection.value = {
    field: "description",
    text: text.slice(range.start, range.end),
    before: text.slice(0, range.start),
    after: text.slice(range.end),
  };
  contentRange = null;
  rewriteOpen.value = true;
}

function rewriteContent() {
  const selection = contentEditorRef.value?.getSelection();
  if (!selection) return;
  contentRange = { from: selection.from, to: selection.to };
  rewriteSelection.value = {
    field: "content",
    text: selection.text,
    before: selection.before,
    after: selection.after,
  };
  rewriteOpen.value = true;
}

function applyRewrite(replacement: string) {
  const selection = rewriteSelection.value;
  if (!selection) return;
  if (selection.field === "description" && descriptionRange.value) {
    const { start, end } = descriptionRange.value;
    const text = form.value.description;
    form.value.description =
      text.slice(0, start) + replacement + text.slice(end);
    descriptionRange.value = null;
  } else if (selection.field === "content" && contentRange) {
    contentEditorRef.value?.replaceRange(
      contentRange.from,
      contentRange.to,
      replacement,
    );
    contentRange = null;
  }
}

defineExpose({ form, contentEditorRef });
</script>

<template>
  <v-form ref="formRef" @submit.prevent="submit">
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-4"
      closable
      @click:close="error = null"
    >
      {{ error }}
    </v-alert>

    <v-card class="mb-4">
      <v-card-title class="text-subtitle-1 pt-4 px-4 d-flex align-center">
        Project
        <v-spacer />
        <v-btn
          variant="tonal"
          color="primary"
          size="small"
          prepend-icon="mdi-creation"
          :disabled="saving"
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
              :disabled="saving"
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
              :disabled="saving"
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
              :disabled="saving"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.link"
              label="Project link"
              type="url"
              :disabled="saving"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.repo_url"
              label="Repository URL"
              type="url"
              :disabled="saving"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.start_date"
              label="Start date"
              type="date"
              :disabled="saving"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.end_date"
              label="End date"
              type="date"
              hint="Empty for ongoing"
              persistent-hint
              :disabled="saving"
            />
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <v-card class="mb-4">
      <v-card-title class="text-subtitle-1 pt-4 px-4">Cover image</v-card-title>
      <v-card-text class="pa-4">
        <v-row>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.image_url"
              label="Image URL"
              hint="Or upload a file"
              persistent-hint
              :disabled="!!currentMedia || saving"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-file-input
              v-model="coverFile"
              label="Upload image"
              accept="image/*"
              :loading="uploadingCover"
              :disabled="!!form.image_url || uploadingCover || saving"
              @change="onCoverPicked"
            />
          </v-col>
          <v-col v-if="coverPreview" cols="12">
            <div class="d-flex align-center">
              <v-img
                :src="coverPreview"
                max-width="160"
                max-height="100"
                cover
                class="mr-4 rounded"
              />
              <v-btn
                color="error"
                variant="text"
                icon="mdi-close"
                aria-label="Remove image"
                :loading="uploadingCover"
                @click="clearCover"
              />
            </div>
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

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

    <v-card class="mb-4">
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
              :disabled="saving"
              @update:model-value="onSlugInput"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.role"
              label="My role"
              placeholder="Lead frontend engineer"
              :disabled="saving"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.outcome"
              label="Outcome"
              placeholder="One line on the result"
              counter="160"
              :disabled="saving"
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
                :disabled="!contentHasSelection || saving"
                title="Select text in the write-up first"
                @mousedown.prevent
                @click="rewriteContent"
              >
                Rewrite selection
              </v-btn>
            </div>
            <ProjectContentEditor
              ref="contentEditorRef"
              v-model="form.content"
              :disabled="saving"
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
      :facts="facts"
      :existing="{ description: form.description, content: form.content }"
      :has-detail-page="form.has_detail_page"
      @insert="insertDraft"
    />
    <AiRewriteDialog
      v-model="rewriteOpen"
      :selection="rewriteSelection"
      :facts="facts"
      @replace="applyRewrite"
    />

    <div class="d-flex justify-end">
      <v-btn color="primary" type="submit" size="large" :loading="saving">
        {{ submitLabel ?? "Save project" }}
      </v-btn>
    </div>
  </v-form>
</template>
