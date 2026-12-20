import { blogPostService } from "@/domains/console/services/blogPost.service";
import { draftService } from "@/domains/console/services/draft.service";
import { projectService } from "@/domains/console/services/project.service";
import { useContentItems } from "@/domains/console/composables/useContentItems";
import {
  filterItems,
  getFilters,
  type ContentFilter,
} from "@/domains/console/utils/contentItems";
import type { ContentItem, ContentType } from "@/types/Content";

/** Saves the place of every item; work experience goes by date */
const REORDER: Partial<
  Record<ContentType, (ids: string[]) => Promise<unknown>>
> = {
  blog_post: (ids) => blogPostService.reorderPosts(ids),
  project: (ids) => projectService.reorderProjects(ids),
};

/**
 * One type of content as a list: search, filter, order and the actions that
 * don't need the editor. Changes show at once and are taken back if saving
 * fails.
 */
export function useContentList(type: ContentType) {
  const { items, isLoaded, loadError, load } = useContentItems();
  const error = ref<string | null>(null);
  /** For screen readers: what a move did */
  const announcement = ref("");

  // Kept while in the console, so going back shows the same list
  const query = useState(`console-list-query-${type}`, () => "");
  const filter = useState<ContentFilter>(
    `console-list-filter-${type}`,
    () => "all",
  );

  const all = computed(() => items.value.filter((item) => item.type === type));
  const visible = computed(() =>
    filterItems(all.value, query.value, filter.value),
  );
  const filters = computed(() => getFilters(all.value, filter.value));
  const isFiltered = computed(
    () => !!query.value.trim() || filter.value !== "all",
  );
  function clearFilters() {
    query.value = "";
    filter.value = "all";
  }

  const replace = (item: ContentItem, changes: Partial<ContentItem>) =>
    (items.value = items.value.map((other) =>
      other.id === item.id ? { ...other, ...changes } : other,
    ));

  /** Run an action; on failure show why and what is really there */
  async function attempt(message: string, task: () => Promise<unknown>) {
    error.value = null;
    try {
      await task();
      return true;
    } catch (err) {
      console.error(`${message}:`, err);
      error.value = `${message}. Try again.`;
      await load();
      return false;
    }
  }

  // Order

  const canReorder = !!REORDER[type];
  let saving: Promise<unknown> = Promise.resolve();

  /** One save at a time, so an earlier order can't win */
  function setOrder(ordered: ContentItem[]) {
    items.value = [
      ...items.value.filter((item) => item.type !== type),
      ...ordered,
    ];
    const ids = ordered.map((item) => item.id);
    saving = saving.then(() =>
      attempt("Couldn't save the order", async () => REORDER[type]?.(ids)),
    );
    return saving;
  }

  /** Move without a mouse */
  function move(item: ContentItem, step: 1 | -1) {
    const ordered = [...all.value];
    const from = ordered.findIndex(({ id }) => id === item.id);
    const to = from + step;
    if (from < 0 || to < 0 || to >= ordered.length) return;
    ordered.splice(to, 0, ...ordered.splice(from, 1));
    announcement.value = `${item.title} is now number ${to + 1}`;
    return setOrder(ordered);
  }

  // Actions

  async function toggleFeatured(item: ContentItem) {
    const isFeatured = !item.isFeatured;
    replace(item, { isFeatured });
    await attempt("Couldn't change the home page", () =>
      projectService.setFeatured(item.id, isFeatured),
    );
  }

  const unpublish = (item: ContentItem) =>
    attempt("Couldn't take it off the site", async () => {
      await draftService.unpublish(type, item.id);
      await load();
    });

  const remove = (item: ContentItem) =>
    attempt("Couldn't delete it", async () => {
      await draftService.deleteItem(type, item.id);
      items.value = items.value.filter(({ id }) => id !== item.id);
    });

  onMounted(load);

  return {
    items,
    all,
    visible,
    isLoaded,
    loadError,
    load,
    error,
    announcement,
    query,
    filter,
    filters,
    isFiltered,
    clearFilters,
    canReorder,
    setOrder,
    move,
    toggleFeatured,
    unpublish,
    remove,
  };
}
