import type { BlogPostPage, BlogPostSummary } from "@/types/BlogPost";
import { useSupabaseClient } from "@/composables/useSupabaseClient";
import { mediaService } from "@/services/media.service";

// Columns are listed instead of `*`: the AI brief must not reach the public
// site (visitors aren't allowed to read that column).
const SUMMARY_COLUMNS =
  "id, title, slug, description, tags, image_url, published_at, media(*)";
const PAGE_COLUMNS = `${SUMMARY_COLUMNS}, content, updated_at`;

// Public blog services. Always filter on `is_published` and the date: when
// the owner is signed in, RLS would otherwise also return drafts and
// scheduled posts on the public site.
export const blogPostService = {
  /** Live posts in the console's order, newest first within the same place */
  async getLivePosts() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("blog_posts")
      .select(SUMMARY_COLUMNS)
      .eq("is_published", true)
      .lte("published_at", new Date().toISOString())
      .order("order", { ascending: true })
      .order("published_at", { ascending: false });

    if (error) throw error;
    return data as unknown as BlogPostSummary[];
  },

  /** A live post, or null when it doesn't exist or isn't live */
  async getPostBySlug(slug: string) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("blog_posts")
      .select(PAGE_COLUMNS)
      .eq("slug", slug)
      .eq("is_published", true)
      .lte("published_at", new Date().toISOString())
      .maybeSingle();

    if (error) throw error;
    return data as unknown as BlogPostPage | null;
  },
};

/** The uploaded cover, else the cover URL, else "" */
export function getPostCoverUrl(
  post: Pick<BlogPostSummary, "media" | "image_url">,
): string {
  if (post.media && mediaService.isValidMedia(post.media)) {
    return mediaService.getPublicUrl(post.media);
  }
  return post.image_url || "";
}
