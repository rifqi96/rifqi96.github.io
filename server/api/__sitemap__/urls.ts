interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

/**
 * Pages of the main site that exist only in the database: published blog
 * posts. Listed in sitemap.xml next to the static pages in nuxt.config
 * (`sitemap.sources`).
 */
export default defineEventHandler(async (): Promise<SitemapEntry[]> => {
  const { data, error } = await usePublicSupabase()
    .from("blog_posts")
    .select("slug, updated_at, published_at")
    .eq("is_published", true)
    .order("published_at", { ascending: false });

  if (error) {
    console.error("Sitemap: failed to load blog posts:", error.message);
    return [];
  }

  return (data ?? []).map((post) => ({
    loc: `/blog/${post.slug}`,
    lastmod: post.updated_at ?? post.published_at ?? undefined,
  }));
});
