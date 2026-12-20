<script setup lang="ts">
import { getPostCoverUrl } from "@/services/blogPost.service";
import type { BlogPostSummary } from "@/types/BlogPost";
import { formatPostDate } from "@/utils/blogPost.util";

/** One post in the public blog list */
const props = defineProps<{
  post: BlogPostSummary;
}>();

const coverUrl = computed(() => getPostCoverUrl(props.post));
</script>

<template>
  <article class="post-row">
    <time class="post-date rr-mono" :datetime="post.published_at ?? undefined">
      {{ formatPostDate(post.published_at) }}
    </time>

    <div class="post-body">
      <h2 class="post-title">
        <!-- The link covers the whole row -->
        <NuxtLink :to="`/blog/${post.slug}`" class="post-link">
          {{ post.title }}
        </NuxtLink>
      </h2>
      <p v-if="post.description" class="post-description">
        {{ post.description }}
      </p>
      <ul v-if="post.tags?.length" class="post-tags" role="list">
        <li v-for="tag in post.tags" :key="tag" class="rr-tag rr-mono">
          {{ tag }}
        </li>
      </ul>
    </div>

    <div v-if="coverUrl" class="post-cover">
      <img :src="coverUrl" alt="" loading="lazy" />
    </div>
  </article>
</template>

<style scoped>
.post-row {
  position: relative;
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr) 200px;
  gap: var(--rr-space-6);
  padding: var(--rr-space-6) 0;
  border-bottom: 1px solid var(--rr-rule);
}

.post-date {
  padding-top: 6px;
  font-size: 0.8125rem;
  color: var(--rr-muted);
}

.post-title {
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.02em;
}

.post-link {
  color: var(--rr-text);
  text-decoration: none;
  transition: color var(--rr-duration) var(--rr-ease);
}

.post-link::after {
  content: "";
  position: absolute;
  inset: 0;
}

.post-row:hover .post-link {
  color: var(--rr-accent);
}

.post-link:focus-visible {
  outline: none;
}

.post-link:focus-visible::after {
  outline: 2px solid var(--rr-accent);
  outline-offset: 4px;
}

.post-description {
  max-width: 60ch;
  margin-top: var(--rr-space-2);
  line-height: 1.6;
  color: var(--rr-muted);
}

.post-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: var(--rr-space-3);
  padding: 0;
  list-style: none;
}

.post-cover {
  grid-column: 3;
  aspect-ratio: 16 / 10;
  align-self: start;
  overflow: hidden;
  border: 1px solid var(--rr-rule);
  background: var(--rr-raised);
}

.post-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

@media (max-width: 960px) {
  .post-row {
    grid-template-columns: minmax(0, 1fr) 140px;
    gap: var(--rr-space-2) var(--rr-space-4);
  }

  .post-date {
    grid-column: 1 / -1;
    padding-top: 0;
  }

  .post-cover {
    grid-column: 2;
  }
}

@media (max-width: 600px) {
  .post-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .post-cover {
    grid-column: 1;
    grid-row: 1;
    margin-bottom: var(--rr-space-2);
  }
}
</style>
