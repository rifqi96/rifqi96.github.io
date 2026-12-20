<script setup lang="ts">
import BlogPostArticle from "@/domains/home/components/BlogPostArticle.vue";
import EditablePage from "@/domains/home/components/EditablePage.vue";
import { blogPostService, getPostCoverUrl } from "@/services/blogPost.service";

// A blog post: only when it's published and its date has passed

const route = useRoute();
const slug = String(route.params.slug);

const {
  data: post,
  error,
  refresh,
} = await useAsyncData(`blog-post-${slug}`, () =>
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

const loadEditor = () =>
  import("@/domains/console/components/live/BlogPostLiveEditor.vue");
</script>

<template>
  <EditablePage
    v-if="post"
    :id="post.id"
    :load="loadEditor"
    :refresh="refresh"
    list-path="/blog"
  >
    <BlogPostArticle :post="post" />
  </EditablePage>
</template>
