interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

/**
 * Pages of the main site that exist only in the database: live blog
 * posts and project detail pages. Listed in sitemap.xml next to the static
 * pages in nuxt.config (`sitemap.sources`).
 */
export default defineEventHandler(async (): Promise<SitemapEntry[]> => {
  const supabase = usePublicSupabase();
  const [posts, projects] = await Promise.all([
    supabase
      .from("blog_posts")
      .select("slug, updated_at, published_at")
      .eq("is_published", true)
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false }),
    supabase
      .from("projects")
      .select("slug, updated_at")
      .eq("is_published", true)
      .eq("has_detail_page", true)
      .not("slug", "is", null)
      .order("order", { ascending: true }),
  ]);

  if (posts.error) {
    console.error("Sitemap: failed to load blog posts:", posts.error.message);
  }
  if (projects.error) {
    console.error("Sitemap: failed to load projects:", projects.error.message);
  }

  return [
    ...(projects.data ?? []).map((project) => ({
      loc: `/projects/${project.slug}`,
      lastmod: project.updated_at ?? undefined,
    })),
    ...(posts.data ?? []).map((post) => ({
      loc: `/blog/${post.slug}`,
      lastmod: post.updated_at ?? post.published_at ?? undefined,
    })),
  ];
});
