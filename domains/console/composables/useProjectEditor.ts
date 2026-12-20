import { projectAdapter } from "@/domains/console/adapters/project.adapter";
import type ContentEditor from "@/domains/console/components/ContentEditor.vue";
import { useAutoSlug } from "@/domains/console/composables/useAutoSlug";
import { useContentSession } from "@/domains/console/composables/useContentSession";
import { useTextRewrite } from "@/domains/console/composables/useTextRewrite";
import type { DraftResult, WriterContext } from "@/types/Ai";

/** Writing a project, in the console or on its page */
export function useProjectEditor(options: {
  id: string | null;
  onCreated?: (id: string) => void;
}) {
  const session = useContentSession(projectAdapter, {
    id: options.id,
    onCreated: (id) => options.onCreated?.(id),
  });
  const { form, data, media } = session;
  const state = reactive(session);

  useAutoSlug(form, {
    isPublished: () => state.isPublished || !!state.versions.length,
    hasPage: () => form.value.has_detail_page,
  });

  /** The draft as the project's page and card show it */
  const preview = computed(() => ({
    ...data.value,
    id: "preview",
    title: data.value.title || "Untitled",
    media: data.value.media_id ? media.value[data.value.media_id] : null,
    gallery: data.value.gallery.map((item, order) => ({
      ...item,
      id: item.media_id,
      project_id: "preview",
      order,
      created_at: "",
      media: media.value[item.media_id],
    })),
  }));

  /** Facts from the form the AI may use */
  const context = computed<WriterContext>(() => ({
    subject: "project",
    facts: {
      title: form.value.title,
      technologies: form.value.technologies,
      link: form.value.link || undefined,
      repoUrl: form.value.repo_url || undefined,
      startDate: form.value.start_date,
      endDate: form.value.end_date,
      role: form.value.has_detail_page ? form.value.role : undefined,
      outcome: form.value.has_detail_page ? form.value.outcome : undefined,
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
