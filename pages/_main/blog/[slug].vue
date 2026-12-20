<script setup lang="ts">
import { blogPostService, getPostCoverUrl } from "@/services/blogPost.service";
import { formatPostDate } from "@/utils/blogPost.util";

// A blog post: only when it's published and its date has passed

const route = useRoute();
const slug = String(route.params.slug);

const { data: post, error } = await useAsyncData(`blog-post-${slug}`, () =>
  blogPostService.getPostBySlug(slug),
);

// A failed request isn't a missing post: search engines drop pages on a 404
if (error.value) {
  throw createError({
    statusCode: 500,
    statusMessage: "The post couldn't be loaded",
    fatal: true,
  });
}
if (!post.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Post not found",
    fatal: true,
  });
}

const coverUrl = computed(() =>
  post.value ? getPostCoverUrl(post.value) : "",
);

const config = useRuntimeConfig();
const pageUrl = buildDomainUrl(config.public.mainDomain, `/blog/${slug}`);

useSeoMeta({
  title: () => post.value?.title ?? "Post",
  description: () => post.value?.description,
  ogTitle: () => post.value?.title,
  ogDescription: () => post.value?.description,
  ogType: "article",
  ogUrl: pageUrl,
  ogImage: () =>
    coverUrl.value ||
    buildDomainUrl(config.public.mainDomain, "/og-default.png"),
  articlePublishedTime: () => post.value?.published_at ?? undefined,
  articleModifiedTime: () => post.value?.updated_at,
  articleTag: () => post.value?.tags,
  twitterCard: "summary_large_image",
});
useHead({ link: [{ rel: "canonical", href: pageUrl }] });
</script>

<template>
  <article v-if="post" class="post-page" data-spotlight="dots">
    <div class="rr-container">
      <NuxtLink to="/blog" class="post-back rr-mono">
        <v-icon icon="mdi-arrow-left" size="16" />
        All posts
      </NuxtLink>

      <header class="post-header">
        <p class="post-meta rr-mono">
          <time :datetime="post.published_at ?? undefined">{{
            formatPostDate(post.published_at)
          }}</time>
        </p>
        <h1 class="post-title">{{ post.title }}</h1>
        <p v-if="post.description" class="post-description">
          {{ post.description }}
        </p>

        <ul v-if="post.tags?.length" class="post-tags" role="list">
          <li v-for="tag in post.tags" :key="tag">
            <NuxtLink
              :to="{ path: '/blog', query: { tag } }"
              class="rr-tag rr-mono"
            >
              {{ tag }}
            </NuxtLink>
          </li>
        </ul>
      </header>

      <figure v-if="coverUrl" class="post-cover">
        <img :src="coverUrl" alt="" />
      </figure>

      <!-- Written by the site owner in the console editor -->
      <div class="post-content rr-prose" v-html="post.content"></div>
    </div>
  </article>
</template>

<style scoped>
.post-page {
  padding: var(--rr-space-8) 0 var(--rr-space-16);
}

.post-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: var(--rr-space-8);
  font-size: 0.8125rem;
  color: var(--rr-muted);
  text-decoration: none;
}

.post-back:hover,
.post-back:focus-visible {
  color: var(--rr-text);
}

.post-header {
  max-width: 820px;
  margin-bottom: var(--rr-space-8);
}

.post-meta {
  margin-bottom: var(--rr-space-3);
  font-size: 0.8125rem;
  color: var(--rr-accent);
}

.post-title {
  font-size: clamp(2.25rem, 6vw, 4rem);
  font-weight: 600;
  line-height: 1.02;
  letter-spacing: -0.03em;
  color: var(--rr-text);
  overflow-wrap: break-word;
}

.post-description {
  margin-top: var(--rr-space-4);
  font-size: clamp(1.125rem, 2vw, 1.375rem);
  line-height: 1.5;
  color: var(--rr-muted);
}

.post-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: var(--rr-space-6) 0 0;
  padding: 0;
  list-style: none;
}

.post-tags .rr-tag {
  text-decoration: none;
}

.post-tags .rr-tag:hover {
  color: var(--rr-accent);
  border-color: var(--rr-accent);
}

.post-cover {
  margin: 0 0 var(--rr-space-12);
  border: 1px solid var(--rr-rule);
  background: var(--rr-raised);
  overflow: hidden;
}

.post-cover img {
  display: block;
  width: 100%;
  max-height: 620px;
  object-fit: cover;
}

.post-content {
  max-width: 72ch;
}
</style>
