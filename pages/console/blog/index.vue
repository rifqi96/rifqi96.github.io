<script setup lang="ts">
import Draggable from "vuedraggable-es";
import { blogPostService } from "@/domains/console/services/blogPost.service";
import type { BlogPost } from "@/types/BlogPost";
import { getBlogPostStatus } from "@/utils/blogPost.util";

useHead({
  title: "Blog Management",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const mainDomain = useRuntimeConfig().public.mainDomain;

const posts = ref<BlogPost[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const reordering = ref(false);

async function loadPosts() {
  loading.value = true;
  try {
    posts.value = await blogPostService.getAllPosts();
  } catch (err) {
    error.value = "Failed to load blog posts";
    console.error("Error loading blog posts:", err);
  } finally {
    loading.value = false;
  }
}

// Delete, after a confirmation
const deleteDialog = ref(false);
const deleting = ref(false);
const selectedPost = ref<BlogPost | null>(null);

function askDelete(post: BlogPost) {
  selectedPost.value = post;
  deleteDialog.value = true;
}

async function handleDelete() {
  if (!selectedPost.value) return;
  deleting.value = true;
  error.value = null;
  try {
    await blogPostService.deletePost(selectedPost.value.id);
    await loadPosts();
  } catch (err) {
    console.error("Error deleting blog post:", err);
    error.value = "Failed to delete the post";
  } finally {
    deleting.value = false;
    deleteDialog.value = false;
  }
}

/** Save the order after every move */
async function saveOrder() {
  error.value = null;
  try {
    await blogPostService.reorderPosts(posts.value.map((post) => post.id));
  } catch (err) {
    console.error("Error saving the order:", err);
    await loadPosts();
    error.value = "Failed to save the order";
  }
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

const STATUSES = {
  draft: { label: "Draft", color: "warning" },
  scheduled: { label: "Scheduled", color: "info" },
  live: { label: "Live", color: "success" },
};
const getStatus = (post: BlogPost) => STATUSES[getBlogPostStatus(post)];

const headers = [
  { title: "Title", key: "title" },
  { title: "Status", key: "status", sortable: false },
  { title: "Publish date", key: "published_at" },
  {
    title: "Actions",
    key: "actions",
    sortable: false,
    align: "end" as const,
  },
];

onMounted(loadPosts);
</script>

<template>
  <div class="blog-management">
    <v-container>
      <div
        class="d-flex justify-space-between align-center flex-wrap ga-4 mb-6"
      >
        <h1 class="text-h4">Blog Management</h1>
        <v-btn
          color="primary"
          :to="{ name: 'console-blog-new' }"
          prepend-icon="mdi-plus"
        >
          New Post
        </v-btn>
      </div>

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

      <div v-if="loading" class="d-flex justify-center py-12">
        <v-progress-circular indeterminate color="primary" size="64" />
      </div>

      <v-card v-else-if="!posts.length && !error" class="pa-4 text-center">
        <v-card-text>
          <p class="text-h6 mb-4">No posts yet</p>
          <v-btn
            color="primary"
            :to="{ name: 'console-blog-new' }"
            prepend-icon="mdi-plus"
          >
            Write the first post
          </v-btn>
        </v-card-text>
      </v-card>

      <template v-else>
        <div v-if="posts.length > 1" class="mb-4 d-flex justify-end">
          <v-btn
            :color="reordering ? 'success' : 'primary'"
            :prepend-icon="reordering ? 'mdi-check' : 'mdi-drag'"
            variant="tonal"
            @click="reordering = !reordering"
          >
            {{ reordering ? "Done" : "Reorder Posts" }}
          </v-btn>
        </div>

        <v-data-table
          v-if="!reordering"
          :items="posts"
          :headers="headers"
          hover
          class="blog-posts-table"
        >
          <template #[`item.title`]="{ item }">
            <div class="post-title">{{ item.title }}</div>
            <div class="text-body-2 text-medium-emphasis">
              /blog/{{ item.slug }}
            </div>
            <div v-if="item.tags?.length" class="d-flex flex-wrap ga-1 mt-2">
              <v-chip v-for="tag in item.tags" :key="tag" size="x-small">
                {{ tag }}
              </v-chip>
            </div>
          </template>

          <template #[`item.status`]="{ item }">
            <v-chip :color="getStatus(item).color" size="small">
              {{ getStatus(item).label }}
            </v-chip>
          </template>

          <template #[`item.published_at`]="{ item }">
            {{
              item.is_published && item.published_at
                ? formatDate(item.published_at)
                : "–"
            }}
          </template>

          <template #[`item.actions`]="{ item }">
            <div class="d-flex justify-end">
              <v-btn
                v-if="getBlogPostStatus(item) === 'live'"
                icon="mdi-eye"
                size="small"
                variant="text"
                :href="buildDomainUrl(mainDomain, `/blog/${item.slug}`)"
                target="_blank"
                rel="noopener"
                :aria-label="`View ${item.title}`"
              />
              <v-btn
                icon="mdi-pencil"
                size="small"
                variant="text"
                :to="{ name: 'console-blog-edit', params: { id: item.id } }"
                :aria-label="`Edit ${item.title}`"
              />
              <v-btn
                icon="mdi-delete"
                size="small"
                variant="text"
                color="error"
                :aria-label="`Delete ${item.title}`"
                @click="askDelete(item)"
              />
            </div>
          </template>
        </v-data-table>

        <Draggable
          v-else
          v-model="posts"
          item-key="id"
          handle=".drag-handle"
          :animation="200"
          ghost-class="ghost-post"
          @change="saveOrder"
        >
          <template #item="{ element, index }">
            <v-card class="mb-3 draggable-post">
              <div class="d-flex align-center pa-4">
                <v-icon class="mr-3 drag-handle" icon="mdi-drag" />
                <div class="order-number mr-4">{{ index + 1 }}</div>
                <div class="flex-grow-1 draggable-post__text">
                  <div class="text-h6 text-truncate">{{ element.title }}</div>
                  <div class="text-body-2 text-truncate">
                    {{ element.description }}
                  </div>
                </div>
                <v-chip
                  :color="getStatus(element).color"
                  size="small"
                  class="ml-2"
                >
                  {{ getStatus(element).label }}
                </v-chip>
              </div>
            </v-card>
          </template>
        </Draggable>
      </template>
    </v-container>

    <v-dialog v-model="deleteDialog" max-width="500px">
      <v-card>
        <v-card-title class="text-h5">Delete post</v-card-title>
        <v-card-text>
          Delete "{{ selectedPost?.title }}"? This cannot be undone.
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="deleteDialog = false">Cancel</v-btn>
          <v-btn
            color="error"
            variant="text"
            :loading="deleting"
            @click="handleDelete"
          >
            Delete
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.blog-posts-table :deep(th) {
  font-size: 0.875rem !important;
  color: rgb(var(--v-theme-primary)) !important;
  font-weight: 600 !important;
  white-space: nowrap;
}

.blog-posts-table :deep(td) {
  padding-top: 12px !important;
  padding-bottom: 12px !important;
}

.post-title {
  font-weight: 500;
}

/* Draggable styles */
.draggable-post {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}

.draggable-post:hover {
  border-color: rgba(var(--v-theme-primary), 0.5);
}

.drag-handle {
  cursor: grab;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.draggable-post:hover .drag-handle {
  color: rgba(var(--v-theme-primary), 0.8);
}

.ghost-post {
  opacity: 0.5;
  background: rgb(var(--v-theme-surface-variant));
}

/* Lets a long title truncate */
.draggable-post__text {
  min-width: 0;
}

.order-number {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background-color: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primary));
  font-weight: bold;
  font-size: 14px;
}
</style>
