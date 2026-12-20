<script setup lang="ts">
import BlogPostForm from "@/domains/console/components/BlogPostForm.vue";
import { useKnownTags } from "@/domains/console/composables/useKnownTags";
import {
  blogPostService,
  type BlogPostInput,
} from "@/domains/console/services/blogPost.service";
import type { BlogPost } from "@/types/BlogPost";
import { getBlogPostStatus } from "@/utils/blogPost.util";

useHead({
  title: "Edit Post",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const route = useRoute();
const mainDomain = useRuntimeConfig().public.mainDomain;
const knownTags = useKnownTags();

const post = ref<BlogPost | null>(null);
const loading = ref(true);
const saving = ref(false);
const loadError = ref<string | null>(null);
const saveError = ref<string | null>(null);
const savedMessage = ref("");
const savedOpen = ref(false);

/** Address of the post on the public site, once it's live */
const liveUrl = computed(() =>
  post.value && getBlogPostStatus(post.value) === "live"
    ? buildDomainUrl(mainDomain, `/blog/${post.value.slug}`)
    : "",
);

async function loadPost() {
  loading.value = true;
  loadError.value = null;
  try {
    post.value = await blogPostService.getPost(String(route.params.id));
  } catch (err) {
    console.error("Error loading blog post:", err);
    loadError.value = "Failed to load the post";
  } finally {
    loading.value = false;
  }
}

// Unlike a project, a post is saved many times while writing: stay here
async function handleSubmit(value: BlogPostInput) {
  if (!post.value) return;
  saving.value = true;
  saveError.value = null;
  // Close an earlier "saved" message, so this save shows its own
  savedOpen.value = false;
  try {
    post.value = await blogPostService.updatePost(post.value.id, value);
    savedMessage.value = {
      draft: "Draft saved",
      scheduled: "Saved. The post is scheduled.",
      live: "Saved. The post is live.",
    }[getBlogPostStatus(post.value)];
    savedOpen.value = true;
  } catch (err) {
    console.error("Error saving blog post:", err);
    saveError.value = "Failed to save the post";
  } finally {
    saving.value = false;
  }
}

onMounted(loadPost);
</script>

<template>
  <div class="blog-post-edit">
    <v-container class="blog-post-form-container">
      <div class="d-flex align-center mb-6">
        <v-btn
          icon="mdi-arrow-left"
          variant="text"
          :to="{ name: 'console-blog' }"
          class="mr-4"
          aria-label="Back to blog posts"
        />
        <h1 class="text-h4">Edit Post</h1>
        <v-spacer />
        <v-btn
          v-if="liveUrl"
          :href="liveUrl"
          target="_blank"
          rel="noopener"
          variant="text"
          append-icon="mdi-open-in-new"
        >
          View post
        </v-btn>
      </div>

      <v-alert v-if="loadError" type="error" variant="tonal" class="mb-4">
        {{ loadError }}
      </v-alert>

      <div v-if="loading" class="d-flex justify-center py-12">
        <v-progress-circular indeterminate color="primary" size="64" />
      </div>

      <BlogPostForm
        v-else-if="post"
        :post="post"
        :known-tags="knownTags"
        :saving="saving"
        @submit="handleSubmit"
      />

      <v-alert
        v-if="saveError"
        type="error"
        variant="tonal"
        class="mt-4"
        closable
        @click:close="saveError = null"
      >
        {{ saveError }}
      </v-alert>
    </v-container>

    <v-snackbar v-model="savedOpen" color="success" timeout="4000">
      {{ savedMessage }}
    </v-snackbar>
  </div>
</template>

<style scoped>
.blog-post-form-container {
  max-width: 960px;
}
</style>
