<script setup lang="ts">
import BlogPostForm from "@/domains/console/components/BlogPostForm.vue";
import { useKnownTags } from "@/domains/console/composables/useKnownTags";
import {
  blogPostService,
  type BlogPostInput,
} from "@/domains/console/services/blogPost.service";

useHead({
  title: "New Post",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const router = useRouter();
const knownTags = useKnownTags();
const saving = ref(false);
const error = ref<string | null>(null);

async function handleSubmit(value: BlogPostInput) {
  saving.value = true;
  error.value = null;
  try {
    const post = await blogPostService.createPost(value);
    // Carry on writing: saving again must update this post
    await router.replace({
      name: "console-blog-edit",
      params: { id: post.id },
    });
  } catch (err) {
    console.error("Error creating blog post:", err);
    error.value = "Failed to create the post";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="blog-post-new">
    <v-container class="blog-post-form-container">
      <div class="d-flex align-center mb-6">
        <v-btn
          icon="mdi-arrow-left"
          variant="text"
          :to="{ name: 'console-blog' }"
          class="mr-4"
          aria-label="Back to blog posts"
        />
        <h1 class="text-h4">New Post</h1>
      </div>

      <BlogPostForm
        :known-tags="knownTags"
        :saving="saving"
        @submit="handleSubmit"
      />

      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mt-4"
        closable
        @click:close="error = null"
      >
        {{ error }}
      </v-alert>
    </v-container>
  </div>
</template>

<style scoped>
.blog-post-form-container {
  max-width: 960px;
}
</style>
