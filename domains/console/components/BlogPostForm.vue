<script setup lang="ts">
import AiRewriteDialog from "@/domains/console/components/AiRewriteDialog.vue";
import AiWriterPanel from "@/domains/console/components/AiWriterPanel.vue";
import ContentEditor from "@/domains/console/components/ContentEditor.vue";
import CoverImageCard from "@/domains/console/components/CoverImageCard.vue";
import SaveBar from "@/domains/console/components/SaveBar.vue";
import { useFormState } from "@/domains/console/composables/useFormState";
import { useFormSubmit } from "@/domains/console/composables/useFormSubmit";
import { useTextRewrite } from "@/domains/console/composables/useTextRewrite";
import {
  blogPostService,
  type BlogPostInput,
} from "@/domains/console/services/blogPost.service";
import {
  toBlogPostForm,
  toBlogPostInput,
} from "@/domains/console/utils/blogPostForm";
import type { DraftResult, WriterContext } from "@/types/Ai";
import type { BlogPost } from "@/types/BlogPost";
import { getBlogPostStatus } from "@/utils/blogPost.util";
import { generateSlug } from "@/utils/input.util";

/**
 * The blog post form shared by "New post" and "Edit post". Saving is left to
 * the page (`submit` event); images are uploaded as they're added.
 */
const props = defineProps<{
  /** The post being edited; empty for a new one */
  post?: BlogPost | null;
  /** Tags of the other posts, offered as suggestions */
  knownTags?: string[];
  saving?: boolean;
  /** Why the page's last save failed */
  saveError?: string | null;
  /** What the page's last save did */
  savedMessage?: string;
}>();

const emit = defineEmits<{
  (event: "submit", value: BlogPostInput): void;
}>();

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const { form, isDirty, markSubmitted, load, markSaved } = useFormState(
  toBlogPostForm(props.post),
);
/** A new post becomes another page once saved: don't type into this one */
const locked = computed(() => !!props.saving && !props.post);

// Slug follows the title until it's edited by hand
const slugTouched = ref(!!props.post?.slug);
const slugError = ref<string | null>(null);

watch(
  () => props.post,
  (post) => {
    slugTouched.value = !!post?.slug;
    load(toBlogPostForm(post));
  },
);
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

const required = (value?: string) => !!value?.trim() || "Required";
const slugRules = [
  required,
  (value: string) =>
    SLUG_PATTERN.test(value) ||
    "Lowercase letters, numbers and single dashes only",
];
const descriptionRules = [
  (value?: string) =>
    !form.value.is_published || !!value?.trim() || "Needed to publish",
];

const mainDomain = useRuntimeConfig().public.mainDomain;
const isLive = computed(
  () => !!props.post && getBlogPostStatus(props.post) === "live",
);
const slugHint = computed(() => {
  if (isLive.value && form.value.slug !== props.post?.slug) {
    return "This post is live: links to the old address will stop working";
  }
  return form.value.slug
    ? buildDomainUrl(mainDomain, `/blog/${form.value.slug}`)
    : "";
});

const submitLabel = computed(() => {
  const status = getBlogPostStatus(toBlogPostInput(form.value));
  if (status === "draft") return "Save draft";
  if (status === "scheduled") return "Schedule";
  return isLive.value ? "Save changes" : "Publish";
});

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
  if (form.value.is_published && !form.value.content) {
    error.value = "Write the post before publishing it, or save it as a draft.";
    return;
  }

  const input = toBlogPostInput(form.value);
  markSubmitted();
  slugError.value = null;
  try {
    if (!(await blogPostService.isSlugAvailable(input.slug, props.post?.id))) {
      slugError.value = "Another post already uses this address";
      error.value = `${slugError.value}.`;
      return;
    }
  } catch (err) {
    // Saving still fails on a duplicate: the database enforces it
    console.error("Error checking slug:", err);
  }

  emit("submit", input);
}

const contentEditorRef = ref<InstanceType<typeof ContentEditor> | null>(null);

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

// "Rewrite selection" in the description textarea or the post editor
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
        Post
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
              :rules="[required]"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12">
            <v-textarea
              v-model="form.description"
              label="Short description"
              hint="Shown in the blog list and in search results. Select text to rewrite part of it."
              persistent-hint
              auto-grow
              rows="2"
              :rules="descriptionRules"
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
              v-model="form.tags"
              label="Tags"
              :items="knownTags ?? []"
              multiple
              chips
              closable-chips
              hint="Press Enter after each tag"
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
      :media="post?.media"
      folder="blog"
      :disabled="saving"
    />

    <v-card class="mb-4 editor-card">
      <v-card-title class="text-subtitle-1 pt-4 px-4 d-flex align-center">
        Content
        <v-spacer />
        <v-btn
          size="small"
          variant="tonal"
          color="primary"
          prepend-icon="mdi-creation"
          :disabled="!contentHasSelection || locked"
          title="Select text in the post first"
          @mousedown.prevent
          @click="rewriteContent"
        >
          Rewrite selection
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-4">
        <ContentEditor
          ref="contentEditorRef"
          v-model="form.content"
          variant="post"
          placeholder="Write the post…"
          :disabled="locked"
          @selection-change="(value: boolean) => (contentHasSelection = value)"
        />
      </v-card-text>
    </v-card>

    <v-card class="mb-4">
      <v-card-title class="text-subtitle-1 pt-4 px-4">Publishing</v-card-title>
      <v-card-text class="pa-4">
        <v-row>
          <v-col cols="12">
            <v-text-field
              v-model="form.slug"
              label="Page address"
              prefix="/blog/"
              :rules="slugRules"
              :error-messages="slugError ?? undefined"
              :hint="slugHint"
              persistent-hint
              :disabled="locked"
              @update:model-value="onSlugInput"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-switch
              v-model="form.is_published"
              label="Published"
              color="primary"
              :hint="
                form.is_published
                  ? ''
                  : 'Off: only you can see it, here in the console'
              "
              persistent-hint
              :disabled="locked"
            />
          </v-col>
          <v-col v-if="form.is_published" cols="12" md="6">
            <v-text-field
              v-model="form.published_at"
              label="Publish date"
              type="datetime-local"
              hint="Empty: now. With a future date the post appears at that time."
              persistent-hint
              clearable
              :disabled="locked"
            />
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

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

    <SaveBar
      :dirty="isDirty"
      :saving="saving"
      :label="submitLabel"
      :is-new="!post"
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
