import type { Ref } from "vue";
import { generateSlug } from "@/utils/input.util";

/**
 * The page address follows the title until it's edited by hand or the item
 * was published once: an address that's out there shouldn't change by itself,
 * also after unpublishing. An empty one is always filled in.
 */
export function useAutoSlug(
  form: Ref<{ title: string; slug: string }>,
  options: {
    isPublished: () => boolean;
    /** Whether the item has a page at all */
    hasPage?: () => boolean;
  },
) {
  let wasPublished = false;
  watch(options.isPublished, (value) => (wasPublished ||= value), {
    immediate: true,
    flush: "sync",
  });

  watch(
    [() => form.value.title, () => options.hasPage?.() ?? true] as const,
    ([title, hasPage], [previous]) => {
      const { slug } = form.value;
      const isAutomatic =
        !slug || (!wasPublished && slug === generateSlug(previous));
      if (hasPage && isAutomatic) form.value.slug = generateSlug(title);
    },
  );
}
