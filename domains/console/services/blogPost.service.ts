import type { BlogPost } from "@/types/BlogPost";
import { useSupabaseClient } from "@/composables/useSupabaseClient";

/** Fields the console form writes */
export type BlogPostInput = Omit<
  BlogPost,
  | "id"
  | "order"
  | "author_id"
  | "content_blocks"
  | "created_at"
  | "updated_at"
  | "media"
  | "author"
>;

const COLUMNS = "*, author:profiles(*), media(*)";

// Blog post services
export const blogPostService = {
  // Get all blog posts
  async getAllPosts() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("blog_posts")
      .select(COLUMNS)
      .order("order", { ascending: true })
      .order("published_at", { ascending: false, nullsFirst: true })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data as BlogPost[];
  },

  // Get a single blog post
  async getPost(id: string) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("blog_posts")
      .select(COLUMNS)
      .eq("id", id)
      .single();

    if (error) throw error;
    return data as BlogPost;
  },

  /**
   * Create a blog post by the signed-in user. Like a new project it gets
   * order 0, so it comes first until the list is reordered.
   */
  async createPost(post: BlogPostInput) {
    const supabase = useSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("blog_posts")
      .insert({ ...post, author_id: user?.id })
      .select(COLUMNS)
      .single();

    if (error) throw error;
    return data as BlogPost;
  },

  // Update a blog post
  async updatePost(id: string, post: Partial<BlogPostInput>) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("blog_posts")
      .update(post)
      .eq("id", id)
      .select(COLUMNS)
      .single();

    if (error) throw error;
    return data as BlogPost;
  },

  // Delete a blog post
  async deletePost(id: string) {
    const supabase = useSupabaseClient();
    const { error } = await supabase.from("blog_posts").delete().eq("id", id);
    if (error) throw error;
  },

  /** Save the list order: the first id gets order 1 */
  async reorderPosts(ids: string[]) {
    const supabase = useSupabaseClient();
    const results = await Promise.all(
      ids.map((id, index) =>
        supabase
          .from("blog_posts")
          .update({ order: index + 1 })
          .eq("id", id),
      ),
    );
    const failed = results.find((result) => result.error);
    if (failed?.error) throw failed.error;
  },

  /** Every tag in use, in alphabetical order */
  async getTags() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase.from("blog_posts").select("tags");
    if (error) throw error;
    const tags = (data as Pick<BlogPost, "tags">[]).flatMap(
      (post) => post.tags ?? [],
    );
    return [...new Set(tags)].sort((a, b) => a.localeCompare(b));
  },

  /** Whether a slug is free (ignoring the post being edited) */
  async isSlugAvailable(slug: string, exceptId?: string) {
    const supabase = useSupabaseClient();
    let query = supabase.from("blog_posts").select("id").eq("slug", slug);
    if (exceptId) query = query.neq("id", exceptId);
    const { data, error } = await query.limit(1);
    if (error) throw error;
    return !data?.length;
  },
};
