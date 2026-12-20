import type { Ref } from "vue";
import { generateSlug } from "@/utils/input.util";

/**
 * The page address follows the title until it's edited by hand or the item
 * is published: an address that's out there shouldn't change by itself.
 */
export function useAutoSlug(
  form: Ref<{ title: string; slug: string }>,
  isPublished: () => boolean,
) {
  watch(
    () => form.value.title,
    (title, previous) => {
      const { slug } = form.value;
      const isAutomatic = !slug || slug === generateSlug(previous ?? "");
      if (isPublished() || !isAutomatic) return;
      form.value.slug = generateSlug(title);
    },
  );
}
