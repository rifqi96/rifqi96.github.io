<script setup lang="ts">
import BlogPostRow from "@/domains/blog/components/BlogPostRow.vue";
import { blogPostService } from "@/services/blogPost.service";

const route = useRoute();

const {
  data: posts,
  error,
  refresh,
} = await useAsyncData("blog-posts", () => blogPostService.getLivePosts());

const tags = computed(() =>
  [...new Set((posts.value ?? []).flatMap((post) => post.tags ?? []))].sort(
    (a, b) => a.localeCompare(b),
  ),
);

// The filter lives in the address: /blog?tag=vue
const activeTag = computed(() => {
  const value = route.query.tag;
  return (Array.isArray(value) ? value[0] : value) || "";
});
const visiblePosts = computed(() =>
  (posts.value ?? []).filter(
    (post) => !activeTag.value || post.tags?.includes(activeTag.value),
  ),
);

/** Choosing the active tag again shows every post */
const tagLink = (tag: string) => ({
  path: "/blog",
  query: tag === activeTag.value ? {} : { tag },
});

const description =
  "Notes by Rifqi Ruhyattamam on building software: web development, architecture and the tools behind it.";
const pageUrl = buildDomainUrl(useRuntimeConfig().public.mainDomain, "/blog");

useSeoMeta({
  title: "Blog",
  description,
  ogTitle: "Blog",
  ogDescription: description,
  ogUrl: pageUrl,
});
// Filtered lists are the same page to search engines
useHead({ link: [{ rel: "canonical", href: pageUrl }] });
</script>

<template>
  <div class="blog-page" data-spotlight="dots">
    <div class="rr-container">
      <header class="blog-header">
        <h1 class="blog-title">Blog</h1>
        <p class="blog-intro">
          Notes on building software: what I tried, what worked and what I'd do
          differently.
        </p>
      </header>

      <div v-if="error" class="blog-message">
        <p>The posts couldn't be loaded.</p>
        <v-btn variant="outlined" @click="refresh()">Try again</v-btn>
      </div>

      <p v-else-if="!posts?.length" class="blog-message">
        Nothing published yet. Check back soon.
      </p>

      <template v-else>
        <nav v-if="tags.length" class="blog-filter" aria-label="Filter by tag">
          <NuxtLink
            v-for="tag in tags"
            :key="tag"
            :to="tagLink(tag)"
            :class="['rr-tag rr-mono', { 'is-active': tag === activeTag }]"
            :aria-current="tag === activeTag ? 'true' : undefined"
          >
            {{ tag }}
          </NuxtLink>
        </nav>

        <div v-if="!visiblePosts.length" class="blog-message">
          <p>No posts tagged "{{ activeTag }}".</p>
          <v-btn variant="outlined" to="/blog">Show all posts</v-btn>
        </div>
        <BlogPostRow v-for="post in visiblePosts" :key="post.id" :post="post" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.blog-page {
  padding: var(--rr-space-12) 0 var(--rr-space-16);
}

.blog-header {
  padding-bottom: var(--rr-space-6);
  border-bottom: 1px solid var(--rr-rule);
}

.blog-title {
  font-size: clamp(2.5rem, 6vw, 4rem);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--rr-text);
  margin-bottom: var(--rr-space-2);
}

.blog-intro {
  max-width: 52ch;
  font-size: 1.125rem;
  color: var(--rr-muted);
}

.blog-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: var(--rr-space-4);
}

.blog-filter .rr-tag {
  text-decoration: none;
}

.blog-filter .rr-tag:hover {
  color: var(--rr-text);
  border-color: var(--rr-muted);
}

.blog-message {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--rr-space-4);
  padding: var(--rr-space-8) 0;
  color: var(--rr-muted);
}

@media (max-width: 600px) {
  .blog-page {
    padding: var(--rr-space-8) 0 var(--rr-space-12);
  }
}
</style>
