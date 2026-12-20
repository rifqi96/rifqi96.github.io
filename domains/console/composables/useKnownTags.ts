import { blogPostService } from "@/domains/console/services/blogPost.service";

/** Tags already used on posts, to suggest while writing a new one */
export function useKnownTags() {
  const knownTags = ref<string[]>([]);

  onMounted(async () => {
    try {
      knownTags.value = await blogPostService.getTags();
    } catch (err) {
      // Only suggestions: the field works without them
      console.error("Error loading tags:", err);
    }
  });

  return knownTags;
}
