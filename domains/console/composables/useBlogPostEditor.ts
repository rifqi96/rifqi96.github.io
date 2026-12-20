import { blogPostAdapter } from "@/domains/console/adapters/blogPost.adapter";
import type ContentEditor from "@/domains/console/components/ContentEditor.vue";
import { useAutoSlug } from "@/domains/console/composables/useAutoSlug";
import { useContentSession } from "@/domains/console/composables/useContentSession";
import { useTextRewrite } from "@/domains/console/composables/useTextRewrite";
import type { DraftResult, WriterContext } from "@/types/Ai";

/** Writing a blog post, in the console or on its page */
export function useBlogPostEditor(options: {
  id: string | null;
  onCreated?: (id: string) => void;
}) {
  const session = useContentSession(blogPostAdapter, {
    id: options.id,
    onCreated: (id) => options.onCreated?.(id),
  });
  const { form, data, media, row } = session;
  const state = reactive(session);

  useAutoSlug(form, {
    isPublished: () =>
      state.isPublished || !!row.value?.published_at || !!state.versions.length,
  });

  /** The draft as the post's page shows it */
  const preview = computed(() => ({
    ...data.value,
    title: data.value.title || "Untitled",
    published_at: data.value.published_at ?? new Date().toISOString(),
    media: data.value.media_id ? media.value[data.value.media_id] : null,
  }));

  /** Facts from the form the AI may use */
  const context = computed<WriterContext>(() => ({
    subject: "post",
    facts: {
      title: form.value.title,
      tags: form.value.tags,
      description: form.value.description || undefined,
    },
  }));

  function insertDraft(result: DraftResult) {
    if (result.description) form.value.description = result.description;
    if (result.content) form.value.content = result.content;
  }

  const contentEditor = ref<InstanceType<typeof ContentEditor> | null>(null);

  return {
    session,
    state,
    contentEditor,
    preview,
    context,
    insertDraft,
    rewrite: useTextRewrite(form, contentEditor),
  };
}
